import { useEffect, useState } from 'react';
import { AlertTriangle, Check, ChevronDown, ClipboardList, Loader2, PartyPopper, Plus } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { FormCard, FormRow, NoteField, OpenRow, Stepper, SwitchRow, nativeSelect } from './FormParts';
import { countAr } from '../../lib/arabicCount';

const ALL_JUZ = Array.from({ length: 30 }, (_, i) => i + 1);
const sorted = (list) => [...(list || [])].sort((a, b) => a - b);

const Note = ({ icon: Icon, tone, children }) => (
  <p className={`px-4 py-2.5 text-sm leading-5 flex items-start gap-2 ${tone}`}><Icon className="w-4 h-4 mt-0.5 shrink-0" />{children}</p>
);
const WARN = 'text-amber-800 dark:text-amber-200/90';

// الخطة وحالة الحفظ: سطر واحد، والتفاصيل كلها عند النقر
const PlanLine = ({ hifz, onPlan }) => {
  const [open, setOpen] = useState(false);
  const { plan, plan_status: status, current, suggestion, review_suggestion: review, mufassal, totals } = hifz;
  const behind = status?.status === 'behind';
  const facts = [
    suggestion ? `المقترح: الجزء ${suggestion.juz_number} من ص ${suggestion.page_from} إلى ص ${suggestion.page_to} (${suggestion.reason})`
      : (hifz.include_new === false ? 'خطة مراجعة فقط، بلا حفظ جديد' : 'لا يوجد جزء متبقٍّ حسب ترتيب الخطة'),
    review && `مراجعة مقترحة: ${[
      review.review_juz?.length ? `الأجزاء ${review.review_juz.join('، ')}` : '',
      review.partial_review_pages ? `${review.partial_review_pages} صفحات من جزء ${review.partial_review_juz}` : '',
    ].filter(Boolean).join(' و')} (${review.mufassal ? 'حسب ترتيب تحضير المفصّل' : 'الأقدم مراجعةً'})`,
    mufassal && `تحضير المفصّل (${mufassal.target} أجزاء): روجع ${mufassal.reviewed.length}، والتالي الجزء ${mufassal.next_juz}`,
    current && `الجزء ${current.juz}: أُنجز ${current.done} من ${current.total}، متبقٍّ ${current.remaining}`,
    `المحفوظ: ${totals.total_pages} صفحة (${totals.juz_count} جزء مكتمل)`,
    plan && hifz.include_new === false && plan.review_pages > 0 && `الخطة: مراجعة ${plan.review_pages} ص في كل تسميع`,
    plan && hifz.include_new !== false && `الخطة: ${plan.pages_per_session} ص في كل تسميع، ${hifz.direction === 'custom' ? `أجزاء مختارة: ${(plan.juz_order || []).join(' ← ')}` : (hifz.direction === 'desc' ? 'تنازلي' : 'تصاعدي')}`,
    status && `${status.label}: ${status.done} من ${status.expected} صفحة متوقعة`,
  ].filter(Boolean);

  return (
    <div className="rounded-2xl border border-border bg-background/40">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="rec-plan-line" className="w-full min-h-[48px] px-4 py-2 flex items-center gap-2 text-right">
        <ClipboardList className="w-5 h-5 text-brand shrink-0" />
        <span className="flex-1 min-w-0 text-sm text-foreground truncate">
          {current ? `الجزء ${current.juz}: أُنجز ${current.done} من ${current.total}` : 'خطة الحفظ'}
        </span>
        <span className={`text-xs shrink-0 ${behind ? 'text-red-700 dark:text-red-300/90 font-bold' : 'text-muted-foreground'}`}>{status?.label || (plan ? 'حسب الخطة' : 'بلا خطة')}</span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-3 space-y-3" data-testid="rec-plan-details">
          <ul className="space-y-1.5 text-sm leading-5 text-muted-foreground">
            {facts.map((f) => <li key={f}>{f}</li>)}
            {!plan && <li className={WARN}>لا خطة بعد، والمقدار حسب آخر تسميع</li>}
          </ul>
          <button type="button" onClick={onPlan} data-testid="rec-plan-edit" className="w-full h-11 rounded-xl border border-border bg-card text-foreground font-bold active:bg-muted">
            {plan ? 'تعديل الخطة' : 'كتابة خطة'}
          </button>
        </div>
      )}
    </div>
  );
};

