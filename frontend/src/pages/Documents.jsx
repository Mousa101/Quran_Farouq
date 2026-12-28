import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { toast } from 'sonner';
import {
  FileText, Upload, Plus, Trash2, ArrowRight, Save, Download, Bold, Italic, Underline, Strikethrough,
  List, ListOrdered, AlignRight, AlignCenter, AlignLeft, AlignJustify, Undo2, Redo2, Highlighter,
  Heading1, Heading2, Pilcrow, Loader2, RemoveFormatting, Table2, ListChecks, IndentIncrease, IndentDecrease,
  Minus, ImagePlus, Link2, Rows3, Columns3, X, Search,
} from 'lucide-react';
import DocumentsPhone from '../components/mobile/DocumentsPhone';
import { DOC_CSS, FONT_SIZES, HIGHLIGHT, TEXT_COLORS, useDocEditor } from '../hooks/useDocEditor';
import { useIsPhone } from '../hooks/useIsPhone';
import { formatDate as fmtDate } from '../lib/utils';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// اختيار حجم الجدول بالمرور على شبكة (مثل Word)
const TablePicker = ({ onPick, isDark }) => {
  const [hover, setHover] = useState([0, 0]);
  return (
    <div className={`absolute z-20 top-full mt-1 right-0 w-max p-2 rounded-lg shadow-xl border ${isDark ? 'bg-slate-800 border-white/10' : 'bg-white border-slate-200'}`}>
      <div className="grid grid-cols-8 gap-0.5" onMouseLeave={() => setHover([0, 0])}>
        {Array.from({ length: 64 }).map((_, i) => {
          const r = Math.floor(i / 8) + 1;
          const c = (i % 8) + 1;
          const on = r <= hover[0] && c <= hover[1];
          return (
            <button key={i} type="button" aria-label={`${r} × ${c}`}
              onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setHover([r, c])} onClick={() => onPick(r, c)}
              className={`w-4 h-4 border ${on ? 'bg-emerald-500 border-emerald-600' : (isDark ? 'border-white/20' : 'border-slate-300')}`} />
          );
        })}
      </div>
      <p className={`text-xs text-center mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
        {hover[0] ? `${hover[0]} صف × ${hover[1]} عمود` : 'اختر حجم الجدول'}
      </p>
    </div>
  );
};

const formatSize = (b) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} م.ب` : `${Math.max(1, Math.round(b / 1024))} ك.ب`);

// قسم المستندات: رفع ملفات Word وعرضها وتعديلها داخل الموقع بلا تنزيل
const DocumentsDesktop = () => {
  const { isDark } = useTheme();
  const [docs, setDocs] = useState([]);
  const [search, setSearch] = useState('');
  const [contentHits, setContentHits] = useState(null); // نتائج البحث داخل نص المستندات من الخادم
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const q = search.trim();
    if (!q) { setContentHits(null); return undefined; }
    const t = setTimeout(() => {
      axios.get(`${API}/documents`, { params: { q } })
        .then((r) => setContentHits(new Set((r.data || []).map((d) => d.id))))
        .catch(() => setContentHits(null));
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const [uploading, setUploading] = useState(false);
  const [openDoc, setOpenDoc] = useState(null); // {id, title, ...}
  const [title, setTitle] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const imageRef = useRef(null);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const { ref: editorRef, attach, at: { inTable }, fill, exec, undo, addRow, addColumn, deleteRow, deleteColumn, insertChecklist, toggleCheck, onKeyDown, onInput, ...editor } = useDocEditor(() => setDirty(true));

  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const strong = isDark ? 'text-white' : 'text-slate-900';
  const cardCls = isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200';
  const input = isDark ? 'bg-slate-800 border-white/10 text-white' : '';

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/documents`);
      setDocs(res.data || []);
    } catch (e) { toast.error('فشل في تحميل المستندات'); } finally { setLoading(false); }
  };

  useEffect(() => { fetchDocs(); }, []);

  // تنبيه قبل مغادرة الصفحة مع تعديلات غير محفوظة
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    // روابط التطبيق الداخلية (القائمة الجانبية وغيرها) لا تمر بـ beforeunload، فنسأل قبل الانتقال
    const guardLinks = (e) => {
      if (!dirty) return;
      const a = e.target.closest?.('a[href]');
      if (a && !editorRef.current?.contains(a) && !window.confirm('هناك تعديلات غير محفوظة في المستند. الخروج بدون حفظ؟')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('click', guardLinks, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guardLinks, true);
    };
  }, [dirty]);

  const openDocument = async (id) => {
    try {
      const res = await axios.get(`${API}/documents/${id}`);
      setOpenDoc(res.data);
      setTitle(res.data.title);
      setDirty(false);
    } catch (e) { toast.error(e.response?.data?.detail || 'فشل في فتح المستند'); }
  };

  // المحتوى يُكتب في المحرر مرة واحدة عند الفتح (المحرر غير متحكَّم به حتى لا يقفز المؤشر)
  useEffect(() => {
    if (openDoc && editorRef.current) fill(openDoc.html);
  }, [openDoc?.id]);

  const upload = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.docx')) { toast.error('اختر ملف Word بصيغة .docx'); return; }
    const form = new FormData();
    form.append('file', file);
    setUploading(true);
    try {
      const res = await axios.post(`${API}/documents`, form);
      toast.success('تم رفع المستند');
      fetchDocs();
      openDocument(res.data.id);
    } catch (e) { toast.error(e.response?.data?.detail || 'فشل في رفع الملف'); } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const createBlank = async () => {
    try {
      const res = await axios.post(`${API}/documents/blank`, { title: 'مستند جديد' });
      fetchDocs();
      openDocument(res.data.id);
    } catch (e) { toast.error('فشل في إنشاء المستند'); }
  };

  // force: يُحفظ ولو عُدّل المستند من جهاز آخر بعد فتحه هنا
  const save = async (force) => {
    if (!openDoc) return;
    if (!title.trim()) { toast.error('أدخل عنوان المستند'); return; }
    setSaving(true);
    try {
      const res = await axios.put(`${API}/documents/${openDoc.id}`, { title, html: editor.html(), base: force === true ? null : openDoc.updated_at });
      setOpenDoc((d) => (d?.id === res.data.id ? { ...d, updated_at: res.data.updated_at } : d));
      setDirty(false);
      toast.success('تم حفظ المستند');
    } catch (e) {
      if (e.response?.status === 409) { if (window.confirm(`${e.response.data.detail}. حفظ نسختك مكانه؟`)) await save(true); }
      else toast.error(e.response?.data?.detail || 'فشل في الحفظ');
    } finally { setSaving(false); }
  };

  const closeDoc = () => {
    if (dirty && !window.confirm('هناك تعديلات غير محفوظة. الخروج بدون حفظ؟')) return;
    setOpenDoc(null);
    setDirty(false);
    fetchDocs();
  };

  const remove = async (d) => {
    if (!window.confirm(`حذف المستند «${d.title}» نهائيًا؟`)) return;
    try {
      await axios.delete(`${API}/documents/${d.id}`);
      toast.success('تم حذف المستند');
      if (openDoc?.id === d.id) { setOpenDoc(null); setDirty(false); }
      fetchDocs();
    } catch (e) { toast.error('فشل في الحذف'); }
  };

  const exportWord = async () => {
    if (dirty) await save();
    try {
      const res = await axios.get(`${API}/documents/${openDoc.id}/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title || 'مستند'}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error('فشل في التصدير'); }
  };

  const insertTable = (rows, cols) => { setShowTablePicker(false); editor.insertTable(rows, cols); };
  const deleteTable = () => { if (window.confirm('حذف الجدول كاملًا؟')) editor.deleteTable(); };

  const insertImage = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('اختر صورة'); return; }
    if (file.size > 3 * 1024 * 1024) { toast.error('حجم الصورة أكبر من 3 ميغابايت'); return; }
    const reader = new FileReader();
    reader.onload = () => editor.insertImage(reader.result);
    reader.readAsDataURL(file);
    if (imageRef.current) imageRef.current.value = '';
  };

  const insertLink = () => {
    const url = window.prompt('رابط الصفحة (يبدأ بـ https://)');
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) { toast.error('الرابط يجب أن يبدأ بـ http:// أو https://'); return; }
    editor.insertLink(url);
  };

  const tool = (Icon, label, onClick, active) => (
    <button key={label} type="button" title={label} aria-label={label}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`p-1.5 rounded transition ${active ? 'bg-emerald-600 text-white' : (isDark ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-200')}`}>
      <Icon className="w-4 h-4" />
    </button>
  );
  const sep = (k) => <span key={k} className={`mx-1 h-5 w-px ${isDark ? 'bg-white/10' : 'bg-slate-300'}`} />;

  if (openDoc) {
    return (
      <div className="space-y-4 animate-fadeIn">
        <style>{DOC_CSS}</style>
        <Card className={cardCls}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="ghost" size="sm" onClick={closeDoc} className={muted}><ArrowRight className="w-4 h-4 ml-1" />كل المستندات</Button>
              <Input value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} className={`flex-1 min-w-[200px] font-bold ${input}`} />
              <span className={`text-xs ${dirty ? 'text-amber-500' : muted}`}>{dirty ? 'تعديلات غير محفوظة' : 'محفوظ'}</span>
              <Button onClick={save} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
                {saving ? <Loader2 className="w-4 h-4 ml-1 animate-spin" /> : <Save className="w-4 h-4 ml-1" />}حفظ
              </Button>
              <Button variant="outline" onClick={exportWord} className={isDark ? 'border-white/10' : ''} title="تنزيل نسخة Word (اختياري)">
                <Download className="w-4 h-4 ml-1" />Word
              </Button>
            </div>

            <div className={`sticky top-0 z-10 flex flex-wrap items-center gap-0.5 p-1.5 rounded-lg border ${isDark ? 'bg-slate-800 border-white/10' : 'bg-slate-50 border-slate-200'}`}>
              {tool(Undo2, 'تراجع', undo)}
              {tool(Redo2, 'إعادة', () => exec('redo'))}
              {sep('s1')}
              {tool(Heading1, 'عنوان رئيسي', () => exec('formatBlock', 'H1'))}
              {tool(Heading2, 'عنوان فرعي', () => exec('formatBlock', 'H2'))}
              {tool(Pilcrow, 'نص عادي', () => exec('formatBlock', 'P'))}
              {sep('s2')}
              {tool(Bold, 'غامق (Ctrl+B)', () => exec('bold'))}
              {tool(Italic, 'مائل (Ctrl+I)', () => exec('italic'))}
              {tool(Underline, 'تسطير (Ctrl+U)', () => exec('underline'))}
              {tool(Strikethrough, 'يتوسطه خط', () => exec('strikeThrough'))}
              {tool(Highlighter, 'تظليل', () => exec('hiliteColor', HIGHLIGHT))}
              {tool(RemoveFormatting, 'إزالة التنسيق', () => exec('removeFormat'))}
              {sep('s3')}
              <span className={`text-xs px-1 ${muted}`}>اللون</span>
              {TEXT_COLORS.map(([c]) => (
                <button key={c} type="button" title="لون النص" aria-label={`لون ${c}`}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => exec('foreColor', c)}
                  className="w-5 h-5 rounded-full border border-white/40" style={{ background: c }} />
              ))}
              {sep('s4')}
              {tool(List, 'قائمة نقطية', () => exec('insertUnorderedList'))}
              {tool(ListOrdered, 'قائمة مرقّمة', () => exec('insertOrderedList'))}
              {sep('s5')}
              {tool(AlignRight, 'محاذاة لليمين', () => exec('justifyRight'))}
              {tool(AlignCenter, 'توسيط', () => exec('justifyCenter'))}
              {tool(AlignLeft, 'محاذاة لليسار', () => exec('justifyLeft'))}
              {tool(AlignJustify, 'ضبط', () => exec('justifyFull'))}
              {sep('s6')}
              <select title="حجم الخط" aria-label="حجم الخط" defaultValue=""
                onChange={(e) => { exec('fontSize', e.target.value); e.target.value = ''; }}
                className={`text-xs rounded border px-1 py-1 ${isDark ? 'bg-slate-700 border-white/10 text-slate-200' : 'bg-white border-slate-300'}`}>
                <option value="" disabled>حجم الخط</option>
                {FONT_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              {tool(IndentIncrease, 'زيادة المسافة البادئة (Tab)', () => exec('indent'))}
              {tool(IndentDecrease, 'إنقاص المسافة البادئة (Shift+Tab)', () => exec('outdent'))}
              {sep('s7')}
              {tool(ListChecks, 'قائمة مهام (☐ تُعلَّم بالنقر)', insertChecklist)}
              <span className="relative">
                {tool(Table2, 'إدراج جدول', () => setShowTablePicker((v) => !v), showTablePicker)}
                {showTablePicker && <TablePicker isDark={isDark} onPick={insertTable} />}
              </span>
              {tool(Minus, 'خط فاصل', () => exec('insertHorizontalRule'))}
              {tool(ImagePlus, 'إدراج صورة', () => imageRef.current?.click())}
              {tool(Link2, 'إدراج رابط', insertLink)}
              <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={(e) => insertImage(e.target.files?.[0])} />
            </div>

            {inTable && (
              <div className={`flex flex-wrap items-center gap-1 p-1.5 rounded-lg border text-xs ${isDark ? 'bg-emerald-900/30 border-emerald-500/30 text-slate-200' : 'bg-emerald-50 border-emerald-200 text-slate-700'}`}>
                <span className="font-bold px-1 flex items-center gap-1"><Table2 className="w-4 h-4" />الجدول:</span>
                {[
                  [Rows3, 'صف فوق', () => addRow(false)],
                  [Rows3, 'صف تحت', () => addRow(true)],
                  [Columns3, 'عمود قبل', () => addColumn(false)],
                  [Columns3, 'عمود بعد', () => addColumn(true)],
                ].map(([Icon, label, fn]) => (
                  <button key={label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={fn}
                    className={`flex items-center gap-1 px-2 py-1 rounded ${isDark ? 'hover:bg-white/10' : 'hover:bg-white'}`}>
                    <Icon className="w-3.5 h-3.5" />{label}
                  </button>
                ))}
                <span className={`mx-1 h-4 w-px ${isDark ? 'bg-white/10' : 'bg-slate-300'}`} />
                {[['حذف الصف', deleteRow], ['حذف العمود', deleteColumn], ['حذف الجدول', deleteTable]].map(([label, fn]) => (
                  <button key={label} type="button" onMouseDown={(e) => e.preventDefault()} onClick={fn}
                    className="flex items-center gap-1 px-2 py-1 rounded text-red-500 hover:bg-red-500/10">
                    <X className="w-3.5 h-3.5" />{label}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* الصفحة: خلفية بيضاء كورقة Word في الوضعين */}
        <div className={`rounded-xl p-3 md:p-8 ${isDark ? 'bg-slate-800/40' : 'bg-slate-100'}`}>
          <div
            ref={attach}
            dir="rtl"
            contentEditable
            suppressContentEditableWarning
            onInput={onInput}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
              onKeyDown(e);
            }}
            onClick={(e) => toggleCheck(e.target, e.clientX)}
            className="doc-page mx-auto bg-white shadow-lg rounded-sm max-w-[816px] min-h-[1000px] p-6 md:p-16"
          />
        </div>
        <p className={`text-xs text-center ${muted}`}>Ctrl+S للحفظ — Tab للانتقال بين خلايا الجدول (وفي آخر خلية يُضاف صف) — انقر المربع ☐ لتعليم المهمة.</p>
      </div>
    );
  }

  // البحث: العنوان واسم الملف محليًا + نص المستند من الخادم
  const sq = search.trim().toLowerCase();
  const shownDocs = !sq ? docs : docs.filter((d) =>
    (d.title || '').toLowerCase().includes(sq) || (d.filename || '').toLowerCase().includes(sq) || contentHits?.has(d.id));

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className={`p-6 rounded-xl ${isDark ? 'glass-card border border-white/10' : 'bg-white border border-slate-200 shadow-sm'}`}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center"><FileText className="w-6 h-6 text-emerald-400" /></div>
            <div>
              <h1 className={`text-xl md:text-2xl font-bold ${strong}`}>المستندات</h1>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>ارفع ملفات Word واعرضها وعدّلها داخل الموقع بدون تنزيل</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
            <Button onClick={() => fileRef.current?.click()} disabled={uploading} className="bg-emerald-600 hover:bg-emerald-700">
              {uploading ? <Loader2 className="w-4 h-4 ml-1 animate-spin" /> : <Upload className="w-4 h-4 ml-1" />}رفع ملف Word
            </Button>
            <Button variant="outline" onClick={createBlank} className={isDark ? 'border-white/10' : ''}><Plus className="w-4 h-4 ml-1" />مستند فارغ</Button>
          </div>
        </div>
      </div>

      <Card className={cardCls}>
        <CardHeader className="pb-2 flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className={`text-base ${strong}`}>كل المستندات ({shownDocs.length}{search.trim() ? ` من ${docs.length}` : ''})</CardTitle>
          <div className="relative w-full sm:w-72">
            <Search className={`w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 ${muted}`} />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث في العنوان أو داخل المستند..." className="pr-8" data-testid="documents-search" />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-emerald-500" /></div>
          ) : docs.length === 0 ? (
            <p className={`text-center py-8 ${muted}`}>لا توجد مستندات بعد — ارفع ملف Word للبدء</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {shownDocs.length === 0 && <p className={`col-span-full text-center py-6 ${muted}`}>لا توجد نتائج لـ «{search}»</p>}
              {shownDocs.map((d) => (
                <div key={d.id} className={`p-4 rounded-lg flex items-start gap-3 transition hover:ring-1 hover:ring-emerald-500/50 ${isDark ? 'bg-slate-800/50' : 'bg-slate-50'}`}>
                  <button type="button" onClick={() => openDocument(d.id)} className="flex-1 min-w-0 text-right flex items-start gap-3">
                    <FileText className="w-8 h-8 text-blue-500 shrink-0" />
                    <div className="min-w-0">
                      <p className={`font-bold truncate ${strong}`}>{d.title}</p>
                      <p className={`text-xs ${muted}`}>آخر تعديل: {fmtDate(d.updated_at?.slice(0, 10))}</p>
                      {d.filename && <p className={`text-xs truncate ${muted}`}>{d.filename} — {formatSize(d.size)}</p>}
                    </div>
                  </button>
                  <Button size="sm" variant="ghost" onClick={() => remove(d)} className="text-red-400 hover:bg-red-500/10"><Trash2 className="w-4 h-4" /></Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const Documents = () => (useIsPhone() ? <DocumentsPhone /> : <DocumentsDesktop />);

export default Documents;
