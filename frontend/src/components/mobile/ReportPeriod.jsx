import { jordanToday } from '../../lib/day';
import { dateOfWeekDay, getCurrentWeekStart, toYmd } from '../../lib/trackingWeek';
import { DateField, FormRow } from './FormParts';

// فترة التقارير: قائمة واحدة لتقرير الشعبة وتقرير الطلاب

export const PERIODS = [['week', 'هذا الأسبوع'], ['month', 'هذا الشهر'], ['last', 'الشهر الماضي'], ['days30', 'آخر 30 يومًا'], ['custom', 'فترة أخرى']];

// [من، إلى]. custom: ما اختاره المستخدم للفترة الأخرى
export const rangeOf = (period, custom) => {
  const today = jordanToday();
  const monthStart = `${today.slice(0, 8)}01`;
  if (period === 'custom') return custom;
  if (period === 'week') return [getCurrentWeekStart(), today];
  if (period === 'days30') return [toYmd(dateOfWeekDay(today, -29)), today];
  if (period === 'last') { const end = toYmd(dateOfWeekDay(monthStart, -1)); return [`${end.slice(0, 8)}01`, end]; }
  return [monthStart, today];
};

export const periodProblem = ([from, to]) => (!from || !to ? 'اختر بداية الفترة ونهايتها' : from > to ? 'بداية الفترة بعد نهايتها' : '');

export const PeriodDates = ({ dates: [from, to], onChange, testId }) => (
  <>
    <FormRow label="من"><DateField id={`${testId}-from`} label="من" value={from} onChange={(v) => onChange([v, to])} /></FormRow>
    <FormRow label="إلى"><DateField id={`${testId}-to`} label="إلى" value={to} onChange={(v) => onChange([from, v])} /></FormRow>
  </>
);
