import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, BarChart3, ChevronLeft, FileDown, Loader2, SlidersHorizontal, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { SCHOOL_GRADES } from '../../lib/constants';
import { hiddenPathsFor } from '../../lib/navItems';
import { formatMinutes, PRAYERS } from '../../lib/trackingWeek';
import { decimal, FormCard, FormRow } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, Segments, studentsText } from './ListParts';
import PhoneSheet, { MainButton, SideButton } from './PhoneSheet';
import StatsWeeks from './StatsWeeks';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

const pages = ['صفحة', 'صفحتان', 'صفحات', 'صفحة'];
const days = ['يوم', 'يومان', 'أيام', 'يومًا'];
// وحدة العدد تحته: «3 صفحات»، «12 صفحة»
const unit = (n, forms) => (n === 0 ? forms[0] : n <= 2 ? forms[0] : countAr(n, forms).split(' ')[1]);
const prayers = ['صلاة', 'صلاتان', 'صلوات', 'صلاة'];
const juz = ['جزء', 'جزآن', 'أجزاء', 'جزءًا'];

// ما يُرتَّب به الطلاب: [الاسم في القائمة، وحدة العدد، حد الشريط]. القيمة نفسها من الخادم
const METRICS = {
  total_memorization: ['الحفظ الكلي', pages], new_memorization: ['الحفظ الجديد', pages], review: ['المراجعة', pages], recitation_rate: ['نسبة التسميع', '%'],
  attendance_rate: ['نسبة الحضور', '%'], attendance: ['أيام الحضور', days],
  tracking: ['عدد الأوراق', ['ورقة', 'ورقتان', 'أوراق', 'ورقة']], tracking_prayers: ['الصلوات كلها', prayers],
  ...Object.fromEntries(PRAYERS.map((p) => [`tracking_${p.key}`, [`صلاة ${p.label}`, prayers]])),
  tracking_sitting: ['أيام الجلوس مع القرآن', days], tracking_quran_minutes: ['ساعات الجلوس مع القرآن', 'time'],
  admin_tested_juz: ['المختبَرة إداريًا (المفصّل)', juz], annual_score: ['علامة المسابقة السنوية', null],
  average: ['المعدل الدراسي', '%'], grade: ['الصف', 'text'], age: ['العمر', ['سنة', 'سنتان', 'سنوات', 'سنة']], name: ['الاسم', 'text'],
};
const GROUPS = [
  ['الحفظ والتسميع', ['total_memorization', 'new_memorization', 'review', 'recitation_rate']],
  ['الحضور', ['attendance_rate', 'attendance']],
  ['ورق المتابعة', ['tracking', 'tracking_prayers', ...PRAYERS.map((p) => `tracking_${p.key}`), 'tracking_sitting', 'tracking_quran_minutes']],
  ['الاختبارات والمسابقات', ['admin_tested_juz', 'annual_score']],
  ['بيانات الطالب', ['average', 'grade', 'age', 'name']],
];
const METRIC_OPTIONS = GROUPS.map(([title, keys]) => [title, keys.map((k) => [k, METRICS[k][0]])]);
const isText = (metric) => METRICS[metric][1] === 'text';
const PERIODS = [['week', 'هذا الأسبوع'], ['month', 'هذا الشهر'], ['term', 'الكل']];

const COMPETITIONS = [['', 'الكل'], ['annual', 'المسابقة السنوية'], ['young', 'الحافظ الصغير'], ['any', 'أي مسابقة'], ['none', 'بلا مشاركة']];
const ADMIN_TESTS = [['', 'الكل'], ['tested', 'اختُبر'], ['none', 'لم يُختبر بعد'], ...[5, 10, 15, 20, 25, 30].map((n) => [String(n), countAr(n, juz)])];
const NO_FILTERS = { grade: '', average: '', competition: '', adminTest: '' };

const compare = (metric, dir) => (a, b) => {
  if (metric === 'name') return dir * a.name.localeCompare(b.name, 'ar');
  const [x, y] = metric === 'grade' ? [a, b].map((r) => { const i = SCHOOL_GRADES.indexOf(r.grade); return i < 0 ? null : i; }) : [a[metric], b[metric]];
  if (x == null || y == null) return (x == null) - (y == null); // من لا قيمة له آخرًا دائمًا
  return dir * (x - y);
};

const Value = ({ metric, row }) => {
  const [, kind] = METRICS[metric];
  const v = metric === 'name' ? row.total_memorization : row[metric];
  if (v == null || v === '') return <span className="text-sm text-muted-foreground shrink-0">لا يوجد</span>;
  if (metric === 'grade') return <b className="text-sm text-foreground shrink-0">{v}</b>;
  const forms = metric === 'name' ? pages : kind;
  return (
    <span className="text-left shrink-0">
      <span className="block text-lg font-bold leading-6 text-foreground" dir="ltr">{forms === '%' ? `${v}%` : forms === 'time' ? formatMinutes(v) : v}</span>
      {Array.isArray(forms) && <span className="block text-[11px] leading-4 text-muted-foreground">{unit(v, forms)}</span>}
    </span>
  );
};

