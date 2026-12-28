"""نص مستند من المحرر (HTML منظَّف) ← ملف Word عربي: من اليمين إلى اليسار، صفحة A4،
بجداوله وصوره وقوائمه وألوانه وأحجام خطه كما تظهر في الموقع."""
import base64
import io
import re
import urllib.request

from bs4 import BeautifulSoup, NavigableString
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH as ALIGN
from docx.opc.constants import RELATIONSHIP_TYPE
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Pt, RGBColor
from PIL import Image, ImageColor

FONT = "Arial"
PX = 9525  # بكسل واحد بوحدة Word
# <font size> بحجمه في المحرر (DOC_CSS في الواجهة)
FONT_SIZES = {"1": 7.5, "2": 10, "3": 11.5, "4": 13.5, "5": 18, "6": 24, "7": 36}
HEADINGS = {"h1": 20, "h2": 16, "h3": 13.5, "h4": 12}
BLOCKS = {"p", "div", "li", "blockquote", *HEADINGS}
TAG_STYLES = {"b": {"bold": True}, "strong": {"bold": True}, "th": {"bold": True}, "i": {"italic": True}, "em": {"italic": True},
              "u": {"underline": True}, "s": {"strike": True}, "strike": {"strike": True}, "del": {"strike": True},
              "sub": {"subscript": True}, "sup": {"superscript": True}, "mark": {"fill": "FDE047"}}
# في الفقرة العربية يقرأ Word كلمة left على أنها بداية السطر (اليمين)
RTL_ALIGN = {"right": ALIGN.LEFT, "start": ALIGN.LEFT, "left": ALIGN.RIGHT, "end": ALIGN.RIGHT, "center": ALIGN.CENTER, "justify": ALIGN.JUSTIFY}
LTR_ALIGN = {**RTL_ALIGN, "right": ALIGN.RIGHT, "left": ALIGN.LEFT}
AFTER_BIDI = [f"w:{t}" for t in ("adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap",
                                 "jc", "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr", "sectPr", "pPrChange")]
AFTER_BORDER = [f"w:{t}" for t in ("shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct", "topLinePunct",
                                   "autoSpaceDE", "autoSpaceDN", "bidi")] + AFTER_BIDI
ARABIC = re.compile(r"[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]")
LATIN = re.compile(r"[A-Za-z]")


def _element(tag, **attrs):
    el = OxmlElement(f"w:{tag}")
    for k, v in attrs.items():
        el.set(qn(f"w:{k}"), str(v))
    return el


def _css(node):
    pairs = (part.split(":", 1) for part in (node.get("style") or "").split(";") if ":" in part)
    return {k.strip().lower(): v.strip().lower() for k, v in pairs}


def _color(value):
    """لون CSS بصيغة RRGGBB، أو None لما لا لون له."""
    rgb = re.match(r"rgba?\(([^)]*)\)", value or "")
    if rgb:
        n = [float(x) for x in re.findall(r"[\d.]+", rgb.group(1))]
        return "%02X%02X%02X" % tuple(min(255, int(x)) for x in n[:3]) if len(n) >= 3 and (len(n) < 4 or n[3] > 0) else None
    try:
        return "%02X%02X%02X" % ImageColor.getrgb(value)[:3]
    except (ValueError, AttributeError, TypeError):
        return None


def _points(value):
    m = re.match(r"([\d.]+)(px|pt)$", value or "")
    return float(m.group(1)) * (0.75 if m.group(2) == "px" else 1) if m else None


