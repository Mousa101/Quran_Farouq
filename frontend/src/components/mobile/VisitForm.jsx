import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useDraft, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { formatDate } from '../../lib/utils';
import { ratingsPercent, VISIT_NOTES, visitBody, visitForm } from '../../lib/visits';
import { DateField, FormCard, FormRow, Stepper, TextArea, TextField, TimeField } from './FormParts';
import { Pick, secondary, Segments } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';
import { RATING_TONE } from './VisitReport';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const STEPS = [['visit', 'الزيارة'], ['ratings', 'التقييم'], ['notes', 'الخلاصة']];
const COUNTS = [['students_total', 'طلاب المجموعة'], ['students_present', 'الحاضرون'], ['students_recited', 'سمّعوا أثناء الزيارة']];
const MORE = ['معيارًا واحدًا آخر', 'معيارين آخرين', 'معايير أخرى', 'معيارًا آخر'];

const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
// النموذج نصًا يُحفظ في الجهاز أثناء التعبئة. الترتيب ثابت ليُعرف هل تغيّر شيء
const pack = (form) => JSON.stringify({ ...form, ratings: sorted(form.ratings), item_notes: sorted(form.item_notes) });
const teaches = (group, sheikhId) => group.sheikh_id === sheikhId || (group.sheikh_ids || []).includes(sheikhId);

const Labelled = ({ label, bad, children }) => (
  <div>
    <p className={`px-1 mb-1 text-sm ${bad ? `font-bold ${RED}` : 'text-muted-foreground'}`}>{label}</p>
    {children}
  </div>
);

// معيار واحد: تقديره بنقرة (والنقرة الثانية تلغيه)، وملاحظته تظهر للتقدير المنخفض
const Criterion = ({ item, ratings, value, note, onRate, onNote }) => (
  <div className="px-4 py-3 space-y-2" data-testid={`visit-item-${item.key}`}>
    <p className="font-medium leading-6 text-foreground">{item.label}</p>
    <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={item.label}>
      {ratings.map((r) => {
        const on = value === r.value;
        return (
          <button key={r.value} type="button" aria-pressed={on} onClick={() => onRate(on ? null : r.value)} data-testid={`visit-rate-${r.value}`}
            className={`min-h-[44px] px-1 rounded-xl border text-xs leading-4 font-bold ${on ? `border-current bg-muted ${RATING_TONE[r.value]}` : 'border-border text-muted-foreground'}`}>{r.label}</button>
        );
      })}
    </div>
    {(value <= 2 && value) || note ? <TextField label="ما الذي لوحظ؟" value={note} onChange={(e) => onNote(e.target.value)} maxLength={500} data-testid="visit-item-note" /> : null}
  </div>
);

