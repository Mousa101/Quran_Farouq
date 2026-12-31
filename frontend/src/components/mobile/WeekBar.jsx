import { format, parseISO } from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { dateOfWeekDay, getCurrentWeekStart, weekEndOf } from '../../lib/trackingWeek';
import { fullWeekText, todayIndex, weekText } from './TrackingParts';

const shiftWeek = (week, n) => format(dateOfWeekDay(week, n * 7), 'yyyy-MM-dd');
export const saturdayOf = (ymd) => { const d = parseISO(ymd); return format(dateOfWeekDay(ymd, -((d.getDay() + 1) % 7)), 'yyyy-MM-dd'); };
export const weekName = (week) => ({ [getCurrentWeekStart()]: 'هذا الأسبوع', [shiftWeek(getCurrentWeekStart(), -1)]: 'الأسبوع الماضي' })[week];
// يوم السبت تُجمع أوراق الأسبوع الذي انتهى أمس
export const firstWeek = () => { const now = getCurrentWeekStart(); return todayIndex(now) === 0 ? shiftWeek(now, -1) : now; };

export const squareButton = 'w-12 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center shrink-0 active:bg-muted disabled:opacity-30';

// الأسبوع: سهمان، والنقر على التاريخ يفتح تقويم الهاتف لأسبوع بعيد
const WeekBar = ({ week, onWeek }) => {
  const now = getCurrentWeekStart();
  const name = weekName(week);
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={squareButton} onClick={() => onWeek(shiftWeek(week, -1))} aria-label="الأسبوع السابق" data-testid="week-prev"><ChevronRight className="w-5 h-5" /></button>
      <span className="relative flex-1 min-w-0 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center gap-2" data-testid="week-text">
        <CalendarDays className="w-5 h-5 text-brand shrink-0" />
        <span className="min-w-0 leading-5 text-center">
          <b className="block text-sm truncate">{name || fullWeekText(week)}</b>
          {name && <span className="block text-xs text-muted-foreground">{weekText(week)}</span>}
        </span>
        <input type="date" aria-label="اختر يومًا من الأسبوع" value={week} max={weekEndOf(now)} data-testid="week-date"
          onChange={(e) => { if (e.target.value && saturdayOf(e.target.value) <= now) onWeek(saturdayOf(e.target.value)); }}
          onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) e.currentTarget.showPicker?.(); }}
          className="absolute inset-0 w-full h-full opacity-0" />
      </span>
      <button type="button" className={squareButton} onClick={() => onWeek(shiftWeek(week, 1))} disabled={week >= now} aria-label="الأسبوع التالي" data-testid="week-next"><ChevronLeft className="w-5 h-5" /></button>
    </div>
  );
};

export default WeekBar;
