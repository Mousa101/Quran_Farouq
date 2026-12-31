import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { formatDate } from '../../lib/utils';
import { card, LoadFailed, Section, StatTiles } from './HomeParts';
import { Loading } from './ListParts';
import { AMBER, RED } from './PhoneSheet';
import { sardText } from '../../lib/recitation';
import { ofPages } from './PlanParts';
import { JuzMap, LogList } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);

const NO_RECITATION = { present: 'حضرت، ولم يُسجَّل لك تسميع', absent: 'غبت عن الدوام', excused: 'غبت بعذر' };

const logRow = (r, i) => {
  const [text, tone] = r.did_not_recite ? ['لم تسمّع', AMBER] : r.passed ? ['اجتزت', 'text-brand'] : ['لم تجتز', RED];
  const what = [r.new_pages > 0 && `حفظ ${ofPages(r.new_pages)}${r.juz_number ? ` من الجزء ${r.juz_number}` : ''}`, r.review_pages > 0 && `مراجعة ${ofPages(r.review_pages)}`, sardText(r)].filter(Boolean).join('، ');
  return (
    <li key={r.id || i} className="min-h-[64px] px-4 py-2.5 flex items-center gap-3">
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-foreground">{formatDate(r.date, { withWeekday: true })}</span>
        {what && <span className="block text-xs leading-5 text-muted-foreground">{what}</span>}
        {r.notes && r.notes !== 'لم يسمع' && <span className="block text-xs leading-5 text-foreground">{r.notes}</span>}
      </span>
      <b className={`text-sm shrink-0 ${tone}`}>{text}</b>
    </li>
  );
};

// تقدّمي في الجوال: الأجزاء والتسميع وأيام الحضور. (مجموع المحفوظ ونسبتا التسميع والحضور في الرئيسية، والخطة في «خطتي»، والنقاط في «نقاطي»)
const ProgressPhone = () => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:progress`, async () => {
    const [stats, hifz, log, term] = await Promise.all([
      get(`/statistics/student/${user.id}`), get(`/students/${user.id}/hifz-status`), get(`/students/${user.id}/tasmee-history`), get('/terms/active').catch(() => null)]);
    // أيام دوام لا سجل تسميع لها: في السجل أيضًا، فيطابق الأرقام فوقه
    const only = stats.recitation.unrecorded_days.map(({ date, status }) => ({ id: date, date, did_not_recite: true, notes: NO_RECITATION[status] }));
    return { stats, hifz, log: [...log, ...only].sort((x, y) => y.date.localeCompare(x.date)), term };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 340, 120, 80, 200]} testId="progress-loading" />;
  const { stats: { memorization: m, recitation: r, attendance: a }, hifz, log, term } = data;
  const day = (d) => formatDate(String(d).slice(0, 10));

  return (
    <div className="space-y-5" data-testid="progress-phone">
      {failed && <LoadFailed />}
      {term && <p className="px-1 text-sm text-muted-foreground" data-testid="progress-term"><b className="text-foreground">{term.name}</b>{term.start_date && `، من ${day(term.start_date)}`}{term.end_date && ` إلى ${day(term.end_date)}`}</p>}
      <Section title="أجزائي">
        <JuzMap own hifz={hifz} />
        <div className="mt-2"><StatTiles items={[{ label: 'صفحة قبل الفصل', value: m.total_previous }, { label: 'حفظ جديد', value: m.new_pages }, { label: 'مراجعة', value: r.total_review_pages }]} /></div>
      </Section>
      <Section title="حضوري">
        <StatTiles items={[{ label: 'يوم حضور', value: a.present }, { label: 'غياب', value: a.absent }, { label: 'غياب بعذر', value: a.excused }]} />
      </Section>
      <Section title="التسميع">
        <div className="mb-2"><StatTiles items={[{ label: 'يوم سمّعت فيه', value: r.recitation_days }, { label: 'يوم لم تسمّع فيه', value: r.did_not_recite_days }, { label: 'يوم اجتزت فيه', value: r.passed_days }]} /></div>
        {log.length === 0 ? <p className={`${card} px-4 py-4 text-sm text-muted-foreground`}>لا يوجد تسميع في هذا الفصل بعد.</p> : <LogList items={log} render={logRow} testId="recitation-log" />}
      </Section>
    </div>
  );
};

export default ProgressPhone;
