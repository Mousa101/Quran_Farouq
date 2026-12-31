import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { AlertTriangle, ChevronLeft, FileDown, FileText, Pencil, PhoneCall, RefreshCw, Star, Target, UserX } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { hiddenPathsFor } from '../../lib/navItems';
import { canOpenRoute } from '../../lib/permissions';
import { TONES } from '../../lib/phoneNav';
import { formatDate } from '../../lib/utils';
import MemorizationPlanDialog from '../MemorizationPlanDialog';
import { FormCard, SwitchRow } from './FormParts';
import { card, HeroSkeleton, LoadFailed, Section, StatTiles } from './HomeParts';
import { Empty, Loading, secondary, Segments } from './ListParts';
import PhoneSheet, { MainButton, RED } from './PhoneSheet';
import { Mufassal, nextNewText, ofPages, orderText, reviewText } from './PlanParts';
import StudentDataForm from './StudentDataForm';
import { attendanceRow, recitationRow, SheetRow } from './StudentLogs';
import { JuzMap, Line, LogList, PersonalCards, StudentHero, WarningCard } from './StudentParts';
import StudentTermRecord from './StudentTermRecord';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const TABS = [['hifz', 'الحفظ'], ['recitation', 'التسميع'], ['attendance', 'الحضور'], ['info', 'بياناته']];
const LOG_FIRST = 8;
const RECORDS = [['attendance', 'الحضور'], ['recitations', 'التسميع']];

const NO_RECITATION = { present: 'حضر، ولم يُسجَّل له تسميع', absent: 'غاب عن الدوام', excused: 'غاب بعذر' };
const fetchStudent = async (id) => {
  try {
    const [profile, stats, hifz, warnings, annual, term] = await Promise.all([
      get(`/students/${id}/profile`), get(`/statistics/student/${id}`), get(`/students/${id}/hifz-status`), get(`/students/${id}/warnings`),
      get(`/students/${id}/annual-competition`).catch(() => []), get('/terms/active').catch(() => null)]);
    const recitations = profile.recitation_records.map((r) => ({ ...r, day: r.record_date || String(r.created_at).slice(0, 10) }))
      .concat(profile.attendance_records.filter((a) => stats.recitation.unrecorded_days.some((d) => d.date === a.date)).map((a) => ({ id: a.id, day: a.date, term_id: a.term_id, did_not_recite: true, notes: NO_RECITATION[a.status] }))).sort((a, b) => b.day.localeCompare(a.day));
    const sheets = [...profile.tracking_sheets].sort((a, b) => b.week_start.localeCompare(a.week_start));
    return { ...profile, recitations, sheets, stats, hifz, warnings, annual, term };
  } catch (e) {
    if (e.response?.status === 404) return { missing: 'هذا الطالب لم يعد موجودًا' };
    if (e.response?.status === 403) return { missing: 'هذا الطالب ليس في مجموعاتك' };
    throw e;
  }
};

const planState = (s) => ({
  achieved: ['حقّق الهدف', 'text-brand'], ahead: ['متقدم', 'text-brand'], on_track: ['على المسار', 'text-brand'], behind: [`متأخر ${ofPages(Math.ceil(s.behind_by))}`, RED],
}[s.status]);

// خطة الحفظ كما كتبها المشرف، والتسميع القادم حسبها
const PlanCard = ({ hifz }) => {
  const { plan, plan_status: status, suggestion, review_suggestion: review } = hifz;
  const isNew = plan.include_new !== false;
  const isReview = plan.include_review !== false;
  const [stateText, tone] = status ? planState(status) : [];
  const each = [isNew && `حفظ ${ofPages(plan.pages_per_session || 1)}`, isReview && (plan.review_pages > 0 ? `مراجعة ${ofPages(plan.review_pages)}` : isNew ? 'مراجعة' : 'مراجعة بلا مقدار محدد')].filter(Boolean).join('، و');
  return (
    <FormCard data-testid="student-plan">
      {isNew && plan.target_pages > 0 && <Line label="الهدف">{status ? `${status.done} من ${ofPages(plan.target_pages)}` : ofPages(plan.target_pages)}</Line>}
      {status && <Line label="تقدّمه"><span className={tone} data-testid="student-plan-state">{stateText}</span></Line>}
      {plan.target_date && <Line label="حتى">{formatDate(plan.target_date)}</Line>}
      <Line label="في كل تسميع">{each}</Line>
      {isNew && <Line label="ترتيب الحفظ">{orderText(plan)}</Line>}
      {suggestion && <Line label="الحفظ القادم">{nextNewText(suggestion)}</Line>}
      {review && <Line label="المراجعة القادمة">{reviewText(review)}</Line>}
      {plan.start_date && <Line label="بدأت">{formatDate(plan.start_date)}</Line>}
      {plan.notes && <p className="px-4 py-3 text-sm leading-6 text-foreground whitespace-pre-line break-words">{plan.notes}</p>}
    </FormCard>
  );
};