const juzList = (list) => (list.length === 0 ? 'أجزاؤها غير محددة' : `${list.length === 1 ? 'الجزء' : 'الأجزاء'} ${list.join('، ')}`);

// سطر تحت الاسم: المجموعة، وما يشرح القيمة إن لزم
const noteOf = (r, metric, competition, showGroup) => [
  showGroup && r.group_name,
  metric === 'attendance_rate' && r.attendance > 0 && `حضر ${countAr(r.attendance, ['يومًا واحدًا', 'يومين', 'أيام', 'يومًا'])}`,
  metric === 'annual_score' && r.annual_year && `سنة ${r.annual_year}`,
  (competition || metric === 'annual_score') && r.annual_competition && `السنوية: ${juzList(r.annual_competition_juz)}`,
  competition && r.young_hafiz && `الحافظ الصغير: ${juzList(r.young_hafiz_juz)}`,
].filter(Boolean).join(' · ');

const FilterSheet = ({ open, filters, onChange, onClose, count }) => {
  const set = (patch) => onChange({ ...filters, ...patch });
  return (
    <PhoneSheet open={open} onClose={onClose} title="تصفية الطلاب" testId="stats-filters"
      footer={<><MainButton onClick={onClose} data-testid="filters-done">{count ? `عرض ${studentsText(count)}` : 'لا أحد بهذه التصفية'}</MainButton><SideButton onClick={() => onChange(NO_FILTERS)} data-testid="filters-clear">إلغاء التصفية</SideButton></>}>
      <FormCard>
        <FormRow label="الصف"><Pick value={filters.grade} onChange={(grade) => set({ grade })} label="الصف" testId="filter-grade" className="w-44" options={[['', 'كل الصفوف'], ...SCHOOL_GRADES.map((g) => [g, g])]} /></FormRow>
        <FormRow label="المعدل من (%)" htmlFor="filter-average">
          <input id="filter-average" data-testid="filter-average" inputMode="decimal" value={filters.average} onChange={(e) => set({ average: decimal(e.target.value) })} placeholder="85" dir="ltr"
            className="w-24 h-11 rounded-xl border border-border bg-transparent text-center text-base font-bold text-foreground outline-none placeholder:text-muted-foreground placeholder:font-normal" />
        </FormRow>
        <FormRow label="المسابقات"><Pick value={filters.competition} onChange={(competition) => set({ competition })} label="المسابقات" testId="filter-competition" className="w-44" options={COMPETITIONS} /></FormRow>
        <FormRow label="اختبار المفصّل"><Pick value={filters.adminTest} onChange={(adminTest) => set({ adminTest })} label="اختبار المفصّل" testId="filter-admin-test" className="w-44" options={ADMIN_TESTS} /></FormRow>
      </FormCard>
    </PhoneSheet>
  );
};

