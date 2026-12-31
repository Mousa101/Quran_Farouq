import { useEffect, useState } from 'react';
import axios from 'axios';
import { Download, Link2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { normAr } from '../../lib/arabicText';
import { countAr } from '../../lib/arabicCount';
import { localPhone, SCHOOL_GRADES } from '../../lib/constants';
import { downloadExcel } from '../../lib/downloadExcel';
import { RECORD_FILES, recordBody, recordForm, sameRecord } from '../../lib/supervision';
import { formatDate } from '../../lib/utils';
import { originText, SOURCE_LABELS } from '../ParticipantOrigin';
import { DateField, decimal, FilePicker, FormCard, FormRow, OpenRow, Stepper, SwitchRow, TextArea, TextField } from './FormParts';
import { Pick, secondary } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';
import { juzRanges } from './PlanParts';
import { birthText } from './ProfileParts';
import { Line } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const recordsText = (n) => countAr(n, ['سجل واحد', 'سجلان', 'سجلات', 'سجلًا']);
const urlOf = (kind) => (kind === 'annual' ? '/annual-competition' : '/supervision/records');

export const Result = ({ passed }) => (passed == null ? null : <span className={passed ? 'text-brand' : RED}>{passed ? 'ناجح' : 'راسب'}</span>);

// كل ما سُجّل عن شخص في الملف. ما لم يُكتب لا يظهر
export const RecordSheet = ({ kind, record: r, open, onClose, onEdit, onDelete }) => {
  const navigate = useNavigate();
  if (!r) return null;
  const file = RECORD_FILES[kind];
  const line = (label, value, ltr) => value != null && value !== '' && <Line label={label} ltr={ltr}>{value}</Line>;
  const person = [r.phone, r.residence, r.national_id, r.birth_date, r.school_grade].some(Boolean);
  return (
    <PhoneSheet open={open} onClose={onClose} title={r.full_name} testId="record-sheet"
      footer={<><MainButton onClick={onEdit} data-testid="record-edit">تعديل</MainButton><SideButton onClick={onDelete} className={RED} data-testid="record-delete"><Trash2 className="w-5 h-5" />حذف</SideButton></>}>
      <FormCard>
        {line('المستوى', r.level)}
        {line('الأجزاء المحفوظة', r.juz_count)}
        {line('مدرس الدورة', r.teacher)}
        {line('العلامة', r.score)}
        {file.results.map(([key, label]) => r[key] != null && <Line key={key} label={label}><Result passed={r[key]} /></Line>)}
        {line(file.date, r.obtained_date && formatDate(r.obtained_date))}
        {line(file.place, r.place)}
        {line('المشارك', r.source || r.group_name ? originText(r) : r.linked && 'طالب في المركز')}
        {line('أجزاء المسابقة في تقييمه', juzRanges(r.assessment_competition_juz || []))}
        {line('المفصّل الإداري', r.admin_mufassal?.level)}
      </FormCard>
      {person && (
        <FormCard>
          {r.phone && <Line label="الهاتف" ltr><a href={`tel:${localPhone(r.phone)}`} data-testid="record-call" className="-my-2 py-2 inline-block text-brand">{localPhone(r.phone)}</a></Line>}
          {line('السكن', r.residence)}
          {line('الرقم الوطني أو المرجعي', r.national_id, true)}
          {line('تاريخ الميلاد', r.birth_date && birthText(r.birth_date))}
          {line('الصف', r.school_grade)}
        </FormCard>
      )}
      {r.notes && <p className="px-1 text-foreground leading-7 whitespace-pre-line break-words">{r.notes}</p>}
      {r.linked && <button type="button" onClick={() => navigate(`/student/${r.student_id}`)} data-testid="record-student" className={`${secondary} w-full`}>صفحة الطالب</button>}
    </PhoneSheet>
  );
};

const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

// الاسم: يُكتب، أو يُختار من طلاب المركز فيُربط بحسابه ويُملأ الفارغ من بياناته
const NameField = ({ form, set, students, groups, canFill }) => {
  const typed = normAr(form.full_name);
  const same = typed ? students.filter((s) => normAr(s.name) === typed) : []; // طالبان بالاسم نفسه: يُختار أحدهما
  const linked = students.find((s) => s.id === form.student_id) || (same.length === 1 && same[0]);
  const matches = linked || typed.length < 2 ? [] : students.filter((s) => normAr(s.name).includes(typed)).slice(0, 4);
  const groupOf = (s) => groups.find((g) => g.id === s.group_id)?.name;
  const choose = (s) => {
    const own = { phone: s.phone, birth_date: VALID_DATE.test(s.birth_date) ? s.birth_date : '', school_grade: SCHOOL_GRADES.includes(s.school_grade) ? s.school_grade : '' };
    set({ full_name: s.name, student_id: s.id, group_id: '', ...Object.fromEntries(Object.entries(own).filter(([k, v]) => v && !form[k] && canFill(k))) });
  };
  return (
    <div>
      <TextField label="الاسم الرباعي" value={form.full_name} onChange={(e) => set({ full_name: e.target.value, student_id: null })} maxLength={120} className="font-bold" data-testid="record-name" />
      {linked && <p className="mt-1 px-1 flex items-center gap-1.5 text-sm text-muted-foreground" data-testid="record-linked"><Link2 className="w-4 h-4 text-brand shrink-0" />{['طالب في المركز', groupOf(linked)].filter(Boolean).join(' · ')}</p>}
      {matches.length > 0 && (
        <ul className="mt-2 rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden" aria-label="طلاب بهذا الاسم">
          {matches.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => choose(s)} data-testid="record-suggestion" className="w-full min-h-[52px] px-3 py-2 text-right active:bg-muted">
                <span className="block font-bold text-foreground leading-5">{s.name}</span>
                <span className="block text-xs text-muted-foreground">{groupOf(s) || 'بلا مجموعة'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const RESULTS = [['passed', 'ناجح'], ['failed', 'راسب']];
const tooBig = (value, max) => value !== '' && !(Number(value) <= max);

// سجل جديد أو تعديله. start: ما يبدأ به الجديد. year وpassMark للمسابقة السنوية
export const RecordForm = ({ kind, open, record, start, rows, levels, groups, year, passMark, onClose, onSaved }) => {
  const file = RECORD_FILES[kind];
  const has = (key) => key === 'phone' || file.fields.includes(key);
  const [form, setForm] = useState(() => recordForm(kind));
  const [more, setMore] = useState(false);
  const [busy, save] = useSave();
  const [students, setStudents] = useState([]);
  const saved = recordForm(kind, record || start, passMark);
  useEffect(() => {
    if (!open) return;
    setForm(saved);
    setMore(false);
    axios.get(`${API}/users`, { params: { role: 'student' } }).then((r) => setStudents(r.data)).catch(() => {}); // بلا القائمة يُكتب الاسم، والخادم يربطه
  }, [open]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const text = (key) => ({ value: form[key], onChange: (e) => set({ [key]: e.target.value }), 'data-testid': `record-${key}` });
  const number = (key, max) => ({ value: form[key], onChange: (e) => set({ [key]: decimal(e.target.value).slice(0, 5) }), bad: tooBig(form[key], max), inputMode: 'decimal', 'data-testid': `record-${key}` });
  const row = (label, key, options, hint) => <FormRow key={key} label={label} hint={hint}><Pick value={form[key]} onChange={(v) => set({ [key]: v })} label={label} testId={`record-${key}`} className="flex-1 max-w-[200px]" options={options} /></FormRow>;
  const details = ['phone', 'residence', 'national_id', 'birth_date', 'school_grade', 'notes'].filter((k) => k === 'notes' || has(k));
  const filled = details.filter((k) => form[k]).length;

  const submit = () => save(async () => {
    const body = recordBody(kind, form, year);
    if (record) await axios.put(`${API}${urlOf(kind)}/${record.id}`, body);
    else await axios.post(`${API}${urlOf(kind)}`, body);
    toast.success(record ? 'حُفظ السجل' : 'أُضيف السجل');
    await onSaved(form);
  }, 'لم يُحفظ السجل');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title={record ? 'تعديل السجل' : 'سجل جديد'} subtitle={`${file.title}${year ? ` ${year}` : ''}`} testId="record-form"
      footer={<MainButton onClick={submit} busy={busy} data-testid="record-save" disabled={!form.full_name.trim() || tooBig(form.score, 100) || tooBig(form.juz_count, 30) || (!!record && JSON.stringify(form) === JSON.stringify(saved))}>{record ? 'حفظ التعديلات' : 'إضافة السجل'}</MainButton>}>
      <NameField form={form} set={set} students={students} groups={groups} canFill={has} />
      {sameRecord(kind, form, rows, record?.id) && <p role="status" className={`px-1 text-sm leading-6 ${AMBER}`} data-testid="record-same">هذا الاسم مسجّل هنا من قبل{file.levels && form.level ? ` على مستوى «${form.level}»` : ''}</p>}
      {file.suggest && <TextField label="المستوى" list="record-levels" maxLength={80} placeholder={`مثال: ${file.suggest[1]}`} {...text('level')} />}
      {file.suggest && <datalist id="record-levels">{file.suggest.map((l) => <option key={l} value={l} />)}</datalist>}
      {(has('juz_count') || has('score')) && (
        <div className={`grid gap-2 ${has('juz_count') ? 'grid-cols-2' : ''}`}>
          {has('juz_count') && <TextField label="الأجزاء المحفوظة" {...number('juz_count', 30)} />}
          {has('score') && <TextField label="العلامة من 100" {...number('score', 100)} />}
        </div>
      )}
      {has('teacher') && <TextField label="مدرس الدورة" maxLength={120} {...text('teacher')} />}
      <FormCard>
        {file.levels && row('المستوى', 'level', [['', 'اختر'], ...levels.map((l) => [l, l])])}
        {file.results.map(([key, label]) => (kind === 'annual' ? row(label, key, [['', 'حسب العلامة'], ...RESULTS], `النجاح من ${passMark}`) : row(label, key, [['', 'لم تُحدَّد'], ...RESULTS])))}
        <FormRow label={file.date} htmlFor="record-date"><DateField id="record-date" label={file.date} value={form.obtained_date} onChange={(obtained_date) => set({ obtained_date })} /></FormRow>
        {row('المشارك', 'source', [['', 'تلقائيًا حسب الاسم'], ...Object.entries(SOURCE_LABELS)])}
        {form.source === 'center' && row('المجموعة', 'group_id', [['', 'مجموعته الحالية'], ...groups.map((g) => [g.id, g.name])])}
      </FormCard>
      {has('place') && <TextField label={file.place} maxLength={120} placeholder={kind === 'mufassal' ? 'إدارة المركز' : 'مدرسة، دورة، مركز…'} {...text('place')} />}
      <FormCard>
        <OpenRow label="بيانات إضافية" value={filled > 0 ? `${filled} من ${details.length}` : ''} empty="اختياري" open={more} onToggle={() => setMore(!more)} testId="record-more">
          <div className="px-3 pb-3 space-y-3">
            <TextField label="الهاتف" dir="ltr" type="tel" maxLength={20} {...text('phone')} />
            {has('residence') && <TextField label="السكن" maxLength={120} {...text('residence')} />}
            {has('national_id') && <TextField label="الرقم الوطني أو المرجعي" dir="ltr" maxLength={40} {...text('national_id')} />}
            {has('birth_date') && (
              <div className="rounded-2xl border border-border divide-y divide-border">
                <FormRow label="تاريخ الميلاد" htmlFor="record-birth"><DateField id="record-birth" label="تاريخ الميلاد" value={form.birth_date} onChange={(birth_date) => set({ birth_date })} /></FormRow>
                {row('الصف', 'school_grade', [['', 'اختر'], ...SCHOOL_GRADES.map((g) => [g, g])])}
              </div>
            )}
            <TextArea label="ملاحظات" rows={2} {...text('notes')} />
          </div>
        </OpenRow>
      </FormCard>
    </PhoneSheet>
  );
};

const COLUMNS = {
  tajweed: 'الاسم، المستوى، مدرس الدورة، نظري، عملي، حفظ، الحالة العامة، التاريخ، المصدر، المجموعة',
  mufassal: 'الاسم، المستوى، العلامة، النتيجة، الهاتف، السكن، الرقم الوطني، التاريخ، المصدر، المجموعة',
};
const PEOPLE = 'الاسم، المستوى، العلامة، الهاتف، السكن، الرقم الوطني، التاريخ، المصدر، المجموعة';

// استيراد من Excel. level وlevels للتجويد: كل صفوف الملف على مستوى واحد. countIn(level): كم سجلًا سيُستبدل
export const ImportSheet = ({ kind, open, level: startLevel, levels, year, countIn, onClose, onDone }) => {
  const annual = kind === 'annual';
  const [picked, setPicked] = useState(null);
  const [replace, setReplace] = useState(false);
  const [level, setLevel] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setPicked(null); setReplace(false); setLevel(startLevel || ''); } }, [open]);
  const lost = countIn(level);
  const template = () => save(() => downloadExcel(annual ? '/annual-competition/template' : '/supervision/template', annual ? {} : { kind }, `نموذج ${RECORD_FILES[kind].title}`), 'لم يُنزَّل النموذج');
  const submit = () => save(async () => {
    const body = new FormData();
    body.append('file', picked);
    const { data } = await axios.post(`${API}${annual ? '/annual-competition' : '/supervision'}/import`, body, { params: { replace, ...(annual ? { year } : { kind, level: level || undefined }) } });
    toast.success(data.message);
    await onDone();
  }, 'لم يُستورد الملف');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="استيراد من Excel" subtitle={`${RECORD_FILES[kind].title}${year ? ` ${year}` : ''}`} testId="import-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!picked} data-testid="import-save">{replace && lost > 0 ? 'استبدال السجلات' : 'استيراد'}</MainButton>}>
      <p className="px-1 text-sm leading-6 text-muted-foreground">الأعمدة بالترتيب: {COLUMNS[kind] || PEOPLE}.</p>
      <button type="button" onClick={template} disabled={busy} data-testid="import-template" className={`${secondary} w-full`}><Download className="w-5 h-5" />نموذج فارغ</button>
      <FormCard>
        <FormRow label="ملف Excel" hint={picked ? <bdi className="break-all">{picked.name}</bdi> : 'بصيغة xlsx'}>
          <FilePicker type="xlsx" onPick={setPicked} testId="import-file">{(pick) => <button type="button" onClick={pick} className={`${secondary} h-11 px-4 shrink-0`}>{picked ? 'تغيير' : 'اختيار'}</button>}</FilePicker>
        </FormRow>
        {levels && <FormRow label="المستوى"><Pick value={level} onChange={setLevel} label="مستوى صفوف الملف" testId="import-level" className="flex-1 max-w-[200px]" options={[['', 'كما في الملف'], ...levels.map((l) => [l, l])]} /></FormRow>}
        {lost > 0 && <SwitchRow id="import-replace" label="استبدال الموجود" hint="بلا استبدال: يُحدَّث الموجود ويُضاف الجديد" checked={replace} onChange={setReplace} />}
      </FormCard>
      {replace && lost > 0 && <p role="alert" className={`px-1 text-sm leading-6 ${RED}`} data-testid="import-warning">تُحذف السجلات الموجودة{level ? ` على مستوى «${level}»` : annual ? ` في كشف ${year}` : ' في هذا الملف كله'} ({recordsText(lost)})، ويحلّ الملف مكانها. لا يمكن التراجع.</p>}
    </PhoneSheet>
  );
};

// سنة جديدة في المسابقة السنوية، أو علامة النجاح لسنة موجودة (item)
export const YearForm = ({ open, item, years, onClose, onSaved }) => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [mark, setMark] = useState(70);
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setYear(item?.year || new Date().getFullYear()); setMark(item?.pass_mark ?? 70); } }, [open]);
  const exists = !item && years.some((y) => y.year === Number(year));
  const submit = () => save(async () => {
    await axios.post(`${API}/annual-competition/years`, { year: Number(year), pass_mark: Number(mark) });
    toast.success(item ? 'حُفظت علامة النجاح' : `أُضيفت سنة ${year}`);
    await onSaved(Number(year));
  }, 'لم تُحفظ السنة');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={item ? `علامة النجاح ${item.year}` : 'سنة جديدة'} testId="year-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={exists || (!!item && Number(mark) === item.pass_mark)} data-testid="year-save">{item ? 'حفظ' : 'إضافة السنة'}</MainButton>}>
      <FormCard>
        {!item && <FormRow label="السنة" htmlFor="year-year"><Stepper id="year-year" label="السنة" value={year} onChange={setYear} min={2000} max={2100} /></FormRow>}
        <FormRow label="علامة النجاح" hint="من 100" htmlFor="year-mark"><Stepper id="year-mark" label="علامة النجاح" value={mark} onChange={setMark} max={100} by={5} /></FormRow>
      </FormCard>
      {exists && <p role="status" className={`px-1 text-sm ${AMBER}`} data-testid="year-exists">هذه السنة موجودة</p>}
      {item && <p className="px-1 text-sm leading-6 text-muted-foreground">تُطبَّق على ما يُسجَّل أو يُعدَّل بعد الآن. نتائج المسجّلين من قبل لا تتغيّر.</p>}
    </PhoneSheet>
  );
};
