import { Check } from 'lucide-react';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { NotAssessed, Pick, SearchBox } from './ListParts';

// اختيار عدة طلاب: شريط البحث والتصفية (ثابت) والقائمة تحته
export const NO_FILTER = { search: '', from: '' }; // from: '' الكل، none بلا مجموعة، أو معرّف مجموعة
export const isWaiting = (s) => s.is_activated === false; // طلب تسجيل لم يُفعّل بعد: يظهر مع «كل الطلاب» فقط
const nameOf = (groups, id) => groups.find((g) => g.id === id)?.name;
export const isGrouped = (s, groups) => !!nameOf(groups, s.group_id); // مجموعة محذوفة = بلا مجموعة

export const Box = ({ on, round }) => (
  <span className={`w-6 h-6 border flex items-center justify-center shrink-0 ${round ? 'rounded-full' : 'rounded-[6px]'} ${on ? 'btn-brand border-transparent' : 'border-muted-foreground/50'}`}>{on && <Check className="w-4 h-4" />}</span>
);

// سطر يُعلَّم بالنقر عليه كله
export const CheckRow = ({ on, onClick, label, hint, testId }) => (
  <button type="button" role="checkbox" aria-checked={on} onClick={onClick} data-testid={testId} className="w-full min-h-[56px] px-4 py-2 flex items-center gap-3 text-right active:bg-muted">
    <Box on={on} />
    <span className="min-w-0">
      <span className="block font-bold text-foreground">{label}</span>
      {hint && <span className="block text-xs leading-5 text-muted-foreground">{hint}</span>}
    </span>
  </button>
);

const visible = (pool, groups, { search, from }) => pool.filter((s) => (
  !from || (from === 'none' ? !isGrouped(s, groups) && !isWaiting(s) : s.group_id === from)) && s.name.includes(search.trim()));

export const PickerBar = ({ pool, groups, filter, onFilter, picked, onPicked, canFilter = true, testId }) => {
  const list = visible(pool, groups, filter);
  const allOn = list.length > 0 && list.every((s) => picked.includes(s.id));
  const toggleAll = () => onPicked(allOn ? picked.filter((id) => !list.some((s) => s.id === id)) : [...new Set([...picked, ...list.map((s) => s.id)])]);
  const options = [['', 'كل الطلاب'], ['none', 'بلا مجموعة'], ...groups.filter((g) => pool.some((s) => s.group_id === g.id)).map((g) => [g.id, g.name])];
  return (
    <div className="px-4 pb-2 space-y-2">
      <SearchBox value={filter.search} onChange={(search) => onFilter({ ...filter, search })} testId={`${testId}-search`} className="bg-background/40" />
      <div className="flex items-center justify-between gap-2">
        {canFilter ? <Pick value={filter.from} onChange={(from) => onFilter({ ...filter, from })} options={options} label="عرض طلاب" testId={`${testId}-from`} className="flex-1 max-w-[62%]" />
          : <span className="px-1 text-sm text-muted-foreground">بلا مجموعة</span>}
        {list.length > 0 && <button type="button" onClick={toggleAll} data-testid={`${testId}-all`} className="h-11 px-2 text-sm font-bold text-brand shrink-0">{allOn ? 'إلغاء التحديد' : `تحديد الكل (${list.length})`}</button>}
      </div>
    </div>
  );
};

// showAssessed: علامة بجانب من لم يأخذ تقييمه الأولي (عند الإضافة إلى مجموعة)
export const PickerList = ({ pool, groups, filter, picked, onPicked, showAssessed, testId }) => {
  const list = visible(pool, groups, filter);
  const toggle = (id) => onPicked(picked.includes(id) ? picked.filter((i) => i !== id) : [...picked, id]);
  if (list.length === 0) return <p className="py-12 text-center text-sm text-muted-foreground">{filter.search ? 'لا يوجد طالب بهذا الاسم' : 'لا يوجد طلاب هنا'}</p>;
  return (
    <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
      {list.map((s) => (
        <li key={s.id}>
          <button type="button" role="checkbox" aria-checked={picked.includes(s.id)} onClick={() => toggle(s.id)} data-testid={`${testId}-student`}
            className="w-full min-h-[60px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
            <Box on={picked.includes(s.id)} />
            <img src={avatarSrc(s.profile_image, 'student')} onError={onAvatarError('student')} alt="" className="w-9 h-9 rounded-full object-cover bg-muted shrink-0" />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 font-bold text-foreground leading-5">{s.name}{showAssessed && <NotAssessed student={s} />}</span>
              <span className="block text-xs leading-5 text-muted-foreground truncate">{nameOf(groups, s.group_id) || 'بلا مجموعة'}{isWaiting(s) && ' · حسابه غير مفعّل بعد'}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};
