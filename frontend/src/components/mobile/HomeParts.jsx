import { Link } from 'react-router-dom';
import { BookOpen, ChevronLeft, UserCheck, WifiOff } from 'lucide-react';
import { TONES } from '../../lib/phoneNav';
import { retryLoad } from '../../lib/retryLoad';
import { Num } from './HomeStage';

// أجزاء الشاشة الرئيسية في الجوال (المدير والمشرف والطالب)

export const card = 'rounded-2xl border border-border bg-card';

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const Ring = ({ value, label }) => {
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const r = 34;
  const length = 2 * Math.PI * r;
  return (
    <div className="relative w-[84px] h-[84px] shrink-0">
      <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" className="opacity-25" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={length} strokeDashoffset={length * (1 - pct / 100)} className={pct === 0 ? 'opacity-0' : 'ring-fill'} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-lg font-bold"><Num value={`${pct}%`} /></span>
        {label && <span className="text-[10px] mt-1 opacity-90">{label}</span>}
      </div>
    </div>
  );
};

export const Hero = ({ children, ...props }) => (
  <section className="rounded-3xl hero-brand p-4" {...props}>{children}</section>
);

// أرقام صغيرة أسفل البطاقة الرئيسية
export const HeroFigures = ({ items }) => (
  <div className={`grid gap-2 mt-4 ${['', 'grid-cols-1', 'grid-cols-2'][items.length] || 'grid-cols-3'}`}>
    {items.map((i) => (
      <div key={i.label} className="rounded-xl bg-black/20 py-2 text-center">
        <p className="text-lg font-bold leading-6"><Num value={i.value} /></p>
        <p className="text-[11px] opacity-85">{i.label}</p>
      </div>
    ))}
  </div>
);

export const Section = ({ title, to, linkText = 'الكل', action, children }) => (
  <section>
    <div className="flex items-center justify-between mb-2 px-1">
      <h2 className="font-bold text-foreground">{title}</h2>
      {to && <Link to={to} className="text-sm text-brand flex items-center py-1">{linkText}<ChevronLeft className="w-4 h-4" /></Link>}
      {action}
    </div>
    {children}
  </section>
);

export const StatTiles = ({ items, cols = 'grid-cols-3' }) => (
  <div className={`grid gap-2 ${cols}`}>
    {items.map((i) => {
      const body = (
        <>
          <p className="text-xl font-bold text-foreground leading-7"><Num value={i.value} /></p>
          <p className="text-[11px] leading-4 text-muted-foreground">{i.label}</p>
        </>
      );
      const cls = `${card} py-3 px-1 text-center`;
      return i.to
        ? <Link key={i.label} to={i.to} className={`${cls} active:bg-muted`}>{body}</Link>
        : <div key={i.label} className={cls}>{body}</div>;
    })}
  </div>
);

// ما يحتاج متابعة: يظهر فقط ما له قيمة
export const AlertList = ({ items }) => {
  const visible = items.filter(Boolean);
  if (visible.length === 0) return null;
  return (
    <div className={`${card} divide-y divide-border overflow-hidden`} data-testid="home-alerts">
      {visible.map((i) => (
        <Link key={i.text} to={i.to} className="min-h-[56px] px-3 py-2 flex items-center gap-3 active:bg-muted">
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONES[i.tone]}`}><i.icon className="w-5 h-5" /></span>
          <span className="flex-1 text-sm font-medium text-foreground">{i.text}</span>
          <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
        </Link>
      ))}
    </div>
  );
};

export const GROUP_STATUS = {
  done: { text: 'اكتمل', cls: 'bg-emerald-500/10 text-brand' },
  partial: { text: 'ناقص', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-200/80' },
  none: { text: 'لم يُسجّل', cls: 'bg-red-500/10 text-red-700 dark:text-red-300/90' },
  empty: { text: 'بلا طلاب', cls: 'bg-muted text-muted-foreground' },
};

const rowButton = 'h-11 rounded-xl border border-border text-sm font-bold text-foreground flex items-center justify-center gap-1.5 active:bg-muted';

// مجموعة اليوم: الحالة والأرقام، ومنها مباشرة إلى الحضور أو التسميع
export const GroupToday = ({ group, isLessonDay, canAttendance = true, canRecitation = true }) => {
  const status = GROUP_STATUS[group.status] || GROUP_STATUS.none;
  const quiet = group.status === 'none' && (!isLessonDay || group.holiday); // لا تنبيه أحمر في غير أيام الدوام
  return (
    <div className={`${card} p-3`} data-testid="home-group">
      <div className="flex items-center gap-2">
        <p className="flex-1 min-w-0 truncate font-bold text-foreground">{group.group_name}</p>
        {!quiet && <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${status.cls}`}>{status.text}</span>}
      </div>
      <p className="text-sm text-muted-foreground mt-1">
        {group.holiday && `${group.holiday} · `}حضر {group.present} من {group.students_count} · سمّع {group.recited}
      </p>
      {group.students_count > 0 && (canAttendance || canRecitation) && (
        <div className={`grid gap-2 mt-3 ${canAttendance && canRecitation ? 'grid-cols-2' : ''}`}>
          {canAttendance && <Link to={`/attendance?group=${group.group_id}`} className={rowButton}><UserCheck className="w-4 h-4 text-brand" />الحضور</Link>}
          {canRecitation && <Link to={`/recitations?group=${group.group_id}`} className={rowButton}><BookOpen className="w-4 h-4 text-purple-700 dark:text-purple-300/80" />التسميع</Link>}
        </div>
      )}
    </div>
  );
};

// بطاقة «اليوم» للمدير والمشرف (من ‎/reports/groups-overview‎)
export const TodayHero = ({ overview }) => {
  const t = overview.totals || {};
  const absent = (overview.groups || []).reduce((sum, g) => sum + g.absent + g.excused, 0);
  return (
    <Hero data-testid="home-today">
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm opacity-85">حضور {overview.day_name}{!overview.is_lesson_day && ` (${overview.holiday || 'ليس يوم دوام'})`}</p>
          <p className="mt-1 text-4xl font-bold leading-tight"><Num value={t.present || 0} /><span className="text-lg font-medium opacity-85"> من {t.students || 0}</span></p>
        </div>
        <Ring value={percent(t.present || 0, t.students || 0)} label="حضور" />
      </div>
      <HeroFigures items={[
        { label: 'سمّعوا', value: t.recited || 0 },
        { label: 'غائبون', value: absent },
        { label: 'مجموعات مسجّلة', value: `${t.groups_done || 0}/${t.groups || 0}` },
      ]} />
    </Hero>
  );
};

export const HeroSkeleton = () => <div className="h-[186px] rounded-3xl bg-muted animate-pulse" />;

export const LoadFailed = () => (
  <div className={`${card} ps-4 pe-2 py-2 flex items-center gap-3 text-sm text-muted-foreground`} role="status" data-testid="load-failed">
    <WifiOff className="w-5 h-5 shrink-0" /><span className="flex-1">تعذّر التحديث. تأكد من الاتصال بالإنترنت.</span>
    <button type="button" onClick={retryLoad} data-testid="load-retry" className="h-11 px-3 rounded-xl font-bold text-foreground active:bg-muted">إعادة المحاولة</button>
  </div>
);
