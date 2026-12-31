import { useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays, ChevronDown, Clock, Eye, EyeOff, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { latinDigits } from '../../lib/constants';
import { formatClock } from '../../lib/utils';
import { Switch } from '../ui/switch';

// أجزاء نماذج الجوال: أسطر متشابهة (العنوان يمينًا والتحكم يسارًا) داخل بطاقة واحدة
export const FormCard = ({ title, children, ...props }) => (
  <section className="rounded-2xl border border-border bg-background/40" {...props}>
    {title && <h3 className="px-4 pt-3 text-xs font-bold text-muted-foreground">{title}</h3>}
    <div className="divide-y divide-border">{children}</div>
  </section>
);

export const FormRow = ({ label, hint, htmlFor, children }) => (
  <div className="min-h-[60px] px-4 py-2 flex items-center justify-between gap-3">
    <label htmlFor={htmlFor} className="min-w-0">
      <span className="block font-medium text-foreground">{label}</span>
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
    {children}
  </div>
);

export const SwitchRow = ({ id, label, hint, checked, onChange }) => (
  <FormRow label={label} hint={hint} htmlFor={id}>
    <Switch id={id} checked={!!checked} onCheckedChange={onChange} data-testid={id} className="scale-125 ml-1" />
  </FormRow>
);

// سطر يفتح تفاصيله تحته؛ bad: قيمة ناقصة تحتاج تصحيحًا
export const OpenRow = ({ label, value, empty, bad, open, onToggle, testId, children }) => (
  <div>
    <button type="button" onClick={onToggle} aria-expanded={open} data-testid={testId} className="w-full min-h-[60px] px-4 py-2 flex items-center justify-between gap-3 text-right">
      <span className="font-medium text-foreground shrink-0">{label}</span>
      <span className="flex items-center gap-2 min-w-0">
        <span className={`truncate ${bad ? 'font-bold text-red-700 dark:text-red-300/90' : value ? 'font-bold text-foreground' : 'text-sm text-muted-foreground'}`}>{value || empty}</span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </span>
    </button>
    {open && children}
  </div>
);

// onFocus لحقل كتابة في نافذة لها زر ثابت أسفلها: يبقى الحقل كله ظاهرًا بعد فتح لوحة المفاتيح
export const keepVisible = (e) => {
  const field = e.target;
  const show = () => { if (document.activeElement === field) field.scrollIntoView({ block: 'nearest' }); };
  window.addEventListener('resize', show, { once: true });
  setTimeout(() => { window.removeEventListener('resize', show); show(); }, 600);
};

// ملاحظة اختيارية: زر صغير، ويظهر مكان الكتابة عند الحاجة
export const NoteField = ({ value, onChange, placeholder, testId }) => {
  const [open, setOpen] = useState(false);
  return open || value ? (
    <textarea value={value} onChange={(e) => onChange(e.target.value)} onFocus={keepVisible} rows={2} placeholder={placeholder} aria-label="ملاحظات" data-testid={`${testId}-note`}
      className="w-full rounded-2xl border border-border bg-background/40 text-foreground text-base p-3 outline-none placeholder:text-muted-foreground" />
  ) : (
    <button type="button" onClick={() => setOpen(true)} data-testid={`${testId}-add-note`} className="h-11 px-2 flex items-center gap-2 text-sm font-bold text-muted-foreground"><Plus className="w-4 h-4" />إضافة ملاحظة</button>
  );
};

const fieldBox = 'w-full rounded-2xl border bg-background/40 text-foreground text-base outline-none placeholder:text-muted-foreground';

// حقل كتابة وعنوانه فوقه. bad: ناقص أو غير صحيح. suffix: نص ثابت بعد الكتابة (نطاق البريد مثلًا)
export const TextField = ({ label, bad, suffix, className = '', ...props }) => (
  <label className="block">
    <span className={`block px-1 mb-1 text-sm ${bad ? 'font-bold text-red-700 dark:text-red-300/90' : 'text-muted-foreground'}`}>{label}</span>
    <span className={`${fieldBox} h-12 flex items-center ${bad ? 'border-red-500/60' : 'border-border'}`} dir={props.dir}>
      <input onFocus={keepVisible} autoComplete="off" {...props} className={`flex-1 min-w-0 h-full px-3 bg-transparent outline-none ${className}`} />
      {suffix && <span className="px-3 text-sm text-muted-foreground shrink-0">{suffix}</span>}
    </span>
  </label>
);

export const TextArea = ({ label, bad, ...props }) => (
  <label className="block">
    <span className={`block px-1 mb-1 text-sm ${bad ? 'font-bold text-red-700 dark:text-red-300/90' : 'text-muted-foreground'}`}>{label}</span>
    <textarea rows={3} onFocus={keepVisible} {...props} className={`${fieldBox} p-3 resize-none ${bad ? 'border-red-500/60' : 'border-border'}`} />
  </label>
);

// كلمة مرور يقدر من يكتبها أن يراها ليتأكد منها
export const PasswordField = ({ testId, autoComplete = 'new-password', ...props }) => {
  const [shown, setShown] = useState(false);
  return (
    <TextField {...props} dir="ltr" type={shown ? 'text' : 'password'} autoComplete={autoComplete} data-testid={testId}
      suffix={<button type="button" onClick={() => setShown(!shown)} aria-label={shown ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} data-testid={`${testId}-show`} className="h-11 flex items-center">{shown ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button>} />
  );
};

// زر يختار ملفًا من الهاتف بامتداد واحد. children(open): شكل الزر
const FILE_TYPES = { pdf: ['application/pdf', 'اختر ملفًا بصيغة PDF'], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'اختر ملف Excel بصيغة xlsx'] };
export const FilePicker = ({ type, onPick, testId, children, maxMb = 10 }) => {
  const input = useRef(null);
  const [mime, wrong] = FILE_TYPES[type];
  const choose = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(`.${type}`)) { toast.error(wrong); return; }
    if (file.size > maxMb * 1048576) { toast.error(`حجم الملف أكبر من ${maxMb} ميغابايت`); return; }
    onPick(file);
  };
  return <>{children(() => input.current.click())}<input ref={input} type="file" accept={`.${type},${mime}`} onChange={choose} className="hidden" data-testid={testId} /></>;
};

