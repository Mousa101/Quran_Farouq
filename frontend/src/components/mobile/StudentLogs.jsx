import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { sardText } from '../../lib/recitation';
import { formatDate } from '../../lib/utils';
import { formatMinutes, normalizeDaily, PRAYERS, WEEK_DAYS } from '../../lib/trackingWeek';
import { AMBER, RED } from './PhoneSheet';
import { ofPages, reviewText } from './PlanParts';
import { countsText, dayText, fullWeekText, isCounted, pointsText } from './TrackingParts';

// سجلات الطالب كما يراها المشرف والمدير: ما سُمّع، والحضور، وأوراق المتابعة

export const STATUS_TEXT = { present: ['حاضر', 'text-brand'], absent: ['غائب', RED], excused: ['غياب بعذر', AMBER] };

// ما سمّعه في المرة الواحدة: الحفظ ثم المراجعة ثم السرد. failed: جزء لم يجتزه وقد اجتاز غيره
const passedAny = (r) => !!(r.passed_minimum || r.passed_review_minimum || r.passed_sard);
export const recitedParts = (r) => {
  if (r.did_not_recite) return [];
  const parts = [];
  const fresh = r.new_pages || r.pages_count || 0;
  if (fresh > 0 || r.has_new_memorization) {
    const where = [r.juz_number && `من الجزء ${r.juz_number}`, r.page_from && r.page_to && `(${r.page_from === r.page_to ? r.page_from : `${r.page_from} إلى ${r.page_to}`})`].filter(Boolean).join(' ');
    parts.push({ text: `حفظ ${fresh ? ofPages(fresh) : 'جديد'}${where && ` ${where}`}`, failed: r.passed_minimum === false && passedAny(r) });
  }
  const named = reviewText(r);
  if (r.review_pages > 0 || named) parts.push({ text: `مراجعة ${named || ofPages(r.review_pages)}`, failed: r.passed_review_minimum === false && passedAny(r) });
  if (sardText(r)) parts.push({ text: sardText(r), failed: !r.passed_sard && passedAny(r) });
  return parts;
};
export const recitedResult = (r) => (r.did_not_recite ? ['لم يسمّع', AMBER] : passedAny(r) ? ['اجتاز', 'text-brand'] : ['لم يجتز', RED]);

export const recitationRow = (r) => {
  const [text, tone] = recitedResult(r);
  return (
    <li key={r.id} className="min-h-[64px] px-4 py-2.5 flex items-center gap-3" data-testid="recitation-entry">
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-foreground">{formatDate(r.day, { withWeekday: true })}</span>
        {recitedParts(r).map((p) => <span key={p.text} className="block text-xs leading-5 text-muted-foreground">{p.text}{p.failed && <b className={RED}>، لم يجتزها</b>}</span>)}
        {r.notes && r.notes !== 'لم يسمع' && <span className="block text-xs leading-5 text-foreground break-words">{r.notes}</span>}
      </span>
      <b className={`text-sm shrink-0 ${tone}`}>{text}</b>
    </li>
  );
};

export const attendanceRow = (a) => {
  const [text, tone] = STATUS_TEXT[a.status] || [a.status, 'text-muted-foreground'];
  return (
    <li key={a.id} className="min-h-[52px] px-4 py-2 flex items-center gap-3" data-testid="attendance-entry">
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-foreground">{formatDate(a.date, { withWeekday: true })}</span>
        {a.status === 'excused' && a.excuse_reason && <span className="block text-xs leading-5 text-muted-foreground break-words">{a.excuse_reason}</span>}
      </span>
      <b className={`text-sm shrink-0 ${tone}`}>{text}</b>
    </li>
  );
};

// ورقة للقراءة، والنقر عليها يفتح أيامها (للمدير، ولطالب ليس من مجموعات المشرف)
export const SheetRow = ({ sheet: s }) => {
  const [open, setOpen] = useState(false);
  const days = s.data?.daily && normalizeDaily(s.data.daily);
  const body = (
    <>
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-foreground">{fullWeekText(s.week_start)}</span>
        <span className="block text-xs leading-5 text-muted-foreground">{countsText(s)}</span>
        {!isCounted(s) && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>بعد وقت التسليم: تنتظر اعتماد المشرف</span>}
      </span>
      <b className="text-sm text-foreground shrink-0">{pointsText(s.points_earned)}</b>
    </>
  );
  if (!days) return <li className="min-h-[64px] px-3 py-2 flex items-center gap-3">{body}</li>;
  return (
    <li>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="sheet-open" className="w-full min-h-[64px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
        {body}<ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="px-3 pb-3 space-y-1.5" data-testid="sheet-days">
          {days.map((d, i) => {
            const prayed = PRAYERS.filter((p) => d[p.key]);
            return (
              <li key={WEEK_DAYS[i]} className="flex gap-3 text-xs leading-5">
                <span className="w-[86px] shrink-0 text-muted-foreground">{WEEK_DAYS[i]} {dayText(s.week_start, i)}</span>
                <span className="flex-1 text-foreground">{prayed.length === PRAYERS.length ? 'الصلوات كلها' : prayed.map((p) => p.label).join('، ') || 'لا شيء'}{d.quran_minutes > 0 && ` · جلوس ${formatMinutes(d.quran_minutes)}`}</span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
};
