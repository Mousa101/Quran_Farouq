import { useEffect, useState } from 'react';
import axios from 'axios';
import { ChevronDown, ChevronLeft, Eye, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { jordanToday } from '../../lib/day';
import { formatDate } from '../../lib/utils';
import { TextArea } from './FormParts';
import { card, Hero, HeroFigures, LoadFailed, Ring } from './HomeParts';
import { Empty, Loading, secondary } from './ListParts';
import { AMBER, MainButton, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const RATING_TONE = { 4: 'text-brand', 3: 'text-foreground', 2: AMBER, 1: RED };
const NOTES = [['strengths', 'نقاط القوة'], ['improvements', 'فرص التحسين'], ['recommendations', 'التوصيات'], ['general_notes', 'ملاحظات عامة']];

const VisitRow = ({ visit: v, onOpen }) => (
  <li>
    <button type="button" onClick={onOpen} data-testid="visit-row" className="w-full min-h-[72px] px-3 py-2.5 flex items-center gap-3 text-right active:bg-muted">
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-foreground">{formatDate(v.date)}</span>
        <span className="block truncate text-sm text-muted-foreground">{[v.group_name, v.lesson_type].filter(Boolean).join(' · ')}</span>
        {!v.acknowledged_at && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>بانتظار اطّلاعك</span>}
      </span>
      {v.score && (
        <span className="shrink-0 text-center">
          <span className="block text-lg font-bold leading-6 text-foreground">{v.score.percent}%</span>
          <span className="block text-xs text-muted-foreground">{v.score.grade}</span>
        </span>
      )}
      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
    </button>
  </li>
);

// مجال من مجالات التقييم: نسبته ظاهرة، ومعاييره تُفتح تحته (وتُطبع كلها). ما عليه ملاحظة يبدأ مفتوحًا
const Domain = ({ domain, visit, ratingText }) => {
  const [open, setOpen] = useState(domain.items.some((i) => visit.item_notes?.[i.key]));
  const percent = visit.score?.domains[domain.key];
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid={`visit-domain-${domain.key}`} className="w-full min-h-[56px] px-4 py-2 flex items-center gap-2 text-right">
        <span className="flex-1 font-medium text-foreground">{domain.label}</span>
        <b className="text-foreground">{percent === undefined ? '—' : `${percent}%`}</b>
        <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform print:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      <ul className={`px-4 pb-3 space-y-2 ${open ? '' : 'hidden print:block'}`}>
        {domain.items.map((i) => (
          <li key={i.key} className="text-sm leading-6">
            <span className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">{i.label}</span>
              <b className={`shrink-0 ${RATING_TONE[visit.ratings?.[i.key]] || 'text-muted-foreground'}`}>{ratingText(visit.ratings?.[i.key])}</b>
            </span>
            {visit.item_notes?.[i.key] && <span className="block text-foreground">ملاحظة: {visit.item_notes[i.key]}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};

const Line = ({ label, children }) => (
  <p className="min-h-[44px] px-4 py-2 flex items-center justify-between gap-3 text-sm"><span className="text-muted-foreground">{label}</span><b className="text-foreground text-left">{children}</b></p>
);

const Report = ({ visit: v, criteria, onDone }) => {
  const [comment, setComment] = useState(v.teacher_comment || '');
  const [busy, save] = useSave();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const ratingText = (value) => criteria.ratings.find((r) => r.value === value)?.label || '—';
  const acknowledge = async () => {
    const ok = await save(() => axios.patch(`${API}/lesson-observations/${v.id}/acknowledge`, { comment }), 'لم يُحفظ اطّلاعك');
    if (!ok) return;
    toast.success(v.acknowledged_at ? 'حُفظ تعليقك' : 'أُبلغت الإدارة باطّلاعك');
    onDone();
  };
  const figures = [
    v.students_present != null && { label: 'حضروا', value: v.students_total != null ? `${v.students_present} من ${v.students_total}` : v.students_present },
    v.students_recited != null && { label: 'سمّعوا', value: v.students_recited },
  ].filter(Boolean);
  const notes = NOTES.filter(([key]) => v[key]);
  const due = v.follow_up_date && !v.follow_up_done && v.follow_up_date <= jordanToday();

  return (
    <div className="space-y-3" data-testid="visit-report">
      <Hero>
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm opacity-85">زيارة {formatDate(v.date)}</p>
            <p className="mt-1 text-2xl font-bold leading-tight">{v.score?.grade || 'بلا تقدير'}</p>
            {v.group_name && <p className="mt-1 text-sm opacity-85">{v.group_name}</p>}
          </div>
          {v.score && <Ring value={v.score.percent} />}
        </div>
        {figures.length > 0 && <HeroFigures items={figures} />}
      </Hero>

      {notes.length > 0 && (
        <div className={`${card} p-4 space-y-3`}>
          {notes.map(([key, label]) => (
            <div key={key}><h3 className="text-sm text-muted-foreground">{label}</h3><p className="leading-7 text-foreground whitespace-pre-wrap break-words">{v[key]}</p></div>
          ))}
        </div>
      )}

      <div className={`${card} divide-y divide-border`}>
        {criteria.domains.map((d) => <Domain key={d.key} domain={d} visit={v} ratingText={ratingText} />)}
      </div>

      <div className={`${card} divide-y divide-border`}>
        <div className="hidden print:block"><Line label="المعلم">{v.sheikh_name}</Line></div>
        <Line label="الزائر">{v.observer_name || '—'}</Line>
        {v.time_from && <Line label="الوقت"><span dir="ltr">{v.time_from}{v.time_to ? ` – ${v.time_to}` : ''}</span></Line>}
        <Line label="نوع الزيارة">{v.visit_type}</Line>
        <Line label="نوع الدرس">{v.lesson_type}</Line>
        {v.follow_up_date && <Line label="زيارة المتابعة">{v.follow_up_done ? 'تمت' : <span className={due ? AMBER : ''}>{formatDate(v.follow_up_date)}</span>}</Line>}
        {v.teacher_comment && <div className="hidden print:block px-4 py-2 text-sm"><span className="text-muted-foreground">تعليق المعلم: </span>{v.teacher_comment}</div>}
      </div>

      <div className="space-y-3 pt-1 print:hidden">
        <TextArea label="تعليقك للإدارة (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} data-testid="visit-comment" />
        <div className="flex gap-2">
          <MainButton onClick={acknowledge} busy={busy} disabled={!!v.acknowledged_at && comment.trim() === (v.teacher_comment || '')} data-testid="visit-ack">{v.acknowledged_at ? 'حفظ التعليق' : 'اطّلعت على التقرير'}</MainButton>
          <button type="button" onClick={() => window.print()} data-testid="visit-print" className={`${secondary} h-[52px] rounded-2xl px-4`}><Printer className="w-5 h-5" />طباعة</button>
        </div>
      </div>
    </div>
  );
};

// زيارات الدروس في الجوال (المشرف): تقارير الإدارة عن حلقاته. التقرير صفحة كاملة ليُقرأ ويُطبع كله، والرجوع يعيد إلى القائمة
const VisitsPhone = () => {
  const { user } = useAuth();
  const [openId, open, close] = useOpenItem('visit');
  const { data, failed, load } = usePageData(`${user.id}:visits`, async () => {
    const [list, criteria] = await Promise.all([get('/lesson-observations'), get('/lesson-observations/criteria')]);
    return { visits: list.observations, criteria };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[72, 72, 72]} testId="visits-loading" />;

  const visit = data.visits.find((v) => v.id === openId);
  if (visit) return <Report key={visit.id} visit={visit} criteria={data.criteria} onDone={() => { load(); close(); }} />;
  return (
    <div className="space-y-3" data-testid="visits-phone">
      {failed && <LoadFailed />}
      {data.visits.length === 0 ? <Empty icon={Eye}>لا توجد تقارير زيارات بعد</Empty> : (
        <ul className={`${card} divide-y divide-border overflow-hidden`}>
          {data.visits.map((v) => <VisitRow key={v.id} visit={v} onOpen={() => open(v.id)} />)}
        </ul>
      )}
    </div>
  );
};

export default VisitsPhone;
