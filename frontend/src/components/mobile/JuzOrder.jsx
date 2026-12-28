import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import JuzBoard from './JuzBoard';

const moveButton = 'h-11 rounded-xl border border-border bg-card text-foreground text-sm font-bold flex items-center justify-center gap-1 active:bg-muted disabled:opacity-30';

// أجزاء بترتيب سير الطالب: النقر يضيف الجزء لآخر الترتيب أو يزيله، ولتغيير مكان جزء يُختار من السطر ثم يُقدَّم أو يُؤخَّر
const JuzOrder = ({ order, onChange, limit, testId }) => {
  const [picked, setPicked] = useState(null);
  const latest = useRef(order); // زر السطر يضيف خمسة أجزاء متتالية قبل إعادة الرسم
  latest.current = order;
  const update = (next) => { latest.current = next; onChange(next); };

  const toggle = (j) => {
    const now = latest.current;
    if (now.includes(j)) update(now.filter((x) => x !== j));
    else if (!limit || now.length < limit) update([...now, j]);
    else toast.error(`اخترت ${limit} أجزاء، أزل جزءًا أولًا`, { id: 'juz-limit' });
  };
  const at = order.indexOf(picked);
  const move = (by) => {
    const next = [...order];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    update(next);
  };

  return (
    <div className="space-y-3">
      <JuzBoard testId={`${testId}-board`} selected={order} onToggle={toggle} orderOf={(j) => order.indexOf(j) + 1} />
      {order.length > 1 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <span>{at >= 0 ? `غيّر مكان الجزء ${picked}` : 'الترتيب: اضغط جزءًا لتغيير مكانه'}</span>
            <button type="button" onClick={() => update([...order].reverse())} data-testid={`${testId}-reverse`} className="h-9 px-2 font-bold text-brand shrink-0">عكس الترتيب</button>
          </div>
          <div className="flex flex-wrap gap-1.5" data-testid={`${testId}-line`}>
            {order.map((j) => (
              <button key={j} type="button" aria-pressed={picked === j} onClick={() => setPicked(picked === j ? null : j)}
                className={`w-10 h-10 rounded-xl border font-bold ${picked === j ? 'btn-brand border-transparent' : 'border-border text-foreground'}`}>{j}</button>
            ))}
          </div>
          {at >= 0 && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={moveButton} disabled={at === 0} onClick={() => move(-1)} data-testid={`${testId}-earlier`}><ChevronRight className="w-4 h-4" />تقديم</button>
              <button type="button" className={moveButton} disabled={at === order.length - 1} onClick={() => move(1)} data-testid={`${testId}-later`}>تأخير<ChevronLeft className="w-4 h-4" /></button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default JuzOrder;
