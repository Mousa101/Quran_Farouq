import { useState } from 'react';
import { addDays, format, isSameDay, startOfDay } from 'date-fns';
import { ar } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { Calendar } from '../ui/calendar';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';

// تقويم بعرض الشاشة: أيام كبيرة للإصبع، والسابق على اليمين مثل سهمي اليوم
const WEEKDAYS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const calendarLook = {
  months: 'w-full', month: 'w-full space-y-3', table: 'w-full border-collapse',
  caption: 'flex justify-center relative items-center h-11', caption_label: 'text-base font-bold text-foreground',
  nav_button: 'w-11 h-11 rounded-xl border border-border text-foreground flex items-center justify-center active:bg-muted',
  nav_button_previous: 'absolute right-0', nav_button_next: 'absolute left-0',
  head_row: 'flex', head_cell: 'flex-1 text-xs font-medium text-muted-foreground', row: 'flex mt-1', cell: 'flex-1 p-0.5 text-center',
  day: 'w-full h-10 rounded-xl text-base text-foreground active:bg-muted', day_selected: 'btn-brand font-bold', day_today: 'border border-foreground/40',
  day_outside: 'opacity-40',
};

const arrow = 'w-12 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center shrink-0 active:bg-muted disabled:opacity-30';
const nativeSelect = 'w-full h-12 rounded-xl border border-border bg-card text-foreground px-3 text-base';
const CHIPS_MAX = 4;

// اختيار اليوم والمجموعة في الجوال: سطر واحد بدل التقويم الكامل. المجموعات والفصول لصفحتي الحضور والتسميع
const DayBar = ({ date, onDate, groups = [], groupId, onGroup, terms, termId, onTerm, readOnly }) => {
  const [open, setOpen] = useState(false);
  const today = startOfDay(new Date());
  const isToday = isSameDay(date, today);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" className={arrow} onClick={() => onDate(addDays(date, -1))} aria-label="اليوم السابق" data-testid="day-prev"><ChevronRight className="w-5 h-5" /></button>
        <button type="button" onClick={() => setOpen(true)} data-testid="day-open"
          className="flex-1 min-w-0 h-12 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted">
          <CalendarDays className="w-5 h-5 text-brand" />
          {isToday ? 'اليوم، ' : ''}{format(date, 'EEEE d/M', { locale: ar })}
        </button>
        <button type="button" className={arrow} onClick={() => onDate(addDays(date, 1))} disabled={startOfDay(date) >= today} aria-label="اليوم التالي" data-testid="day-next"><ChevronLeft className="w-5 h-5" /></button>
      </div>

      {groups.length > 1 && (groups.length <= CHIPS_MAX ? (
        <div className="flex gap-2 overflow-x-auto no-scrollbar" data-testid="group-chips">
          {groups.map((g) => (
            <button key={g.id} type="button" onClick={() => onGroup(g.id)}
              className={`h-11 px-4 rounded-full text-sm font-bold whitespace-nowrap border ${g.id === groupId
                ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`}>
              {g.name}
            </button>
          ))}
        </div>
      ) : (
        <select value={groupId} onChange={(e) => onGroup(e.target.value)} className={nativeSelect} aria-label="المجموعة" data-testid="group-select">
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      ))}

      {readOnly && (
        <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-200/80 text-sm p-3 flex items-center gap-2">
          <Eye className="w-5 h-5 shrink-0" />سجلات فصل سابق، للقراءة فقط
        </p>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" dir="rtl" className="rounded-t-3xl border-border bg-card px-4 pt-5 pb-8 space-y-4 data-[state=open]:duration-300 data-[state=closed]:duration-200">
          <SheetTitle className="text-right">اختر اليوم</SheetTitle>
          <SheetDescription className="sr-only">التقويم والفصل الدراسي</SheetDescription>
          <Calendar mode="single" selected={date} defaultMonth={date} locale={ar} dir="rtl" className="p-0" classNames={calendarLook}
            formatters={{ formatWeekdayName: (d) => WEEKDAYS[d.getDay()] }}
            onSelect={(d) => { if (d) { onDate(d); setOpen(false); } }} />
          <div className={`grid gap-2 ${terms ? 'grid-cols-2' : ''}`}>
            <button type="button" onClick={() => { onDate(new Date()); setOpen(false); }}
              className="h-12 rounded-xl btn-brand font-bold">اليوم</button>
            {terms && (
              <select value={termId} onChange={(e) => onTerm(e.target.value)} className={nativeSelect} aria-label="الفصل الدراسي">
                {terms.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_active ? ' (الحالي)' : ''}</option>)}
              </select>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default DayBar;