export const nativeSelect = 'h-11 rounded-xl border border-border bg-card text-foreground px-3 text-base font-bold';

export const shortDate = (d) => { try { return format(parseISO(d), 'd/M/yyyy'); } catch { return d; } };

// تاريخ يُكتب يوم/شهر/سنة دائمًا (حقل النظام يتبع لغة الهاتف)، والنقر يفتح تقويم الهاتف وفيه المسح
export const DateField = ({ id, label, value, onChange }) => (
  <span className="relative w-[150px] h-11 px-3 rounded-xl border border-border bg-card text-foreground flex items-center justify-between gap-2 shrink-0">
    <span className={value ? 'font-bold' : 'text-muted-foreground'}>{value ? shortDate(value) : 'اختر'}</span>
    <CalendarDays className="w-4 h-4 text-muted-foreground" />
    <input id={id} data-testid={id} type="date" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) e.currentTarget.showPicker?.(); }}
      className="absolute inset-0 w-full h-full opacity-0" />
  </span>
);

export const TimeField = ({ id, label, value, onChange, className = 'w-[150px]' }) => (
  <span className={`relative h-11 px-3 rounded-xl border border-border bg-card text-foreground flex items-center justify-between gap-2 shrink-0 ${className}`}>
    <span className={value ? 'font-bold' : 'text-muted-foreground'}>{value ? formatClock(value) : 'اختر'}</span>
    <Clock className="w-4 h-4 text-muted-foreground" />
    <input id={id} data-testid={id} type="time" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) e.currentTarget.showPicker?.(); }}
      className="absolute inset-0 w-full h-full opacity-0" />
  </span>
);

const stepButton = 'w-11 h-11 rounded-xl border border-border bg-card text-foreground flex items-center justify-center active:bg-muted disabled:opacity-30';
export const digits = (v, max) => latinDigits(v).replace(/\D/g, '').slice(0, String(max).length);
// مبلغ: أرقام وفاصلة عشرية واحدة
export const decimal = (v) => latinDigits(v).replace(/[٫,]/g, '.').replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

// عدد بزرّي زيادة ونقصان؛ والنقر على الرقم يفرّغه للكتابة مباشرة، ويعود كما كان إن لم يُكتب شيء
// (لا نظلّل الرقم: التظليل يُظهر شريط النسخ في أندرويد فوق الأزرار)
export const Stepper = ({ id, label, value, onChange, min = 0, max = 999, by = 1, empty = '' }) => {
  const n = parseInt(value, 10);
  const known = !Number.isNaN(n);
  const clamp = (v) => Math.max(min, Math.min(max, v));
  const [draft, setDraft] = useState(null); // ما يُكتب الآن
  const before = useRef(value);
  // by: مقدار الخطوة (5 مثلًا تنقل 7 إلى 10)
  const step = (dir) => { setDraft(null); onChange(!known ? min : clamp(dir > 0 ? (Math.floor(n / by) + 1) * by : (Math.ceil(n / by) - 1) * by)); };
  return (
    <div className="flex items-center gap-1 shrink-0" role="group" aria-label={label}>
      <button type="button" className={stepButton} aria-label={`${label}: إنقاص`} disabled={known && n <= min} onClick={() => step(-1)}><Minus className="w-4 h-4" /></button>
      <input id={id} data-testid={id} type="text" inputMode="numeric" autoComplete="off" aria-label={label} value={draft ?? (known ? n : '')} placeholder={draft === '' && known ? String(n) : empty}
        onChange={(e) => { const d = digits(e.target.value, max); setDraft(d); onChange(d === '' ? before.current : parseInt(d, 10)); }}
        onFocus={() => { before.current = value; setDraft(''); }}
        onBlur={() => { setDraft(null); if (known && clamp(n) !== n) onChange(clamp(n)); }}
        className="w-14 h-11 bg-transparent text-center text-lg font-bold text-foreground outline-none rounded-xl focus:bg-muted placeholder:text-muted-foreground placeholder:font-normal" />
      <button type="button" className={stepButton} aria-label={`${label}: زيادة`} disabled={known && n >= max} onClick={() => step(1)}><Plus className="w-4 h-4" /></button>
    </div>
  );
};
