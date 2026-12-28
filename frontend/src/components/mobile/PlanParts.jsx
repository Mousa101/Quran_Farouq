import { Check } from 'lucide-react';
import { countAr } from '../../lib/arabicCount';
import { card, Section } from './HomeParts';
import { AMBER } from './PhoneSheet';

// أجزاء خطة الحفظ المشتركة: «خطتي» عند الطالب، وصفحة الطالب عند المشرف. own: الطالب يقرأ عن نفسه

export const pagesText = (n) => countAr(n, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']);
export const ofPages = (n) => countAr(n, ['صفحة واحدة', 'صفحتين', 'صفحات', 'صفحة']); // بعد «من» و«حفظ» و«مراجعة»
const DIRECTION = { desc: 'من جزء عمّ إلى البقرة', asc: 'من البقرة إلى جزء عمّ' };
export const orderText = (plan) => (plan.direction === 'custom' ? `الأجزاء ${plan.juz_order.join('، ')}` : DIRECTION[plan.direction]);

// التسميع القادم الذي يقترحه النظام حسب الخطة
export const nextNewText = (s) => `الجزء ${s.juz_number}، ${s.page_from === s.page_to ? `صفحة ${s.page_from}` : `من صفحة ${s.page_from} إلى ${s.page_to}`}`;
export const reviewText = (r) => [
  r.review_juz?.length ? `${r.review_juz.length === 1 ? 'الجزء' : 'الأجزاء'} ${r.review_juz.join('، ')}` : '',
  r.partial_review_pages ? `${ofPages(r.partial_review_pages)} من الجزء ${r.partial_review_juz}` : '',
].filter(Boolean).join(' و');

const ORDER = 'min-w-[44px] h-11 px-2 rounded-xl border font-bold flex items-center justify-center gap-1';

// أجزاء تحضير المفصّل بترتيب المشرف: ما رُوجع منها، وما لم يُحفظ بعد
export const Mufassal = ({ mufassal: m, own }) => {
  const say = own ? { done: 'راجعته', later: 'لم تراجعه بعد', none: 'لم تحفظه بعد', start: 'راجعت' } : { done: 'راجعه', later: 'لم يراجعه بعد', none: 'لم يحفظه بعد', start: 'راجع' };
  return (
    <Section title="تحضير المفصّل">
      <div className={`${card} p-3 space-y-3`} data-testid="plan-mufassal">
        <p className="px-1 text-sm text-foreground">{say.start} <b>{m.reviewed.length}</b> من {countAr(m.target, ['جزء واحد', 'جزأين', 'أجزاء', 'جزءًا'])}، بهذا الترتيب:</p>
        <ol className="flex flex-wrap gap-1.5">
          {m.order.map((j) => {
            const [name, look] = m.reviewed.includes(j) ? [say.done, 'btn-brand border-transparent'] : m.not_memorized.includes(j) ? [say.none, `border-amber-500/40 bg-amber-500/10 ${AMBER}`] : [say.later, 'border-border text-foreground'];
            return <li key={j} aria-label={`الجزء ${j}، ${name}`} className={`${ORDER} ${look}`}>{j}{m.reviewed.includes(j) && <Check className="w-4 h-4" />}</li>;
          })}
        </ol>
        {m.not_memorized.length > 0 && <p className="px-1 text-xs text-muted-foreground flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded border border-amber-500/40 bg-amber-500/10" />{say.none}</p>}
      </div>
    </Section>
  );
};
