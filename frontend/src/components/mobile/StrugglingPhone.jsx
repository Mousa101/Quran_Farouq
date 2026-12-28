import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BellRing, CheckCircle2, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { can } from '../../lib/permissions';
import { formatDate } from '../../lib/utils';
import { FormCard, FormRow, Stepper, TextArea } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, secondary, Segments, Tiles } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';
import { Box } from './StudentPicker';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);
const daysText = (n) => countAr(n, ['يوم واحد', 'يومين', 'أيام', 'يومًا']);
const prayersText = (n) => countAr(n, ['صلاة واحدة', 'صلاتين', 'صلوات', 'صلاة']);
const students = (n) => countAr(n, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);

// الأقسام مطابقة لـ STRUGGLING_CATEGORIES في الخادم. rule: متى يُعدّ الطالب متعثّرًا. alert: نص التنبيه المقترح
const CATEGORIES = {
  recitation: { tile: 'التسميع', rule: (c) => `مرّ ${daysText(c.recitation_days)} أو أكثر بلا تسميع`, value: (s) => (s.days_since == null ? 'لم يسمّع بعد' : s.days_since === 0 ? 'سمّع اليوم' : `${daysText(s.days_since)} بلا تسميع`),
    alert: 'لم يُسجَّل لك تسميع منذ عدة أيام. يرجى الحضور والتسميع لمشرفك.' },
  prayers: { tile: 'الصلوات', rule: (c) => `أقل من ${prayersText(c.prayers_min)} في ورق المتابعة`, value: (s) => (s.prayers ? prayersText(s.prayers) : 'لا صلوات مسجّلة'),
    alert: 'عدد الصلوات المسجّلة في ورقة متابعتك أقل من المطلوب. حافظ على صلواتك.' },
  sitting: { tile: 'الجلوس', rule: (c) => `أقل من ${daysText(c.sitting_min)} جلوسًا مع القرآن`, value: (s) => (s.sitting ? `جلس ${daysText(s.sitting)}` : 'لا جلوس مسجّل'),
    alert: 'أيام الجلوس مع القرآن أقل من المطلوب. خصّص وقتًا يوميًا لكتاب الله.' },
  attendance: { tile: 'الحضور', rule: (c) => `حضوره أقل من ${c.attendance_min_rate}%`, value: (s) => (s.attendance_total ? `حضر ${s.attendance_present} من ${s.attendance_total}` : 'لا حضور مسجّل'),
    alert: 'نسبة حضورك أقل من الحد المطلوب. يرجى الالتزام بالحضور.' },
  all: { tile: 'كل شيء', rule: () => 'متعثّر في الأقسام الأربعة معًا', value: (s) => `${s.failed_count} من 4 أقسام`,
    alert: 'لاحظنا تراجعًا في التسميع والصلوات والجلوس مع القرآن والحضور. يرجى المتابعة مع مشرفك.' },
};
const PERIODS = [['week', 'الأسبوع'], ['month', 'الشهر'], ['term', 'الفصل']];
const CRITERIA = [
  ['recitation_days', 'أيام بلا تسميع', 'يُعدّ متعثّرًا إذا بلغها', 1, 365],
  ['prayers_min', 'أقل عدد صلوات', 'في ورق المتابعة خلال المدة', 0, 1000],
  ['sitting_min', 'أقل أيام جلوس', 'مع القرآن خلال المدة', 0, 1000],
  ['attendance_min_rate', 'أقل نسبة حضور %', 'خلال المدة', 0, 100],
];

