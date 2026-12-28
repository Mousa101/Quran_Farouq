import { useRef, useState } from 'react';
import axios from 'axios';
import { BookText, Camera, ChevronLeft, FileText, Loader2, Paperclip, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { readImageFile } from '../../lib/avatar';
import { jordanToday } from '../../lib/day';
import { formatDate } from '../../lib/utils';
import { TextArea } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, secondary, Tiles } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MAX_MB = 10;
const IMAGE_SIZE = 1600; // تكفي لقراءة خط اليد، ولا تُثقل الرفع من الهاتف

const statusOf = (hw) => (['submitted', 'graded'].includes(hw.submission?.status) ? hw.submission.status : 'pending');
const isLate = (hw) => statusOf(hw) === 'pending' && String(hw.due_date).slice(0, 10) < jordanToday();

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const Attachment = ({ file, onRemove }) => (
  <div className="rounded-2xl border border-border bg-background/40 overflow-hidden" data-testid="homework-file">
    {file.file_type === 'image' && <img src={file.file_base64} alt="الصورة المرفقة" className="w-full max-h-72 object-contain" />}
    <div className="min-h-[52px] pr-4 pl-1 flex items-center gap-3">
      <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
      <span className="flex-1 min-w-0 truncate text-sm font-medium text-foreground">{file.file_name}</span>
      {onRemove && <button type="button" onClick={onRemove} aria-label="إزالة الملف" data-testid="homework-remove" className={`w-11 h-11 rounded-xl flex items-center justify-center active:bg-muted ${RED}`}><Trash2 className="w-5 h-5" /></button>}
    </div>
  </div>
);

const Block = ({ title, children }) => (
  <div className="rounded-2xl border border-border bg-background/40 p-3">
    <p className="mb-1 text-xs font-bold text-muted-foreground">{title}</p>
    <p className="text-sm leading-6 text-foreground whitespace-pre-line break-words">{children}</p>
  </div>
);

// الواجب وتسليمه: صورة من الكاميرا أو ملف، مع كتابة أو بدونها. وبعد التسليم تظهر الدرجة والملاحظات
const HomeworkSheet = ({ hw, open, onClose, onSaved }) => {
  const [file, setFile] = useState(null);
  const [notes, setNotes] = useState('');
  const [reading, setReading] = useState(false);
  const [busy, save] = useSave();
  const camera = useRef(null);
  const picker = useRef(null);
  const sub = hw.submission || {};
  const status = statusOf(hw);

  const choose = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = ''; // يسمح باختيار الملف نفسه مرة أخرى
    if (!picked) return;
    const isImage = picked.type.startsWith('image/');
    if (!isImage && picked.type !== 'application/pdf') { toast.error('اختر صورة أو ملف PDF'); return; }
    if (!isImage && picked.size > MAX_MB * 1024 * 1024) { toast.error(`الملف أكبر من ${MAX_MB} ميجابايت`); return; }
    setReading(true);
    try {
      setFile({ file_base64: isImage ? await readImageFile(picked, IMAGE_SIZE) : await readFile(picked), file_name: picked.name, file_type: isImage ? 'image' : 'pdf' });
    } catch { toast.error('لم نستطع قراءة الملف. جرّب ملفًا آخر'); } finally { setReading(false); }
  };
  const submit = () => save(async () => {
    await axios.post(`${API}/homework/${hw.id}/submit`, { notes: notes.trim(), file_base64: null, file_name: '', file_type: '', ...file });
    toast.success('سُلّم الواجب');
    await onSaved();
  }, 'لم يُسلَّم الواجب');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={hw.title} testId="homework-sheet"
      subtitle={status === 'pending' ? `آخر موعد ${formatDate(hw.due_date, { withWeekday: true })}` : `سُلّم ${sub.submitted_at ? formatDate(sub.submitted_at, { withTime: true }) : ''}`}
      footer={status === 'pending' && <MainButton onClick={submit} busy={busy} disabled={reading || (!file && !notes.trim())} data-testid="homework-submit">{file || notes.trim() ? 'تسليم الواجب' : 'أرفق ملفًا أو اكتب الإجابة'}</MainButton>}>
      {status === 'graded' && (
        <div className="rounded-2xl hero-brand p-4 text-center" data-testid="homework-grade"><p className="text-sm opacity-85">درجتك</p><p className="text-4xl font-bold leading-tight">{sub.grade}<span className="text-lg font-medium opacity-85"> من 100</span></p></div>
      )}
      {hw.description && <Block title="المطلوب">{hw.description}</Block>}
      {status === 'pending' ? (
        <>
          {file ? <Attachment file={file} onRemove={() => setFile(null)} /> : reading ? (
            <div className={`${secondary} text-muted-foreground`}><Loader2 className="w-5 h-5 animate-spin" />جارٍ تجهيز الملف</div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => camera.current.click()} data-testid="homework-camera" className={secondary}><Camera className="w-5 h-5" />تصوير الواجب</button>
              <button type="button" onClick={() => picker.current.click()} data-testid="homework-pick" className={secondary}><Paperclip className="w-5 h-5" />صورة أو PDF</button>
            </div>
          )}
          <input ref={camera} type="file" accept="image/*" capture="environment" onChange={choose} className="hidden" />
          <input ref={picker} type="file" accept="image/*,.pdf" onChange={choose} className="hidden" data-testid="homework-input" />
          <TextArea label="الإجابة أو ملاحظاتك" value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="homework-notes" />
        </>
      ) : (
        <>
          {sub.feedback && <Block title="ملاحظات المشرف">{sub.feedback}</Block>}
          {sub.file_base64 && <Attachment file={sub} />}
          {sub.submission_notes && <Block title="ما كتبته">{sub.submission_notes}</Block>}
        </>
      )}
    </PhoneSheet>
  );
};

