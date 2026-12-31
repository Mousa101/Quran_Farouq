import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import { DAYS, clashingSlot, outsideSlots } from '../../lib/schedule';
import { formatClock } from '../../lib/utils';
import { DateField, FormCard, FormRow, TextArea, TextField, TimeField } from './FormParts';
import { Pick } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api/schedule`;
const Note = ({ tone, ...props }) => <p role="status" className={`px-1 text-sm leading-6 ${tone}`} {...props} />;

export const slotsText = (n) => countAr(n, ['حصة واحدة', 'حصتان', 'حصص', 'حصة']);
// حصص يومها ليس من أيام الدوام: محفوظة ولا يراها أحد حتى يعود يومها
export const OutsideNote = ({ slots, testId }) => slots.length > 0 && (
  <Note tone={AMBER} data-testid={testId}>خارج أيام الدوام فلا تظهر في الجدول: {slotsText(slots.length)} ({DAYS.filter((d) => slots.some((s) => s.day === d)).join('، ')})</Note>
);

// جدول جديد أو تعديل جدول. slots: حصصه الحالية. hasActive: يوجد جدول مفعّل، فالجديد لا يُفعَّل وحده
export const ScheduleForm = ({ open, item, slots = [], hasActive, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: '', description: '', start_date: '', end_date: '', lesson_days: [] });
  const [busy, save] = useSave();
  useEffect(() => {
    if (open) setForm({ name: item?.name || '', description: item?.description || '', start_date: item?.start_date || jordanToday(), end_date: item?.end_date || '', lesson_days: item?.lesson_days || [] });
  }, [open]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const toggle = (day) => set('lesson_days')(DAYS.filter((d) => (d === day) !== form.lesson_days.includes(d)));
  const backwards = form.start_date && form.end_date && form.end_date < form.start_date;
  const submit = () => save(async () => {
    const id = item?.id || (await axios.post(API, form)).data.schedule_id;
    if (item) await axios.put(`${API}/${id}`, form);
    toast.success(item ? 'حُفظ الجدول' : hasActive ? 'أُضيف الجدول. فعّله حين تريد اعتماده' : 'أُضيف الجدول وفُعّل');
    await onSaved(id);
  }, 'لم يُحفظ الجدول');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={item ? 'تعديل الجدول' : 'جدول جديد'} testId="schedule-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={!form.name.trim() || !form.start_date || !form.end_date || backwards} data-testid="schedule-save">{item ? 'حفظ التعديلات' : 'إضافة الجدول'}</MainButton>}>
      <TextField label="اسم الجدول" value={form.name} onChange={(e) => set('name')(e.target.value)} maxLength={120} placeholder="مثال: جدول الفصل الأول" className="font-bold" data-testid="schedule-name" />
      <FormCard>
        <FormRow label="من" htmlFor="schedule-start"><DateField id="schedule-start" label="تاريخ بداية الجدول" value={form.start_date} onChange={set('start_date')} /></FormRow>
        <FormRow label="إلى" htmlFor="schedule-end"><DateField id="schedule-end" label="تاريخ نهاية الجدول" value={form.end_date} onChange={set('end_date')} /></FormRow>
      </FormCard>
      {backwards && <Note tone={RED} data-testid="schedule-backwards">تاريخ النهاية قبل البداية</Note>}
      <div role="group" aria-label="أيام الدوام">
        <span className="block px-1 mb-1 text-sm text-muted-foreground">أيام الدوام</span>
        <div className="grid grid-cols-4 gap-1.5">
          {DAYS.map((day) => {
            const on = form.lesson_days.includes(day);
            return (
              <button key={day} type="button" aria-pressed={on} onClick={() => toggle(day)} data-testid={`schedule-day-${DAYS.indexOf(day)}`}
                className={`h-11 rounded-xl border text-sm font-bold flex items-center justify-center gap-1 ${on ? 'border-foreground/40 bg-muted text-foreground' : 'border-border bg-card text-muted-foreground'}`}>
                {on && <Check className="w-4 h-4 text-brand" />}{day}
              </button>
            );
          })}
        </div>
        <Note tone="mt-1 text-muted-foreground">{form.lesson_days.length > 0 ? 'لا يُسجَّل الحضور والتسميع في غيرها ما دام الجدول مفعّلًا.' : 'إن لم تختر شيئًا، فأيام الدوام هي أيام الحصص نفسها.'}</Note>
        <OutsideNote slots={outsideSlots(form, slots)} testId="schedule-outside-form" />
      </div>
      <TextArea label="الوصف (اختياري)" value={form.description} onChange={(e) => set('description')(e.target.value)} rows={2} data-testid="schedule-about" />
    </PhoneSheet>
  );
};

const SLOT = ['subject', 'day', 'start_time', 'end_time', 'group_id', 'period_name', 'description'];

// حصة جديدة أو تعديلها. start: ما تبدأ به الجديدة (اليوم والمجموعة)
export const SlotForm = ({ open, slot, start, schedule, slots, groups, onClose, onSaved, onDelete }) => {
  const [form, setForm] = useState({});
  const [busy, save] = useSave();
  useEffect(() => { if (open) setForm(Object.fromEntries(SLOT.map((k) => [k, (slot || start)[k] || '']))); }, [open]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const backwards = form.start_time && form.end_time && form.end_time <= form.start_time;
  const clash = !backwards && clashingSlot({ ...form, id: slot?.id }, slots);
  const days = schedule.lesson_days?.length ? DAYS.filter((d) => schedule.lesson_days.includes(d)) : DAYS;
  const known = !form.group_id || groups.some((g) => g.id === form.group_id);
  const submit = () => save(async () => {
    if (slot) await axios.put(`${API}/slots/${slot.id}`, form);
    else await axios.post(`${API}/${schedule.id}/slots`, form);
    toast.success(slot ? 'حُفظت الحصة' : `أُضيفت الحصة يوم ${form.day}`);
    await onSaved(form);
  }, 'لم تُحفظ الحصة');
  const field = (key) => ({ value: form[key] || '', onChange: (e) => set(key)(e.target.value), 'data-testid': `slot-${key}` });
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={slot ? 'تعديل الحصة' : 'حصة جديدة'} testId="slot-form"
      footer={<>
        <MainButton onClick={submit} busy={busy} disabled={!form.subject?.trim() || !form.start_time || !form.end_time || backwards} data-testid="slot-save">{slot ? 'حفظ التعديلات' : 'إضافة الحصة'}</MainButton>
        {slot && <SideButton onClick={onDelete} disabled={busy} className={RED} data-testid="slot-delete"><Trash2 className="w-5 h-5" />حذف</SideButton>}
      </>}>
      <TextField label="الدرس أو الموضوع" maxLength={120} placeholder="مثال: حفظ جديد" className="font-bold" {...field('subject')} />
      <FormCard>
        <FormRow label="اليوم"><Pick value={form.day || ''} onChange={set('day')} label="اليوم" testId="slot-day" className="w-[150px]" options={days.map((d) => [d, d])} /></FormRow>
        <FormRow label="من" htmlFor="slot-start"><TimeField id="slot-start" label="وقت بداية الحصة" value={form.start_time || ''} onChange={set('start_time')} /></FormRow>
        <FormRow label="إلى" htmlFor="slot-end"><TimeField id="slot-end" label="وقت نهاية الحصة" value={form.end_time || ''} onChange={set('end_time')} /></FormRow>
        <FormRow label="لمن"><Pick value={form.group_id || ''} onChange={set('group_id')} label="لمن الحصة" testId="slot-group" className="flex-1 max-w-[220px]" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name]), ...(known ? [] : [[form.group_id, 'مجموعة محذوفة']])]} /></FormRow>
      </FormCard>
      {backwards && <Note tone={RED} data-testid="slot-backwards">وقت النهاية يجب أن يكون بعد البداية</Note>}
      {clash && <Note tone={AMBER} data-testid="slot-clash">في هذا الوقت حصة أخرى: {clash.subject}، من {formatClock(clash.start_time)} إلى {formatClock(clash.end_time)}{clash.group_id ? '' : ' (كل المجموعات)'}</Note>}
      <TextField label="اسم الحصة (اختياري)" maxLength={60} placeholder="مثال: الحصة الأولى" {...field('period_name')} />
      <TextArea label="ملاحظة للمشرف (اختياري)" rows={2} {...field('description')} />
    </PhoneSheet>
  );
};
