import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Check, ChevronLeft, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useDraft, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { MEETING_STATUS, MEETING_TYPE } from '../../lib/tasks';
import { canSignIn } from '../Assignees';
import { RichTextarea } from '../RichText';
import { DateField, FormCard, FormRow, keepVisible, OpenRow, TextField, TimeField } from './FormParts';
import { Pick } from './ListParts';
import PhoneSheet, { AMBER, MainButton, SideButton } from './PhoneSheet';
import { PriorityRow } from './TaskParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY = { title: '', date: '', time: '', type: 'sheikhs', status: 'scheduled', attendee_ids: [], other_attendees: '', agenda: '', minutes: '' };
const EMPTY_ITEM = { text: '', details: '', assignee_id: '', due_date: '', priority: 'normal', category_id: '' };

const fill = (m) => ({ ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, m?.[k] ?? EMPTY[k]])), attendee_ids: (m?.attendees || []).map((a) => a.id) });
// الخادم يحفظ الاجتماع كاملًا، فيُرسل معه ما لم يتغيّر
export const saveMeeting = (meeting, patch) => {
  const form = { ...fill(meeting), ...patch };
  const body = { ...form, date: form.date || null, time: form.time || null };
  return meeting ? axios.put(`${API}/meetings/${meeting.id}`, body) : axios.post(`${API}/meetings`, body);
};

const namesText = (ids, sheikhs) => (ids.length > 2 ? countAr(ids.length, ['مشرف', 'مشرفان', 'مشرفين', 'مشرفًا'])
  : ids.map((id) => sheikhs.find((s) => s.id === id)?.name || 'مشرف').join('، '));

const Attendees = ({ ids, sheikhs, onChange }) => {
  const allOn = sheikhs.every((s) => ids.includes(s.id));
  const toggle = (id) => onChange(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
  if (sheikhs.length === 0) return <p className="p-4 border-t border-border text-sm text-muted-foreground">لا يوجد مشرفون</p>;
  return (
    <div className="p-3 border-t border-border flex flex-wrap gap-2" data-testid="meeting-people">
      {sheikhs.map((s) => {
        const on = ids.includes(s.id);
        return (
          <button key={s.id} type="button" aria-pressed={on} onClick={() => toggle(s.id)} data-testid={`meeting-person-${s.id}`}
            className={`min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center gap-1.5 ${on ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`}>{on && <Check className="w-4 h-4" />}{s.name}</button>
        );
      })}
      {sheikhs.length > 1 && <button type="button" onClick={() => onChange(allOn ? [] : sheikhs.map((s) => s.id))} data-testid="meeting-people-all" className="min-h-[44px] px-3 text-sm font-bold text-brand">{allOn ? 'إلغاء الكل' : 'اختيار الكل'}</button>}
    </div>
  );
};

// اجتماع جديد أو تعديل بياناته. جدول الأعمال والمحضر يُكتبان من صفحة الاجتماع
export const MeetingForm = ({ open, meeting, sheikhs, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [whoOpen, setWhoOpen] = useState(false);
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setForm(fill(meeting)); setWhoOpen(false); } }, [open]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = () => save(async () => {
    // ما كُتب في المحضر من جهاز آخر أثناء التعديل لا يُستبدل بنسخة أقدم
    const { agenda, minutes, ...data } = form;
    const res = await saveMeeting(meeting, data);
    toast.success(meeting ? 'حُفظ الاجتماع' : 'أُضيف الاجتماع');
    await onSaved(res.data.id);
  }, 'لم يُحفظ الاجتماع');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={meeting ? 'تعديل الاجتماع' : 'اجتماع جديد'} testId="meeting-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={!form.title.trim()} data-testid="meeting-save">{meeting ? 'حفظ التعديلات' : 'إضافة الاجتماع'}</MainButton>}>
      <TextField label="العنوان" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="مثال: اجتماع المشرفين الشهري" className="font-bold" data-testid="meeting-title" />
      <FormCard>
        <FormRow label="التاريخ" hint={form.date ? null : 'اختياري'} htmlFor="meeting-date">
          <DateField id="meeting-date" label="تاريخ الاجتماع" value={form.date} onChange={(date) => set({ date })} />
        </FormRow>
        <FormRow label="الوقت" hint={form.time ? null : 'اختياري'} htmlFor="meeting-time">
          <TimeField id="meeting-time" label="وقت الاجتماع" value={form.time} onChange={(time) => set({ time })} />
        </FormRow>
        <FormRow label="النوع"><Pick value={form.type} onChange={(type) => set({ type })} options={Object.entries(MEETING_TYPE)} label="نوع الاجتماع" testId="meeting-type" className="w-[180px]" /></FormRow>
        <FormRow label="الحالة"><Pick value={form.status} onChange={(status) => set({ status })} options={Object.entries(MEETING_STATUS).map(([k, v]) => [k, v.label])} label="حالة الاجتماع" testId="meeting-status" className="w-[180px]" /></FormRow>
      </FormCard>
      <FormCard>
        <OpenRow label="الحضور" empty="اختياري" value={namesText(form.attendee_ids, sheikhs)} open={whoOpen} onToggle={() => setWhoOpen(!whoOpen)} testId="meeting-who">
          <Attendees ids={form.attendee_ids} sheikhs={sheikhs} onChange={(attendee_ids) => set({ attendee_ids })} />
        </OpenRow>
      </FormCard>
      <TextField label="حضور من خارج التطبيق (اختياري)" value={form.other_attendees} onChange={(e) => set({ other_attendees: e.target.value })} placeholder="أسماؤهم" data-testid="meeting-others" />
    </PhoneSheet>
  );
};