def _text_format(node, css, fmt):
    """تنسيق النص داخل العنصر: ما ورثه، ثم وسمه، ثم style."""
    out = {**fmt, **TAG_STYLES.get(node.name, {})}
    if node.name in HEADINGS:
        out.update(bold=True, size=HEADINGS[node.name])
    if node.name == "font":
        out["color"] = _color(node.get("color")) or out.get("color")
        out["size"] = FONT_SIZES.get(node.get("size"), out.get("size"))
    weight = css.get("font-weight", "")
    if weight:
        out["bold"] = weight in ("bold", "bolder") or (weight.isdigit() and int(weight) >= 600)
    if "font-style" in css:
        out["italic"] = css["font-style"] in ("italic", "oblique")
    lines = css.get("text-decoration-line") or css.get("text-decoration") or ""
    if "underline" in lines:
        out["underline"] = True
    if "line-through" in lines:
        out["strike"] = True
    out["color"] = _color(css.get("color")) or out.get("color")
    fill = css.get("background-color") or css.get("background")
    if fill:
        out["fill"] = _color(fill)
    out["size"] = _points(css.get("font-size")) or out.get("size")
    if node.name == "a" and re.match(r"(https?:|mailto:)", node.get("href") or ""):
        out.update(link=node["href"], color="0563C1", underline=True)
    return out