// بطاقة الزيارة على ثلاث خطوات. visit: زيارة تُعدَّل أو مسودة تُكمَّل، وبدونها زيارة جديدة.
// ما يُكتب يبقى في الجهاز إن أُغلقت قبل الحفظ
const VisitForm = ({ open, visit, criteria, sheikhs, groups, onClose, onSaved }) => {
  const { user } = useAuth();
  const saved = pack(visitForm(visit));
  const [text, write, old, drop] = useDraft(`${user.id}:visit:${visit?.id || 'new'}`, saved, open);
  const form = JSON.parse(text);
  const latest = useRef(form);
  latest.current = form;
  const set = (patch) => { latest.current = { ...latest.current, ...patch }; write(pack(latest.current)); };
  const [step, setStep] = useState('visit');
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  const [filling, fill] = useSave();
  const top = useRef(null);
  useEffect(() => { if (open) { setStep('visit'); setChecked(false); } }, [open, visit?.id]);
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); }, [step]);

  const isFinal = visit?.status === 'final';
  const changed = text !== saved;
  const total = criteria.domains.reduce((n, d) => n + d.items.length, 0);
  const least = Math.floor(total / 2); // ما يشترطه الخادم للاعتماد
  const rated = Object.keys(form.ratings).length;
  const percent = ratingsPercent(form.ratings);

  const choices = groups.filter((g) => teaches(g, form.sheikh_id)).map((g) => [g.id, g.name]);
  // مجموعة الزيارة تبقى في القائمة وإن انتقلت إلى معلم آخر
  if (visit?.group_id && form.sheikh_id === visit.sheikh_id && !choices.some(([id]) => id === visit.group_id)) choices.push([visit.group_id, visit.group_name || 'مجموعة محذوفة']);
  const setSheikh = (sheikh_id) => {
    const his = groups.filter((g) => teaches(g, sheikh_id));
    set({ sheikh_id, group_id: his.length === 1 ? his[0].id : '' });
  };

  const autofill = () => fill(async () => {
    const { data } = await axios.get(`${API}/lesson-observations/visit-context`, { params: { group_id: form.group_id, date: form.date } });
    const { students_total, students_present, students_recited } = data;
    if (!students_present && !students_recited) {
      set({ students_total });
      toast('لم يُسجَّل حضور ولا تسميع لهذه المجموعة في هذا اليوم بعد');
      return;
    }
    set({ students_total, students_present, students_recited });
    toast.success('عُبّئت من الحضور والتسميع');
  }, 'لم تُعبّأ الأعداد');

  const problemOf = (status) => {
    if (!form.sheikh_id) return ['visit', 'اختر المعلم'];
    if (!form.date) return ['visit', 'حدّد تاريخ الزيارة'];
    if (status === 'final' && rated < least) return ['ratings', `قيّم ${countAr(least - rated, MORE)} على الأقل لاعتماد الزيارة`];
    return null;
  };
  const stop = (problem) => { setChecked(true); setStep(problem[0]); toast.error(problem[1]); };
  const next = () => {
    const problem = problemOf('draft');
    if (problem) stop(problem);
    else setStep(step === 'visit' ? 'ratings' : 'notes');
  };
  const submit = async (status) => {
    const problem = problemOf(status);
    if (problem) { stop(problem); return; }
    await save(async () => {
      const body = visitBody(form, status);
      if (visit) await axios.put(`${API}/lesson-observations/${visit.id}`, body);
      else await axios.post(`${API}/lesson-observations`, body);
      toast.success(status === 'draft' ? 'حُفظت المسودة' : isFinal ? 'حُفظ تعديل الزيارة' : 'اعتُمدت الزيارة وأُرسلت للمعلم');
      await onSaved();
      drop();
    }, 'لم تُحفظ الزيارة');
  };

  const rate = (key, value) => {
    const { [key]: _, ...others } = latest.current.ratings;
    set({ ratings: value ? { ...others, [key]: value } : others });
  };

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall testId="visit-form"
      title={isFinal ? 'تعديل الزيارة' : visit ? 'إكمال الزيارة' : 'زيارة جديدة'} subtitle={visit ? `${visit.sheikh_name} · ${formatDate(visit.date)}` : undefined}
      header={(
        <div className="px-4 pb-3 space-y-2">
          <Segments items={STEPS} value={step} onChange={setStep} label="خطوات الزيارة" testId="visit-step" />
          {step === 'ratings' && (
            <p className="px-1 flex items-center justify-between gap-3 text-sm text-muted-foreground" data-testid="visit-progress">
              <span>قيّمت {rated} من {total}</span>{percent !== null && <span>التقدير <b className="text-foreground">{percent}%</b></span>}
            </p>
          )}
        </div>
      )}
      footer={isFinal ? <MainButton onClick={() => submit('final')} busy={busy} disabled={!changed} data-testid="visit-save">حفظ التعديل</MainButton> : (
        <>
          <SideButton onClick={() => submit('draft')} disabled={busy || !changed} data-testid="visit-save-draft">حفظ مسودة</SideButton>
          {step === 'notes' ? <MainButton onClick={() => submit('final')} busy={busy} data-testid="visit-approve">اعتماد وإرسال</MainButton>
            : <MainButton onClick={next} busy={busy} data-testid="visit-next">التالي</MainButton>}
        </>
      )}>
      <div ref={top} className="space-y-3">
        {old && (
          <div className="flex items-center justify-between gap-3 px-1" data-testid="visit-draft">
            <p className={`text-sm ${AMBER}`}>هذا ما كتبته سابقًا ولم تحفظه</p>
            <button type="button" onClick={drop} data-testid="visit-draft-drop" className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground shrink-0 active:bg-muted">تجاهله</button>
          </div>
        )}

        {step === 'visit' && (
          <>
            <Labelled label="المعلم" bad={checked && !form.sheikh_id}>
              <Pick value={form.sheikh_id} onChange={setSheikh} label="المعلم" testId="visit-sheikh" className="block" options={[['', 'اختر المعلم'], ...sheikhs.map((s) => [s.id, s.name])]} />
            </Labelled>
            {form.sheikh_id && (
              <Labelled label="المجموعة">
                <Pick value={form.group_id} onChange={(group_id) => set({ group_id })} label="المجموعة" testId="visit-group" className="block" options={[['', choices.length ? 'بلا مجموعة محددة' : 'لا مجموعات لهذا المعلم'], ...choices]} />
              </Labelled>
            )}
            <FormCard>
              <FormRow label="التاريخ" htmlFor="visit-date"><DateField id="visit-date" label="تاريخ الزيارة" value={form.date} onChange={(date) => set({ date })} /></FormRow>
              <FormRow label="من الساعة" htmlFor="visit-from"><TimeField id="visit-from" label="من الساعة" value={form.time_from} onChange={(time_from) => set({ time_from })} /></FormRow>
              <FormRow label="إلى الساعة" htmlFor="visit-to"><TimeField id="visit-to" label="إلى الساعة" value={form.time_to} onChange={(time_to) => set({ time_to })} /></FormRow>
              <FormRow label="الزيارة"><Pick value={form.visit_type} onChange={(visit_type) => set({ visit_type })} label="نوع الزيارة" testId="visit-type" className="w-[170px]" options={criteria.visit_types.map((v) => [v, v])} /></FormRow>
              <FormRow label="الدرس"><Pick value={form.lesson_type} onChange={(lesson_type) => set({ lesson_type })} label="نوع الدرس" testId="visit-lesson" className="w-[170px]" options={criteria.lesson_types.map((v) => [v, v])} /></FormRow>
            </FormCard>
            <FormCard title="أعداد الطلاب">
              {COUNTS.map(([key, label]) => <FormRow key={key} label={label} htmlFor={`visit-${key}`}><Stepper id={`visit-${key}`} label={label} value={form[key]} onChange={(n) => set({ [key]: n })} max={1000} /></FormRow>)}
            </FormCard>
            {form.group_id && form.date && <button type="button" onClick={autofill} disabled={filling} data-testid="visit-autofill" className={`${secondary} w-full`}><Wand2 className="w-5 h-5 text-brand" />تعبئة الأعداد من الحضور والتسميع</button>}
          </>
        )}

        {step === 'ratings' && criteria.domains.map((d) => (
          <FormCard key={d.key} data-testid={`visit-rate-${d.key}`} title={<span className="flex justify-between gap-3"><span>{d.label}</span><span>{d.items.filter((i) => form.ratings[i.key]).length} من {d.items.length}</span></span>}>
            {d.items.map((i) => (
              <Criterion key={i.key} item={i} ratings={criteria.ratings} value={form.ratings[i.key]} note={form.item_notes[i.key] || ''} onRate={(value) => rate(i.key, value)}
                onNote={(note) => set({ item_notes: { ...latest.current.item_notes, [i.key]: note } })} />
            ))}
          </FormCard>
        ))}

        {step === 'notes' && (
          <>
            {VISIT_NOTES.map(([key, label]) => (
              <TextArea key={key} label={key === 'recommendations' ? 'التوصيات للمعلم' : key === 'general_notes' ? 'ملاحظات عامة (الطلاب، المكان...)' : label} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} data-testid={`visit-${key}`} />
            ))}
            <FormCard>
              <FormRow label="موعد زيارة المتابعة" hint="اختياري" htmlFor="visit-follow"><DateField id="visit-follow" label="موعد زيارة المتابعة" value={form.follow_up_date} onChange={(follow_up_date) => set({ follow_up_date })} /></FormRow>
            </FormCard>
          </>
        )}
      </div>
    </PhoneSheet>
  );
};

export default VisitForm;