// واجباتي في الجوال: ما ينتظر التسليم أولًا والأقرب موعدًا أولًا
const HomeworkPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('homework');
  const [view, setView] = useKept('homework-view', '');
  const { data, failed, load } = usePageData(`${user.id}:homework`, () => axios.get(`${API}/homework`).then((r) => r.data));
  const count = (key) => data.filter((h) => statusOf(h) === key).length;
  const list = (data || []).filter((h) => !view || statusOf(h) === view).sort((a, b) => {
    const [pa, pb] = [statusOf(a) === 'pending', statusOf(b) === 'pending'];
    if (pa !== pb) return pa ? -1 : 1;
    return String(a.due_date).localeCompare(String(b.due_date)) * (pa ? 1 : -1);
  });
  const current = data?.find((h) => h.id === openId);
  const last = useLast(current);

  return (
    <div className="space-y-3" data-testid="homework-phone">
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[52, 80, 80, 80]} /> : data.length === 0 ? <Empty icon={BookText}>لا توجد واجبات الآن</Empty> : (
        <>
          <Tiles label="تصفية الواجبات" testId="homework-view" value={view} onChange={setView} tiles={[
            ['', 'الكل', data.length], ['pending', 'لم تُسلَّم', count('pending'), AMBER], ['submitted', 'سُلّمت', count('submitted')], ['graded', 'قُيّمت', count('graded'), 'text-brand'],
          ]} />
          {list.length === 0 ? <Empty icon={BookText}>لا شيء هنا</Empty> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((h) => {
                const status = statusOf(h);
                const late = isLate(h);
                return (
                  <li key={h.id}>
                    <button type="button" onClick={() => show(h.id)} data-testid="homework-row" className="w-full min-h-[76px] px-3 py-2.5 flex items-center gap-3 text-right active:bg-muted">
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-foreground line-clamp-2">{h.title}</span>
                        <span className={`block text-xs leading-5 ${late ? `font-bold ${RED}` : 'text-muted-foreground'}`}>{late ? 'فات موعده ' : 'آخر موعد '}{formatDate(h.due_date, { withWeekday: true })}</span>
                      </span>
                      {status === 'graded' ? <span className="text-left shrink-0"><b className="block text-lg leading-6 text-brand">{h.submission.grade}</b><span className="block text-[11px] leading-4 text-muted-foreground">من 100</span></span>
                        : <span className={`text-xs font-bold shrink-0 ${status === 'submitted' ? 'text-muted-foreground' : AMBER}`}>{status === 'submitted' ? 'بانتظار التقييم' : 'سلّمه'}</span>}
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {last && <HomeworkSheet key={last.id} hw={last} open={!!current} onClose={close} onSaved={load} />}
        </>
      )}
    </div>
  );
};

export default HomeworkPhone;