// كتابة جدول الأعمال أو المحضر. field: agenda أو minutes
export const MeetingText = ({ open, meeting, field, title, onClose, onSaved }) => {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [busy, save] = useSave();
  const saved = meeting[field] || '';
  const [text, write, old, drop] = useDraft(`${user.id}:meeting:${meeting.id}:${field}`, saved, open);
  const submit = () => save(async () => {
    await saveMeeting(meeting, { [field]: text });
    drop();
    toast.success(`حُفظ ${title}`);
    await onSaved();
  }, `لم يُحفظ ${title}`);

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title={title} subtitle={meeting.title} testId="meeting-text"
      footer={<MainButton onClick={submit} busy={busy} disabled={text.trim() === saved} data-testid="meeting-text-save">حفظ</MainButton>}>
      {old && (
        <div className="flex items-center justify-between gap-3 px-1" data-testid="meeting-draft">
          <p className={`text-sm ${AMBER}`}>هذا ما كتبته سابقًا ولم تحفظه</p>
          <button type="button" onClick={drop} data-testid="meeting-draft-drop" className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground shrink-0 active:bg-muted">تجاهله</button>
        </div>
      )}
      <div onFocus={keepVisible}>
        <RichTextarea phone isDark={isDark} rows={12} value={text} onChange={write} aria-label={title} data-testid="meeting-text-input"
          placeholder={field === 'agenda' ? 'ما سيُناقش في الاجتماع' : 'ما دار في الاجتماع. القرارات تُضاف بنودًا وحدها'} className="bg-transparent text-foreground text-base leading-7" />
      </div>
    </PhoneSheet>
  );
};

