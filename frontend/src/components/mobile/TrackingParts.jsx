import { useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import {
  dateOfWeekDay, normalizeDaily, PRAYER_POINTS_MAX, PRAYERS, PRAYERS_MAX,
  QURAN_SITTING_MIN_MINUTES, SITTING_DAYS_MAX, SITTING_POINTS_PER_DAY, TRACKING_BASE_MAX, WEEK_DAYS, weekEndOf,
} from '../../lib/trackingWeek';
import { digits, FormCard, FormRow, OpenRow, Stepper } from './FormParts';
import { card, Hero, HeroFigures, Ring } from './HomeParts';

// أجزاء ورقة المتابعة المشتركة بين صفحة الطالب وصفحة المشرف

const SHORT_DAYS = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
const QUICK_MINUTES = [[30, 'نصف ساعة'], [60, 'ساعة'], [120, 'ساعتان'], [180, '3 ساعات']];

export const pointsText = (n) => (n ? countAr(n, ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة']) : 'بلا نقاط');
export const countsText = (sheet) => `الصلوات ${sheet.data?.prayers_count || 0} من ${PRAYERS_MAX}، وأيام الجلوس ${sheet.data?.quran_sitting_days || 0} من ${SITTING_DAYS_MAX}`;
export const dayText = (weekStart, i) => { const d = dateOfWeekDay(weekStart, i); return `${d.getDate()}/${d.getMonth() + 1}`; };
export const weekText = (weekStart) => `${dayText(weekStart, 0)} إلى ${dayText(weekStart, 6)}`;
export const fullWeekText = (weekStart) => `${weekText(weekStart)}/${weekEndOf(weekStart).slice(0, 4)}`; // السنة لآخر الأسبوع: أسبوع رأس السنة ينتهي في التالية
const prayed = (row) => PRAYERS.filter((p) => row[p.key]).length;
export const todayIndex = (weekStart) => Math.max(0, WEEK_DAYS.findIndex((_, i) => dayText(weekStart, i) === dayText(jordanToday(), 0)));

// نقاط الورقة محسوبة إن سُلّمت في وقتها، أو سجّلها المشرف
export const isCounted = (sheet) => !!sheet && (!!sheet.sheikh_id || !sheet.submitted_outside_window);
// ورقة قديمة أو مقروءة من صورة: فيها الأعداد وليس فيها تفصيل الأيام
export const hasCountsOnly = (sheet) => !!sheet && !sheet.data?.daily && (sheet.data?.prayers_count > 0 || sheet.data?.quran_sitting_days > 0);
export const maxPoints = (items) => TRACKING_BASE_MAX + items.reduce((sum, it) => sum + it.max_points, 0);
export const customPoints = (items, values) => items.reduce((sum, it) => sum + Math.min(values[it.id] || 0, it.max_points), 0);

export const fromSheet = (sheet, items) => ({
  daily: normalizeDaily(sheet?.data?.daily),
  custom: Object.fromEntries(items.map((it) => [it.id, sheet?.data?.custom_values?.[it.id] || 0])),
  notes: sheet?.data?.notes || '',
});

export const SheetHero = ({ title, points, max, prayers, sittingDays }) => (
  <Hero data-testid="tracking-hero">
    <div className="flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm opacity-85">{title}</p>
        <p className="mt-1 text-4xl font-bold leading-tight" data-testid="tracking-points">{points}<span className="text-lg font-medium opacity-85"> من {max} نقطة</span></p>
      </div>
      <Ring value={(points / max) * 100} />
    </div>
    <HeroFigures items={[{ label: 'الصلوات', value: `${prayers} من ${PRAYERS_MAX}` }, { label: 'أيام الجلوس', value: `${sittingDays} من ${SITTING_DAYS_MAX}` }]} />
  </Hero>
);

const timeBox = 'w-12 h-11 rounded-xl border border-border bg-card text-center text-lg font-bold text-foreground outline-none focus:border-foreground/50 placeholder:text-muted-foreground placeholder:font-normal';

// مدة الجلوس مع القرآن: أزرار للمدد المعتادة، أو كتابتها ساعات ودقائق
const SittingField = ({ minutes, onChange }) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const num = (e, max) => Math.min(parseInt(digits(e.target.value, max), 10) || 0, max);
  return (
    <div className="px-4 py-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-medium text-foreground">الجلوس مع القرآن</span>
          <span className={`block text-xs ${minutes >= QURAN_SITTING_MIN_MINUTES ? 'text-brand font-bold' : 'text-muted-foreground'}`}>ساعتان فأكثر = {pointsText(SITTING_POINTS_PER_DAY)}</span>
        </span>
        <span dir="ltr" className="flex items-center gap-1 shrink-0">
          <input type="text" inputMode="numeric" aria-label="الساعات" placeholder="0" value={h || ''} data-testid="sitting-hours" onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(Math.min(num(e, 24) * 60 + m, 24 * 60))} className={timeBox} />
          <b className="text-foreground">:</b>
          <input type="text" inputMode="numeric" aria-label="الدقائق" placeholder="00" value={m || ''} data-testid="sitting-minutes" onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(Math.min(h * 60 + num(e, 59), 24 * 60))} className={timeBox} />
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {QUICK_MINUTES.map(([value, text]) => (
          <button key={value} type="button" aria-pressed={minutes === value} onClick={() => onChange(minutes === value ? 0 : value)} data-testid={`sitting-${value}`}
            className={`h-11 rounded-xl border text-[13px] font-bold ${minutes === value ? 'btn-brand border-transparent' : 'border-border text-foreground active:bg-muted'}`}>{text}</button>
        ))}
      </div>
    </div>
  );
};

