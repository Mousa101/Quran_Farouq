import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check, Loader2, Pencil, Tags, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { countAr } from '../../lib/arabicCount';
import { CATEGORY_COLORS } from '../../lib/taskCategories';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import ConfirmSheet from './ConfirmSheet';
import { categoryDot } from './TaskParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const NEW = { id: null, name: '', color: 'emerald' };
const tasksText = (n) => (n ? countAr(n, ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة']) : 'بلا مهام');
const iconButton = 'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 active:bg-muted';

// تصنيفات المهام: خانة واحدة للإضافة والتعديل، والضغط على التصنيف يعرض مهامه
const TaskCategories = ({ open, categories, onClose, onChanged, onShow }) => {
  const [form, setForm] = useState(NEW);
  const [saving, setSaving] = useState(false);
  const [doomed, setDoomed] = useState(null);
  const [confirming, setConfirming] = useState(false); // النص يبقى أثناء إغلاق سؤال الحذف
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { if (open) setForm(NEW); }, [open]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('اكتب اسم التصنيف'); return; }
    const body = { name: form.name, color: form.color };
    setSaving(true);
    try {
      if (form.id) await axios.put(`${API}/task-categories/${form.id}`, body);
      else await axios.post(`${API}/task-categories`, body);
      toast.success(form.id ? 'حُفظ التصنيف' : 'أُضيف التصنيف');
      setForm({ ...NEW, color: form.color });
      onChanged();
    } catch (err) { toast.error(err.response?.data?.detail || 'لم يُحفظ التصنيف. تأكد من الاتصال بالإنترنت'); } finally { setSaving(false); }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await axios.delete(`${API}/task-categories/${doomed.id}`);
      toast.success('حُذف التصنيف');
      if (form.id === doomed.id) setForm(NEW);
      setConfirming(false);
      onChanged(doomed.id);
    } catch (err) { toast.error(err.response?.data?.detail || 'لم يُحذف التصنيف. تأكد من الاتصال بالإنترنت'); } finally { setDeleting(false); }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="task-categories"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">تصنيفات المهام</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">مثل: تعليمي، مالي، أنشطة. اضغط التصنيف لعرض مهامه.</SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-3">
          <form onSubmit={save} className="rounded-2xl border border-border bg-background/40 p-3 space-y-3">
            <div className="flex gap-2">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} aria-label="اسم التصنيف" placeholder={form.id ? 'اسم التصنيف' : 'تصنيف جديد'} data-testid="category-name"
                className="flex-1 min-w-0 h-12 rounded-xl border border-border bg-card text-foreground text-base px-3 outline-none placeholder:text-muted-foreground" />
              <button type="submit" disabled={saving} data-testid="category-save" className="h-12 px-5 rounded-xl btn-brand font-bold flex items-center justify-center disabled:opacity-50">
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : form.id ? 'حفظ' : 'إضافة'}
              </button>
            </div>
            <div className="flex justify-between" role="group" aria-label="اللون">
              {Object.entries(CATEGORY_COLORS).map(([key, c]) => (
                <button key={key} type="button" aria-label={c.label} aria-pressed={form.color === key} onClick={() => setForm({ ...form, color: key })} data-testid={`category-color-${key}`}
                  className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${form.color === key ? 'border-foreground' : 'border-transparent'}`}>
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center ${c.dot}`}>{form.color === key && <Check className="w-4 h-4 text-white" />}</span>
                </button>
              ))}
            </div>
            {form.id && <button type="button" onClick={() => setForm(NEW)} data-testid="category-cancel" className="h-10 text-sm font-bold text-muted-foreground">إلغاء التعديل</button>}
          </form>

          {categories.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground"><Tags className="w-10 h-10 mx-auto mb-3 opacity-50" />لا توجد تصنيفات بعد</div>
          ) : (
            <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
              {categories.map((c) => (
                <li key={c.id} className={`flex items-center pl-1 ${form.id === c.id ? 'bg-muted' : ''}`} data-testid="category-row">
                  <button type="button" onClick={() => onShow(c)} data-testid="category-show" className="flex-1 min-w-0 min-h-[56px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${categoryDot(c.color)}`} />
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground truncate">{c.name}</span>
                      <span className="block text-xs text-muted-foreground">{tasksText(c.tasks_count)}</span>
                    </span>
                  </button>
                  <button type="button" onClick={() => setForm({ id: c.id, name: c.name, color: c.color })} aria-label={`تعديل ${c.name}`} data-testid="category-edit" className={`${iconButton} text-muted-foreground`}><Pencil className="w-5 h-5" /></button>
                  <button type="button" onClick={() => { setDoomed(c); setConfirming(true); }} aria-label={`حذف ${c.name}`} data-testid="category-delete" className={`${iconButton} text-red-700 dark:text-red-300/90`}><Trash2 className="w-5 h-5" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ConfirmSheet open={confirming} busy={deleting} title={`حذف التصنيف «${doomed?.name || ''}»؟`} action="حذف التصنيف" onConfirm={remove} onClose={() => setConfirming(false)}
          description={doomed?.tasks_count ? `يُزال من ${countAr(doomed.tasks_count, ['مهمة واحدة', 'مهمتين', 'مهام', 'مهمة'])}، والمهام نفسها تبقى.` : 'لا توجد مهام بهذا التصنيف.'} />
      </SheetContent>
    </Sheet>
  );
};

export default TaskCategories;
