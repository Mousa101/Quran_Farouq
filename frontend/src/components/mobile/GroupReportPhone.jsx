import { Link } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, FileBarChart, FileDown, Loader2, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import { dateOfWeekDay, getCurrentWeekStart, toYmd } from '../../lib/trackingWeek';
import { DateField, FormCard, FormRow, shortDate } from './FormParts';
import { card, Hero, HeroFigures, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, secondary } from './ListParts';
import { AMBER, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const PERIODS = [['week', 'هذا الأسبوع'], ['month', 'هذا الشهر'], ['last', 'الشهر الماضي'], ['days30', 'آخر 30 يومًا'], ['custom', 'فترة أخرى']];
const rangeOf = (period) => {
  const today = jordanToday();
  const monthStart = `${today.slice(0, 8)}01`;
  if (period === 'week') return [getCurrentWeekStart(), today];
  if (period === 'days30') return [toYmd(dateOfWeekDay(today, -29)), today];
  if (period === 'last') { const end = toYmd(dateOfWeekDay(monthStart, -1)); return [`${end.slice(0, 8)}01`, end]; }
  return [monthStart, today];
};

const percent = (p) => (p == null ? '-' : `${p}%`);
const tone = (p) => (p == null ? 'text-muted-foreground' : p >= 85 ? 'text-brand' : p >= 65 ? AMBER : RED);
const times = (n) => countAr(n, ['مرة', 'مرتين', 'مرات', 'مرة']);

const Figure = ({ label, value, detail }) => (
  <span className="block text-center">
    <span className="block text-[11px] leading-4 text-muted-foreground">{label}</span>
    <span className={`block text-lg font-bold leading-6 ${tone(value)}`} dir="ltr">{percent(value)}</span>
    <span className="block text-[11px] leading-4 text-muted-foreground">{detail}</span>
  </span>
);

const StudentRow = ({ row: r }) => {
  const missing = r.sheets < r.sheets_expected;
  const away = [r.absent > 0 && `غاب ${times(r.absent)}`, r.excused > 0 && `بعذر ${times(r.excused)}`].filter(Boolean).join(' · ');
  return (
    <li>
      <Link to={`/student/${r.student_id}`} data-testid="report-row" className="block px-3 py-3 active:bg-muted">
        <span className="flex items-center gap-2">
          <span className="flex-1 min-w-0 truncate font-bold text-foreground">{r.name}</span>
          <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
        </span>
        {(r.sheets_expected > 0 || away) && (
          <span className="block text-xs leading-5 text-muted-foreground">
            {r.sheets_expected > 0 && <span className={missing ? AMBER : ''}>{r.sheets === 0 ? 'لم يسلّم أي ورقة' : missing ? `سلّم ${r.sheets} من ${countAr(r.sheets_expected, ['ورقة', 'ورقتين', 'أوراق', 'ورقة'])}` : 'سلّم كل أوراقه'}</span>}
            {r.sheets_expected > 0 && away && ' · '}{away}
          </span>
        )}
        <span className="mt-2 grid grid-cols-3 gap-1">
          <Figure label="الصلاة" value={r.prayers_pct} detail={r.prayers_max ? `${r.prayers} من ${r.prayers_max}` : 'لا ورق بعد'} />
          <Figure label="الجلوس مع القرآن" value={r.sitting_pct} detail={r.sitting_max ? `${r.sitting_days} من ${countAr(r.sitting_max, ['يوم', 'يومين', 'أيام', 'يومًا'])}` : 'لا ورق بعد'} />
          <Figure label="الحضور" value={r.attendance_pct} detail={r.attendance_days ? `${r.present} من ${countAr(r.attendance_days, ['يوم واحد', 'يومين', 'أيام', 'يومًا'])}` : 'لم يُسجَّل'} />
        </span>
      </Link>
    </li>
  );
};

const Report = ({ group, from, to }) => {
  const { user } = useAuth();
  const [exporting, exportFile] = useSave();
  const params = { group_id: group, date_from: from, date_to: to };
  const { data, failed } = usePageData(`${user.id}:group-report:${group}:${from}:${to}`, () => axios.get(`${API}/reports/group-report`, { params }).then((r) => r.data));
  const download = () => exportFile(async () => {
    const res = await axios.get(`${API}/reports/group-report/export`, { params, responseType: 'blob' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(new Blob([res.data]));
    link.download = `تقرير_${data.group.name}_${from}_${to}.xlsx`;
    link.click();
  }, 'لم يُحمّل الملف');

  if (!data) return failed ? <LoadFailed /> : <Loading rows={[150, 110, 110, 110]} testId="report-loading" />;
  const { summary: s, rows } = data;
  return (
    <>
      {failed && <LoadFailed />}
      {rows.length === 0 ? <Empty icon={Users}>لا يوجد طلاب في هذه الشعبة</Empty> : (
        <>
          <Hero data-testid="report-hero">
            <p className="font-bold">متوسط الشعبة</p>
            <p className="text-sm opacity-90">{shortDate(from)} إلى {shortDate(to)} · {data.lesson_days ? countAr(data.lesson_days, ['يوم دوام واحد', 'يوما دوام', 'أيام دوام', 'يوم دوام']) : 'لا دوام مسجّل'}</p>
            <HeroFigures items={[{ label: 'الصلاة', value: percent(s.prayers_pct) }, { label: 'الجلوس مع القرآن', value: percent(s.sitting_pct) }, { label: 'الحضور', value: percent(s.attendance_pct) }]} />
            <p className="mt-3 text-sm opacity-90" data-testid="report-sheets">{s.sheets_expected ? `ورق المتابعة: سُلّم ${s.sheets_submitted} من ${s.sheets_expected}` : 'ورق هذه الفترة لم يحن تسليمه بعد'}</p>
          </Hero>
          <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid="report-list">{rows.map((r) => <StudentRow key={r.student_id} row={r} />)}</ul>
          <button type="button" onClick={download} disabled={exporting} data-testid="report-excel" className={`${secondary} w-full`}>{exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileDown className="w-5 h-5 text-brand" />}تحميل Excel</button>
        </>
      )}
    </>
  );
};

// تقرير الشعبة في الجوال: الصلاة والجلوس مع القرآن (من ورق المتابعة) والحضور لكل طالب في فترة
const GroupReportPhone = () => {
  const { user } = useAuth();
  const [picked, setGroup] = useKept('report-group', '');
  const [period, setPeriod] = useKept('report-period', 'month');
  const [custom, setCustom] = useKept('report-custom', ['', '']);
  const { data: groups, failed } = usePageData(`${user.id}:group-names`, () => axios.get(`${API}/groups`).then((r) => r.data));
  if (!groups) return failed ? <LoadFailed /> : <Loading rows={[44, 150, 110, 110]} testId="report-loading" />;
  if (groups.length === 0) return <Empty icon={FileBarChart}>لا توجد مجموعات</Empty>;

  const group = groups.some((g) => g.id === picked) ? picked : groups[0].id;
  const [from, to] = period === 'custom' ? custom : rangeOf(period);
  const pickPeriod = (p) => { if (p === 'custom') setCustom([from, to]); setPeriod(p); }; // تبدأ من الفترة المعروضة
  const problem = !from || !to ? 'اختر بداية الفترة ونهايتها' : from > to ? 'بداية الفترة بعد نهايتها' : '';

  return (
    <div className="space-y-3" data-testid="group-report-phone">
      <div className="flex gap-2">
        {groups.length > 1 && <Pick value={group} onChange={setGroup} label="الشعبة" testId="report-group" className="flex-1" options={groups.map((g) => [g.id, g.name])} />}
        <Pick value={period} onChange={pickPeriod} label="الفترة" testId="report-period" className={groups.length > 1 ? 'w-40 shrink-0' : 'flex-1'} options={PERIODS} />
      </div>
      {period === 'custom' && (
        <FormCard>
          <FormRow label="من"><DateField id="report-from" label="من" value={from} onChange={(v) => setCustom([v, to])} /></FormRow>
          <FormRow label="إلى"><DateField id="report-to" label="إلى" value={to} onChange={(v) => setCustom([from, v])} /></FormRow>
        </FormCard>
      )}
      {problem ? <p className={`px-1 text-sm font-bold ${RED}`} data-testid="report-problem">{problem}</p> : <Report group={group} from={from} to={to} />}
    </div>
  );
};

export default GroupReportPhone;
