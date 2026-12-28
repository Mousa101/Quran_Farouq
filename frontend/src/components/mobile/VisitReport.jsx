import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatDate } from '../../lib/utils';
import { followUpDue, VISIT_NOTES } from '../../lib/visits';
import { card, Hero, HeroFigures, Ring } from './HomeParts';
import { AMBER, RED } from './PhoneSheet';

export const RATING_TONE = { 4: 'text-brand', 3: 'text-foreground', 2: AMBER, 1: RED };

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

// تقرير الزيارة، ويُطبع كله. forAdmin: باسم المعلم وتعليقه ظاهرًا (المعلم يرى تعليقه في مكان كتابته). children: ما يُفعل بالتقرير
const VisitReport = ({ visit: v, criteria, forAdmin, children }) => {
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const ratingText = (value) => criteria.ratings.find((r) => r.value === value)?.label || '—';
  const figures = [
    v.students_present != null && { label: 'حضروا', value: v.students_total != null ? `${v.students_present} من ${v.students_total}` : v.students_present },
    v.students_recited != null && { label: 'سمّعوا', value: v.students_recited },
  ].filter(Boolean);
  const notes = VISIT_NOTES.filter(([key]) => v[key]);

  return (
    <div className="space-y-3" data-testid="visit-report">
      <Hero>
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm opacity-85">زيارة {formatDate(v.date)}{v.status === 'draft' && ' · مسودة'}</p>
            {forAdmin && <p className="mt-1 text-lg font-bold leading-tight break-words">{v.sheikh_name}</p>}
            <p className={`mt-1 font-bold leading-tight ${forAdmin ? 'text-base' : 'text-2xl'}`}>{v.score?.grade || 'بلا تقدير'}</p>
            {v.group_name && <p className="mt-1 text-sm opacity-85">{v.group_name}</p>}
          </div>
          {v.score && <Ring value={v.score.percent} />}
        </div>
        {figures.length > 0 && <HeroFigures items={figures} />}
      </Hero>

      {v.teacher_comment && (
        <div className={`${card} p-4 ${forAdmin ? '' : 'hidden print:block'}`} data-testid="visit-teacher-comment">
          <h3 className="text-sm text-muted-foreground">تعليق المعلم</h3>
          <p className="leading-7 text-foreground whitespace-pre-wrap break-words">{v.teacher_comment}</p>
        </div>
      )}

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
        {!forAdmin && <div className="hidden print:block"><Line label="المعلم">{v.sheikh_name}</Line></div>}
        <Line label="الزائر">{v.observer_name || '—'}</Line>
        {v.time_from && <Line label="الوقت"><span dir="ltr">{v.time_from}{v.time_to ? ` – ${v.time_to}` : ''}</span></Line>}
        <Line label="نوع الزيارة">{v.visit_type}</Line>
        <Line label="نوع الدرس">{v.lesson_type}</Line>
        {forAdmin && v.status === 'final' && <Line label="اطّلاع المعلم">{v.acknowledged_at ? formatDate(v.acknowledged_at) : 'لم يطّلع بعد'}</Line>}
        {v.follow_up_date && <Line label="زيارة المتابعة">{v.follow_up_done ? 'تمت' : <span className={followUpDue(v) ? AMBER : ''}>{formatDate(v.follow_up_date)}</span>}</Line>}
      </div>

      <div className="space-y-3 pt-1 print:hidden">{children}</div>
    </div>
  );
};

export default VisitReport;
