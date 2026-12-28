import { useEffect, useRef, useState } from 'react';
import { ALargeSmall, AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Columns3, Highlighter, ImagePlus, IndentDecrease, IndentIncrease, Italic, Link2, List, ListChecks, ListOrdered, Minus, Plus, Redo2, RemoveFormatting, Rows3, Strikethrough, Table2, Trash2, Underline, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';
import { FONT_SIZES, HIGHLIGHT, TEXT_COLORS } from '../../hooks/useDocEditor';
import { readImageFile } from '../../lib/avatar';
import { BACK_EVENT } from '../../lib/nativeApp';
import { FormCard, FormRow, Stepper, TextField } from './FormParts';
import { RED } from './PhoneSheet';

const SMALL_IMAGE = 400 * 1024;
const NAMES = { format: 'تنسيق النص', insert: 'إدراج', table: 'الجدول', grid: 'إدراج جدول', link: 'إدراج رابط' };

// لا يأخذ الزر التركيز، فيبقى النص محددًا
const keepText = (e) => e.preventDefault();

const Tool = ({ icon: Icon, label, on, testId, ...props }) => (
  <button type="button" aria-label={label} aria-pressed={!!on} data-testid={`doc-${testId}`} onMouseDown={keepText} {...props}
    className={`h-11 flex-1 min-w-0 rounded-xl flex items-center justify-center ${on ? 'btn-brand' : 'text-foreground active:bg-muted'}`}><Icon className="w-5 h-5" /></button>
);

const Tile = ({ icon: Icon, text, tone = 'text-foreground', testId, ...props }) => (
  <button type="button" data-testid={`doc-${testId}`} onMouseDown={keepText} {...props}
    className={`h-[68px] rounded-xl border border-border flex flex-col items-center justify-center gap-1 text-sm font-bold active:bg-muted ${tone}`}><Icon className="w-5 h-5" />{text}</button>
);

const Format = ({ editor: { at, exec } }) => {
  const size = Math.max(0, FONT_SIZES.findIndex(([v]) => v === at.size));
  const icon = (Icon, label, command, testId, value) => <Tool key={testId} icon={Icon} label={label} on={at[command]} testId={testId} onClick={() => exec(command, value)} />;
  const line = 'flex gap-1';
  return (
    <div className="space-y-2">
      <div className={line}>
        {[['H1', 'عنوان رئيسي'], ['H2', 'عنوان فرعي'], ['P', 'نص عادي']].map(([block, text]) => (
          <button key={block} type="button" aria-pressed={at.block === block} data-testid={`doc-${block}`} onMouseDown={keepText} onClick={() => exec('formatBlock', block)}
            className={`flex-1 h-11 rounded-xl border text-sm font-bold ${at.block === block ? 'btn-brand border-transparent' : 'border-border text-foreground active:bg-muted'}`}>{text}</button>
        ))}
      </div>
      <div className={line}>
        {icon(Italic, 'مائل', 'italic', 'italic')}
        {icon(Underline, 'تسطير', 'underline', 'underline')}
        {icon(Strikethrough, 'يتوسطه خط', 'strikeThrough', 'strike')}
        <Tool icon={Highlighter} label="تظليل" on={at.marked} testId="mark" onClick={() => exec('hiliteColor', at.marked ? 'transparent' : HIGHLIGHT)} />
        {icon(ListOrdered, 'قائمة مرقّمة', 'insertOrderedList', 'ol')}
        {icon(RemoveFormatting, 'إزالة التنسيق', 'removeFormat', 'clear')}
      </div>
      <div className={line}>
        <Tool icon={AlignRight} label="محاذاة لليمين" on={!at.justifyCenter && !at.justifyLeft && !at.justifyFull} testId="right" onClick={() => exec('justifyRight')} />
        {icon(AlignCenter, 'توسيط', 'justifyCenter', 'center')}
        {icon(AlignLeft, 'محاذاة لليسار', 'justifyLeft', 'left')}
        {icon(AlignJustify, 'ضبط', 'justifyFull', 'justify')}
        {icon(IndentIncrease, 'زيادة المسافة البادئة', 'indent', 'indent')}
        {icon(IndentDecrease, 'إنقاص المسافة البادئة', 'outdent', 'outdent')}
      </div>
      <div className={line} role="group" aria-label="لون النص">
        {TEXT_COLORS.map(([color, name]) => (
          <button key={color} type="button" aria-label={name} data-testid={`doc-color-${color.slice(1)}`} onMouseDown={keepText} onClick={() => exec('foreColor', color)} className="flex-1 h-11 flex items-center justify-center">
            <span className="w-8 h-8 rounded-full border-2 border-white/60 shadow" style={{ background: color }} />
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between pr-1">
        <span className="text-sm text-muted-foreground">حجم الخط</span>
        <span className="flex items-center gap-1">
          <button type="button" aria-label="تصغير الخط" data-testid="doc-smaller" disabled={size === 0} onMouseDown={keepText} onClick={() => exec('fontSize', FONT_SIZES[size - 1][0])} className="w-11 h-11 rounded-xl border border-border text-foreground flex items-center justify-center active:bg-muted disabled:opacity-30"><Minus className="w-4 h-4" /></button>
          <b className="w-24 text-center text-foreground" data-testid="doc-size">{FONT_SIZES[size][1]}</b>
          <button type="button" aria-label="تكبير الخط" data-testid="doc-bigger" disabled={size === FONT_SIZES.length - 1} onMouseDown={keepText} onClick={() => exec('fontSize', FONT_SIZES[size + 1][0])} className="w-11 h-11 rounded-xl border border-border text-foreground flex items-center justify-center active:bg-muted disabled:opacity-30"><Plus className="w-4 h-4" /></button>
        </span>
      </div>
    </div>
  );
};

const NewTable = ({ onAdd }) => {
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  return (
    <div className="space-y-3">
      <FormCard>
        <FormRow label="الصفوف" hint="الأول للعناوين" htmlFor="doc-rows"><Stepper id="doc-rows" label="الصفوف" value={rows} onChange={setRows} min={2} max={30} /></FormRow>
        <FormRow label="الأعمدة" htmlFor="doc-cols"><Stepper id="doc-cols" label="الأعمدة" value={cols} onChange={setCols} min={1} max={8} /></FormRow>
      </FormCard>
      <button type="button" data-testid="doc-add-table" onClick={() => onAdd(Math.min(30, Math.max(2, rows)), Math.min(8, Math.max(1, cols)))} className="btn-brand w-full h-12 rounded-xl font-bold">إدراج الجدول</button>
    </div>
  );
};

const NewLink = ({ onAdd }) => {
  const [url, setUrl] = useState('');
  const full = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
  const good = /^https?:\/\/[^\s/]+\.[^\s/]{2,}/i.test(full) && !/\s/.test(full);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (good) onAdd(full); }}>
      <TextField label="عنوان الصفحة" autoFocus dir="ltr" inputMode="url" autoCapitalize="none" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="example.com" data-testid="doc-url" />
      <button type="submit" disabled={!good} data-testid="doc-add-link" className="btn-brand w-full h-12 rounded-xl font-bold disabled:opacity-40">إدراج الرابط</button>
    </form>
  );
};

// أدوات الكتابة أسفل المستند: الأكثر استعمالًا في الشريط، والباقي في لوحات تفتح مكان لوحة المفاتيح.
// panel: format | insert | table | grid | link. show(null) يغلقها، وshow(null, true) مع عودة لوحة المفاتيح
const DocumentTools = ({ editor, panel, show }) => {
  const { at, exec, undo } = editor;
  const picture = useRef(null);
  const close = useRef();
  close.current = () => show(null);

  useEffect(() => {
    if (!panel) return undefined;
    const onBack = (e) => { e.preventDefault(); close.current(); };
    window.addEventListener(BACK_EVENT, onBack);
    return () => window.removeEventListener(BACK_EVENT, onBack);
  }, [panel]);
  // خرج المؤشر من الجدول أو حُذف
  useEffect(() => { if (panel === 'table' && !at.inTable) close.current(); }, [panel, at.inTable]);

  const done = (action) => { action(); show(null); };
  const addPicture = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const small = file.size <= SMALL_IMAGE && /^image\/(png|jpeg|gif)$/.test(file.type);
      const src = small ? await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); }) : await readImageFile(file, 1400);
      done(() => editor.insertImage(src));
    } catch (err) { toast.error('تعذّرت قراءة الصورة'); }
  };

  return (
    <div className="bg-card border-t border-border px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]" data-testid="doc-tools">
      {panel && (
        <section className="px-1 pb-2 max-h-[55dvh] overflow-y-auto overscroll-contain" data-testid={`doc-panel-${panel}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-foreground pr-1">{NAMES[panel]}</h3>
            <button type="button" aria-label="إغلاق الأدوات" data-testid="doc-panel-close" onMouseDown={keepText} onClick={() => show(null)} className="w-11 h-11 rounded-xl flex items-center justify-center text-muted-foreground active:bg-muted"><X className="w-5 h-5" /></button>
          </div>
          {panel === 'format' && <Format editor={editor} />}
          {panel === 'insert' && (
            <div className="grid grid-cols-3 gap-2">
              <Tile icon={ImagePlus} text="صورة" testId="image" onClick={() => picture.current.click()} />
              <Tile icon={Table2} text="جدول" testId="grid" onClick={() => show('grid')} />
              <Tile icon={ListChecks} text="قائمة مهام" testId="checklist" onClick={() => { editor.insertChecklist(); show(null, true); }} />
              <Tile icon={Link2} text="رابط" testId="link" onClick={() => show('link')} />
              <Tile icon={Minus} text="خط فاصل" testId="hr" onClick={() => done(() => exec('insertHorizontalRule'))} />
            </div>
          )}
          {panel === 'grid' && <NewTable onAdd={(rows, cols) => done(() => editor.insertTable(rows, cols))} />}
          {panel === 'link' && <NewLink onAdd={(url) => done(() => editor.insertLink(url))} />}
          {panel === 'table' && (
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                <Tile icon={Rows3} text="صف فوق" testId="row-above" onClick={() => editor.addRow(false)} />
                <Tile icon={Rows3} text="صف تحت" testId="row-below" onClick={() => editor.addRow(true)} />
                <Tile icon={Columns3} text="عمود قبل" testId="col-before" onClick={() => editor.addColumn(false)} />
                <Tile icon={Columns3} text="عمود بعد" testId="col-after" onClick={() => editor.addColumn(true)} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Tile icon={Trash2} text="حذف الصف" tone={RED} testId="row-delete" onClick={editor.deleteRow} />
                <Tile icon={Trash2} text="حذف العمود" tone={RED} testId="col-delete" onClick={editor.deleteColumn} />
                <Tile icon={Trash2} text="حذف الجدول" tone={RED} testId="table-delete" onClick={editor.deleteTable} />
              </div>
            </div>
          )}
        </section>
      )}
      <input ref={picture} type="file" accept="image/*" onChange={addPicture} className="hidden" data-testid="doc-image-input" />
      <div className="flex gap-1">
        <Tool icon={Undo2} label="تراجع" testId="undo" onClick={undo} />
        <Tool icon={Redo2} label="إعادة" testId="redo" onClick={() => exec('redo')} />
        <Tool icon={Bold} label="غامق" on={at.bold} testId="bold" onClick={() => exec('bold')} />
        <Tool icon={List} label="قائمة نقطية" on={at.insertUnorderedList} testId="ul" onClick={() => exec('insertUnorderedList')} />
        <Tool icon={ALargeSmall} label="تنسيق النص" on={panel === 'format'} testId="format" onClick={() => show(panel === 'format' ? null : 'format')} />
        {at.inTable && <Tool icon={Table2} label="تعديل الجدول" on={panel === 'table'} testId="table" onClick={() => show(panel === 'table' ? null : 'table')} />}
        <Tool icon={Plus} label="إدراج" on={['insert', 'grid', 'link'].includes(panel)} testId="insert" onClick={() => show(['insert', 'grid', 'link'].includes(panel) ? null : 'insert')} />
      </div>
    </div>
  );
};

export default DocumentTools;
