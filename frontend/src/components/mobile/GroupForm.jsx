import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { keepVisible } from './FormParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const field = 'w-full rounded-2xl border bg-background/40 text-foreground text-base p-3 outline-none placeholder:font-normal placeholder:text-muted-foreground';
const RED = 'text-red-700 dark:text-red-300/90';

// إنشاء مجموعة أو تعديلها في الجوال. group: null للجديدة. أول مشرف في القائمة هو الرئيسي
const GroupForm = ({ open, group, sheikhs, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: '', description: '', sheikh_ids: [] });
  const [missing, setMissing] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    setForm({ name: group?.name || '', description: group?.description || '', sheikh_ids: group?.sheikh_ids || [] });
    setMissing('');
  }, [open, group]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setMissing(''); };
  const chosen = form.sheikh_ids;
  const toggle = (id) => set({ sheikh_ids: chosen.includes(id) ? chosen.filter((i) => i !== id) : [...chosen, id] });
  const makeMain = (id) => set({ sheikh_ids: [id, ...chosen.filter((i) => i !== id)] });

  const save = async () => {
    if (!form.name.trim()) { setMissing('name'); toast.error('اكتب اسم المجموعة'); return; }
    if (chosen.length === 0) { setMissing('sheikhs'); toast.error('اختر مشرفًا واحدًا على الأقل'); return; }
    const body = { ...form, name: form.name.trim(), description: form.description.trim() };
    setSaving(true);
    try {
      const res = group ? await axios.put(`${API}/groups/${group.id}`, body) : await axios.post(`${API}/groups`, body);
      toast.success(group ? 'حُفظت المجموعة' : 'أُنشئت المجموعة');
      await onSaved(group ? null : res.data?.group_id);
    } catch (e) { toast.error(e.response?.data?.detail || 'لم تُحفظ المجموعة. تأكد من الاتصال بالإنترنت'); } finally { setSaving(false); }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="group-form"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">{group ? 'تعديل المجموعة' : 'مجموعة جديدة'}</SheetTitle>
          <SheetDescription className="sr-only">اسم المجموعة ووصفها ومشرفوها</SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
          <input value={form.name} onChange={(e) => set({ name: e.target.value })} aria-label="اسم المجموعة" placeholder="اسم المجموعة، مثال: حلقة الفجر" data-testid="group-name"
            className={`${field} font-bold ${missing === 'name' ? 'border-red-500/60' : 'border-border'}`} />
          <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} onFocus={keepVisible} rows={2} aria-label="وصف المجموعة" placeholder="وصف المجموعة (اختياري)" data-testid="group-description"
            className={`${field} border-border resize-none`} />

          <section>
            <h3 className="px-1 font-bold text-foreground">المشرفون</h3>
            <p className={`px-1 mb-2 text-xs ${missing === 'sheikhs' ? `font-bold ${RED}` : 'text-muted-foreground'}`}>
              {missing === 'sheikhs' ? 'اختر مشرفًا واحدًا على الأقل' : 'يمكن اختيار أكثر من مشرف، وأحدهم هو الرئيسي'}
            </p>
            {sheikhs.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">لا يوجد مشرفون</p> : (
              <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
                {sheikhs.map((s) => {
                  const order = chosen.indexOf(s.id);
                  return (
                    <li key={s.id} className="flex items-center pl-3">
                      <button type="button" role="checkbox" aria-checked={order >= 0} onClick={() => toggle(s.id)} data-testid={`group-sheikh-${s.id}`}
                        className="flex-1 min-w-0 min-h-[56px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                        <span className={`w-6 h-6 rounded-[6px] border flex items-center justify-center shrink-0 ${order >= 0 ? 'btn-brand border-transparent' : 'border-muted-foreground/50'}`}>{order >= 0 && <Check className="w-4 h-4" />}</span>
                        <span className="min-w-0">
                          <span className="block font-bold text-foreground leading-5">{s.name}</span>
                          {s.is_activated === false && <span className="block text-xs leading-5 text-muted-foreground">حسابه غير مفعّل بعد</span>}
                        </span>
                      </button>
                      {order === 0 && chosen.length > 1 && <span className="px-3 text-sm font-bold text-brand shrink-0" data-testid="group-main">الرئيسي</span>}
                      {order > 0 && <button type="button" onClick={() => makeMain(s.id)} data-testid={`group-main-${s.id}`} className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground shrink-0 active:bg-muted">اجعله الرئيسي</button>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={save} disabled={saving} data-testid="group-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (group ? 'حفظ التعديلات' : 'إنشاء المجموعة')}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default GroupForm;
