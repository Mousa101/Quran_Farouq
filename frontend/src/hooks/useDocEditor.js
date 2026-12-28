import { useCallback, useEffect, useRef, useState } from 'react';

// أدوات تعديل المستندات، واحدة للموقع والتطبيق: التنسيق والجداول وقوائم المهام على عنصر contentEditable.
// المحرر غير متحكَّم به (React لا يكتب محتواه) حتى لا يقفز المؤشر.

export const TEXT_COLORS = [['#000000', 'أسود'], ['#dc2626', 'أحمر'], ['#2563eb', 'أزرق'], ['#059669', 'أخضر'], ['#d97706', 'برتقالي'], ['#7c3aed', 'بنفسجي']];
export const FONT_SIZES = [['1', 'صغير جدًا'], ['2', 'صغير'], ['3', 'عادي'], ['4', 'متوسط'], ['5', 'كبير'], ['6', 'كبير جدًا']];
export const HIGHLIGHT = '#fde047';
const BOX = '☐';
const CHECKED = '☑';

// تنسيقات محتوى المستند (Tailwind يلغي تنسيق العناوين والقوائم افتراضيًا). أحجام الخط نفسها في word_export.py
export const DOC_CSS = `
.doc-page { font-family: 'Arial', 'Tahoma', sans-serif; font-size: 15px; line-height: 1.8; color: #111827; }
.doc-page:focus { outline: none; }
.doc-page h1 { font-size: 1.8em; font-weight: 700; margin: .6em 0 .3em; }
.doc-page h2 { font-size: 1.4em; font-weight: 700; margin: .6em 0 .3em; }
.doc-page h3 { font-size: 1.2em; font-weight: 700; margin: .5em 0 .25em; }
.doc-page p { margin: 0 0 .5em; min-height: 1em; }
.doc-page ul { list-style: disc; padding-inline-start: 1.6em; margin: .3em 0 .6em; }
.doc-page ol { list-style: decimal; padding-inline-start: 1.6em; margin: .3em 0 .6em; }
.doc-page table { border-collapse: collapse; margin: .6em 0; width: 100%; }
.doc-page td, .doc-page th { border: 1px solid #9ca3af; padding: 4px 8px; vertical-align: top; }
.doc-page img { max-width: 100%; height: auto; }
.doc-page a { color: #2563eb; text-decoration: underline; }
.doc-page blockquote { border-inline-start: 3px solid #d1d5db; padding-inline-start: .8em; color: #4b5563; }
.doc-page hr { border: 0; border-top: 1px solid #9ca3af; margin: 1em 0; }
.doc-page td:focus-within, .doc-page th:focus-within { outline: 2px solid #10b981; outline-offset: -2px; }
.doc-page th { background: #f3f4f6; font-weight: 700; }
.doc-page li.chk { cursor: pointer; }
.doc-page font[size="1"] { font-size: 10px; } .doc-page font[size="2"] { font-size: 13px; }
.doc-page font[size="3"] { font-size: 15px; } .doc-page font[size="4"] { font-size: 18px; }
.doc-page font[size="5"] { font-size: 24px; } .doc-page font[size="6"] { font-size: 32px; }
`;

const command = (name, value = null) => {
  document.execCommand('styleWithCSS', false, name === 'hiliteColor' || name === 'foreColor');
  document.execCommand(name, false, value);
};
const active = (name) => document.queryCommandState(name);
const caretAt = (range) => { const s = window.getSelection(); s.removeAllRanges(); s.addRange(range); };
const isBox = (li) => li?.firstChild?.nodeType === 3 && [BOX, CHECKED].includes(li.firstChild.data[0]);
const holds = (node, selector) => node.nodeType === 1 && (node.matches(selector) || !!node.querySelector(selector));
const isEmpty = (node) => !node.textContent.trim() && !holds(node, 'img,hr,table');
const newLine = () => { const p = document.createElement('p'); p.innerHTML = '<br>'; return p; };
const checkItem = (content = []) => { const li = document.createElement('li'); li.className = 'chk'; li.append(`${BOX}\u00a0`, ...content); return li; };
// المتصفح يضع القائمة وكل ما يُكتب بعدها داخل فقرة واحدة، فالفقرة التي فيها كتل ليست سطرًا بل غلاف
const BLOCKS = 'p,ul,ol,table,h1,h2,h3,h4,blockquote,div,hr';
const isWrap = (n) => n.nodeType === 1 && n.matches('p,ul,ol,blockquote,div') && !!n.querySelector(`${BLOCKS},li`);
const linesOf = (block) => (isWrap(block) ? [...block.childNodes].flatMap(linesOf) : [block]);
const unitsOf = (n) => (isWrap(n) && !n.matches('ul,ol') ? [...n.childNodes].flatMap(unitsOf) : [n]);
const unwrap = (p) => {
  const out = [];
  let line = null; // كلام مباشر داخل الغلاف: يصير فقرة
  [...p.childNodes].forEach((n) => {
    if (n.nodeType === 1 && n.matches(BLOCKS)) { line = null; out.push(n); return; }
    if (!line && isEmpty(n)) return;
    if (!line) { line = p.cloneNode(false); out.push(line); }
    line.append(n);
  });
  p.replaceWith(...out);
};
const emptyCell = (isHead) => { const c = document.createElement(isHead ? 'th' : 'td'); c.innerHTML = isHead ? 'عنوان' : '<br>'; return c; };

