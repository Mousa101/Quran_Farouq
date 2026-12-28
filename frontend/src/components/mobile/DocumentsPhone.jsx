import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight, ChevronLeft, Download, FileText, Loader2, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { DOC_CSS, useDocEditor } from '../../hooks/useDocEditor';
import { useKept, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { DRAFT_PREFIX } from '../../lib/constants';
import { onRetry } from '../../lib/retryLoad';
import { formatDate } from '../../lib/utils';
import { download, sizeText } from '../TaskFiles';
import ConfirmSheet from './ConfirmSheet';
import DocumentTools from './DocumentTools';
import { TextField } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, SearchBox, secondary } from './ListParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';
import RowMenu from './RowMenu';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

// ورقة الهاتف: خط أوضح، والجدول العريض يُسحب يمينًا ويسارًا بدل أن تضيق أعمدته
const PHONE_CSS = `${DOC_CSS}
.doc-phone { font-size: 16px; overflow-wrap: anywhere; }
/* إطار الهاتف يخفي h1 لأن عنوان الصفحة في شريطه */
.phone-titled .doc-phone h1 { display: block; }
.doc-phone h1 { font-size: 1.5em; } .doc-phone h2 { font-size: 1.25em; }
.doc-phone td, .doc-phone th { min-width: 84px; }
.doc-phone li.chk { padding-block: 5px; }
`;

// تعديلات لم تُحفظ: تبقى حتى يُحفظ المستند أو تُترك. الكبيرة (صور) لا تتسع لها ذاكرة المتصفح فتبقى حتى يُغلق التطبيق
const LIMIT = 1500000;
const memory = new Map();
const hasDraft = (key) => memory.has(key) || localStorage.getItem(key) !== null;
const readDraft = (key) => { try { return memory.get(key) || JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
const dropDraft = (key) => { memory.delete(key); localStorage.removeItem(key); };
const writeDraft = (key, draft) => {
  memory.set(key, draft);
  try {
    if (draft.html.length > LIMIT) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(draft));
  } catch (e) { localStorage.removeItem(key); }
};
const draftKey = (user, id) => `${DRAFT_PREFIX}${user.id}:document:${id}`;

const sourceText = (d) => {
  if (!d.filename) return '';
  const name = d.filename.replace(/\.docx$/i, '').trim();
  return `من ملف ${name === d.title ? 'Word' : `«${name}»`} (${sizeText(d.size)})`;
};

const TitleSheet = ({ open, doc, onClose, onSaved }) => {
  const [title, setTitle] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) setTitle(doc?.title || ''); }, [open]);
  const submit = () => save(async () => {
    const { data } = doc ? await axios.put(`${API}/documents/${doc.id}`, { title }) : await axios.post(`${API}/documents/blank`, { title });
    if (doc) toast.success('تغيّر العنوان');
    onSaved(data);
  }, doc ? 'لم يتغيّر العنوان' : 'لم يُنشأ المستند');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={doc ? 'تغيير العنوان' : 'مستند جديد'} testId="document-title-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!title.trim() || title.trim() === doc?.title} data-testid="document-title-save">{doc ? 'حفظ العنوان' : 'إنشاء وبدء الكتابة'}</MainButton>}>
      <TextField label="عنوان المستند" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && title.trim()) submit(); }} placeholder="مثال: خطة الحلقات" className="font-bold" data-testid="document-title" />
    </PhoneSheet>
  );
};