// تعبئة الورقة يومًا بيوم: الأيام السبعة بأعداد صلواتها، وتحتها صلوات اليوم المختار وجلوسه
export const DaysEditor = ({ week, daily, setDaily, day, onDay, allText }) => {
  const row = daily[day];
  const setRow = (patch) => setDaily((now) => now.map((r, i) => (i === day ? { ...r, ...patch } : r)));
  const allPrayed = prayed(row) === PRAYERS.length;
  const isToday = dayText(week, day) === dayText(jordanToday(), 0);
  return (
    <>
      <div className="grid grid-cols-7 gap-1" role="group" aria-label="أيام الأسبوع">
        {daily.map((r, i) => {
          const n = prayed(r);
          return (
            <button key={WEEK_DAYS[i]} type="button" aria-pressed={day === i} aria-label={`${WEEK_DAYS[i]}، ${n} من 5 صلوات`} onClick={() => onDay(i)} data-testid={`tracking-day-${i}`}
              className={`h-[68px] rounded-xl border flex flex-col items-center justify-center gap-0.5 ${day === i ? 'border-foreground/50 bg-muted' : 'border-border bg-card'}`}>
              <span className="text-[11px] font-bold text-foreground">{SHORT_DAYS[i]}</span>
              <span className="text-[10px] text-muted-foreground">{dayText(week, i)}</span>
              {n === 5 ? <Check className="w-4 h-4 text-brand" strokeWidth={3} /> : <span className={`text-xs font-bold leading-4 ${n ? 'text-foreground' : 'text-muted-foreground'}`}>{n}/5</span>}
            </button>
          );
        })}
      </div>

      <section className={`${card} divide-y divide-border`} data-testid="tracking-day">
        <div className="p-3 space-y-3">
          <div className="flex items-center justify-between min-h-[44px] px-1">
            <h2 className="font-bold text-foreground">{WEEK_DAYS[day]} {dayText(week, day)}{isToday && <span className="text-sm font-medium text-muted-foreground"> (اليوم)</span>}</h2>
            <button type="button" onClick={() => setRow(Object.fromEntries(PRAYERS.map((p) => [p.key, !allPrayed])))} data-testid="tracking-all"
              className="h-11 px-3 rounded-xl text-sm font-bold text-brand flex items-center gap-1.5 active:bg-muted"><CheckCheck className="w-4 h-4" />{allPrayed ? 'إلغاء الكل' : allText}</button>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {PRAYERS.map((p) => (
              <button key={p.key} type="button" aria-pressed={!!row[p.key]} onClick={() => setRow({ [p.key]: !row[p.key] })} data-testid={`prayer-${p.key}`}
                className={`h-[68px] rounded-xl border flex flex-col items-center justify-center gap-1 text-sm font-bold ${row[p.key] ? 'btn-brand border-transparent' : 'border-border bg-background/40 text-foreground active:bg-muted'}`}>
                <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${row[p.key] ? 'border-current' : 'border-muted-foreground/60'}`}>{row[p.key] && <Check className="w-3 h-3" strokeWidth={4} />}</span>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <SittingField key={day} minutes={row.quran_minutes || 0} onChange={(quran_minutes) => setRow({ quran_minutes })} />
      </section>
    </>
  );
};

export const ItemsCard = ({ title, items, values, onChange }) => items.length > 0 && (
  <FormCard title={title} data-testid="tracking-items">
    {items.map((it) => (
      <FormRow key={it.id} label={`${it.icon || '⭐'} ${it.name}`} hint={`حتى ${it.max_points}`} htmlFor={`item-${it.id}`}>
        <Stepper id={`item-${it.id}`} label={it.name} value={values[it.id] || 0} max={it.max_points} onChange={(v) => onChange(it.id, v)} />
      </FormRow>
    ))}
  </FormCard>
);

export const PointsGuide = ({ items }) => {
  const [open, setOpen] = useState(false);
  return (
    <FormCard>
      <OpenRow label="كيف تُحسب النقاط؟" empty={`المجموع ${maxPoints(items)}`} open={open} onToggle={() => setOpen(!open)} testId="tracking-guide">
        <ul className="px-4 pb-4 space-y-1.5 text-sm text-muted-foreground">
          <li>كل صلاة نقطة، وفي الأسبوع {PRAYERS_MAX} صلاة{PRAYER_POINTS_MAX < PRAYERS_MAX && `، وأعلى نقاطها ${PRAYER_POINTS_MAX}`}.</li>
          <li>كل يوم فيه جلوس مع القرآن ساعتين فأكثر {pointsText(SITTING_POINTS_PER_DAY)}، أي {SITTING_DAYS_MAX * SITTING_POINTS_PER_DAY} في الأسبوع.</li>
          {items.map((it) => <li key={it.id}>{it.name}: حتى {it.max_points}.</li>)}
        </ul>
      </OpenRow>
    </FormCard>
  );
};
