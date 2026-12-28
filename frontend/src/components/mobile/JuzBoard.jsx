import { AlertTriangle, Star } from 'lucide-react';

const ROWS = [1, 6, 11, 16, 21, 26];
const LOOK = {
  none: 'border-border text-foreground',
  known: 'border-emerald-500/50 bg-emerald-500/20 text-foreground',
  strong: 'btn-brand border-transparent',
  weak: 'border-red-400/70 bg-red-500/20 text-foreground',
};
const MARK = { strong: [Star, 'fill-current', 'قوي'], weak: [AlertTriangle, 'text-red-700 dark:text-red-300', 'ضعيف'] };

// لوحة الأجزاء الثلاثين: كل سطر خمسة، وزر أول السطر يختار الخمسة معًا
// allowed: الأجزاء المتاحة (والمختار يبقى قابلًا للإزالة دائمًا)
// orderOf: رقم الجزء في الترتيب، للخطط المرتبة
// fives: للاختبار الإداري؛ تظهر الأسطر المتاحة فقط، وزر السطر يعمل فقط إن كانت الخمسة متاحة
const JuzBoard = ({ selected, onToggle, lookOf, orderOf, allowed = null, fives = false, testId }) => {
  const isOn = (j) => selected.includes(j);
  const can = (j) => allowed === null || allowed.includes(j) || isOn(j);
  const look = lookOf || ((j) => (isOn(j) ? 'strong' : 'none'));

  return (
    <div className="grid grid-cols-[56px_repeat(5,1fr)] gap-1.5" data-testid={testId}>
      {ROWS.map((start) => {
        const row = [0, 1, 2, 3, 4].map((i) => start + i);
        const open = row.filter(can);
        if (fives && !open.length) return null;
        const allOn = open.length > 0 && open.every(isOn);
        return [
          <button key={`row-${start}`} type="button" disabled={!open.length || (fives && open.length < 5)} aria-pressed={allOn} aria-label={`الأجزاء ${start} إلى ${start + 4}`}
            onClick={() => (allOn ? open : open.filter((j) => !isOn(j))).forEach(onToggle)}
            className="h-[41px] rounded-xl bg-muted text-xs font-bold text-muted-foreground active:opacity-70 disabled:opacity-30">
            <span dir="ltr">{start}-{start + 4}</span>
          </button>,
          ...row.map((j) => {
            const kind = look(j);
            const [Mark, tone, name] = MARK[lookOf ? kind : ''] || [];
            return (
              <button key={j} type="button" disabled={!can(j)} aria-pressed={isOn(j)} aria-label={`الجزء ${j}${name ? `، ${name}` : ''}`} onClick={() => onToggle(j)}
                className={`relative h-[41px] rounded-xl border font-bold disabled:opacity-30 ${LOOK[kind]}`}>
                {j}
                {orderOf && isOn(j) && <span className="absolute top-0.5 left-1.5 text-[10px] leading-4 opacity-80">{orderOf(j)}</span>}
                {Mark && <Mark className={`absolute top-1 left-1 w-3 h-3 ${tone}`} />}
              </button>
            );
          }),
        ];
      })}
    </div>
  );
};

export default JuzBoard;
