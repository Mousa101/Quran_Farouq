import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, Star } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { FormCard, FormRow, NoteField, OpenRow, Stepper, SwitchRow, nativeSelect } from './FormParts';
import JuzBoard from './JuzBoard';
import { countAr } from '../../lib/arabicCount';

const TAJWEED = ['تلاوة عامة', 'تمهيدية', 'متوسطة', 'متقدمة', 'إجازة', 'اتقان', 'سند غيبي', 'روايات أخرى'];
const juzCount = (n) => countAr(n, ['جزء', 'جزآن', 'أجزاء', 'جزءًا']);
// ما الذي تعلّمه النقرة على الجزء
const MODES = [
  { field: 'previousJuz', label: 'محفوظ', icon: Check, hint: 'اضغط الجزء، أو زر السطر لخمسة معًا' },
  { field: 'strongJuz', label: 'قوي', icon: Star, hint: 'اضغط القوي من المحفوظ' },
  { field: 'weakJuz', label: 'ضعيف', icon: AlertTriangle, hint: 'اضغط الضعيف من المحفوظ' },
];
const CONTESTS = [
  { key: 'annualCompetition', juzKey: 'annualJuz', label: 'المسابقة السنوية' },
  { key: 'youngHafiz', juzKey: 'youngHafizJuz', label: 'الحافظ الصغير' },
];

// تقييم الطالب أو إعادة تقييمه في الجوال: لوحة أجزاء واحدة للمحفوظ والقوي والضعيف، والباقي أسطر تُفتح عند الحاجة
const AssessmentForm = ({ open, onClose, student, again, form, setForm, totalPages, saving, onToggle, onSave }) => {
  const [mode, setMode] = useState(MODES[0]);
  const [adminOpen, setAdminOpen] = useState(false);
  const [contestOpen, setContestOpen] = useState(false);
  useEffect(() => { if (open) { setMode(MODES[0]); setAdminOpen(false); setContestOpen(false); } }, [open, student?.id]);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const { previousJuz: known, strongJuz: strong, weakJuz: weak, adminJuz: admin } = form;
  const lookOf = (j) => (strong.includes(j) ? 'strong' : weak.includes(j) ? 'weak' : known.includes(j) ? 'known' : 'none');
  const marking = mode.field !== 'previousJuz';

  const adminBad = admin.length % 5 !== 0;
  const contests = CONTESTS.filter((c) => form[c.key]);
  const contestBad = contests.some((c) => form[c.juzKey].length === 0);
  // النقص يُفتح مكانه، ورسالة السبب تظهر من الصفحة
  const save = () => { if (adminBad) setAdminOpen(true); if (contestBad) setContestOpen(true); onSave(); };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="assessment-form"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground truncate">{student?.name}</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground truncate">
            {[again ? 'إعادة تقييم' : 'تقييم أول', student?.group_name, student?.assessment_count > 0 && `قُيّم ${countAr(student.assessment_count, ['مرة', 'مرتين', 'مرات', 'مرة'])}`].filter(Boolean).join(' · ')}
          </SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
          <section className="rounded-2xl border border-border bg-background/40 p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="نوع التعليم">
              {MODES.map((m) => (
                <button key={m.field} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} data-testid={`assess-mode-${m.field}`}
                  className={`h-11 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 ${mode === m ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}>
                  <m.icon className="w-4 h-4" />{m.label} {form[m.field].length}
                </button>
              ))}
            </div>
            <p className="px-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span data-testid="assess-hint">{marking && !known.length ? 'حدّد المحفوظ أولًا' : mode.hint}</span>
              <span className="text-sm font-bold text-foreground shrink-0" data-testid="assess-total">{countAr(totalPages, ['صفحة', 'صفحتان', 'صفحات', 'صفحة'])}</span>
            </p>
            <JuzBoard testId="assess-board" selected={form[mode.field]} allowed={marking ? known : null} lookOf={lookOf} onToggle={onToggle(mode.field)} />
          </section>

          <FormCard>
            <FormRow label="صفحات إضافية" hint="من جزء لم يكتمل" htmlFor="assess-pages">
              <Stepper id="assess-pages" label="صفحات إضافية" value={form.additionalPages} max={Math.max(19, student?.previous_memorization_pages || 0)} onChange={(v) => set({ additionalPages: v === '' ? 0 : v })} />
            </FormRow>
            <FormRow label="التجويد" htmlFor="assess-tajweed">
              <select id="assess-tajweed" data-testid="assess-tajweed" value={form.tajweedLevel} onChange={(e) => set({ tajweedLevel: e.target.value })} className={`${nativeSelect} w-[158px]`}>
                {TAJWEED.map((lvl) => <option key={lvl} value={lvl}>{lvl}</option>)}
              </select>
            </FormRow>
            <OpenRow label="مختبَر إداريًا" empty="لا يوجد" value={admin.length ? juzCount(admin.length) : ''} bad={adminBad} open={adminOpen} onToggle={() => setAdminOpen(!adminOpen)} testId="assess-admin">
              <div className="px-3 pb-3 space-y-2">
                <p className={`px-1 text-xs ${adminBad ? 'text-red-700 dark:text-red-300/90 font-bold' : 'text-muted-foreground'}`}>{known.length || admin.length ? 'من المحفوظ، والعدد من مضاعفات 5' : 'حدّد المحفوظ أولًا'}</p>
                <JuzBoard testId="assess-admin-board" selected={admin} allowed={known} fives onToggle={onToggle('adminJuz')} />
              </div>
            </OpenRow>
            <OpenRow label="المسابقات" empty="لم يشارك" value={contestBad ? 'اختر الأجزاء' : contests.map((c) => c.label).join('، ')} bad={contestBad} open={contestOpen} onToggle={() => setContestOpen(!contestOpen)} testId="assess-contests">
              <div className="border-t border-border divide-y divide-border">
                {CONTESTS.map((c) => (
                  <div key={c.key}>
                    {/* إلغاء المشاركة يمسح أجزاءها، حتى لا تُخزَّن أجزاء لمسابقة لم يشارك فيها */}
                    <SwitchRow id={`assess-${c.key}`} label={c.label} hint={form[c.key] ? (form[c.juzKey].length ? juzCount(form[c.juzKey].length) : 'اختر الأجزاء التي شارك فيها') : null}
                      checked={form[c.key]} onChange={(v) => set({ [c.key]: v, [c.juzKey]: v ? form[c.juzKey] : [] })} />
                    {form[c.key] && <div className="px-3 pb-3"><JuzBoard testId={`assess-${c.juzKey}`} selected={form[c.juzKey]} onToggle={onToggle(c.juzKey)} /></div>}
                  </div>
                ))}
              </div>
            </OpenRow>
          </FormCard>

          <NoteField testId="assess" value={form.notes} onChange={(notes) => set({ notes })} placeholder="ملاحظة عن مستوى الطالب" />
        </div>

        <footer className="px-4 py-3 border-t border-border">
          <button type="button" onClick={save} disabled={saving} data-testid="assess-save"
            className="btn-brand w-full h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : 'حفظ التقييم'}
          </button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

export default AssessmentForm;
