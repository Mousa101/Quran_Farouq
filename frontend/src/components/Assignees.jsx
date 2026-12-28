import { Check } from 'lucide-react';
import { countAr } from '../lib/arabicCount';

// المسؤولون عن المهمة، للموقع والتطبيق: الإدارة نفسها (قائمة فارغة)، أو مشرف أو أكثر ولكلٍّ نسخته ينجزها وحده
export const assigneesText = (ids, sheikhs) => {
  if (ids.length === 0) return 'أنا (الإدارة)';
  if (ids.length > 2) return countAr(ids.length, ['مشرف', 'مشرفان', 'مشرفين', 'مشرفًا']);
  return ids.map((id) => sheikhs.find((s) => s.id === id)?.name || 'مشرف').join('، ');
};

// من لم يُفعَّل حسابه أو أُوقف لا يدخل، فلا يُعرض إلا إن كانت المهمة عنده أصلًا
export const canSignIn = (s) => s.is_active !== false && s.is_activated !== false;
export const assigneesOf = (task) => (task?.batch ? task.batch.assignee_ids : [task?.assignee_id]).filter(Boolean);
export const otherCopies = (task) => (task?.batch ? task.batch.assignee_ids.filter((id) => id && id !== task.assignee_id) : []);

// locked: من له نسخة أخرى من المهمة نفسها (عند التعديل)
const AssigneeChips = ({ ids, sheikhs: all, locked = [], onChange }) => {
  const sheikhs = all.filter((s) => canSignIn(s) || ids.includes(s.id));
  const free = sheikhs.filter((s) => !locked.includes(s.id)).map((s) => s.id);
  const allOn = free.every((id) => ids.includes(id));
  const toggle = (id) => onChange(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
  const chip = (on) => `min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center gap-1.5 disabled:opacity-60 ${on ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`;
  return (
    <div className="space-y-2" data-testid="task-assignees">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs leading-5 text-muted-foreground">{ids.length > 1 ? 'لكل مشرف نسخته من المهمة ينجزها وحده' : 'يمكنك اختيار أكثر من مشرف'}</span>
        {free.length > 1 && <button type="button" onClick={() => onChange(allOn ? ids.filter((id) => locked.includes(id)) : [...new Set([...ids, ...free])])} data-testid="task-assignees-all" className="h-9 px-2 text-sm font-bold text-brand shrink-0">{allOn ? 'إلغاء الكل' : 'تحديد الكل'}</button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {locked.length === 0 && <button type="button" aria-pressed={ids.length === 0} onClick={() => onChange([])} data-testid="task-assignee-me" className={chip(ids.length === 0)}>{ids.length === 0 && <Check className="w-4 h-4" />}أنا (الإدارة)</button>}
        {sheikhs.map((s) => {
          const on = ids.includes(s.id);
          return <button key={s.id} type="button" aria-pressed={on} disabled={locked.includes(s.id)} onClick={() => toggle(s.id)} data-testid={`task-assignee-${s.id}`} className={chip(on)}>{on && <Check className="w-4 h-4" />}{s.name}</button>;
        })}
      </div>
      {locked.length > 0 && <p className="px-1 text-xs leading-5 text-muted-foreground">من عنده نسخته من هذه المهمة يُزال بحذف نسخته من القائمة.</p>}
    </div>
  );
};

export default AssigneeChips;
