import { useState } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import { BookOpen, Check, CheckCircle2, Users } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { CHOICES } from './AttendancePhone';
import DayBar from './DayBar';
import { FormCard, FormRow, NoteField, Stepper, SwitchRow } from './FormParts';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, Segments } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY = { recited: true, has_new: true, juz: '', from: '', to: '', passed: true, has_review: false, review: 0, passed_review: true, notes: '' };
const pagesText = (n) => countAr(n, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']);
const ofPages = (n) => countAr(n, ['صفحة واحدة', 'صفحتين', 'صفحات', 'صفحة']);
const juzStart = (j) => (j === 1 ? 1 : (j - 1) * 20 + 2);
const juzEnd = (j) => (j === 30 ? 604 : j * 20 + 1);

const recitedText = (s) => (!s.recitation_recorded ? 'التسميع لم يُسجّل'
  : !s.recited ? 'لم يسمّع' : [`سمّع`, s.new_pages > 0 && `حفظ ${ofPages(s.new_pages)}`, s.review_pages > 0 && `مراجعة ${ofPages(s.review_pages)}`].filter(Boolean).join('، '));

const ReciteSheet = ({ student, date, dayLabel, open, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [busy, save] = useSave();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { recited, has_new: isNew, has_review: isReview } = form;
  const low = form.juz ? juzStart(form.juz) : 1;
  const high = form.juz ? juzEnd(form.juz) : 604;
  const pages = isNew && form.from && form.to >= form.from ? form.to - form.from + 1 : 0;
  const missing = recited && ((!isNew && !isReview) ? 'اختر الحفظ أو المراجعة' : isNew && !pages ? 'حدد الصفحات' : isReview && !form.review ? 'حدد صفحات المراجعة' : '');

  const submit = () => save(async () => {
    await axios.post(`${API}/recitations`, {
      student_id: student.id, date, recitation_type: 'combined', notes: form.notes || null,
      ...(recited ? {
        has_new_memorization: isNew, juz_number: isNew ? form.juz || null : null, page_from: isNew ? form.from : null, page_to: isNew ? form.to : null, new_pages: pages, passed_minimum: isNew && form.passed,
        has_review: isReview, review_pages: isReview ? form.review : 0, passed_review_minimum: isReview && form.passed_review,
      } : { did_not_recite: true }),
    });
    toast.success(`سُجّل تسميع ${student.name}`);
    await onSaved();
    onClose();
  }, 'لم يُسجّل التسميع');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={student.name} subtitle={`تسجيل تسميع · ${dayLabel}`} testId="assist-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!!missing} data-testid="assist-save">{missing || 'حفظ التسميع'}</MainButton>}>
      <Segments items={[['yes', 'سمّع'], ['no', 'لم يسمّع']]} value={recited ? 'yes' : 'no'} onChange={(v) => set({ recited: v === 'yes' })} label="هل سمّع؟" testId="assist-recited" />
      {recited && (
        <>
          <FormCard>
            <SwitchRow id="assist-new" label="حفظ جديد" checked={isNew} onChange={(has_new) => set({ has_new })} />
            {isNew && (
              <>
                <FormRow label="الجزء" hint={form.juz ? `ص ${low} إلى ${high}` : 'اختياري'} htmlFor="assist-juz">
                  <Stepper id="assist-juz" label="الجزء" value={form.juz} empty="-" min={1} max={30} onChange={(juz) => set({ juz, from: juzStart(juz), to: juzStart(juz) })} />
                </FormRow>
                <FormRow label="من صفحة" htmlFor="assist-from"><Stepper id="assist-from" label="من صفحة" value={form.from} empty="-" min={low} max={high} onChange={(from) => set({ from, ...(form.to >= from ? {} : { to: from }) })} /></FormRow>
                <FormRow label="إلى صفحة" hint={pages ? pagesText(pages) : null} htmlFor="assist-to"><Stepper id="assist-to" label="إلى صفحة" value={form.to} empty="-" min={form.from || low} max={high} onChange={(to) => set({ to })} /></FormRow>
                <SwitchRow id="assist-passed" label="اجتاز الحفظ" checked={form.passed} onChange={(passed) => set({ passed })} />
              </>
            )}
          </FormCard>
          <FormCard>
            <SwitchRow id="assist-review" label="مراجعة" checked={isReview} onChange={(has_review) => set({ has_review })} />
            {isReview && (
              <>
                <FormRow label="عدد الصفحات" htmlFor="assist-review-pages"><Stepper id="assist-review-pages" label="عدد الصفحات" value={form.review} max={604} onChange={(review) => set({ review })} /></FormRow>
                <SwitchRow id="assist-review-passed" label="اجتاز المراجعة" checked={form.passed_review} onChange={(passed_review) => set({ passed_review })} />
              </>
            )}
          </FormCard>
        </>
      )}
      <NoteField testId="assist" value={form.notes} onChange={(notes) => set({ notes })} placeholder="ملاحظة على التسميع" />
    </PhoneSheet>
  );
};

// مساعد المشرف في الجوال: طالب يسجّل حضور مجموعته أو تسميعها حسب ما سُمح له، وكله باسم المشرف
const AssistantPhone = () => {
  const { user } = useAuth();
  const [day, setDay] = useState(new Date());
  const [current, setCurrent] = useState(null); // { id, n }: رقم جديد مع كل فتح يبدأ النموذج فارغًا
  const [marking, setMarking] = useState(null);
  const [, save] = useSave({ many: true });
  const date = format(day, 'yyyy-MM-dd');
  const { data, failed, load } = usePageData(`${user.id}:assistant:${date}`, () => axios.get(`${API}/assistant/me`, { params: { date } }).then((r) => r.data));
  const picked = data?.students?.find((s) => s.id === current?.id);
  const last = useLast(picked);
  if (data && !data.enabled) return <Navigate to="/dashboard" replace />;

  const canAttend = data?.permissions.includes('attendance');
  const canRecite = data?.permissions.includes('recitations');
  const mark = async (student, status) => {
    setMarking(student.id);
    await save(async () => { await axios.post(`${API}/attendance`, { student_id: student.id, date, status }); await load(); }, 'لم يُسجّل الحضور');
    setMarking(null);
  };

  return (
    <div className="space-y-3" data-testid="assistant-phone">
      <DayBar date={day} onDate={setDay} />
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[24, 110, 110, 110]} /> : data.students.length === 0 ? <Empty icon={Users}>لا يوجد طلاب في مجموعتك</Empty> : (
        <>
          <p className="px-1 text-sm text-muted-foreground">{data.group?.name}. ما تسجّله يُحفظ باسم المشرف.</p>
          <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
            {data.students.map((s) => (
              <li key={s.id} className="p-3 space-y-2" data-testid="assist-row">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground line-clamp-2">{s.name}{s.is_me && <span className="text-sm font-medium text-muted-foreground"> (أنت)</span>}</p>
                    <p className="text-xs leading-5 text-muted-foreground flex items-center gap-1">{s.recited && <Check className="w-3.5 h-3.5 text-brand" strokeWidth={3} />}{recitedText(s)}</p>
                  </div>
                  {canRecite && !s.is_me && (
                    <button type="button" onClick={() => setCurrent({ id: s.id, n: Date.now() })} data-testid={`assist-rec-${s.id}`}
                      className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground flex items-center gap-1.5 shrink-0 active:bg-muted"><BookOpen className="w-4 h-4 text-purple-700 dark:text-purple-300/80" />تسميع</button>
                  )}
                </div>
                {s.is_me || !canAttend ? (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">{s.attendance === 'present' && <CheckCircle2 className="w-3.5 h-3.5 text-brand" />}الحضور: {CHOICES.find((c) => c.status === s.attendance)?.label || 'لم يُسجّل'}</p>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={`حضور ${s.name}`}>
                    {CHOICES.map((c) => (
                      <button key={c.status} type="button" disabled={marking === s.id} aria-pressed={s.attendance === c.status} onClick={() => mark(s, c.status)} data-testid={`assist-${c.status}-${s.id}`}
                        className={`h-11 rounded-xl border text-sm font-bold ${s.attendance === c.status ? c.on : 'border-border bg-background text-foreground active:bg-muted'} ${marking === s.id ? 'opacity-60' : ''}`}>{c.label}</button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {last && <ReciteSheet key={current?.n} student={last} date={date} dayLabel={format(day, 'd/M/yyyy')} open={!!picked} onClose={() => setCurrent((c) => ({ ...c, id: null }))} onSaved={load} />}
    </div>
  );
};

export default AssistantPhone;
