import { Link } from 'react-router-dom';
import { ChevronLeft, FileDown, Loader2 } from 'lucide-react';
import { useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { downloadExcel } from '../../lib/downloadExcel';
import { formatMinutes } from '../../lib/trackingWeek';
import { secondary } from './ListParts';

// أجزاء الترتيب في «الإحصائيات»: الطلاب والمجموعات والمشرفون بالشكل نفسه

export const PAGES = ['صفحة', 'صفحتان', 'صفحات', 'صفحة'];
export const POINTS = ['نقطة', 'نقطتان', 'نقاط', 'نقطة'];
export const RECITATIONS = ['تسميع', 'تسميعان', 'تسميعات', 'تسميعًا'];

// وحدة العدد تحته: «3 صفحات»، «12 صفحة»
const unit = (n, forms) => (n <= 2 ? forms[0] : countAr(n, forms).split(' ')[1]);

// يبقى الرقم مع كلمته في سطر واحد
export const together = (text) => text.replace(/ /g, '\u00a0');

// المتساوون في المرتبة نفسها، ومن لا قيمة له بلا مرتبة. values مرتّبة
export const placesOf = (values) => values.map((v) => (v == null ? null : 1 + values.indexOf(v)));

// kind: '%' أو 'time' أو 'text' أو صيغ الوحدة، أو null لرقم وحده
const Figure = ({ value, kind }) => {
  if (value == null || value === '') return <span className="text-sm text-muted-foreground shrink-0">لا يوجد</span>;
  if (kind === 'text') return <b className="text-sm text-foreground shrink-0">{value}</b>;
  return (
    <span className="text-left shrink-0">
      <span className="block text-lg font-bold leading-6 text-foreground" dir="ltr">{kind === '%' ? `${value}%` : kind === 'time' ? formatMinutes(value) : value}</span>
      {Array.isArray(kind) && <span className="block text-[11px] leading-4 text-muted-foreground">{unit(value, kind)}</span>}
    </span>
  );
};

// place: undefined يخفي عمود المرتبة. share: طول الشريط (0 إلى 1)، undefined يخفيه. notes: ما يُكتب تحت الاسم، كل نص في سطر.
// to: صفحة يفتحها الصف، أو onClick
export const RankRow = ({ to, onClick, place, name, notes, share, value, kind, testId }) => {
  const Row = to ? Link : onClick ? 'button' : 'div';
  const opens = to || onClick;
  return (
    <li>
      <Row {...(to && { to })} {...(onClick && { onClick, type: 'button' })} data-testid={testId} className={`w-full min-h-[64px] px-3 py-2 flex items-center gap-3 text-right ${opens ? 'active:bg-muted' : ''}`}>
        {place !== undefined && <span className="w-7 text-center text-sm font-bold text-muted-foreground shrink-0" data-testid="stats-place">{place ?? '-'}</span>}
        <span className="flex-1 min-w-0">
          <span className="block truncate font-bold text-foreground">{name}</span>
          {notes.filter(Boolean).map((note) => <span key={note} className="block text-xs leading-5 text-muted-foreground">{note}</span>)}
          {share !== undefined && <span className="block mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden"><span className="block h-full rounded-full btn-brand" style={{ width: `${share * 100}%` }} /></span>}
        </span>
        <Figure value={value} kind={kind} />
        {opens && <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />}
      </Row>
    </li>
  );
};

export const ExcelButton = ({ path, params, name, testId, text = 'تحميل Excel' }) => {
  const [busy, save] = useSave();
  return (
    <button type="button" onClick={() => save(() => downloadExcel(path, params, name), 'لم يُحمّل الملف')} disabled={busy} data-testid={testId} className={`${secondary} w-full`}>
      {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileDown className="w-5 h-5 text-brand" />}{text}
    </button>
  );
};