// onChange يُستدعى بعد كل تعديل. يرجع at: ما عند المؤشر الآن { inTable, bold, ... } لإضاءة أزرار التنسيق
export const useDocEditor = (onChange) => {
  const ref = useRef(null);
  const range = useRef(null);     // آخر موضع للمؤشر داخل المستند؛ يُستعاد بعد الكتابة في حقل آخر
  const undos = useRef([]);       // تعديلات الجداول: لا يعرفها تراجع المتصفح
  const change = useRef(onChange);
  change.current = onChange;
  const [at, setAt] = useState({});

  const closest = (selector) => {
    const node = range.current?.startContainer;
    if (!node || !ref.current?.contains(node)) return null;
    const found = (node.nodeType === 1 ? node : node.parentElement).closest(selector);
    return found && ref.current.contains(found) ? found : null;
  };

  const look = () => {
    const block = closest('h1,h2,h3,h4,p,div,li,blockquote')?.tagName || '';
    const next = {
      inTable: !!closest('td,th'), block: ['H1', 'H2'].includes(block) ? block : 'P', size: document.queryCommandValue('fontSize') || '3',
      marked: /rgb\(253, 224, 71\)/.test(document.queryCommandValue('backColor')),
      ...Object.fromEntries(['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyCenter', 'justifyLeft', 'justifyFull'].map((c) => [c, active(c)])),
    };
    setAt((now) => (Object.keys(next).every((k) => now[k] === next[k]) ? now : next));
  };
  const changed = () => { change.current(); look(); };

  const remember = () => {
    const s = window.getSelection();
    if (!s?.rangeCount || !ref.current?.isContentEditable || !ref.current.contains(s.getRangeAt(0).startContainer)) return false;
    range.current = s.getRangeAt(0).cloneRange();
    return true;
  };
  const restore = () => {
    ref.current?.focus({ preventScroll: true });
    // نسخة منه: المتصفح يغيّر النطاق الذي يُعطى له مع كل تعديل
    if (range.current && ref.current?.contains(range.current.startContainer)) caretAt(range.current.cloneRange());
  };
  // where: start | end | all
  const placeCaret = (el, where = 'start') => {
    const r = document.createRange();
    r.selectNodeContents(el);
    if (where !== 'all') r.collapse(where === 'start');
    range.current = r.cloneRange();
    caretAt(r);
  };

  useEffect(() => {
    const onSelection = () => { if (remember()) look(); };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, []);

  // يُكتب المحتوى مرة واحدة عند الفتح
  const fill = (html) => {
    ref.current.innerHTML = !html || html === '<p></p>' ? '<p><br></p>' : html;
    range.current = null;
    undos.current = [];
    document.execCommand('defaultParagraphSeparator', false, 'p');
  };

  // ما يُحفظ: بلا أغلفة، لأنها تصير عند القراءة أسطرًا فارغة
  const html = (paper = ref.current) => {
    const copy = paper.cloneNode(true);
    copy.querySelectorAll('p').forEach((p) => { if (isWrap(p)) unwrap(p); });
    return copy.innerHTML;
  };

  const exec = (name, value) => { restore(); command(name, value); remember(); undos.current = []; changed(); };

  // تعديل مباشر على العناصر (الجداول وقائمة المهام)، ومعه ما يلزم للتراجع عنه
  const edit = (action) => {
    const watch = new MutationObserver(() => {});
    watch.observe(ref.current, { childList: true, subtree: true });
    action();
    undos.current.push(watch.takeRecords());
    watch.disconnect();
    changed();
  };
  const undo = () => {
    const steps = undos.current.pop();
    if (!steps) { exec('undo'); return; }
    steps.reverse().forEach((m) => {
      m.addedNodes.forEach((n) => n.remove());
      m.removedNodes.forEach((n) => m.target.insertBefore(n, m.nextSibling));
    });
    changed();
  };

  // الأسطر والقوائم التي يمر بها التحديد (أو التي فيها المؤشر)، داخل الخلية نفسها إن كان في جدول
  const blocksHere = () => {
    const root = closest('td,th') || ref.current;
    if (!root.firstChild) root.append(newLine());
    const units = [...root.childNodes].flatMap(unitsOf);
    const r = range.current && root.contains(range.current.startContainer) ? range.current : null;
    const here = r ? units.filter((u) => r.intersectsNode(u)) : [];
    // تحديد السطر كاملًا ينتهي عند أول السطر التالي، وهو غير مقصود
    const last = here[here.length - 1];
    if (here.length > 1 && last.contains(r.endContainer)) {
      const inLast = document.createRange();
      inLast.setStart(last, 0);
      inLast.setEnd(r.endContainer, r.endOffset);
      if (!inLast.toString() && !isEmpty(last)) here.pop();
    }
    if (here.length) return here;
    return [(r && units.find((u) => r.comparePoint(u, 0) >= 0)) || units[units.length - 1]];
  };
  const insertTable = (rows, cols) => {
    restore();
    const table = document.createElement('table');
    const body = `<tr>${'<td><br></td>'.repeat(cols)}</tr>`.repeat(Math.max(rows - 1, 1));
    table.innerHTML = `<thead><tr>${Array.from({ length: cols }, (_, i) => `<th>عنوان ${i + 1}</th>`).join('')}</tr></thead><tbody>${body}</tbody>`;
    edit(() => {
      const here = blocksHere().pop();
      here.after(table);
      if (isEmpty(here)) here.remove();
      if (!table.nextElementSibling) table.after(newLine());
      placeCaret(table.querySelector('th'), 'all');
    });
  };
  const addRow = (below) => {
    const tr = closest('tr');
    if (!tr) return;
    edit(() => {
      const row = document.createElement('tr');
      [...tr.children].forEach(() => row.appendChild(emptyCell(false)));
      if (tr.parentElement.tagName === 'THEAD') {
        const table = tr.closest('table');
        const body = table.querySelector('tbody') || table.appendChild(document.createElement('tbody'));
        body.insertBefore(row, body.firstChild);
      } else tr.parentElement.insertBefore(row, below ? tr.nextSibling : tr);
      placeCaret(row.firstChild);
    });
  };
  const addColumn = (after) => {
    const cell = closest('td,th');
    if (!cell) return;
    const i = [...cell.parentElement.children].indexOf(cell) + (after ? 1 : 0);
    edit(() => cell.closest('table').querySelectorAll('tr').forEach((tr) => tr.insertBefore(emptyCell(tr.parentElement.tagName === 'THEAD'), tr.children[i] || null)));
  };
  // بعد الحذف ينتقل المؤشر إلى أقرب خلية باقية، أو يُحذف الجدول إن فرغ
  const removeCells = (table, cells, near) => edit(() => {
    cells.forEach((c) => c.remove());
    if (!table.querySelector('td,th')) {
      const next = newLine();
      table.replaceWith(next);
      placeCaret(next);
    } else placeCaret(near && table.contains(near) ? near : table.querySelector('td,th'));
  });
  const deleteRow = () => {
    const tr = closest('tr');
    if (!tr) return;
    const rows = [...tr.closest('table').querySelectorAll('tr')];
    const i = rows.indexOf(tr);
    removeCells(tr.closest('table'), [tr], (rows[i + 1] || rows[i - 1])?.firstElementChild);
  };
  const deleteColumn = () => {
    const cell = closest('td,th');
    if (!cell) return;
    const table = cell.closest('table');
    const i = [...cell.parentElement.children].indexOf(cell);
    removeCells(table, [...table.querySelectorAll('tr')].map((tr) => tr.children[i]).filter(Boolean), cell.nextElementSibling || cell.previousElementSibling);
  };
  const deleteTable = () => { const table = closest('table'); if (table) removeCells(table, [...table.children], null); };

  // قائمة مهام: عناصر تبدأ بمربع ☐ يتحول إلى ☑ بالنقر عليه. الأسطر المحددة تصير مهامّ، والسطر الفارغ مهمة تُكتب
  const insertChecklist = () => {
    restore();
    if (closest('li.chk')) return;
    edit(() => {
      const here = blocksHere();
      const blocks = here.filter((b) => !holds(b, 'table,hr')); // الجداول والخطوط الفاصلة تبقى كما هي
      const list = document.createElement('ul');
      list.setAttribute('style', 'list-style:none;padding-inline-start:0');
      const lines = blocks.flatMap(linesOf);
      const full = lines.filter((l) => !isEmpty(l)).map((l) => (isBox(l) ? l.cloneNode(true) : checkItem((l.nodeType === 1 ? [...l.childNodes] : [l]).map((n) => n.cloneNode(true)))));
      list.append(...(full.length ? full : [checkItem()]));
      here[here.length - 1].after(list);
      blocks.forEach((b) => {
        const wrap = b.parentElement;
        b.remove();
        if (!wrap.firstChild) wrap.remove();
      });
      if (!list.nextElementSibling) list.after(newLine());
      placeCaret(list.lastElementChild, 'end');
    });
  };
  // x: موضع النقر، ولا يبدّل الحالة إلا قرب المربع (أول السطر). بلا x: السطر كله
  const toggleCheck = (target, x, reach = 24) => {
    const li = target.closest?.('li');
    if (!li || !ref.current.contains(li) || !isBox(li)) return false;
    if (x !== undefined && Math.abs(x - li.getBoundingClientRect().right) >= reach) return false;
    const text = li.firstChild;
    const done = text.data[0] === BOX;
    text.data = (done ? CHECKED : BOX) + text.data.slice(1);
    li.style.textDecoration = done ? 'line-through' : '';
    li.style.color = done ? '#6b7280' : '';
    changed();
    return true;
  };

  const insertImage = (src) => exec('insertImage', src);
  // بلا نص محدد يُكتب الرابط نفسه
  const insertLink = (url) => {
    restore();
    if (window.getSelection().toString()) { exec('createLink', url); return; }
    const a = document.createElement('a');
    a.href = url;
    a.textContent = url;
    exec('insertHTML', a.outerHTML);
  };

  const onKeyDown = (e) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const cell = closest('td,th');
    if (!cell) { exec(e.shiftKey ? 'outdent' : 'indent'); return; }
    // داخل الجدول: الخلية التالية، وبعد آخر خلية صف جديد
    const cells = [...cell.closest('table').querySelectorAll('td,th')];
    const next = cells[cells.indexOf(cell) + (e.shiftKey ? -1 : 1)];
    if (next) placeCaret(next);
    else if (!e.shiftKey) addRow(true);
  };

  // سطر جديد في قائمة المهام يبدأ بمربع فارغ، وفي سطر فارغ يخرج منها.
  // beforeinput لأن لوحة مفاتيح الهاتف لا ترسل زر Enter دائمًا، وReact لا ينقله
  const onNewLine = (e) => {
    if (e.inputType !== 'insertParagraph') return;
    const li = closest('li.chk');
    if (!li) return;
    e.preventDefault();
    if (!li.textContent.replace(/[☐☑]/g, '').trim()) {
      const p = newLine();
      const list = li.parentElement;
      list.after(p);
      li.remove();
      if (!list.children.length) list.remove();
      placeCaret(p);
    } else {
      const next = checkItem();
      li.after(next);
      placeCaret(next, 'end');
    }
    changed();
  };
  const enter = useRef(onNewLine);
  enter.current = onNewLine;
  const onInput = () => { undos.current = []; changed(); };
  const attach = useCallback((el) => {
    ref.current = el;
    el?.addEventListener('beforeinput', (e) => enter.current(e));
  }, []);

  return { ref, attach, at, fill, html, exec, undo, insertTable, addRow, addColumn, deleteRow, deleteColumn, deleteTable,
    insertChecklist, toggleCheck, insertImage, insertLink, focus: restore, onKeyDown, onInput };
};