const HifzTab = ({ data, onPlan, canAssess }) => {
  const { student, stats: { memorization: m, recitation: r }, hifz, annual } = data;
  const weak = student.weak_juz || [];
  const assessed = student.initial_assessment_done || hifz.previous_juz.length > 0;
  return (
    <>
      <Section title="خطة الحفظ" action={hifz.plan && <button type="button" onClick={onPlan} data-testid="student-plan-edit" className="h-11 -my-2 px-2 text-sm font-bold text-brand flex items-center gap-1.5"><Pencil className="w-4 h-4" />تعديل</button>}>
        {hifz.plan ? <PlanCard hifz={hifz} /> : (
          <button type="button" onClick={onPlan} data-testid="student-plan-new" className={`${secondary} w-full`}><Target className="w-5 h-5 text-brand" />كتابة خطة حفظ له</button>
        )}
      </Section>
      {hifz.mufassal && <Mufassal mufassal={hifz.mufassal} />}
      <Section title="أجزاؤه">
        <JuzMap hifz={hifz} weak={weak} />
        <div className="mt-2"><StatTiles items={[{ label: 'صفحة قبل الفصل', value: m.total_previous }, { label: 'حفظ جديد', value: m.new_pages }, { label: 'مراجعة', value: r.total_review_pages }]} /></div>
        {canAssess && <Link to={`/initial-assessment?student=${student.id}`} data-testid="student-assess" className={`${secondary} w-full mt-2`}><RefreshCw className="w-5 h-5 text-brand" />{assessed ? 'إعادة التقييم' : 'تقييم حفظه'}</Link>}
      </Section>
      {annual.length > 0 && (
        <Section title="المسابقة السنوية">
          <ul className={`${card} divide-y divide-border`} data-testid="student-annual">
            {annual.map((a) => (
              <li key={a.id} className="min-h-[52px] px-4 py-2 flex items-center gap-3">
                <span className="flex-1 min-w-0"><span className="block font-bold text-foreground">{a.year}</span>{a.level && <span className="block text-xs text-muted-foreground">{a.level}</span>}</span>
                {a.score != null && <b className="text-foreground">{a.score}</b>}
                {typeof a.passed === 'boolean' && <b className={`text-sm ${a.passed ? 'text-brand' : RED}`}>{a.passed ? 'ناجح' : 'راسب'}</b>}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
};

const NoLog = ({ children }) => <p className={`${card} px-4 py-4 text-sm text-muted-foreground`}>{children}</p>;

const RecitationTab = ({ data: { stats: { recitation: r }, recitations } }) => (
  <div className="space-y-2">
    <StatTiles items={[{ label: 'يوم سمّع فيه', value: r.recitation_days }, { label: 'يوم لم يسمّع فيه', value: r.did_not_recite_days }, { label: 'يوم اجتاز فيه', value: r.passed_days }]} />
    {recitations.length === 0 ? <NoLog>لا يوجد تسميع مسجّل بعد.</NoLog> : <LogList items={recitations} render={recitationRow} first={LOG_FIRST} testId="student-recitations" />}
  </div>
);

const AttendanceTab = ({ data: { stats: { attendance: a }, attendance_records: days } }) => (
  <div className="space-y-2">
    <StatTiles items={[{ label: 'يوم حضور', value: a.present }, { label: 'غياب', value: a.absent }, { label: 'غياب بعذر', value: a.excused }]} />
    {days.length === 0 ? <NoLog>لا يوجد حضور مسجّل بعد.</NoLog> : <LogList items={days} render={attendanceRow} first={LOG_FIRST} lessText="آخر الأيام فقط" testId="student-attendance" />}
  </div>
);

// ما يسجّله الطالب المساعد لمجموعته. إطفاء الاثنين يلغي المساعدة
const AssistantSheet = ({ student, open, onClose, onSaved }) => {
  const [perms, setPerms] = useState([]);
  const [busy, save] = useSave();
  const now = (student.is_group_assistant && student.assistant_permissions) || [];
  useEffect(() => { if (open) setPerms(now); }, [open]);
  const same = perms.length === now.length && perms.every((p) => now.includes(p));
  const submit = () => save(async () => {
    const { data } = await axios.put(`${API}/students/${student.id}/assistant`, { enabled: perms.length > 0, permissions: perms });
    toast.success(data.message);
    await onSaved();
    onClose();
  }, 'لم يُحفظ التغيير');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="مساعد المشرف" subtitle={student.name} testId="assistant-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={same} data-testid="assistant-save">{perms.length || !now.length ? 'حفظ' : 'إلغاء المساعدة'}</MainButton>}>
      <p className="px-1 text-sm leading-6 text-muted-foreground">يسجّل لطلاب مجموعته فقط، ويظهر ما يسجّله عند المشرف كأنه سجّله بنفسه.</p>
      <FormCard>
        {RECORDS.map(([key, label]) => <SwitchRow key={key} id={`assistant-${key}`} label={`يسجّل ${label}`} checked={perms.includes(key)} onChange={(on) => setPerms((p) => (on ? [...p, key] : p.filter((k) => k !== key)))} />)}
      </FormCard>
    </PhoneSheet>
  );
};

const InfoTab = ({ data: { student, group }, onEdit, onAssistant }) => {
  const helps = student.is_group_assistant ? RECORDS.filter(([k]) => student.assistant_permissions?.includes(k)).map(([, label]) => label) : [];
  return (
    <div className="space-y-3">
      <button type="button" onClick={onEdit} data-testid="student-edit" className={`${secondary} w-full`}><Pencil className="w-4 h-4" />تعديل بياناته</button>
      <PersonalCards data={student} group={group?.name} />
      {onAssistant && (
        <button type="button" onClick={onAssistant} data-testid="student-assistant" className={`${card} w-full min-h-[64px] px-4 py-2 flex items-center gap-3 text-right active:bg-muted`}>
          <span className="flex-1 min-w-0"><span className="block font-bold text-foreground">مساعد المشرف</span><span className={`block text-xs leading-5 ${helps.length ? 'text-brand font-bold' : 'text-muted-foreground'}`}>{helps.length ? `يسجّل ${helps.join(' و')} لمجموعته` : 'ليس مساعدًا'}</span></span>
          <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
        </button>
      )}
    </div>
  );
};

const tile = `${card} h-[68px] flex flex-col items-center justify-center gap-1 text-xs font-bold text-foreground active:bg-muted`;

// صفحة الطالب في الجوال (المشرف والمدير): حفظه وتسميعه وحضوره وبياناته.
// نقاطه في «نقاط الطلاب»، وأوراقه في «ورق المتابعة»، والتواصل مع أهله في صفحته؛ وهنا روابطها فقط
const StudentPagePhone = () => {
  const { studentId } = useParams();
  const { user, uiSettings } = useAuth();
  const [tab, setTab] = useKept(`student-tab:${studentId}`, 'hifz');
  const [sheet, setSheet] = useState(''); // warnings, sheets, plan, edit, assistant
  const { data, failed, load } = usePageData(`${user.id}:student:${studentId}`, () => fetchStudent(studentId));
  const name = data?.student?.name;
  const forPlan = useMemo(() => ({ id: studentId, name }), [studentId, name]); // ثابت: تحديث الصفحة كل دقيقة لا يمسح ما يُكتب في الخطة
  if (!data) return failed ? <LoadFailed /> : <div className="space-y-3"><Loading rows={[64]} /><HeroSkeleton /><Loading rows={[68, 44, 260]} testId="student-loading" /></div>;
  if (data.missing) return <Empty icon={UserX}>{data.missing}</Empty>;

  const { student, group, is_mine: mine = true, warnings, sheets } = data;
  const hidden = hiddenPathsFor(user.role, uiSettings);
  const opens = (path) => mine && !hidden.includes(path) && canOpenRoute(user, path);
  const close = () => setSheet('');
  const saveInfo = async (body) => {
    await axios.put(`${API}${user.role === 'sheikh' ? '/sheikh' : ''}/students/${studentId}`, body);
    await load();
  };
  const print = () => {
    const title = document.title;
    document.title = `سجل ${student.name}`; // اسم ملف PDF
    window.print();
    setTimeout(() => { document.title = title; }, 1000);
  };
  const toSheets = user.role === 'sheikh' && opens('/tracking'); // المدير ليس له صفحة أوراق، فيقرؤها هنا

  return (
    <>
      <div className="space-y-3 print:hidden" data-testid="student-page">
        {failed && <LoadFailed />}
        <div className="flex items-center gap-3 px-1">
          <img src={avatarSrc(student.profile_image, 'student')} onError={onAvatarError('student')} alt="" className="w-14 h-14 rounded-full object-cover bg-muted border border-border shrink-0" />
          <span className="flex-1 min-w-0"><h2 className="text-lg font-bold leading-6 text-foreground break-words">{student.name}</h2><span className="block text-sm text-muted-foreground truncate">{group?.name || 'بلا مجموعة'}</span></span>
        </div>
        <StudentHero title="مجموع حفظه" stats={data.stats} hifz={data.hifz} />
        {warnings.length > 0 && (
          <button type="button" onClick={() => setSheet('warnings')} data-testid="student-warnings" className={`${card} w-full min-h-[56px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted`}>
            <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONES.pink}`}><AlertTriangle className="w-5 h-5" /></span>
            <span className="flex-1 text-sm font-medium text-foreground">عليه {countAr(warnings.length, ['إنذار واحد', 'إنذاران', 'إنذارات', 'إنذارًا'])}</span>
            <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
          </button>
        )}
        <div className="grid grid-flow-col auto-cols-fr gap-2" data-testid="student-links">
          {toSheets ? <Link to={`/tracking?student=${studentId}`} data-testid="student-to-sheets" className={tile}><FileText className="w-5 h-5 text-brand" />ورقه</Link>
            : sheets.length > 0 && <button type="button" onClick={() => setSheet('sheets')} data-testid="student-sheets" className={tile}><FileText className="w-5 h-5 text-brand" />ورقه</button>}
          {opens('/points-manager') && <Link to={`/points-manager?student=${studentId}`} data-testid="student-to-points" className={tile}><Star className="w-5 h-5 text-brand" />نقاطه</Link>}
          {opens('/parent-contacts') && <Link to={`/parent-contacts?student=${studentId}`} data-testid="student-to-contacts" className={tile}><PhoneCall className="w-5 h-5 text-brand" />أهله</Link>}
          <button type="button" onClick={print} data-testid="student-print" className={tile}><FileDown className="w-5 h-5 text-brand" />سجل PDF</button>
        </div>
        <Segments items={TABS} value={tab} onChange={setTab} label="أقسام صفحة الطالب" testId="student-tab" />
        <div className="space-y-5 pt-1">
          {tab === 'hifz' && <HifzTab data={data} onPlan={() => setSheet('plan')} canAssess={opens('/initial-assessment')} />}
          {tab === 'recitation' && <RecitationTab data={data} />}
          {tab === 'attendance' && <AttendanceTab data={data} />}
          {tab === 'info' && <InfoTab data={data} onEdit={() => setSheet('edit')} onAssistant={mine && student.group_id ? () => setSheet('assistant') : null} />}
        </div>

        <PhoneSheet open={sheet === 'warnings'} onClose={close} title="الإنذارات" subtitle={student.name} testId="warnings-sheet"><ul className="space-y-2">{warnings.map((w) => <WarningCard key={w.id} warning={w} />)}</ul></PhoneSheet>
        <PhoneSheet open={sheet === 'sheets'} onClose={close} title="ورق المتابعة" subtitle={student.name} testId="sheets-sheet"><ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">{sheets.map((s) => <SheetRow key={s.id} sheet={s} />)}</ul></PhoneSheet>
        <MemorizationPlanDialog student={forPlan} open={sheet === 'plan'} onOpenChange={(o) => { if (!o) close(); }} onSaved={load} />
        <StudentDataForm data={student} open={sheet === 'edit'} onClose={close} onSubmit={saveInfo} />
        <AssistantSheet student={student} open={sheet === 'assistant'} onClose={close} onSaved={load} />
      </div>
      <StudentTermRecord student={student} group={group} points={data.stats.total_points} term={data.term} attendance={data.attendance_records} recitations={data.recitations} sheets={sheets} />
    </>
  );
};

export default StudentPagePhone;