// بند في المحضر. ما رُحّل إلى المهام يُعدَّل هنا نصه فقط، والمسؤول والموعد من المهمة نفسها
export const ItemForm = ({ open, meetingId, item, sheikhs, categories, onClose, onSaved }) => {
  const { isDark } = useTheme();
  const [form, setForm] = useState(EMPTY_ITEM);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [busy, save] = useSave();
  const field = useRef(null);
  useEffect(() => {
    if (!open) return;
    // من حُذف حسابه أو تصنيفه لا يُرسل من جديد
    setForm(item ? { text: item.text, details: item.details || '', due_date: item.due_date || '', priority: item.priority,
      assignee_id: item.assignee_name ? item.assignee_id : '', category_id: item.category_name ? item.category_id : '' } : EMPTY_ITEM);
    setDetailsOpen(!!item?.details);
  }, [open]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const teachers = sheikhs.filter((s) => canSignIn(s) || s.id === form.assignee_id).map((s) => [s.id, s.name]);
  if (form.assignee_id && !teachers.some(([id]) => id === form.assignee_id)) teachers.push([form.assignee_id, item?.assignee_name || 'مشرف']);
  const kinds = categories.map((c) => [c.id, c.name]);
  if (form.category_id && !kinds.some(([id]) => id === form.category_id)) kinds.push([form.category_id, item?.category_name || 'تصنيف']);

  const submit = (more) => save(async () => {
    const body = { ...form, assignee_id: form.assignee_id || null, due_date: form.due_date || null, category_id: form.category_id || null };
    if (item) await axios.put(`${API}/meeting-items/${item.id}`, body);
    else await axios.post(`${API}/meetings/${meetingId}/items`, body);
    toast.success(item ? 'حُفظ البند' : 'أُضيف البند');
    await onSaved(more);
    if (more) { setForm(EMPTY_ITEM); setDetailsOpen(false); field.current?.focus(); }
  }, 'لم يُحفظ البند');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={item ? 'تعديل البند' : 'بند جديد'} testId="item-form"
      footer={(
        <>
          <MainButton onClick={() => submit(false)} busy={busy} disabled={!form.text.trim()} data-testid="item-save">{item ? 'حفظ التعديلات' : 'إضافة البند'}</MainButton>
          {!item && <SideButton onClick={() => submit(true)} disabled={busy || !form.text.trim()} data-testid="item-save-more"><Plus className="w-5 h-5" />وبند آخر</SideButton>}
        </>
      )}>
      <textarea ref={field} value={form.text} onChange={(e) => set({ text: e.target.value.replace(/\n/g, ' ') })} onFocus={keepVisible} rows={2} aria-label="نص البند أو القرار" data-testid="item-text"
        placeholder="القرار أو البند، مثال: تكريم الحفاظ نهاية الشهر"
        className="w-full rounded-2xl border border-border bg-background/40 text-foreground text-base font-bold p-3 outline-none resize-none placeholder:font-normal placeholder:text-muted-foreground" />
      {item?.task ? (
        <Link to={`/tasks?open=${item.task.id}`} data-testid="item-form-task" className="rounded-2xl border border-border bg-background/40 min-h-[56px] px-4 py-2 flex items-center justify-between gap-3 active:bg-muted">
          <span className="text-sm text-muted-foreground">رُحّل إلى المهام، فالمسؤول والموعد والأولوية تتغيّر من المهمة</span>
          <span className="text-sm font-bold text-brand flex items-center gap-1 shrink-0">المهمة<ChevronLeft className="w-4 h-4" /></span>
        </Link>
      ) : (
        <FormCard>
          <FormRow label="المسؤول"><Pick value={form.assignee_id} onChange={(assignee_id) => set({ assignee_id })} options={[['', 'أنا (الإدارة)'], ...teachers]} label="المسؤول" testId="item-assignee" className="w-[190px]" /></FormRow>
          <FormRow label="آخر موعد" hint={form.due_date ? null : 'اختياري'} htmlFor="item-due"><DateField id="item-due" label="آخر موعد" value={form.due_date} onChange={(due_date) => set({ due_date })} /></FormRow>
          <PriorityRow value={form.priority} onChange={(priority) => set({ priority })} testId="item-priority" />
          {kinds.length > 0 && <FormRow label="التصنيف"><Pick value={form.category_id} onChange={(category_id) => set({ category_id })} options={[['', 'بلا تصنيف'], ...kinds]} label="التصنيف" testId="item-category" className="w-[190px]" /></FormRow>}
        </FormCard>
      )}
      {detailsOpen ? (
        <div onFocus={keepVisible}>
          <p className="px-1 mb-2 text-sm font-bold text-foreground">التفاصيل</p>
          <RichTextarea phone isDark={isDark} rows={4} value={form.details} onChange={(details) => set({ details })} aria-label="تفاصيل البند" data-testid="item-details" className="bg-transparent text-foreground text-base" />
        </div>
      ) : (
        <button type="button" onClick={() => setDetailsOpen(true)} data-testid="item-add-details" className="h-11 px-2 flex items-center gap-2 text-sm font-bold text-muted-foreground"><Plus className="w-4 h-4" />إضافة تفاصيل</button>
      )}
    </PhoneSheet>
  );
};
