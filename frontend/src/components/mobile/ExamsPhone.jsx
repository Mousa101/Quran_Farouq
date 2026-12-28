import { useState } from 'react';
import axios from 'axios';
import { Award, ChevronLeft, ChevronRight, FileQuestion } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { card, LoadFailed, Ring, Section } from './HomeParts';
import { Empty, Loading } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const CATEGORIES = { quran: 'القرآن الكريم', tajweed: 'التجويد', islamic: 'الفقه والعقيدة', general: 'عام' };
const RESULTS = { excellent: ['ممتاز', 'text-brand'], good: ['جيد جدًا', 'text-brand'], pass: ['مقبول', AMBER], fail: ['راسب', RED] };
const scoreOf = (tajweed) => tajweed.final_score ?? tajweed.total_score ?? 0;
const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
const questionsText = (n) => countAr(n, ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا']);

const Score = ({ value, tone, note }) => (
  <span className="text-left shrink-0"><b className={`block text-lg leading-6 ${tone}`}>{value}%</b><span className="block text-[11px] leading-4 text-muted-foreground">{note}</span></span>
);

// حلّ الاختبار: سؤال واحد على الشاشة، والأرقام فوقه تنقل لأي سؤال
const Solve = ({ exam, questions, answers, setAnswers, at, setAt }) => {
  const q = questions[at];
  return (
    <>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="الأسئلة">
        {questions.map((item, i) => (
          <button key={item.id || i} type="button" aria-pressed={i === at} aria-label={`السؤال ${i + 1}${answers[i] === -1 ? '، بلا إجابة' : ''}`} onClick={() => setAt(i)} data-testid={`exam-jump-${i}`}
            className={`w-11 h-11 rounded-xl border text-sm font-bold ${answers[i] !== -1 ? 'btn-brand border-transparent' : 'border-border text-foreground'} ${i === at ? 'ring-2 ring-inset ring-foreground/70' : ''}`}>{i + 1}</button>
        ))}
      </div>
      <p className="pt-2 px-1 text-lg font-bold leading-8 text-foreground" data-testid="exam-question">{q.question_text}</p>
      <div className="space-y-2" role="radiogroup" aria-label={exam.title}>
        {q.options.map((option, i) => (
          <button key={i} type="button" role="radio" aria-checked={answers[at] === i} onClick={() => setAnswers(answers.map((a, n) => (n === at ? i : a)))} data-testid={`exam-option-${i}`}
            className={`w-full min-h-[56px] px-3 py-2 rounded-2xl border flex items-center gap-3 text-right ${answers[at] === i ? 'btn-brand border-transparent' : 'border-border bg-background/40 text-foreground active:bg-muted'}`}>
            <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold shrink-0 ${answers[at] === i ? 'bg-black/20' : 'bg-muted'}`}>{LETTERS[i] || i + 1}</span>
            <span className="flex-1 leading-6">{option}</span>
          </button>
        ))}
      </div>
    </>
  );
};

// اختبار إلكتروني: تعريفه، ثم أسئلته، ثم نتيجته في النافذة نفسها
const ExamSheet = ({ exam, open, onClose, onSaved }) => {
  const [questions, setQuestions] = useState(null); // null قبل البدء
  const [answers, setAnswers] = useState([]);
  const [at, setAt] = useState(0);
  const [result, setResult] = useState(null);
  const [asking, setAsking] = useState(null); // 'submit' أو 'leave'
  const [busy, save] = useSave();
  const solving = !!questions && !result;
  const left = answers.filter((a) => a === -1).length;
  const total = exam.questions?.length || 0;

  const start = () => save(async () => {
    const data = await get(`/online-exams/${exam.id}`);
    if (data.already_submitted) { await onSaved(); return; } // قُدّم من جهاز آخر: تظهر نتيجته
    setAnswers(new Array(data.questions.length).fill(-1)); setAt(0); setQuestions(data.questions);
  }, 'لم يُفتح الاختبار');
  const submit = () => save(async () => {
    const { data } = await axios.post(`${API}/online-exams/${exam.id}/submit`, { exam_id: exam.id, answers });
    setAsking(null);
    setResult(data);
    await onSaved();
  }, 'لم يُسلَّم الاختبار');
  const finish = () => (left ? setAsking('submit') : submit());
  const leave = () => (solving && left < answers.length ? setAsking('leave') : onClose());
  const done = result || (exam.completed && { score: exam.my_score, passed: exam.passed });

  return (
    <PhoneSheet open={open} onClose={leave} busy={busy} tall={solving} title={exam.title} testId="exam-sheet"
      subtitle={solving ? `السؤال ${at + 1} من ${questions.length}` : CATEGORIES[exam.category] || exam.category}
      footer={done ? <MainButton onClick={onClose} data-testid="exam-close">تم</MainButton> : !questions ? <MainButton onClick={start} busy={busy} disabled={!total} data-testid="exam-start">{total ? 'بدء الاختبار' : 'بلا أسئلة بعد'}</MainButton> : (
        <>
          <SideButton onClick={() => setAt(at - 1)} disabled={at === 0} data-testid="exam-prev"><ChevronRight className="w-5 h-5" />السابق</SideButton>
          {at < questions.length - 1 ? <MainButton onClick={() => setAt(at + 1)} data-testid="exam-next">التالي<ChevronLeft className="w-5 h-5" /></MainButton>
            : <MainButton onClick={finish} busy={busy} data-testid="exam-submit">تسليم الاختبار</MainButton>}
        </>
      )}>
      {done ? (
        <div className="rounded-3xl hero-brand p-5 flex items-center gap-4" data-testid="exam-result">
          <div className="flex-1">
            <p className="text-2xl font-bold">{done.passed ? 'ناجح' : 'لم تنجح هذه المرة'}</p>
            {result && <p className="mt-1 text-sm opacity-85">أجبتَ صحيحًا عن {result.correct_count} من {result.total_questions}{result.points_earned > 0 && `، وكسبت ${countAr(result.points_earned, ['نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة'])}`}</p>}
            <p className="mt-1 text-sm opacity-85">النجاح من {exam.passing_score}%</p>
          </div>
          <Ring value={done.score} label="درجتك" />
        </div>
      ) : solving ? <Solve exam={exam} questions={questions} answers={answers} setAnswers={setAnswers} at={at} setAt={setAt} /> : (
        <>
          {exam.description && <p className="px-1 leading-7 text-foreground whitespace-pre-line">{exam.description}</p>}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['الأسئلة', total], ['المدة (دقيقة)', exam.duration_minutes], ['النجاح من', `${exam.passing_score}%`]].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border py-2.5"><p className="text-lg font-bold leading-6 text-foreground">{value}</p><p className="text-[11px] text-muted-foreground">{label}</p></div>
            ))}
          </div>
          <p className="px-1 text-sm text-muted-foreground">أعدّه {exam.creator_name}. يُسلَّم مرة واحدة فقط.</p>
        </>
      )}
      <ConfirmSheet calm open={asking === 'submit'} busy={busy} title={`بقي ${questionsText(left)} بلا إجابة`} description="تُحسب بلا درجة، ولا تستطيع تعديل الاختبار بعد تسليمه." action="تسليم" onConfirm={submit} onClose={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'leave'} title="الخروج من الاختبار؟" description="إجاباتك لم تُسلَّم بعد، وستُمسح إن خرجت." action="خروج" onConfirm={() => { setAsking(null); setQuestions(null); onClose(); }} onClose={() => setAsking(null)} />
    </PhoneSheet>
  );
};

const TajweedSheet = ({ exam, open, onClose }) => {
  const [label, tone] = RESULTS[exam.result] || ['لم تُحدَّد النتيجة', 'text-muted-foreground'];
  const rows = [['النتيجة', label, tone], ['الدرجة', `${scoreOf(exam)}%`], exam.questions_count > 0 && ['الأسئلة', `${exam.correct_answers} صحيحة من ${exam.questions_count}`],
    exam.practical_score > 0 && ['العملي', exam.practical_score], exam.theoretical_score > 0 && ['النظري', exam.theoretical_score]].filter(Boolean);
  return (
    <PhoneSheet open={open} onClose={onClose} title={exam.topic} subtitle={formatDate(exam.exam_date || exam.created_at)} testId="tajweed-sheet">
      <dl className="rounded-2xl border border-border bg-background/40 divide-y divide-border">
        {rows.map(([k, v, t = 'text-foreground']) => <div key={k} className="min-h-[48px] px-4 flex items-center justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={`font-bold ${t}`}>{v}</dd></div>)}
      </dl>
      {exam.notes && <p className="rounded-2xl border border-border bg-background/40 p-3 text-sm leading-6 text-foreground whitespace-pre-line">{exam.notes}</p>}
    </PhoneSheet>
  );
};

const rowButton = 'w-full min-h-[72px] px-3 py-2.5 flex items-center gap-3 text-right active:bg-muted';

// اختباراتي في الجوال: ما ينتظر الحل أولًا، ثم نتائج الاختبارات الإلكترونية والتجويد
const ExamsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('exam');
  const { data, failed, load } = usePageData(`${user.id}:exams`, async () => {
    const [online, tajweed] = await Promise.all([get('/online-exams'), get('/tajweed-exams')]);
    return { online, tajweed };
  });
  const online = data?.online || [];
  const tajweed = data?.tajweed || [];
  const waiting = online.filter((e) => !e.completed);
  const solved = online.filter((e) => e.completed);
  const exam = online.find((e) => e.id === openId);
  const lastExam = useLast(exam);
  const paper = tajweed.find((e) => e.id === openId);
  const lastPaper = useLast(paper);

  return (
    <div className="space-y-5" data-testid="exams-phone">
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[32, 72, 72, 72]} /> : online.length + tajweed.length === 0 ? <Empty icon={Award}>لا توجد اختبارات الآن</Empty> : (
        <>
          {waiting.length > 0 && (
            <Section title="بانتظار الحل">
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {waiting.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => show(e.id)} data-testid="exam-waiting" className={rowButton}>
                      <FileQuestion className={`w-6 h-6 shrink-0 ${AMBER}`} />
                      <span className="flex-1 min-w-0"><span className="block font-bold text-foreground line-clamp-2">{e.title}</span><span className="block text-xs leading-5 text-muted-foreground">{CATEGORIES[e.category] || e.category} · {questionsText(e.questions?.length || 0)}</span></span>
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {solved.length > 0 && (
            <Section title="اختبارات سلّمتها">
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {solved.map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => show(e.id)} data-testid="exam-solved" className={rowButton}>
                      <span className="flex-1 min-w-0"><span className="block font-bold text-foreground line-clamp-2">{e.title}</span><span className="block text-xs leading-5 text-muted-foreground">{CATEGORIES[e.category] || e.category}</span></span>
                      <Score value={e.my_score} tone={e.passed ? 'text-brand' : RED} note={e.passed ? 'ناجح' : 'راسب'} />
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {tajweed.length > 0 && (
            <Section title="اختبارات التجويد مع المشرف">
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {tajweed.map((e) => {
                  const [label, tone] = RESULTS[e.result] || ['بلا نتيجة', 'text-muted-foreground'];
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => show(e.id)} data-testid="exam-tajweed" className={rowButton}>
                        <span className="flex-1 min-w-0"><span className="block font-bold text-foreground line-clamp-2">{e.topic}</span><span className="block text-xs leading-5 text-muted-foreground">{formatDate(e.exam_date || e.created_at)}</span></span>
                        <Score value={scoreOf(e)} tone={tone} note={label} />
                        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
          {lastExam && <ExamSheet key={lastExam.id} exam={lastExam} open={!!exam} onClose={close} onSaved={load} />}
          {lastPaper && <TajweedSheet exam={lastPaper} open={!!paper} onClose={close} />}
        </>
      )}
    </div>
  );
};

export default ExamsPhone;