const CriteriaSheet = ({ open, criteria, onClose, onSaved }) => {
  const [form, setForm] = useState(criteria);
  const [busy, save] = useSave();
  useEffect(() => { if (open) setForm(criteria); }, [open]);
  const submit = () => save(async () => {
    await axios.put(`${API}/settings/struggling-criteria`, Object.fromEntries(CRITERIA.map(([k]) => [k, Number(form[k])])));
    toast.success('حُفظت المقاييس');
    await onSaved();
  }, 'لم تُحفظ المقاييس');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="مقاييس التعثّر" subtitle="تُطبّق على كل المجموعات، ويراها المشرفون كذلك" testId="criteria-sheet"
      footer={<MainButton onClick={submit} busy={busy} data-testid="criteria-save">حفظ المقاييس</MainButton>}>
      <FormCard>
        {CRITERIA.map(([key, label, hint, min, max]) => (
          <FormRow key={key} label={label} hint={hint} htmlFor={`criteria-${key}`}><Stepper id={`criteria-${key}`} label={label} value={form[key]} onChange={(v) => setForm((f) => ({ ...f, [key]: v }))} min={min} max={max} by={key === 'attendance_min_rate' ? 5 : 1} /></FormRow>
        ))}
      </FormCard>
    </PhoneSheet>
  );
};

// إرسال تنبيه: لمن اختيروا، والنص المكتوب هو ما يصلهم
const AlertSheet = ({ open, list, only, category, onClose, onSent }) => {
  const [picked, setPicked] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setPicked(only ? [only.student_id] : list.map((s) => s.student_id)); setMessage(CATEGORIES[category].alert); } }, [open]);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((i) => i !== id) : [...p, id]));
  const allOn = picked.length === list.length;
  const submit = () => save(async () => {
    await axios.post(`${API}/reports/struggling-students/alert`, { student_ids: picked, category, message: message.trim() });
    toast.success(only ? `وصل التنبيه إلى ${only.name}` : `أُرسل التنبيه إلى ${students(picked.length)}`);
    onSent(picked);
  }, 'لم يُرسل التنبيه');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="إرسال تنبيه" subtitle={only ? only.name : 'يصل إشعارًا لكل من تختاره'} testId="alert-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!picked.length || !message.trim()} data-testid="alert-send"><BellRing className="w-5 h-5" />{!picked.length ? 'اختر الطلاب' : only ? 'إرسال التنبيه' : `إرسال إلى ${students(picked.length)}`}</MainButton>}>
      <TextArea label="نص التنبيه" value={message} onChange={(e) => setMessage(e.target.value)} data-testid="alert-message" />
      {!only && (
        <section>
          <div className="flex items-center justify-between"><h3 className="px-1 font-bold text-foreground">الطلاب</h3><button type="button" onClick={() => setPicked(allOn ? [] : list.map((s) => s.student_id))} data-testid="alert-all" className="h-11 px-2 text-sm font-bold text-brand">{allOn ? 'إلغاء التحديد' : `تحديد الكل (${list.length})`}</button></div>
          <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
            {list.map((s) => (
              <li key={s.student_id}><button type="button" role="checkbox" aria-checked={picked.includes(s.student_id)} onClick={() => toggle(s.student_id)} data-testid="alert-student" className="w-full min-h-[52px] px-3 py-2 flex items-center gap-3 text-right font-bold text-foreground active:bg-muted"><Box on={picked.includes(s.student_id)} />{s.name}</button></li>
            ))}
          </ul>
        </section>
      )}
    </PhoneSheet>
  );
};

