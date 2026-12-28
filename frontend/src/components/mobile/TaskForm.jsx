import { useEffect, useState } from 'react';
import axios from 'axios';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '../../context/ThemeContext';
import { countAr } from '../../lib/arabicCount';
import { formatDate } from '../../lib/utils';
import AssigneeChips, { assigneesOf, assigneesText, otherCopies } from '../Assignees';
import { RichTextarea } from '../RichText';
import { TaskFilesField } from '../TaskFiles';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { DateField, FormCard, FormRow, keepVisible, nativeSelect, OpenRow } from './FormParts';
import { PriorityRow } from './TaskParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY = { title: '', details: '', priority: 'normal', due_date: '', assignee_ids: [], meeting_id: '', category_id: '', files: [] };
const fill = (task) => ({ ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, task?.[k] ?? EMPTY[k]])), assignee_ids: assigneesOf(task) });

// إضافة مهمة أو تعديلها في الجوال. task: null للجديدة. الحالة تتغيّر من تفاصيل المهمة
const TaskForm = ({ open, task, onClose, onSaved, sheikhs, categories, meetings }) => {
  const { isDark } = useTheme();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [whoOpen, setWhoOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [missing, setMissing] = useState('');
  useEffect(() => {
    if (!open) return;
    setForm(fill(task)); setLinksOpen(false); setWhoOpen(false); setDetailsOpen(!!task?.details); setMissing('');
  }, [open, task]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMissing(''); };
  const links = [categories.find((c) => c.id === form.category_id)?.name, meetings.find((m) => m.id === form.meeting_id)?.title].filter(Boolean).join('، ');

  const save = async () => {
    if (!form.title.trim()) { setMissing('title'); toast.error('اكتب عنوان المهمة'); return; }
    const body = {
      title: form.title, details: form.details || '', priority: form.priority, due_date: form.due_date || null,
      assignee_ids: form.assignee_ids, meeting_id: form.meeting_id || null, category_id: form.category_id || null,
      files: form.files.map((f) => f.id),
    };
    setSaving(true);
    try {
      if (task) await axios.put(`${API}/tasks/${task.id}`, body);
      else {
        const res = await axios.post(`${API}/tasks`, body);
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
            <OpenRow label="المسؤول" value={assigneesText(form.assignee_ids, sheikhs)} open={whoOpen} onToggle={() => setWhoOpen(!whoOpen)} testId="task-assignee">
              <div className="p-3 border-t border-border"><AssigneeChips ids={form.assignee_ids} sheikhs={sheikhs} locked={otherCopies(task)} onChange={(assignee_ids) => set({ assignee_ids })} /></div>
            </OpenRow>
            <FormRow label="آخر موعد" hint={form.due_date ? null : 'اختياري'} htmlFor="task-due">
              <DateField id="task-due" label="آخر موعد" value={form.due_date} onChange={(due_date) => set({ due_date })} />
            </FormRow>
            <PriorityRow value={form.priority} onChange={(priority) => set({ priority })} testId="task-priority" />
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
              <RichTextarea phone isDark={isDark} rows={4} value={form.details} onChange={(details) => set({ details })} placeholder="خطوات أو ملاحظات" className="bg-transparent text-foreground text-base" />
            </div>
          ) : (
            <button type="button" onClick={() => setDetailsOpen(true)} data-testid="task-add-details" className="h-11 px-2 flex items-center gap-2 text-sm font-bold text-muted-foreground"><Plus className="w-4 h-4" />إضافة تفاصيل</button>
          )}
          <TaskFilesField files={form.files} onChange={(update) => setForm((f) => ({ ...f, files: update(f.files) }))} onBusy={setUploading} />
        </div>

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={save} disabled={saving || uploading} data-testid="task-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (task ? 'حفظ التعديلات' : 'إضافة المهمة')}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default TaskForm;
