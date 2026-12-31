import { useEffect, useState } from 'react';
import axios from 'axios';
import { FileDown, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import { latinDigits } from '../../lib/constants';
import { downloadExcel } from '../../lib/downloadExcel';
import { shortDate, TextField } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Loading, secondary } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import RowMenu from './RowMenu';
import { ExcelButton } from './StatsParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
// الأرقام العربية والمسافات الزائدة لا تمنع التأكيد
const plain = (name) => latinDigits(name || '').replace(/\s+/g, ' ').trim();

const Points = ({ items }) => <ul className="px-1 space-y-1.5 text-sm leading-6 text-foreground list-disc list-inside marker:text-muted-foreground">{items.map((t) => <li key={t}>{t}</li>)}</ul>;

// تأكيد بكتابة الاسم: ما بعده لا يُتراجع عنه
const TypeName = ({ name, value, onChange, testId }) => (
  <TextField label={<>للتأكيد اكتب اسم الفصل: <b className="text-foreground select-none">{name}</b></>} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId} />
);

const CloseSheet = ({ open, term, terms, onClose, onDone }) => {
  const [name, setName] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setName(''); setTyped(''); } }, [open]);
  const taken = terms.some((t) => plain(t.name) === plain(name));
  const submit = () => save(async () => {
    await axios.post(`${API}/terms/close-and-start-new`, { name: name.trim(), confirm_name: term.name });
    await onDone();
    toast.success(`بدأ «${name.trim()}»`);
  }, 'لم يُغلق الفصل');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="إغلاق الفصل وبدء فصل جديد" testId="term-close-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!name.trim() || plain(typed) !== plain(term.name)} data-testid="term-close-save">إغلاق وبدء الجديد</MainButton>}>
      <Points items={['نقاط كل الطلاب تبدأ من الصفر.', 'الحضور والتسميع وأوراق المتابعة تنتقل إلى الأرشيف، ويبقى تحميلها ممكنًا.', 'الحفظ يبقى لكل طالب كما هو.', 'لا يمكن التراجع عن الإغلاق.']} />
      <TextField label="اسم الفصل الجديد" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="مثل: الفصل الثاني 2027" data-testid="term-new-name" />
      {taken && <p className="px-1 text-sm text-muted-foreground" data-testid="term-taken">يوجد فصل بهذا الاسم. الجديد منفصل عنه ولا يعيد سجلاته، والأوضح اسم مختلف.</p>}
      <TypeName name={term.name} value={typed} onChange={setTyped} testId="term-close-name" />
    </PhoneSheet>
  );
};

const DeleteSheet = ({ term, onClose, onDone }) => {
  const [typed, setTyped] = useState('');
  const [busy, save] = useSave();
  const last = useLast(term);
  useEffect(() => { if (term) setTyped(''); }, [term]);
  const submit = () => save(async () => {
    await axios.delete(`${API}/terms/${term.id}`, { params: { confirm_name: term.name } });
    await onDone();
    toast.success('حُذف الفصل');
  }, 'لم يُحذف الفصل');
  return (
    <PhoneSheet open={!!term} onClose={onClose} busy={busy} title={`حذف «${last?.name}» نهائيًا`} testId="term-delete-sheet"
      footer={<button type="button" onClick={submit} disabled={busy || plain(typed) !== plain(last?.name)} data-testid="term-delete-save" className="flex-1 h-[52px] rounded-2xl bg-red-600 text-white font-bold disabled:opacity-40">حذف نهائيًا</button>}>
      <Points items={['تُحذف كل سجلاته المؤرشفة: النقاط والحضور والتسميع وأوراق المتابعة.', 'لا يمكن استرجاعها. حمّل ملف Excel قبل الحذف إن احتجتها لاحقًا.']} />
      <TypeName name={last?.name} value={typed} onChange={setTyped} testId="term-delete-name" />
    </PhoneSheet>
  );
};

const TermsPhone = () => {
  const { user } = useAuth();
  const { data, failed, load } = usePageData(`${user.id}:terms`, async () => {
    const active = (await axios.get(`${API}/terms/active`)).data; // ينشئ الفصل الأول إن لم يوجد فصل
    return { active, all: (await axios.get(`${API}/terms`)).data };
  });
  const [closing, setClosing] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, save] = useSave();
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 200, 24, 72]} testId="terms-loading" />;
  const { active, all } = data;
  const old = all.filter((t) => !t.is_active);
  const download = (t) => save(async () => {
    toast('يُحضَّر الملف');
    await downloadExcel(`/export/term/${t.id}`, undefined, `أرشيف_${t.name}`);
  }, 'لم يُحمّل الملف');
  return (
    <div className="space-y-5" data-testid="terms-phone">
      {failed && <LoadFailed />}
      <Section title="الفصل الحالي">
        <div className={`${card} p-4 space-y-3`} data-testid="term-active">
          <div>
            <p className="text-lg font-bold text-foreground break-words">{active.name}</p>
            <p className="text-sm text-muted-foreground">بدأ {shortDate(active.start_date)}</p>
          </div>
          <ExcelButton path="/export/students" params={{ term_id: active.id }} name={`طلاب_${active.name}`} testId="term-excel" text="ملف Excel لكل الطلاب" />
          <button type="button" onClick={() => setClosing(true)} data-testid="term-close" className={`${secondary} w-full`}>إغلاق الفصل وبدء فصل جديد</button>
        </div>
      </Section>
      <Section title="فصول سابقة">
        {old.length === 0 ? <p className={`${card} px-4 py-4 text-sm text-muted-foreground`}>لا فصول مغلقة بعد. تظهر هنا مع أرشيفها.</p> : (
          <ul className={`${card} divide-y divide-border`} data-testid="terms-old">
            {old.map((t) => (
              <li key={t.id} className="min-h-[64px] pr-4 flex items-center" data-testid="term-old">
                <span className="flex-1 min-w-0 py-2">
                  <b className="block text-foreground break-words">{t.name}</b>
                  <span className="block text-sm text-muted-foreground">من {shortDate(t.start_date)}{t.end_date && ` إلى ${shortDate(t.end_date)}`}</span>
                </span>
                <RowMenu label={`خيارات ${t.name}`} testId="term-menu" actions={[['تحميل الأرشيف Excel', FileDown, () => !busy && download(t)]]} danger={['حذف نهائيًا', Trash2, () => setDeleting(t)]} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <CloseSheet open={closing} term={active} terms={all} onClose={() => setClosing(false)} onDone={async () => { await load(); setClosing(false); }} />
      <DeleteSheet term={deleting} onClose={() => setDeleting(null)} onDone={async () => { await load(); setDeleting(null); }} />
    </div>
  );
};

export default TermsPhone;