// المستند: يُفتح للقراءة، و«تعديل» يفتح الورقة نفسها بملء الشاشة مع أدوات الكتابة (?edit=1، فزر الرجوع يعيد إلى القراءة)
const DocumentPage = ({ id, onChanged, onDeleted }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editing = params.get('edit') === '1';
  const key = draftKey(user, id);
  const [doc, setDoc] = useState(null);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [sheet, setSheet] = useState(null); // title | delete | drop | clash
  const [panel, setPanel] = useState(null);
  const [busy, save] = useSave();
  const [exporting, runExport] = useSave();
  const base = useRef(null);      // updated_at للنسخة التي بدأ منها التعديل
  const pending = useRef(null);   // مسودة لم تُكتب بعد
  const scroller = useRef(null);
  const place = useRef(0);        // ما مرّ من الورقة أعلى الشاشة، ليبقى الموضع عند التبديل بين القراءة والكتابة

  const flush = useCallback(() => { clearTimeout(pending.current?.timer); pending.current?.write(); pending.current = null; }, []);
  const editor = useDocEditor(() => {
    setDirty(true);
    clearTimeout(pending.current?.timer);
    const paper = editor.ref.current;
    pending.current = { write: () => writeDraft(key, { html: editor.html(paper), base: base.current }), timer: setTimeout(flush, 600) };
  });
  const paperRef = editor.ref;

  const load = useCallback(async () => {
    try { setDoc(await get(`/documents/${id}`)); setFailed(false); } catch (e) {
      if (e.response?.status === 404) { dropDraft(key); setDoc({ missing: true }); } else setFailed(true);
    }
  }, [id, key]);
  const loaded = !!doc;
  useEffect(() => {
    if (loaded) return undefined;
    load();
    return onRetry(load);
  }, [load, loaded]);

  const look = () => { const el = paperRef.current; if (el) setEmpty(!el.textContent.trim() && !el.querySelector('img,table,hr')); };
  const show = (html, version) => { editor.fill(html); base.current = version; look(); };
  useEffect(() => {
    if (!doc || doc.missing) return;
    const draft = readDraft(key);
    show(draft?.html ?? doc.html, draft?.base ?? doc.updated_at);
    setDirty(!!draft);
  }, [doc?.id]);

  useEffect(() => {
    document.addEventListener('visibilitychange', flush);
    return () => { document.removeEventListener('visibilitychange', flush); flush(); };
  }, [flush]);

  // اللوحة تفتح مكان لوحة المفاتيح: التركيز يبقى في النص (فيبقى محددًا) بلا لوحة مفاتيح. typing: تعود عند إغلاق اللوحة
  const openPanel = (name, typing) => {
    const el = paperRef.current;
    const mode = name ? 'none' : '';
    if (el.inputMode !== mode && (name || typing)) { el.blur(); el.inputMode = mode; editor.focus(); }
    el.inputMode = mode;
    setPanel(name);
  };

  const HEADER = 72;
  const startEditing = () => {
    place.current = Math.max(0, HEADER - paperRef.current.getBoundingClientRect().top);
    navigate(`/documents?open=${id}&edit=1`);
  };
  const stopEditing = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(`/documents?open=${id}`, { replace: true }));
  useLayoutEffect(() => {
    if (!paperRef.current) return;
    if (editing) scroller.current.scrollTop = place.current;
    else {
      openPanel(null);
      paperRef.current.blur();
      look();
      window.scrollTo(0, place.current ? place.current + paperRef.current.getBoundingClientRect().top + window.scrollY - HEADER : 0);
    }
  }, [editing]);

  const forgetEdits = () => {
    clearTimeout(pending.current?.timer);
    pending.current = null;
    dropDraft(key);
    setDirty(false);
  };
  // يرجع true إن حُفظ كل ما في الورقة
  const submit = async (force) => {
    let saved = false;
    await save(async () => {
      const el = paperRef.current;
      const html = editor.html(el);
      try {
        const { data } = await axios.put(`${API}/documents/${id}`, { html, base: force ? null : base.current });
        base.current = data.updated_at;
        setDoc((d) => ({ ...d, ...data }));
        setSheet(null);
        onChanged();
        if (!editing) toast.success('حُفظ المستند'); // أثناء الكتابة يكفي «محفوظ» في الشريط، والرسالة تغطي زر الحفظ
        saved = editor.html(el) === html; // وإلا فقد كُتب شيء أثناء الحفظ
        if (saved) forgetEdits();
      } catch (e) {
        if (e.response?.status !== 409) throw e;
        setSheet('clash');
      }
    }, 'لم يُحفظ المستند');
    return saved;
  };
  const discard = () => save(async () => {
    const data = await get(`/documents/${id}`);
    forgetEdits();
    setDoc(data);
    show(data.html, data.updated_at);
    setSheet(null);
  }, 'لم تُترك التعديلات');
  const toWord = () => runExport(async () => {
    if (dirty && !(await submit())) return;
    const { data } = await axios.get(`${API}/documents/${id}/export`, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    download(url, `${doc.title}.docx`);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }, 'لم يُنزَّل الملف');
  const remove = () => save(async () => {
    await axios.delete(`${API}/documents/${id}`);
    forgetEdits();
    toast.success('حُذف المستند');
    onDeleted();
  }, 'لم يُحذف المستند');

  const onTap = (e) => {
    const link = e.target.closest?.('a[href]');
    if (!editing && link) {
      e.preventDefault();
      if (/^(https?|mailto):/i.test(link.href)) window.open(link.href, '_blank', 'noopener');
      return;
    }
    if (editing) editor.toggleCheck(e.target, e.clientX, 40);
    else editor.toggleCheck(e.target);
  };

  if (!doc) return failed ? <LoadFailed /> : <Loading rows={[96, 48, 320]} testId="document-loading" />;
  if (doc.missing) return <Empty icon={FileText}><p data-testid="document-missing">هذا المستند محذوف</p><Link to="/documents" replace className="mt-3 inline-flex h-11 items-center font-bold text-brand">كل المستندات</Link></Empty>;

  return (
    <div className={editing ? 'fixed inset-0 z-50 bg-background flex flex-col' : 'space-y-3'} data-testid={editing ? 'document-editor' : 'document-page'}>
      <style>{PHONE_CSS}</style>
      {editing ? (
        <header className="bg-card border-b border-border pt-[env(safe-area-inset-top)]">
          <div className="h-14 pr-1 pl-3 flex items-center gap-1">
            <button type="button" onClick={stopEditing} aria-label="رجوع للقراءة" data-testid="document-back" className="w-12 h-12 rounded-xl flex items-center justify-center text-foreground shrink-0 active:bg-muted"><ArrowRight className="w-6 h-6" /></button>
            <h2 className="flex-1 min-w-0 truncate font-bold text-foreground">{doc.title}</h2>
            {dirty
              ? <button type="button" onClick={() => submit()} disabled={busy} data-testid="document-save" className="btn-brand h-11 min-w-[84px] px-5 rounded-xl font-bold flex items-center justify-center disabled:opacity-60">{busy ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حفظ'}</button>
              : <span className="px-2 text-sm text-muted-foreground" data-testid="document-saved">محفوظ</span>}
          </div>
        </header>
      ) : (
        <div className="space-y-3">
          <section className={`${card} pr-4 flex items-start`}>
            <div className="flex-1 min-w-0 py-4">
              <h2 className="text-lg font-bold leading-7 text-foreground break-words" data-testid="document-name">{doc.title}</h2>
              <p className="text-sm leading-6 text-muted-foreground">عُدّل {formatDate(doc.updated_at, { withTime: true })}</p>
              {doc.filename && <p className="text-sm leading-6 text-muted-foreground break-words">{sourceText(doc)}</p>}
            </div>
            <RowMenu label="خيارات المستند" testId="document-menu" actions={[['تغيير العنوان', Pencil, () => setSheet('title')]]} danger={['حذف المستند', Trash2, () => setSheet('delete')]} />
          </section>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={startEditing} data-testid="document-edit" className="btn-brand h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Pencil className="w-5 h-5" />تعديل</button>
            <button type="button" onClick={toWord} disabled={exporting} data-testid="document-word" className={secondary}>{exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}تنزيل Word</button>
          </div>
          {empty && <p className="py-10 text-center text-muted-foreground" data-testid="document-empty">المستند فارغ</p>}
        </div>
      )}
      <div ref={scroller} onScroll={(e) => { if (editing) place.current = e.currentTarget.scrollTop; }} className={editing ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-2' : empty ? 'hidden' : ''}>
        <div ref={editor.attach} dir="rtl" contentEditable={editing} suppressContentEditableWarning role={editing ? 'textbox' : undefined} aria-multiline={editing || undefined} aria-label={doc.title} data-testid="document-paper"
          onInput={editor.onInput} onKeyDown={editor.onKeyDown} onClick={onTap} onPointerDown={() => { if (editing && panel) openPanel(null); }}
          className={`doc-page doc-phone bg-white rounded-xl border border-border p-4 overflow-x-auto ${editing ? 'min-h-full' : ''}`} />
      </div>
      {editing && <DocumentTools editor={editor} panel={panel} show={openPanel} />}
      {!editing && dirty && (
        <div className={`${card} sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))] z-10 p-2 pr-4 flex items-center gap-2 shadow-lg`} data-testid="document-unsaved">
          <p className={`flex-1 text-sm font-bold ${AMBER}`}>تعديلات لم تُحفظ</p>
          <button type="button" onClick={() => setSheet('drop')} disabled={busy} data-testid="document-drop" className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground active:bg-muted">تجاهلها</button>
          <button type="button" onClick={() => submit()} disabled={busy} data-testid="document-save" className="btn-brand h-11 min-w-[72px] px-4 rounded-xl text-sm font-bold flex items-center justify-center disabled:opacity-60">{busy ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حفظ'}</button>
        </div>
      )}

      <TitleSheet open={sheet === 'title'} doc={doc} onClose={() => setSheet(null)} onSaved={(data) => { setDoc((d) => ({ ...d, ...data })); setSheet(null); onChanged(); }} />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف المستند «${doc.title}»؟`} action="حذف المستند" onConfirm={remove} onClose={() => setSheet(null)} description="لا يمكن استرجاعه بعد الحذف." />
      <ConfirmSheet open={sheet === 'drop'} busy={busy} title="تجاهل التعديلات؟" action="تجاهلها" onConfirm={discard} onClose={() => setSheet(null)} description="يعود المستند كما كان عند آخر حفظ." />
      <ConfirmSheet open={sheet === 'clash'} busy={busy} calm title="عُدّل المستند من جهاز آخر" action="حفظ نسختي" onConfirm={() => submit(true)} onClose={() => setSheet(null)}
        description="حُفظت نسخة أحدث بعد أن فتحته هنا. حفظ نسختك يستبدلها." />
    </div>
  );
};

const DocumentRow = ({ doc, unsaved, onOpen }) => (
  <li>
    <button type="button" onClick={() => onOpen(doc.id)} data-testid="document-row" className="w-full min-h-[72px] px-4 py-3 flex items-center gap-3 text-right active:bg-muted">
      <FileText className="w-6 h-6 text-brand shrink-0" />
      <span className="flex-1 min-w-0">
        <b className="block leading-6 text-foreground break-words">{doc.title}</b>
        <span className="block text-xs leading-5 text-muted-foreground break-words">{[`عُدّل ${formatDate(doc.updated_at)}`, sourceText(doc)].filter(Boolean).join(' · ')}</span>
        {unsaved && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>تعديلات لم تُحفظ</span>}
      </span>
      <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
    </button>
  </li>
);

// المستندات في الجوال (المدير الرئيسي): رفع ملف Word أو كتابة مستند جديد، والبحث في العناوين وداخل النص
const DocumentsPhone = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [openId, open, close] = useOpenItem('open');
  const { data: docs, failed, load } = usePageData(`${user.id}:documents`, () => get('/documents'));
  const [search, setSearch] = useKept('documents-search', '');
  const [found, setFound] = useState([]); // من فيه النص، من الخادم
  const [adding, setAdding] = useState(false);
  const [uploading, save] = useSave();
  const file = useRef(null);
  const q = search.trim().toLowerCase();

  useEffect(() => {
    setFound([]);
    if (!q) return undefined;
    let mine = true;
    const timer = setTimeout(() => get('/documents', { q }).then((list) => { if (mine) setFound(list.map((d) => d.id)); }).catch(() => {}), 300);
    return () => { mine = false; clearTimeout(timer); };
  }, [q]);

  if (openId) return <div data-testid="documents-phone"><DocumentPage key={openId} id={openId} onChanged={load} onDeleted={() => { close(); load(); }} /></div>;

  const upload = (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    if (!/\.docx$/i.test(picked.name)) { toast.error('اختر ملف Word بصيغة docx. الملفات القديمة (doc) تُحفظ من Word بهذه الصيغة أولًا'); return; }
    if (picked.size > 8 * 1048576) { toast.error('حجم الملف أكبر من 8 ميغابايت'); return; }
    save(async () => {
      const body = new FormData();
      body.append('file', picked);
      const { data } = await axios.post(`${API}/documents`, body);
      toast.success('رُفع المستند');
      open(data.id);
      load();
    }, 'لم يُرفع الملف');
  };
  const shown = (docs || []).filter((d) => !q || d.title.toLowerCase().includes(q) || (d.filename || '').toLowerCase().includes(q) || found.includes(d.id));

  return (
    <div className="space-y-4" data-testid="documents-phone">
      {failed && <LoadFailed />}
      {!docs ? (!failed && <Loading rows={[48, 48, 72, 72]} testId="documents-loading" />) : (
        <>
          <input ref={file} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={upload} className="hidden" data-testid="document-file" />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => file.current.click()} disabled={uploading} data-testid="document-upload" className="btn-brand h-12 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60">{uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}رفع ملف Word</button>
            <button type="button" onClick={() => setAdding(true)} disabled={uploading} data-testid="document-new" className={secondary}><Plus className="w-5 h-5" />مستند جديد</button>
          </div>
          {docs.length === 0 ? <Empty icon={FileText}>لا توجد مستندات بعد</Empty> : (
            <>
              <SearchBox value={search} onChange={setSearch} placeholder="ابحث في العنوان أو داخل النص" testId="document-search" />
              {shown.length === 0 ? <Empty icon={FileText}>لا يوجد مستند فيه «{search.trim()}»</Empty> : (
                <ul className={`${card} divide-y divide-border overflow-hidden`}>
                  {shown.map((d) => <DocumentRow key={d.id} doc={d} unsaved={hasDraft(draftKey(user, d.id))} onOpen={open} />)}
                </ul>
              )}
            </>
          )}
        </>
      )}
      <TitleSheet open={adding} onClose={() => setAdding(false)} onSaved={({ id }) => { setAdding(false); open(id); navigate(`/documents?open=${id}&edit=1`); load(); }} />
    </div>
  );
};

export default DocumentsPhone;
