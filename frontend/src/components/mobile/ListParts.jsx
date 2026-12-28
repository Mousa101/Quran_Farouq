import { ChevronDown, Search } from 'lucide-react';
import { countAr } from '../../lib/arabicCount';

// أجزاء قوائم الجوال المشتركة: بحث، ومربّعات أعداد تصفّي، واختيار مجموعة

export const studentsText = (n) => (n ? countAr(n, ['طالب واحد', 'طالبان', 'طلاب', 'طالبًا']) : 'بلا طلاب');

export const SearchBox = ({ value, onChange, placeholder = 'ابحث باسم الطالب', testId, className = 'bg-card' }) => (
  <label className={`h-12 rounded-xl border border-border px-3 flex items-center gap-2 ${className}`}>
    <Search className="w-5 h-5 text-muted-foreground shrink-0" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} data-testid={testId}
      className="flex-1 min-w-0 bg-transparent outline-none text-base text-foreground placeholder:text-muted-foreground" />
  </label>
);

const option = ([v, text]) => <option key={v} value={v}>{text}</option>;
// قائمة اختيار بشكل واحد على كل الهواتف. options: [[القيمة، النص]]، أو [[عنوان، [[القيمة، النص]]]] لقائمة مقسّمة
export const Pick = ({ value, onChange, options, label, testId, className = '' }) => (
  <span className={`relative min-w-0 ${className}`}>
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} data-testid={testId}
      className="w-full h-11 appearance-none rounded-xl border border-border bg-card text-foreground pr-3 pl-8 text-base font-bold truncate">
      {options.map((o) => (Array.isArray(o[1]) ? <optgroup key={o[0]} label={o[0]}>{o[1].map(option)}</optgroup> : option(o)))}
    </select>
    <ChevronDown className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
  </span>
);

// tiles: [[المفتاح، الاسم، العدد، لون العدد]]
export const Tiles = ({ tiles, value, onChange, label, testId, cols = 'grid-cols-4' }) => (
  <div className={`grid gap-1.5 ${cols}`} role="group" aria-label={label}>
    {tiles.map(([key, text, n, tone = 'text-foreground']) => (
      <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} data-testid={`${testId}-${key || 'all'}`}
        className={`rounded-xl border py-1.5 text-center ${value === key ? 'border-foreground/40 bg-muted' : 'border-border bg-card'}`}>
        <span className={`block text-lg font-bold leading-6 ${n ? tone : 'text-muted-foreground'}`}>{n ?? '–'}</span>
        <span className="block text-[11px] text-muted-foreground">{text}</span>
      </button>
    ))}
  </div>
);

// اختيار واحد من قليل: [[المفتاح، الاسم]]
export const Segments = ({ items, value, onChange, label, testId }) => (
  <div className="h-11 rounded-xl border border-border bg-card p-1 flex gap-1" role="group" aria-label={label}>
    {items.map(([key, text]) => (
      <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)} data-testid={`${testId}-${key}`}
        className={`flex-1 rounded-lg text-sm font-bold ${value === key ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}>{text}</button>
    ))}
  </div>
);

export const Loading = ({ rows = [48, 48, 72, 72], testId }) => (
  <div className="space-y-2" data-testid={testId}>{rows.map((h, i) => <div key={i} className="rounded-2xl bg-muted animate-pulse" style={{ height: h }} />)}</div>
);

export const Empty = ({ icon: Icon, children }) => (
  <div className="text-center py-14 text-muted-foreground"><Icon className="w-12 h-12 mx-auto mb-3 opacity-50" />{children}</div>
);

// بجانب اسم الطالب في شاشات المجموعة: لم يأخذ تقييمه الأولي
export const NotAssessed = ({ student }) => (student.initial_assessment_done ? null : (
  <span data-testid="not-assessed" className="shrink-0 px-2 rounded-full border border-amber-500/30 bg-amber-500/10 text-[11px] leading-5 font-bold text-amber-700 dark:text-amber-200/80">لم يُقيَّم بعد</span>
));

export const secondary = 'h-12 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted disabled:opacity-40';