// الطلاب المتعثّرون في الجوال: القسم بعدده، والقائمة تبدأ بالأشد، والتنبيه لطالب أو للجميع
const StrugglingPhone = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [category, setCategory] = useKept('struggling-category', 'recitation');
  const [period, setPeriod] = useKept('struggling-period', 'week');
  const [picked, setGroup] = useKept('struggling-group', '');
  const { data: groups = [] } = usePageData(`${user.id}:group-names`, () => get('/groups'));
  const group = groups.length > 0 && !groups.some((g) => g.id === picked) ? '' : picked; // مجموعة حُذفت
  const params = { period, ...(group && { group_id: group }) };
  const { data: summary, load: loadSummary } = usePageData(`${user.id}:struggling:${group}:${period}`, () => get('/reports/struggling-students/summary', params));
  const { data: report, failed, load } = usePageData(`${user.id}:struggling:${group}:${period}:${category}`, () => get('/reports/struggling-students', { ...params, category }));
  const [alert, setAlert] = useState({ open: false, only: null });
  const [sent, setSent] = useState([]); // من أُرسل لهم تنبيه الآن
  const [editing, setEditing] = useState(false);
  const canOpen = can(user, 'students');
  const now = CATEGORIES[category];
  const list = report?.students || [];
  const wasSent = (id) => sent.includes(`${category}:${id}`);

  return (
    <div className="space-y-3" data-testid="struggling-phone">
      <Tiles cols="grid-cols-5" label="قسم التعثّر" testId="struggling" value={category} onChange={setCategory} tiles={Object.entries(CATEGORIES).map(([key, c]) => [key, c.tile, summary?.counts?.[key], key === 'all' ? RED : AMBER])} />
      <Segments items={PERIODS} value={period} onChange={setPeriod} label="المدة" testId="struggling-period" />
      {groups.length > 1 && <Pick value={group} onChange={setGroup} label="المجموعة" testId="struggling-group" className="block" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name])]} />}
      {failed && <LoadFailed />}
      {!report ? (!failed && <Loading rows={[44, 76, 76]} testId="struggling-loading" />) : (
        <>
          <div className="flex items-center justify-between gap-2 min-h-[44px]">
            <p className="px-1 text-sm text-muted-foreground" data-testid="struggling-rule">{now.rule(report.criteria)}</p>
            {user.role === 'admin' && <button type="button" onClick={() => setEditing(true)} data-testid="struggling-criteria" className="h-11 px-2 text-sm font-bold text-brand flex items-center gap-1.5 shrink-0"><Settings2 className="w-4 h-4" />المقاييس</button>}
          </div>
          {list.length === 0 ? <Empty icon={CheckCircle2}>لا أحد متعثّر هنا</Empty> : (
            <>
              <button type="button" onClick={() => setAlert({ open: true, only: null })} data-testid="struggling-alert" className={`${secondary} w-full`}><BellRing className="w-5 h-5" />إرسال تنبيه لعدة طلاب</button>
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {list.map((s) => (
                  <li key={s.student_id} className="flex items-center" data-testid="struggling-row">
                    <button type="button" disabled={!canOpen} onClick={() => navigate(`/student/${s.student_id}`)} data-testid="struggling-open" className="flex-1 min-w-0 min-h-[76px] px-3 py-2.5 text-right active:bg-muted disabled:active:bg-transparent">
                      <span className="flex items-baseline justify-between gap-2"><span className="min-w-0 truncate font-bold text-foreground">{s.name}</span><span className={`text-sm font-bold shrink-0 ${AMBER}`}>{now.value(s)}</span></span>
                      <span className="block truncate text-xs leading-5 text-muted-foreground">{s.group_name}{s.last_recitation ? ` · آخر تسميع ${formatDate(s.last_recitation)}` : category === 'recitation' ? '' : ' · لم يسمّع بعد'}</span>
                      <span className="block text-xs leading-5 text-muted-foreground">متعثّر في {s.reasons.length === 4 ? 'الأقسام الأربعة' : s.reasons.join('، ')}</span>
                    </button>
                    {wasSent(s.student_id) ? <span className="w-14 text-center text-xs font-bold text-brand shrink-0" data-testid="struggling-sent">أُرسل</span> : (
                      <button type="button" onClick={() => setAlert({ open: true, only: s })} aria-label={`تنبيه ${s.name}`} data-testid="struggling-bell" className="w-14 h-14 rounded-xl flex items-center justify-center text-muted-foreground shrink-0 active:bg-muted"><BellRing className="w-5 h-5" /></button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <CriteriaSheet open={editing} criteria={report.criteria} onClose={() => setEditing(false)} onSaved={async () => { await Promise.all([load(), loadSummary()]); setEditing(false); }} />
        </>
      )}
      <AlertSheet open={alert.open} list={list} only={alert.only} category={category} onClose={() => setAlert((a) => ({ ...a, open: false }))}
        onSent={(ids) => { setSent((x) => [...x, ...ids.map((id) => `${category}:${id}`)]); setAlert((a) => ({ ...a, open: false })); }} />
    </div>
  );
};

export default StrugglingPhone;
