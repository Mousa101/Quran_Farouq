import { useEffect, useState } from 'react';
import { Check, Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { DateField, FormCard, FormRow, NoteField, OpenRow, Stepper, nativeSelect, shortDate } from './FormParts';
import JuzOrder from './JuzOrder';
import { countAr } from '../../lib/arabicCount';

const pagesText = (n) => countAr(n, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']);
const juzText = (n) => countAr(n, ['جزء', 'جزآن', 'أجزاء', 'جزءًا']);
const DIRECTIONS = [['desc', 'من جزء عمّ نزولًا'], ['asc', 'من البقرة صعودًا'], ['custom', 'أجزاء مختارة']];
// 20 صفحة = جزء
const reviewText = (n) => [n >= 20 && juzText(Math.floor(n / 20)), n % 20 > 0 && pagesText(n % 20)].filter(Boolean).join(' و') || 'بلا مراجعة مقترحة';

// خطة حفظ الطالب في الجوال: نوعها ومقدارها ظاهران، والهدف وترتيب الأجزاء والملاحظة تُفتح عند الحاجة
const PlanForm = ({ open, onClose, student, loading, saving, exists, form, setForm, prep, onSave }) => {
  const [orderOpen, setOrderOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  useEffect(() => { if (open) { setOrderOpen(false); setGoalOpen(false); } }, [open, student?.id]);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const orderBad = form.include_new && form.direction === 'custom' && form.juz_order.length === 0;
  // النقص يُفتح مكانه، ورسالة السبب تظهر عند الحفظ
  const save = () => { if (orderBad) setOrderOpen(true); onSave(); };

  const toggleKind = (key, other) => {
    if (form[key] && !form[other]) toast.error('الخطة تحتاج الحفظ الجديد أو المراجعة على الأقل');
    else set({ [key]: !form[key] });
  };
  const goal = [form.include_new && form.target_pages ? pagesText(form.target_pages) : '', form.target_date ? `حتى ${shortDate(form.target_date)}` : ''].filter(Boolean).join(' ')
    || (form.start_date ? `من ${shortDate(form.start_date)}` : '');

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="plan-form"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground truncate">{student?.name}</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">{loading || exists ? 'خطة الحفظ' : 'خطة حفظ جديدة'}</SheetDescription>
        </header>

        {loading ? (
          <div className="flex-1 min-h-[320px] flex items-center justify-center" data-testid="plan-loading"><Loader2 className="w-7 h-7 animate-spin text-brand" /></div>
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="نوع الخطة">
              {[['include_new', 'حفظ جديد', 'include_review'], ['include_review', 'مراجعة', 'include_new']].map(([key, label, other]) => (
                <button key={key} type="button" aria-pressed={form[key]} onClick={() => toggleKind(key, other)} data-testid={`plan-${key}`}
                  className={`h-12 rounded-xl border font-bold flex items-center justify-center gap-2 ${form[key] ? 'btn-brand border-transparent' : 'border-border bg-card text-muted-foreground'}`}>
                  {form[key] ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}{label}
                </button>
              ))}
            </div>

            {form.include_new && (
              <FormCard title="الحفظ الجديد" data-testid="plan-new-card">
                <FormRow label="في كل تسميع" hint={pagesText(parseInt(form.pages_per_session, 10) || 1)} htmlFor="plan-pages">
                  <Stepper id="plan-pages" label="صفحات الحفظ" value={form.pages_per_session} min={1} max={20} onChange={(v) => set({ pages_per_session: v })} />
                </FormRow>
                <FormRow label="الترتيب" htmlFor="plan-direction">
                  <select id="plan-direction" data-testid="plan-direction" value={form.direction} onChange={(e) => { set({ direction: e.target.value }); setOrderOpen(e.target.value === 'custom'); }} className={`${nativeSelect} w-[190px]`}>
                    {DIRECTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </FormRow>
                {form.direction === 'custom' && (
                  <OpenRow label="الأجزاء" value={orderBad ? 'اختر الأجزاء' : form.juz_order.join(' ← ')} bad={orderBad} open={orderOpen} onToggle={() => setOrderOpen(!orderOpen)} testId="plan-order">
                    <div className="px-3 pb-3 space-y-2">
                      <p className="px-1 text-xs text-muted-foreground">اضغطها بترتيب الحفظ، وبعد إتمام جزء يُقترح التالي</p>
                      <JuzOrder testId="plan-juz" order={form.juz_order} onChange={(juz_order) => set({ juz_order })} />
                    </div>
                  </OpenRow>
                )}
              </FormCard>
            )}

            {form.include_review && (
              <FormCard title="المراجعة" data-testid="plan-review-card">
                <FormRow label="في كل تسميع" hint={reviewText(parseInt(form.review_pages, 10) || 0)} htmlFor="plan-review-pages">
                  <Stepper id="plan-review-pages" label="صفحات المراجعة" value={form.review_pages || 0} max={200} by={5} onChange={(v) => set({ review_pages: v === '' ? 0 : v })} />
                </FormRow>
                <FormRow label="تحضير المفصّل" hint="يبدأ تلقائيًا مع كل خمسة أجزاء يتمّها، من المحفوظ فقط">
                  <span className="font-bold text-foreground shrink-0" data-testid="plan-prep">{prep ? juzText(prep.target) : 'لا يوجد الآن'}</span>
                </FormRow>
              </FormCard>
            )}

            <FormCard>
              <OpenRow label="الهدف" empty="اختياري" value={goal} open={goalOpen} onToggle={() => setGoalOpen(!goalOpen)} testId="plan-goal">
                <div className="border-t border-border divide-y divide-border">
                  {form.include_new && (
                    <FormRow label="حفظ جديد" hint="عدد الصفحات" htmlFor="plan-target">
                      <Stepper id="plan-target" label="صفحات الهدف" value={form.target_pages || 0} max={604} by={10} onChange={(v) => set({ target_pages: v || '' })} />
                    </FormRow>
                  )}
                  <FormRow label="من تاريخ" hint={form.start_date ? null : 'اليوم إن تُرك فارغًا'} htmlFor="plan-start">
                    <DateField id="plan-start" label="من تاريخ" value={form.start_date} onChange={(start_date) => set({ start_date })} />
                  </FormRow>
                  <FormRow label="حتى تاريخ" htmlFor="plan-end">
                    <DateField id="plan-end" label="حتى تاريخ" value={form.target_date} onChange={(target_date) => set({ target_date })} />
                  </FormRow>
                  <p className="px-4 py-2.5 text-xs text-muted-foreground">
                    {form.include_new ? 'مع الصفحات والتاريخ يظهر تقدّم الطالب أو تأخّره' : 'التاريخ للتنظيم فقط، مثل موعد اختبار المفصّل'}
                  </p>
                </div>
              </OpenRow>
            </FormCard>

            <NoteField testId="plan" value={form.notes} onChange={(notes) => set({ notes })} placeholder="ملاحظة على الخطة" />
          </div>
        )}

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={save} disabled={saving || loading} data-testid="plan-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (exists ? 'حفظ التعديلات' : 'إنشاء الخطة')}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default PlanForm;
