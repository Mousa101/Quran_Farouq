import axios from 'axios';
import { GraduationCap, UsersRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { canOpenRoute } from '../../lib/permissions';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, studentsText } from './ListParts';
import { ExcelButton, PAGES, placesOf, POINTS, RankRow, RECITATIONS, together } from './StatsParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

const STUDENTS = ['طالب', 'طالبان', 'طلاب', 'طالبًا'];
const some = (forms) => (n) => n > 0 && countAr(n, forms);
// ما يُقارَن به: [الاسم في القائمة، وحدة العدد، كيف يُكتب تحت الاسم حين يكون الترتيب بغيره]
const GROUP_METRICS = {
  avg_points: ['متوسط نقاط الطالب', POINTS, (v) => `متوسط النقاط ${v}`],
  total_points: ['مجموع النقاط', POINTS, (v) => `مجموعها ${v}`],
  attendance_rate: ['نسبة الحضور', '%', (v) => `الحضور ${v}%`],
  students: ['عدد الطلاب', STUDENTS, studentsText],
};
const TEACHER_METRICS = {
  avg_points: ['متوسط نقاط الطالب', POINTS, (v) => `متوسط النقاط ${v}`],
  attendance_rate: ['نسبة الحضور', '%', (v) => `الحضور ${v}%`],
  pages: ['صفحات الحفظ الجديد', PAGES, some(['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة'])],
  recitations: ['عدد التسميعات', RECITATIONS, some(['تسميع واحد', ...RECITATIONS.slice(1)])],
  tracking_rate: ['من سلّم ورق المتابعة', '%', (v) => `المتابعة ${v}%`],
  students: ['عدد الطلاب', STUDENTS, studentsText],
};

// النسبة بلا سجلات تحتها ليست صفرًا، بل لا شيء بعد
const known = (r) => ({
  ...r,
  attendance_rate: r.attendance_records ? r.attendance_rate : null,
  ...(r.students === 0 && { avg_points: null, total_points: null, tracking_rate: null }),
});

const Compare = ({ name, metrics, rows, icon, empty }) => {
  const [metric, setMetric] = useKept(`stats-${name}-metric`, 'avg_points');
  if (rows.length === 0) return <Empty icon={icon}>{empty}</Empty>;
  const kind = metrics[metric][1];
  const sorted = rows.map(known).sort((a, b) => (a[metric] == null) - (b[metric] == null) || b[metric] - a[metric] || a.name.localeCompare(b.name, 'ar'));
  const top = kind === '%' ? 100 : Math.max(1, ...sorted.map((r) => r[metric] || 0));
  const places = placesOf(sorted.map((r) => r[metric]));
  const rest = Object.entries(metrics).filter(([key]) => key !== metric);
  return (
    <>
      <Pick value={metric} onChange={setMetric} label="رتّب حسب" testId={`${name}-metric`} className="block" options={Object.entries(metrics).map(([key, [label]]) => [key, label])} />
      <ol className={`${card} divide-y divide-border overflow-hidden`} data-testid={`${name}-list`}>
        {sorted.map((r, i) => (
          <RankRow key={r.id} testId={`${name}-row`} to={r.to} place={places[i]} name={r.name} value={r[metric]} kind={kind} share={(r[metric] || 0) / top}
            notes={[r.note, rest.map(([key, [, , text]]) => r[key] != null && text(r[key])).filter(Boolean).map(together).join(' · ')]} />
        ))}
      </ol>
    </>
  );
};

const loading = <Loading rows={[44, 84, 84, 84]} testId="compare-loading" />;

export const GroupsTab = () => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:groups-ranking`, () => get('/rankings/admin', { filter_type: 'groups' }).then((r) => r.data));
  const rows = (data || []).map((g) => ({
    ...g, id: g.group_id, name: g.group_name, students: g.student_count, note: g.sheikh_name === 'غير معين' ? 'بلا مشرف' : g.sheikh_name, to: `/group-report?group=${g.group_id}`,
  }));
  return (
    <div className="space-y-3" data-testid="stats-groups">
      {failed && <LoadFailed />}
      {data ? <Compare name="groups" metrics={GROUP_METRICS} rows={rows} icon={UsersRound} empty="لا توجد مجموعات" /> : !failed && loading}
    </div>
  );
};

// shared: مجموعة لها أكثر من مشرف
export const TeachersTab = ({ shared }) => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:teachers-ranking`, () => get('/reports/teachers').then((r) => r.teachers));
  const opens = canOpenRoute(user, '/sheikh-management');
  const rows = (data || []).map((t) => ({ ...t, to: opens ? `/sheikh-management?sheikh=${t.id}` : undefined }));
  return (
    <div className="space-y-3" data-testid="stats-teachers">
      {failed && <LoadFailed />}
      {data ? <Compare name="teachers" metrics={TEACHER_METRICS} rows={rows} icon={GraduationCap} empty="لا يوجد مشرفون" /> : !failed && loading}
      {rows.length > 0 && (
        <>
          {shared && <p className="px-1 text-xs text-muted-foreground">المجموعة التي لها أكثر من مشرف يُحسب طلابها لكل واحد منهم.</p>}
          <ExcelButton path="/export/teachers" name="مقارنة_المشرفين" testId="teachers-excel" />
        </>
      )}
    </div>
  );
};