const JuzPicker = ({ selected, weak, strong, onToggle, testId = 'rec-juz-picker' }) => (
  <div className="px-4 pb-3" data-testid={testId}>
    <div className="grid grid-cols-6 gap-1.5">
      {ALL_JUZ.map((juz) => {
        const on = selected.includes(juz);
        return (
          <button key={juz} type="button" aria-pressed={on} onClick={() => onToggle(juz)}
            className={`relative h-11 rounded-xl border font-bold ${on ? 'btn-brand border-transparent' : weak.includes(juz) ? 'border-red-400/70 text-foreground'
              : strong.includes(juz) ? 'border-emerald-500/60 text-foreground' : 'border-border text-foreground'}`}>
            {juz}
            {weak.includes(juz) && <AlertTriangle className="absolute top-0.5 left-0.5 w-3 h-3 text-red-400" aria-label="جزء ضعيف" />}
          </button>
        );
      })}
    </div>
    {(weak.length > 0 || strong.length > 0) && (
      <p className="mt-2 text-xs text-muted-foreground">{[weak.length && 'إطار أحمر: جزء ضعيف', strong.length && 'إطار أخضر: جزء قوي'].filter(Boolean).join(' · ')}</p>
    )}
  </div>
);

// تسجيل تسميع طالب في الجوال: القيم معبّأة من الخطة، والمشرف يعدّل ما يلزم فقط
const RecitationForm = ({
  open, onClose, student, dayLabel, loading, hifz, form, setForm, juzRange, warnings, completesJuz, saving, passPoints, onJuz, onReviewJuz, onSave, onPlan,
}) => {
  const [juzOpen, setJuzOpen] = useState(false);
  const [partialOpen, setPartialOpen] = useState(false);
  const [sardOpen, setSardOpen] = useState(false);
  useEffect(() => { if (open) { setJuzOpen(false); setPartialOpen(false); setSardOpen(false); } }, [open, student?.id]);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const weak = student?.weak_juz || [];
  const strong = student?.strong_juz || [];
  const from = parseInt(form.page_from, 10);
  const to = parseInt(form.page_to, 10);
  const pages = to >= from ? to - from + 1 : 0;
  const review = sorted(form.review_juz);
  const sard = sorted(form.sard_juz);
  const passed = (form.has_new_memorization && form.passed_minimum) || (form.has_review && form.passed_review_minimum) || (form.has_sard && form.passed_sard);
  const nothing = !form.has_new_memorization && !form.has_review && !form.has_sard;
  const noSardJuz = form.has_sard && !sard.length;

  // نبقي «إلى» بعد «من» حتى يطابق المعروض ما سيُحفظ
  const setFrom = (v) => set({ page_from: String(v), ...(v !== '' && !(to >= v) ? { page_to: String(v) } : {}) });

  const toggleReview = () => {
    const on = !form.has_review;
    set({ has_review: on });
    if (on && !review.length && !form.partial_review_pages) setJuzOpen(true);
  };
  const toggleSard = () => { set({ has_sard: !form.has_sard }); setSardOpen(!form.has_sard && !sard.length); };
  const toggleSardJuz = (j) => set({ sard_juz: sard.includes(j) ? sard.filter((i) => i !== j) : [...sard, j] });

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="recitation-form"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground truncate">{student?.name}</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">تسجيل تسميع · {dayLabel}</SheetDescription>
        </header>

        {loading ? (
          <div className="flex-1 min-h-[320px] flex items-center justify-center" data-testid="rec-loading"><Loader2 className="w-7 h-7 animate-spin text-brand" /></div>
        ) : (
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="ماذا سمّع الطالب؟">
              {[['has_new_memorization', 'حفظ جديد', () => set({ has_new_memorization: !form.has_new_memorization })], ['has_review', 'مراجعة', toggleReview], ['has_sard', 'سرد', toggleSard]].map(([key, label, toggle]) => (
                <button key={key} type="button" aria-pressed={form[key]} onClick={toggle} data-testid={`rec-${key}`}
                  className={`h-12 rounded-xl border font-bold flex items-center justify-center gap-1.5 ${form[key] ? 'btn-brand border-transparent' : 'border-border bg-card text-muted-foreground'}`}>
                  {form[key] ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{label}
                </button>
              ))}
            </div>
            {nothing && <p className="text-center text-sm text-muted-foreground py-4">اختر ما سمّعه الطالب: حفظ جديد أو مراجعة أو سرد، أو أكثر من واحد.</p>}

            {form.has_new_memorization && (
              <FormCard title={form.has_review ? 'الحفظ الجديد' : null} data-testid="rec-new-card">
                <FormRow label="الجزء" hint={`ص ${juzRange.start} إلى ${juzRange.end}`} htmlFor="rec-juz">
                  <select id="rec-juz" data-testid="rec-juz" value={form.juz_number} onChange={(e) => onJuz(parseInt(e.target.value, 10))} className={`${nativeSelect} w-[150px]`}>
                    {ALL_JUZ.map((j) => <option key={j} value={j}>{`الجزء ${j}${weak.includes(j) ? ' ⚠️' : ''}`}</option>)}
                  </select>
                </FormRow>
                <FormRow label="من صفحة" htmlFor="rec-from">
                  <Stepper id="rec-from" label="من صفحة" value={form.page_from} min={juzRange.start} max={juzRange.end} empty={String(juzRange.start)} onChange={setFrom} />
                </FormRow>
                <FormRow label="إلى صفحة" hint={pages > 0 ? countAr(pages, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']) : null} htmlFor="rec-to">
                  <Stepper id="rec-to" label="إلى صفحة" value={form.page_to} min={from >= juzRange.start && from <= juzRange.end ? from : juzRange.start} max={juzRange.end} empty={String(juzRange.end)} onChange={(v) => set({ page_to: String(v) })} />
                </FormRow>
                {(weak.includes(form.juz_number) || warnings.length > 0 || completesJuz) && (
                  <div data-testid="rec-notes">
                    {weak.includes(form.juz_number) && <Note icon={AlertTriangle} tone={WARN}>جزء ضعيف عند الطالب، يحتاج إلى تركيز ومراجعة</Note>}
                    {warnings.map((w) => <Note key={w} icon={AlertTriangle} tone={WARN}>{w}</Note>)}
                    {completesJuz && <Note icon={PartyPopper} tone="text-brand">بهذا التسميع يُتمّ الجزء {form.juz_number}، ويُسجَّل محفوظًا وينتقل الاقتراح القادم إلى الجزء التالي</Note>}
                  </div>
                )}
                <FormRow label="الأخطاء" htmlFor="rec-errors">
                  <Stepper id="rec-errors" label="الأخطاء" value={form.error_count} onChange={(v) => set({ error_count: v === '' ? 0 : v })} />
                </FormRow>
                <SwitchRow id="rec-passed" label="اجتاز الحد الأدنى" hint={`${passPoints} نقطة`} checked={form.passed_minimum} onChange={(v) => set({ passed_minimum: v })} />
              </FormCard>
            )}

            {form.has_review && (
              <FormCard title={form.has_new_memorization ? 'المراجعة' : null} data-testid="rec-review-card">
                <OpenRow label="أجزاء كاملة" empty="اختر" value={review.join('، ')} open={juzOpen} onToggle={() => setJuzOpen(!juzOpen)} testId="rec-review-juz">
                  <JuzPicker selected={review} weak={weak} strong={strong} onToggle={onReviewJuz} />
                </OpenRow>
                <OpenRow label="صفحات من جزء" empty="اختياري" open={partialOpen} onToggle={() => setPartialOpen(!partialOpen)} testId="rec-partial"
                  value={form.partial_review_pages > 0 ? `${countAr(form.partial_review_pages, ['صفحة', 'صفحتان', 'صفحات', 'صفحة'])}${form.partial_review_juz ? ` من جزء ${form.partial_review_juz}` : ''}` : ''}>
                  <div className="px-4 pb-3 flex items-center justify-between gap-2">
                    <Stepper id="rec-partial-pages" label="عدد الصفحات" value={form.partial_review_pages || 0} max={20} onChange={(v) => set({ partial_review_pages: v === '' ? 0 : v })} />
                    <select aria-label="من جزء" data-testid="rec-partial-juz" value={form.partial_review_juz || ''} onChange={(e) => set({ partial_review_juz: e.target.value ? parseInt(e.target.value, 10) : null })} className={`${nativeSelect} flex-1 min-w-0`}>
                      <option value="">من جزء…</option>
                      {ALL_JUZ.map((j) => <option key={j} value={j}>الجزء {j}</option>)}
                    </select>
                  </div>
                </OpenRow>
                <SwitchRow id="rec-review-passed" label="اجتاز الحد الأدنى" hint="للمراجعة" checked={form.passed_review_minimum} onChange={(v) => set({ passed_review_minimum: v })} />
              </FormCard>
            )}

            {form.has_sard && (
              <FormCard title={form.has_new_memorization || form.has_review ? 'السرد' : null} data-testid="rec-sard-card">
                <OpenRow label="الأجزاء" empty="اختر" bad={noSardJuz && !sardOpen} value={sard.join('، ')} open={sardOpen} onToggle={() => setSardOpen(!sardOpen)} testId="rec-sard-juz">
                  <JuzPicker selected={sard} weak={weak} strong={strong} onToggle={toggleSardJuz} testId="rec-sard-picker" />
                </OpenRow>
                <FormRow label="الأخطاء" htmlFor="rec-sard-errors">
                  <Stepper id="rec-sard-errors" label="أخطاء السرد" value={form.sard_errors} onChange={(v) => set({ sard_errors: v === '' ? 0 : v })} />
                </FormRow>
                <SwitchRow id="rec-sard-passed" label="اجتاز الحد الأدنى" hint="للسرد" checked={form.passed_sard} onChange={(v) => set({ passed_sard: v })} />
              </FormCard>
            )}

            {hifz && <PlanLine key={student?.id} hifz={hifz} onPlan={onPlan} />}

            <NoteField testId="rec" value={form.notes} onChange={(notes) => set({ notes })} placeholder="ملاحظة على التسميع" />
          </div>
        )}

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={onSave} disabled={saving || loading || nothing || noSardJuz} data-testid="rec-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : noSardJuz ? 'اختر أجزاء السرد' : `حفظ التسميع${passed ? ` · ${passPoints} نقطة` : ''}`}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default RecitationForm;