class _Writer:
    def __init__(self):
        self.doc = Document()
        section = self.doc.sections[0]
        section.page_width, section.page_height = Cm(21), Cm(29.7)
        section.left_margin = section.right_margin = section.top_margin = section.bottom_margin = Cm(2.5)
        self.page = section.page_width - section.left_margin - section.right_margin
        normal = self.doc.styles["Normal"]
        normal.font.name, normal.font.size = FONT, Pt(11.5)
        rpr = normal.element.get_or_add_rPr()
        rpr.rFonts.set(qn("w:cs"), FONT)
        rpr.find(qn("w:sz")).addnext(_element("szCs", val=23))
        self.p = None       # الفقرة المفتوحة، والنص التالي يُكتب فيها
        self.pending = 0    # أسطر جديدة (br) تُكتب إن تبعها شيء

    # ---- الفقرات والنص ----
    def paragraph(self, box, para, style=None):
        p = self.p
        if p is None or p.runs or p._p.findall(qn("w:hyperlink")):  # وإلا ففقرة بدأت ولم يُكتب فيها شيء بعد
            p = box.add_paragraph()
        if style or para.get("style"):
            p.style = style or para["style"]
        ppr = p._p.get_or_add_pPr()
        rtl = para.get("dir") != "ltr"
        if ppr.find(qn("w:bidi")) is None:
            ppr.insert_element_before(_element("bidi", val=int(rtl)), *AFTER_BIDI)
        if para.get("align"):
            p.alignment = (RTL_ALIGN if rtl else LTR_ALIGN).get(para["align"])
        if para.get("num") is not None:
            num = ppr.get_or_add_numPr()
            num.get_or_add_ilvl().val = 0
            num.get_or_add_numId().val = para["num"]
        if para.get("indent"):
            p.paragraph_format.left_indent = Cm(para["indent"])
        p.paragraph_format.space_after = Pt(2 if para.get("style") else 6)
        self.p, self.pending = p, 0
        return p

    def write(self, text, box, fmt, para):
        if self.p is None:
            text = text.lstrip()
            if not text:
                return
            self.paragraph(box, para)
        self.breaks()
        # الكلمات اللاتينية في مقطع وحدها حتى لا ينقلب ترتيبها داخل السطر العربي
        for part in re.split(r"([A-Za-z0-9][A-Za-z0-9 .,:/@_+\-]*[A-Za-z0-9]|[A-Za-z])", text):
            if part:
                self.run(part, fmt)

    def breaks(self):
        for _ in range(self.pending):
            self.p.add_run().add_break()
        self.pending = 0

    def run(self, text, fmt):
        run = self.p.add_run(text)
        font = run.font
        for name in ("bold", "italic", "underline", "strike", "subscript", "superscript"):
            if fmt.get(name):
                setattr(font, name, True)
        # الحروف العربية لها خاناتها في Word: غامق ومائل وحجم خاصة بها
        font.cs_bold, font.cs_italic = fmt.get("bold") or None, fmt.get("italic") or None
        if fmt.get("color"):
            font.color.rgb = RGBColor.from_string(fmt["color"])
        if fmt.get("size"):
            font.size = Pt(fmt["size"])
            run._r.rPr.find(qn("w:sz")).addnext(_element("szCs", val=run._r.rPr.find(qn("w:sz")).get(qn("w:val"))))
        if fmt.get("fill"):
            run._r.get_or_add_rPr().insert_element_before(
                _element("shd", val="clear", color="auto", fill=fmt["fill"]),
                "w:fitText", "w:vertAlign", "w:rtl", "w:cs", "w:em", "w:lang", "w:eastAsianLayout", "w:specVanish", "w:oMath")
        if not re.search(r"[A-Za-z0-9]", text) or ARABIC.search(text):
            font.rtl = True
        if fmt.get("link"):
            link = _element("hyperlink")
            link.set(qn("r:id"), self.p.part.relate_to(fmt["link"], RELATIONSHIP_TYPE.HYPERLINK, is_external=True))
            run._r.addprevious(link)
            link.append(run._r)

    # ---- الصور والجداول والقوائم ----
    def image(self, node, box, para):
        src = node.get("src") or ""
        try:
            if src.startswith("data:"):
                data = base64.b64decode(src.split(",", 1)[1])
            else:
                with urllib.request.urlopen(src, timeout=5) as res:
                    data = res.read(10 * 1024 * 1024)
            img = Image.open(io.BytesIO(data))
            if img.format not in ("PNG", "JPEG", "GIF", "BMP", "TIFF"):  # مثل webp: لا يقرؤها Word
                out = io.BytesIO()
                img.convert("RGBA").save(out, "PNG")
                data = out.getvalue()
        except Exception:
            self.write("[صورة]", box, {}, para)
            return
        if self.p is None:
            self.paragraph(box, para)
        self.breaks()
        asked = re.match(r"(\d+)(px)?$", _css(node).get("width") or node.get("width") or "")
        room = getattr(box, "width", None) or self.page
        self.p.add_run().add_picture(io.BytesIO(data), width=Emu(min((int(asked.group(1)) if asked else img.width) * PX, room)))

    def table(self, node, box, fmt):
        rows = [tr for tr in node.find_all("tr") if tr.find_parent("table") is node]
        taken, cells = set(), []
        for r, tr in enumerate(rows):
            c = 0
            for td in tr.find_all(["td", "th"], recursive=False):
                while (r, c) in taken:
                    c += 1
                span = [int(td.get(k)) if (td.get(k) or "").isdigit() and 0 < int(td.get(k)) < 100 else 1 for k in ("rowspan", "colspan")]
                height, width = min(span[0], len(rows) - r), span[1]
                taken.update((r + i, c + j) for i in range(height) for j in range(width))
                cells.append((td, r, c, height, width))
                c += width
        if not cells:
            return
        cols = max(c for _, c in taken) + 1
        table = box.add_table(len(rows), cols)
        table.style = self.doc.styles["Table Grid"]
        table._tbl.tblPr.find(qn("w:tblStyle")).addnext(_element("bidiVisual"))
        for td, r, c, height, width in cells:
            cell = table.cell(r, c)
            if height > 1 or width > 1:
                cell = cell.merge(table.cell(r + height - 1, c + width - 1))
            css = _css(td)
            fill = _color(css.get("background-color") or css.get("background")) or ("F3F4F6" if td.name == "th" else None)
            if fill:
                cell._tc.get_or_add_tcPr().append(_element("shd", val="clear", color="auto", fill=fill))
            self.p = cell.paragraphs[0]
            para = {"align": css.get("text-align") or td.get("align")}
            self.paragraph(cell, para)
            self.walk(td, cell, _text_format(td, {k: v for k, v in css.items() if not k.startswith("background")}, fmt), para)
            for p in cell.paragraphs:
                p.paragraph_format.space_after = Pt(0)
        self.p = None
        if box is self.doc:  # جدولان متتاليان بلا فقرة بينهما يصيران جدولًا واحدًا في Word
            box.add_paragraph().paragraph_format.space_after = Pt(0)

    def list_items(self, node, box, fmt, para):
        depth = para.get("depth", 0) + 1
        level = f" {depth}" if depth > 1 else ""
        style = ("List Number" if node.name == "ol" else "List Bullet") + (level if depth <= 3 else " 3")
        item = {**para, "depth": depth, "style": style, "num": None, "indent": None}
        if node.name == "ol":  # كل قائمة مرقّمة تبدأ من 1
            numbering = self.doc.part.numbering_part.element
            old = self.doc.styles[style].element.pPr.numPr.numId.val
            num = numbering.add_num(numbering.num_having_numId(old).abstractNumId.val)
            num.add_lvlOverride(ilvl=0).add_startOverride(1)
            item["num"] = num.numId
        for child in node.children:
            if getattr(child, "name", None) == "li":
                # قائمة المهام: مربعها ☐ مكان النقطة
                self.block(child, box, fmt, {**para, "depth": depth} if "chk" in (child.get("class") or []) else item)
            elif getattr(child, "name", None) in ("ul", "ol"):
                self.list_items(child, box, fmt, item)
            elif not isinstance(child, NavigableString):
                self.block(child, box, fmt, para)
        self.p = None

    def block(self, node, box, fmt, para):
        css = _css(node)
        para = {**para, "align": css.get("text-align") or node.get("align") or para.get("align"), "dir": node.get("dir") or para.get("dir")}
        if node.name == "blockquote":  # زر «زيادة المسافة» في المحرر يضع النص داخل blockquote
            para["indent"] = (para.get("indent") or 0) + 1
        inner = _text_format(node, css, fmt)
        if node.name != "div" and node.name != "blockquote":
            self.paragraph(box, para, f"Heading {node.name[1]}" if node.name in HEADINGS else None)
        elif self.p is not None and (self.p.runs or self.p._p.findall(qn("w:hyperlink"))):
            self.p = None
        self.walk(node, box, inner, para)
        if node.name == "div" and self.p is None and not node.get_text(strip=True) and node.find("br"):
            self.paragraph(box, para)  # سطر فارغ
        self.p = None

    def walk(self, node, box, fmt, para):
        for child in node.children:
            name = getattr(child, "name", None)
            if name is None:
                if type(child) is NavigableString:
                    self.write(re.sub(r"[ \t\r\n]+", " ", child), box, fmt, para)
            elif name == "br":
                if self.p is None and node.name not in BLOCKS:
                    self.paragraph(box, para)
                self.pending += 1
            elif name == "img":
                self.image(child, box, para)
            elif name == "hr":
                self.p = None
                line = _element("pBdr")
                line.append(_element("bottom", val="single", sz=6, space=1, color="9CA3AF"))
                self.paragraph(box, {})._p.pPr.insert_element_before(line, *AFTER_BORDER)
                self.p = None
            elif name == "table":
                self.table(child, box, fmt)
            elif name in ("ul", "ol"):
                self.list_items(child, box, fmt, para)
            elif name in BLOCKS:
                self.block(child, box, fmt, para)
            else:
                self.walk(child, box, _text_format(child, _css(child), fmt), para)


def html_to_word(html: str, title: str) -> bytes:
    writer = _Writer()
    for level, size in enumerate(HEADINGS.values(), 1):
        style = writer.doc.styles[f"Heading {level}"]
        rpr = style.element.get_or_add_rPr()
        for el in list(rpr):
            rpr.remove(el)
        style.font.name = FONT
        rpr.rFonts.set(qn("w:cs"), FONT)
        style.font.size = Pt(size)
    writer.walk(BeautifulSoup(html or "", "html.parser"), writer.doc, {}, {})
    writer.doc.core_properties.title = title[:250]
    writer.doc.core_properties.author = ""
    out = io.BytesIO()
    writer.doc.save(out)
    return out.getvalue()
