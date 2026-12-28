import { useState } from 'react';
import axios from 'axios';
import { BarChart3 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { hiddenPathsFor } from '../../lib/navItems';
import { dateOfWeekDay, getCurrentWeekStart, toYmd } from '../../lib/trackingWeek';
import { formatDate } from '../../lib/utils';
import { card, LoadFailed, Section, StatTiles } from './HomeParts';
import { Empty, Loading, Segments, studentsText } from './ListParts';
import { RED } from './PhoneSheet';
import { pagesText } from './PlanParts';
import { LogList } from './StudentParts';
import { dayText, fullWeekText, weekText } from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

const SHOWN = 10; // أسابيع الرسم
const recitationsText = (n) => (n ? countAr(n, ['تسميع واحد', 'تسميعان', 'تسميعات', 'تسميعًا']) : 'لا تسميع');
const pointsText = (n) => countAr(n, ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة']);
const students = (n) => countAr(n, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);
const rate = (w) => (w?.attendance_total ? Math.round((w.attendance_present / w.attendance_total) * 100) : null);

// value: طول العمود (null: لم يُسجَّل شيء ذلك الأسبوع)
const MEASURES = {
  attendance: { label: 'الحضور', value: rate, max: 100, text: (w) => (rate(w) === null ? 'لم يُسجَّل حضور' : `${rate(w)}%`), more: (w) => rate(w) !== null && `حضر ${w.attendance_present} من ${w.attendance_total}` },
  pages: { label: 'الحفظ', value: (w) => w?.new_pages ?? null, text: (w) => (w?.new_pages ? pagesText(w.new_pages) : 'لا حفظ جديد'), more: (w) => w?.review_pages > 0 && `ومراجعة ${pagesText(w.review_pages)}` },
  recitations: { label: 'التسميع', value: (w) => w?.recitations ?? null, text: (w) => recitationsText(w?.recitations) },
  points: { label: 'النقاط', value: (w) => w?.points ?? null, text: (w) => (w?.points ? pointsText(w.points) : 'لا نقاط'), more: (w) => w?.points > 0 && 'من الحضور والتسميع' }, // للمدير
};

// عمود لكل أسبوع، من الأقدم (يمينًا) إلى الأحدث. النقر على العمود يعرض رقمه
const WeeksChart = ({ weeks, measures }) => {
  const [key, setKey] = useKept('stats-measure', 'attendance');
  const [picked, setPicked] = useState('');
  const m = MEASURES[key];
  const byStart = Object.fromEntries(weeks.map((w) => [w.week_start, w]));
  // ينتهي الرسم بالأسبوع الحالي، أو بآخر أسبوع فيه بيانات إن كان بعيدًا
  const startsTo = (end) => Array.from({ length: SHOWN }, (_, i) => toYmd(dateOfWeekDay(end, (i - SHOWN + 1) * 7)));
  const recent = startsTo(getCurrentWeekStart());
  const starts = recent.some((s) => byStart[s]) ? recent : startsTo(weeks[weeks.length - 1].week_start);
  const filled = starts.filter((s) => m.value(byStart[s]) !== null);
  const current = starts.includes(picked) ? picked : filled[filled.length - 1] || starts[SHOWN - 1];
  const max = m.max || Math.max(1, ...starts.map((s) => m.value(byStart[s]) || 0));
  const more = m.more?.(byStart[current]);

  return (
    <div className="space-y-2">
      <Segments items={measures.map((k) => [k, MEASURES[k].label])} value={key} onChange={setKey} label="ما يعرضه الرسم" testId="weeks-measure" />
      <div className={`${card} p-4`} data-testid="weeks-chart">
        <p className="text-sm text-muted-foreground">الأسبوع {weekText(current)}</p>
        <p className="mt-0.5 text-2xl font-bold leading-8 text-foreground" data-testid="weeks-value">{m.text(byStart[current])}{more && <span className="text-sm font-medium text-muted-foreground"> · {more}</span>}</p>
        <div className="mt-3 pt-4 relative">
          <span className="absolute top-0 left-0 text-[11px] leading-4 text-muted-foreground" dir="ltr">{max}{m.max ? '%' : ''}</span>
          <div className="h-36 border-t border-b border-border flex items-stretch">
            {starts.map((s) => {
              const v = m.value(byStart[s]);
              return (
                <button key={s} type="button" onClick={() => setPicked(s)} aria-pressed={s === current} aria-label={`الأسبوع ${weekText(s)}: ${m.text(byStart[s])}`} data-testid="weeks-bar" className="flex-1 px-[3px] flex items-end justify-center">
                  <span className={`w-full max-w-[22px] rounded-t text-brand ${v ? 'bg-current' : ''} ${s === current ? '' : 'opacity-45'}`} style={{ height: `${((v || 0) / max) * 100}%` }} />
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex" aria-hidden="true">{starts.map((s, i) => <span key={s} className={`flex-1 text-center text-[11px] leading-4 whitespace-nowrap ${s === current ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>{i % 2 && s !== current ? '' : dayText(s, 0)}</span>)}</div>
        </div>
      </div>
    </div>
  );
};

const weekRow = (admin) => (w) => (
  <li key={w.week_start} className="min-h-[56px] px-4 py-2" data-testid="weeks-row">
    <p className="text-sm font-bold text-foreground">{fullWeekText(w.week_start)}</p>
    <p className="text-xs leading-5 text-muted-foreground">{[rate(w) === null ? 'لم يُسجَّل حضور' : `الحضور ${rate(w)}%`, w.new_pages > 0 && `حفظ ${pagesText(w.new_pages)}`, w.review_pages > 0 && `مراجعة ${pagesText(w.review_pages)}`, recitationsText(w.recitations), admin && w.points > 0 && pointsText(w.points)].filter(Boolean).join(' · ')}</p>
  </li>
);

const juzRow = (j) => (
  <li key={j.juz} className="min-h-[48px] px-4 py-2 flex items-center justify-between gap-3" data-testid="juz-row">
    <b className="text-foreground">الجزء {j.juz}</b>
    <span className="text-sm text-muted-foreground">{j.weak > 0 && <span className={`font-bold ${RED}`}>ضعيف عند {students(j.weak)}</span>}{j.weak > 0 && j.strong > 0 && ' · '}{j.strong > 0 && `قوي عند ${students(j.strong)}`}</span>
  </li>
);

// «-» لما لم يحدث بعد: 0% تعني أن الجميع رسبوا
const homeworkTiles = (h) => [['تسليم الواجبات', h.total_assigned ? `${h.submission_rate}%` : '-'], ['متوسط درجات الواجبات', h.graded ? h.avg_grade : '-']];
const examTiles = (e) => [[`متوسط الاختبارات${e.attempts ? ` (${countAr(e.attempts, ['محاولة واحدة', 'محاولتان', 'محاولات', 'محاولة'])})` : ''}`, e.attempts ? `${e.avg_score}%` : '-'], ['نسبة النجاح', e.attempts ? `${e.pass_rate}%` : '-']];

// المجموعات على مدى الأسابيع، والأجزاء الضعيفة عند طلابها. الواجبات والاختبارات هنا للمشرف وحده
const StatsWeeks = ({ group }) => {
  const { user, uiSettings } = useAuth();
  const hidden = hiddenPathsFor(user.role, uiSettings);
  const admin = user.role === 'admin';
  const homework = !admin && !hidden.includes('/homework');
  const exams = !admin && !hidden.includes('/exams');
  const { data, failed } = usePageData(`${user.id}:weeks:${group}`, async () => {
    const params = { group_id: group || undefined };
    const [series, juz, work] = await Promise.all([get('/analytics/timeseries', params), get('/reports/juz-classification', params), homework || exams ? get('/sheikh/assignment-stats') : null]);
    return { weeks: series.weeks, totals: series.totals, juz, work };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[44, 260, 72, 160]} testId="weeks-loading" />;
  const { weeks, totals, juz, work } = data;
  const byJuz = juz.by_juz.filter((j) => j.weak || j.strong).sort((a, b) => b.weak - a.weak || b.strong - a.strong || a.juz - b.juz);

  return (
    <div className="space-y-5" data-testid="stats-weeks">
      {failed && <LoadFailed />}
      {weeks.length === 0 ? <Empty icon={BarChart3}>لا حضور ولا تسميع مسجّل بعد</Empty> : (
        <>
          <WeeksChart weeks={weeks} measures={admin ? ['attendance', 'pages', 'recitations', 'points'] : ['attendance', 'pages', 'recitations']} />
          <Section title={`المجموع منذ ${formatDate(weeks[0].week_start)}`}>
            <StatTiles cols={admin ? 'grid-cols-4' : undefined} items={[{ label: 'نسبة الحضور', value: rate(totals) === null ? '-' : `${rate(totals)}%` }, { label: 'صفحة حفظ جديد', value: totals.new_pages }, { label: 'تسميع', value: totals.recitations }, ...(admin ? [{ label: 'نقطة', value: totals.points }] : [])]} />
          </Section>
          <Section title="كل أسبوع"><LogList items={[...weeks].reverse()} render={weekRow(admin)} first={4} testId="weeks-list" lessText="آخر الأسابيع فقط" moreText="عرض كل الأسابيع" /></Section>
        </>
      )}
      <Section title="الأجزاء الضعيفة والقوية">
        {byJuz.length === 0 ? <p className={`${card} px-4 py-4 text-sm text-muted-foreground`}>لم تُحدَّد أجزاء ضعيفة أو قوية في تقييم الطلاب بعد.</p> : (
          <>
            <p className="px-1 mb-2 text-sm text-muted-foreground">من تقييم {studentsText(juz.assessed_students)} من أصل {juz.total_students}.</p>
            <LogList items={byJuz} render={juzRow} testId="juz-list" lessText="الأضعف فقط" moreText="عرض كل الأجزاء" />
          </>
        )}
      </Section>
      {work && (
        <Section title={[homework && 'الواجبات', exams && 'الاختبارات'].filter(Boolean).join(' و')}>
          <div className="grid grid-cols-2 gap-2" data-testid="stats-work">
            {[...(homework ? homeworkTiles(work.homework) : []), ...(exams ? examTiles(work.exams) : [])].map(([label, value]) => (
              <div key={label} className={`${card} py-3 px-1 text-center`}><p className="text-xl font-bold leading-7 text-foreground">{value}</p><p className="text-[11px] leading-4 text-muted-foreground">{label}</p></div>
            ))}
          </div>
          {group && <p className="px-1 mt-2 text-xs text-muted-foreground">لكل مجموعاتك، وليست لهذه المجموعة وحدها.</p>}
        </Section>
      )}
    </div>
  );
};

export default StatsWeeks;