const StudentsTab = ({ group, groupsCount, filters, setFilters, filtering, setFiltering }) => {
  const { user, uiSettings } = useAuth();
  const [metric, setMetric] = useKept('stats-metric', 'total_memorization');
  const [order, setOrder] = useKept('stats-order', 'desc');
  const [period, setPeriod] = useKept('stats-period', 'term');
  const [search, setSearch] = useKept('stats-search', '');
  const [exporting, exportFile] = useSave();
  const params = { group_id: group || undefined, competition: filters.competition || undefined, admin_test: filters.adminTest || undefined, tracking_period: metric.startsWith('tracking') ? period : 'term' };
  const { data, failed } = usePageData(`${user.id}:stats:${JSON.stringify(params)}`, () => get('/reports/student-stats', params).then((r) => r.rows));

  const min = parseFloat(filters.average);
  const rows = (data || []).filter((r) => (!filters.grade || r.grade === filters.grade) && (Number.isNaN(min) || (r.average != null && r.average >= min)))
    .sort(compare(metric, order === 'desc' ? -1 : 1));
  const top = METRICS[metric][1] === '%' ? 100 : Math.max(1, ...rows.map((r) => r[metric] || 0));
  const places = isText(metric) ? null : rows.map((r) => 1 + rows.findIndex((o) => o[metric] === r[metric])); // المتساوون في المرتبة نفسها
  const q = search.trim();
  const list = rows.map((r, i) => ({ ...r, place: places && r[metric] != null ? places[i] : null })).filter((r) => r.name.includes(q));
  const pick = (m) => { setMetric(m); setOrder(isText(m) ? 'asc' : 'desc'); };
  const Direction = order === 'desc' ? ArrowDownWideNarrow : ArrowUpNarrowWide;
  const directionText = metric === 'name' ? (order === 'asc' ? 'من الألف' : 'من الياء') : order === 'desc' ? 'الأعلى أولًا' : 'الأقل أولًا';
  const download = () => exportFile(async () => {
    const res = await axios.get(`${API}/export/student-stats`, { params: { ...params, grade: filters.grade || undefined, min_average: Number.isNaN(min) ? undefined : min, sort_by: metric, order }, responseType: 'blob' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(new Blob([res.data]));
    link.download = 'إحصائيات_الطلاب.xlsx';
    link.click();
  }, 'لم يُحمّل الملف');

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Pick value={metric} onChange={pick} label="رتّب الطلاب حسب" testId="stats-metric" className="flex-1" options={METRIC_OPTIONS} />
        <button type="button" onClick={() => setOrder(order === 'desc' ? 'asc' : 'desc')} data-testid="stats-order" className="h-11 px-3 rounded-xl border border-border bg-card text-sm font-bold text-foreground flex items-center gap-1.5 shrink-0 active:bg-muted"><Direction className="w-4 h-4" />{directionText}</button>
      </div>
      {metric.startsWith('tracking') && <Segments items={PERIODS} value={period} onChange={setPeriod} label="أوراق المتابعة خلال" testId="stats-period" />}
      {rows.length > 10 && <SearchBox value={search} onChange={setSearch} testId="stats-search" />}
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[64, 64, 64, 64]} testId="stats-loading" /> : list.length === 0 ? <Empty icon={BarChart3}>{data.length ? 'لا أحد بهذه التصفية' : 'لا يوجد طلاب'}</Empty> : (
        <>
          <p className="px-1 text-sm text-muted-foreground">{studentsText(list.length)}{metric === 'name' && '، ومع كل اسم حفظه الكلي'}</p>
          <ol className={`${card} divide-y divide-border overflow-hidden`} data-testid="stats-list">
            {list.map((r) => {
              const note = noteOf(r, metric, filters.competition, !group && groupsCount > 1);
              return (
                <li key={r.student_id}>
                  <Link to={`/student/${r.student_id}`} data-testid="stats-row" className="min-h-[64px] px-3 py-2 flex items-center gap-3 active:bg-muted">
                    {places && <span className="w-7 text-center text-sm font-bold text-muted-foreground shrink-0" data-testid="stats-place">{r.place ?? '-'}</span>}
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-bold text-foreground">{r.name}</span>
                      {note && <span className="block text-xs leading-5 text-muted-foreground">{note}</span>}
                      {!isText(metric) && <span className="block mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden"><span className="block h-full rounded-full btn-brand" style={{ width: `${((r[metric] || 0) / top) * 100}%` }} /></span>}
                    </span>
                    <Value metric={metric} row={r} />
                    <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                  </Link>
                </li>
              );
            })}
          </ol>
          <button type="button" onClick={download} disabled={exporting} data-testid="stats-excel" className={`${secondary} w-full`}>{exporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileDown className="w-5 h-5 text-brand" />}تحميل Excel</button>
        </>
      )}
      {!hiddenPathsFor(user.role, uiSettings).includes('/points-manager') && <Link to="/points-manager" data-testid="stats-to-points" className={`${secondary} w-full`}><Star className="w-5 h-5 text-brand" />الترتيب حسب النقاط</Link>}
      <FilterSheet open={filtering} filters={filters} onChange={setFilters} onClose={() => setFiltering(false)} count={rows.length} />
    </div>
  );
};

// إحصائيات الطلاب في الجوال (المشرف): ترتيبهم حسب أي رقم، ومجموعاته على مدى الأسابيع.
// كانت ثلاث صفحات (إحصائيات، ترتيب، تحليلات). النقاط في «نقاط الطلاب»، والمتعثّرون في صفحتهم
const StatsPhone = () => {
  const { user } = useAuth();
  const [view, setView] = useKept('stats-view', 'students');
  const [picked, setGroup] = useKept('stats-group', '');
  const [filters, setFilters] = useKept('stats-filters', NO_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const { data: groups = [] } = usePageData(`${user.id}:group-names`, () => get('/groups'));
  const group = groups.length > 0 && !groups.some((g) => g.id === picked) ? '' : picked; // مجموعة حُذفت
  const active = Object.values(filters).filter(Boolean).length;

  return (
    <div className="space-y-3" data-testid="stats-phone">
      <Segments items={[['students', 'الطلاب'], ['weeks', 'على مدى الأسابيع']]} value={view} onChange={setView} label="نوع الإحصائيات" testId="stats-view" />
      <div className="flex gap-2">
        {groups.length > 1 && <Pick value={group} onChange={setGroup} label="المجموعة" testId="stats-group" className="flex-1" options={[['', 'كل مجموعاتي'], ...groups.map((g) => [g.id, g.name])]} />}
        {view === 'students' && (
          <button type="button" onClick={() => setFiltering(true)} data-testid="stats-filter" className={`h-11 px-4 rounded-xl border bg-card text-sm font-bold text-foreground flex items-center justify-center gap-2 shrink-0 active:bg-muted ${groups.length > 1 ? '' : 'w-full'} ${active ? 'border-foreground/40' : 'border-border'}`}>
            <SlidersHorizontal className="w-4 h-4" />{active ? `تصفية (${active})` : 'تصفية'}
          </button>
        )}
      </div>
      {view === 'students' ? <StudentsTab group={group} groupsCount={groups.length} filters={filters} setFilters={setFilters} filtering={filtering} setFiltering={setFiltering} /> : <StatsWeeks group={group} />}
    </div>
  );
};

export default StatsPhone;
