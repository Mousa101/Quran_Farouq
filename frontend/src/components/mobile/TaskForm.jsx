import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '../../context/ThemeContext';
import { countAr } from '../../lib/arabicCount';
import { TASK_PRIORITY } from '../../lib/tasks';
import { formatDate } from '../../lib/utils';
import { RichTextarea } from '../RichText';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { DateField, FormCard, FormRow, keepVisible, nativeSelect, OpenRow } from './FormParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MULTI = '__multi'; // عدة مشرفين: نسخة لكل مشرف
const EMPTY = { title: '', details: '', priority: 'normal', due_date: '', assignee_id: '', assignee_ids: [], meeting_id: '', category_id: '' };
const fill = (task) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, task?.[k] ?? EMPTY[k]]));

// إضافة مهمة أو تعديلها في الجوال. task: null للجديدة. الحالة تتغيّر من تفاصيل المهمة
const TaskForm = ({ open, task, onClose, onSaved, sheikhs, categories, meetings }) => {
  const { isDark } = useTheme();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [missing, setMissing] = useState('');
  useEffect(() => {
    if (!open) return;
    setForm(fill(task)); setLinksOpen(false); setDetailsOpen(!!task?.details); setMissing('');
  }, [open, task]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMissing(''); };
  const multi = form.assignee_id === MULTI;
  const chosen = form.assignee_ids;
  const toggle = (id) => set({ assignee_ids: chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id] });
  const links = [categories.find((c) => c.id === form.category_id)?.name, meetings.find((m) => m.id === form.meeting_id)?.title].filter(Boolean).join('، ');

  const save = async () => {
    if (!form.title.trim()) { setMissing('title'); toast.error('اكتب عنوان المهمة'); return; }
    if (multi && chosen.length === 0) { setMissing('assignees'); toast.error('اختر المشرفين'); return; }
    const body = {
      title: form.title, details: form.details || '', priority: form.priority, due_date: form.due_date || null,
      assignee_id: form.assignee_id && !multi ? form.assignee_id : null, meeting_id: form.meeting_id || null, category_id: form.category_id || null,
    };
    setSaving(true);
    try {
      if (task) await axios.put(`${API}/tasks/${task.id}`, body);
      else {
        const res = await axios.post(`${API}/tasks`, { ...body, assignee_ids: multi ? chosen : [] });
        const n = res.data?.created_count || 1;
        toast.success(n > 1 ? `أُضيفت المهمة لـ ${countAr(n, ['مشرف', 'مشرفين', 'مشرفين', 'مشرفًا'])}` : 'أُضيفت المهمة');
      }
      if (task) toast.success('حُفظت المهمة');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.detail || 'لم تُحفظ المهمة. تأكد من الاتصال بالإنترنت'); } finally { setSaving(false); }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="task-form"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">{task ? 'تعديل المهمة' : 'مهمة جديدة'}</SheetTitle>
          <SheetDescription className="sr-only">عنوان المهمة والمسؤول والموعد</SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
          <textarea value={form.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} rows={2} aria-label="عنوان المهمة" data-testid="task-title"
            placeholder="ما المطلوب؟ مثال: تجهيز شهادات الحفاظ"
            className={`w-full rounded-2xl border bg-background/40 text-foreground text-base font-bold p-3 outline-none resize-none placeholder:font-normal placeholder:text-muted-foreground ${missing === 'title' ? 'border-red-500/60' : 'border-border'}`} />

          <FormCard>
            <FormRow label="المسؤول" htmlFor="task-assignee">
              <select id="task-assignee" data-testid="task-assignee" value={form.assignee_id} onChange={(e) => set({ assignee_id: e.target.value })} className={`${nativeSelect} w-[190px]`}>
                <option value="">أنا (الإدارة)</option>
                {!task && sheikhs.length > 1 && <option value={MULTI}>عدة مشرفين</option>}
                {sheikhs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </FormRow>
            {multi && (
              <div className="p-3 space-y-2" data-testid="task-assignees">
                <div className="flex items-center justify-between px-1">
                  <span className={`text-xs ${missing === 'assignees' ? 'font-bold text-red-700 dark:text-red-300/90' : 'text-muted-foreground'}`}>
                    {chosen.length ? `اخترت ${chosen.length}، لكل مشرف نسخته` : 'اختر المشرفين، ولكل مشرف نسخته'}
                  </span>
                  <button type="button" onClick={() => set({ assignee_ids: chosen.length === sheikhs.length ? [] : sheikhs.map((s) => s.id) })} data-testid="task-assignees-all" className="h-9 px-2 text-sm font-bold text-brand">
                    {chosen.length === sheikhs.length ? 'إلغاء الكل' : 'تحديد الكل'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sheikhs.map((s) => {
                    const on = chosen.includes(s.id);
                    return (
                      <button key={s.id} type="button" aria-pressed={on} onClick={() => toggle(s.id)} data-testid={`task-assignee-${s.id}`}
                        className={`min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center gap-1.5 ${on ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`}>
                        {on && <Check className="w-4 h-4" />}{s.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <FormRow label="آخر موعد" hint={form.due_date ? null : 'اختياري'} htmlFor="task-due">
              <DateField id="task-due" label="آخر موعد" value={form.due_date} onChange={(due_date) => set({ due_date })} />
            </FormRow>
            <div className="min-h-[60px] px-4 py-2 flex items-center justify-between gap-3" role="group" aria-label="الأولوية">
              <span className="font-medium text-foreground">الأولوية</span>
              <span className="flex gap-1.5">
                {['low', 'normal', 'high'].map((k) => (
                  <button key={k} type="button" aria-pressed={form.priority === k} onClick={() => set({ priority: k })} data-testid={`task-priority-${k}`}
                    className={`h-11 px-3 rounded-xl border text-sm font-bold ${form.priority === k ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`}>{TASK_PRIORITY[k].label}</button>
                ))}
              </span>
            </div>
          </FormCard>

          {(categories.length > 0 || meetings.length > 0) && (
            <FormCard>
              <OpenRow label="التصنيف والاجتماع" empty="اختياري" value={links} open={linksOpen} onToggle={() => setLinksOpen(!linksOpen)} testId="task-links">
                <div className="border-t border-border divide-y divide-border">
                  {categories.length > 0 && (
                    <FormRow label="التصنيف" htmlFor="task-category">
                      <select id="task-category" data-testid="task-category" value={form.category_id} onChange={(e) => set({ category_id: e.target.value })} className={`${nativeSelect} w-[190px]`}>
                        <option value="">بلا تصنيف</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </FormRow>
                  )}
                  {meetings.length > 0 && (
                    <FormRow label="من اجتماع" htmlFor="task-meeting-select">
                      <select id="task-meeting-select" data-testid="task-meeting-select" value={form.meeting_id} onChange={(e) => set({ meeting_id: e.target.value })} className={`${nativeSelect} w-[190px]`}>
                        <option value="">بلا اجتماع</option>
                        {meetings.map((m) => <option key={m.id} value={m.id}>{m.title} ({formatDate(m.date)})</option>)}
                      </select>
                    </FormRow>
                  )}
                </div>
              </OpenRow>
            </FormCard>
          )}

          {detailsOpen ? (
            <div data-testid="task-details" onFocus={keepVisible}>
              <p className="px-1 mb-2 text-sm font-bold text-foreground">التفاصيل</p>
              <RichTextarea isDark={isDark} rows={4} value={form.details} onChange={(details) => set({ details })} placeholder="خطوات أو ملاحظات" className="bg-transparent text-foreground text-base" />
            </div>
          ) : (
            <button type="button" onClick={() => setDetailsOpen(true)} data-testid="task-add-details" className="h-11 px-2 flex items-center gap-2 text-sm font-bold text-muted-foreground"><Plus className="w-4 h-4" />إضافة تفاصيل</button>
          )}
        </div>

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={save} disabled={saving} data-testid="task-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (task ? 'حفظ التعديلات' : 'إضافة المهمة')}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default TaskForm;
