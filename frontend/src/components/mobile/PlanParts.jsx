import { BellRing, Check } from 'lucide-react';
import { countAr } from '../../lib/arabicCount';
import { card, Section } from './HomeParts';

// أجزاء خطة الحفظ المشتركة: «خطتي» عند الطالب، وصفحة الطالب عند المشرف. own: الطالب يقرأ عن نفسه

export const pagesText = (n) => countAr(n, ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة']);
export const juzCount = (n) => countAr(n, ['جزء واحد', 'جزأين', 'أجزاء', 'جزءًا']);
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

// «من 1 إلى 15، 29، 30»: الأجزاء المتتالية مدى واحد
export const juzRanges = (list) => list.reduce((runs, j) => {
  const last = runs[runs.length - 1];
  if (last && last[1] === j - 1) last[1] = j; else runs.push([j, j]);
  return runs;
}, []).map(([a, b]) => (b - a > 1 ? `من ${a} إلى ${b}` : a === b ? a : `${a}، ${b}`)).join('، ');

// تنبيه تحضير المفصّل: يبدأ وحده مع كل خمسة أجزاء محفوظة، ويُظهر ما رُوجع منها منذ بدأ
export const Mufassal = ({ mufassal: m, own }) => {
  const say = own ? { ready: 'أتممت', done: 'راجعته', later: 'لم تراجعه بعد', start: 'راجعت' } : { ready: 'أتمّ', done: 'راجعه', later: 'لم يراجعه بعد', start: 'راجع' };
  return (
    <Section title="تحضير المفصّل">
      <div className={`${card} p-3 space-y-3`} data-testid="plan-mufassal">
        <p className="px-1 flex items-center gap-2 font-bold text-foreground"><BellRing className="w-5 h-5 text-brand shrink-0" />{say.ready} {juzCount(m.target)}، حان التحضير للمفصّل</p>
        <p className="px-1 text-sm text-muted-foreground">{say.start} منها {m.reviewed.length} من {m.target}</p>
        <ol className="flex flex-wrap gap-1.5">
          {m.order.map((j) => {
            const done = m.reviewed.includes(j);
            return <li key={j} aria-label={`الجزء ${j}، ${done ? say.done : say.later}`} className={`${ORDER} ${done ? 'btn-brand border-transparent' : 'border-border text-foreground'}`}>{j}{done && <Check className="w-4 h-4" />}</li>;
          })}
        </ol>
      </div>
    </Section>
  );
};
