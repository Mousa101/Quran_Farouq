import { useState } from 'react';
import axios from 'axios';
import { Award, BookOpen, FileText, Lock, Minus, Plus, Sparkles, Star, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { featureOn } from '../../lib/navItems';
import { formatDate } from '../../lib/utils';
import { card, Hero, HeroFigures, HeroSkeleton, LoadFailed, Ring, Section } from './HomeParts';
import { Loading, Pick, secondary } from './ListParts';
import { AMBER, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const TERM_MAX = 1000; // أقصى نقاط الفصل
const LOG_FIRST = 8;

const SOURCES = {
  attendance: ['حضور', UserCheck], recitation: ['تسميع', BookOpen], tracking: ['ورقة متابعة', FileText], interaction: ['تفاعل', Sparkles], admin_bonus: ['تميّز', Award],
  online_exam: ['اختبار', Award], active_bonus: ['تفاعل', Sparkles], bonus: ['إضافة', Plus], deduction: ['خصم', Minus], freeze: ['تجميد', Lock],
};
// حركات ليست في السجل المبني من الحضور والتسميع والمتابعة
const EXTRA = ['interaction', 'active_bonus', 'online_exam', 'bonus'];

// نص الحركة بلا تكرار التاريخ والصفحات (التاريخ تحته، والصفحات في «تقدّمي»)
const entryText = (e) => {
  if (e.source === 'attendance') return 'حضور الدرس';
  if (e.source === 'recitation') return 'تسميع ناجح';
  if (e.source === 'tracking') return 'ورقة متابعة الأسبوع';
  if (e.source === 'online_exam') return (e.description || 'اختبار').replace(/^اختبار: /, '').replace(/ - الدرجة:.*$/, ''); // الدرجة في «اختباراتي»
  return e.description?.replace(' — ', ': ') || SOURCES[e.source]?.[0] || 'نقاط';
};

// نقاطي في الجوال: المجموع، ومن أين جاءت النقاط، والسجل. (الترتيب في المجموعة يظهر إن شغّله المدير)
const MyPointsPhone = () => {
  const { user, uiSettings } = useAuth();
  const showRank = featureOn(uiSettings, 'student_rank');
  const [source, setSource] = useState('');
  const [all, setAll] = useState(false);
  const { data, failed } = usePageData(`${user.id}:my-points:${showRank}`, async () => {
    const [mine, ledger, transactions, group] = await Promise.all([
      get('/points/my-points'), get(`/points/ledger/${user.id}`), get('/points/transactions'), showRank ? get('/rankings/group') : null]);
    return { mine, ledger, transactions, group };
  });
  if (!data) return failed ? <LoadFailed /> : <div className="space-y-3"><HeroSkeleton /><Loading rows={[260, 120, 200]} testId="points-loading" /></div>;

  const { mine, ledger, group } = data;
  const { total_points: total, frozen_points: frozen, available_points: available } = ledger.totals;
  const entries = [...ledger.entries, ...data.transactions.filter((t) => EXTRA.includes(t.category) && t.points).map((t) => ({ source: t.category, points: t.points, date: t.created_at.slice(0, 10), description: t.description }))]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const each = (key) => ledger.entries.find((e) => e.source === key)?.points;
  const parts = [
    ['attendance', 'الحضور', mine.attendance_points, each('attendance') && `${each('attendance')} لكل يوم`], ['recitation', 'التسميع', mine.recitation_points, each('recitation') && `${each('recitation')} لكل تسميع ناجح`],
    ['tracking', 'ورق المتابعة', mine.tracking_points, 'حسب ما في الورقة'], ['interaction', 'التفاعل', mine.interaction_points, 'يمنحها المشرف في الدرس'],
    ['admin_bonus', 'التميّز', mine.admin_bonus_points, 'تمنحها الإدارة'], mine.manual_points ? ['bonus', 'إضافات وخصومات', mine.manual_points, 'سببها في السجل'] : null,
  ].filter(Boolean);
  // نقاط في المجموع ليست من المصادر السابقة: نقاط الاختبارات الإلكترونية
  const rest = total - parts.reduce((sum, [, , value = 0]) => sum + value, 0);
  if (rest > 0) parts.push(['online_exam', 'الاختبارات', rest, 'حسب الإجابات الصحيحة']);
  const shown = entries.filter((e) => !source || e.source === source);
  const sources = Object.keys(SOURCES).filter((k) => entries.some((e) => e.source === k));

  return (
    <div className="space-y-5" data-testid="my-points-phone">
      {failed && <LoadFailed />}
      <Hero data-testid="my-points-hero">
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-sm opacity-85">مجموع نقاطي</p>
            <p className="mt-1 text-4xl font-bold leading-tight">{total}<span className="text-lg font-medium opacity-85"> من {TERM_MAX}</span></p>
          </div>
          <Ring value={(total / TERM_MAX) * 100} />
        </div>
        {group?.my_rank && <HeroFigures items={[{ label: 'ترتيبي في المجموعة', value: `${group.my_rank.position} من ${group.total_in_group}` }]} />}
      </Hero>

      {frozen > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm" data-testid="my-points-frozen">
          <p className={`font-bold flex items-center gap-2 ${AMBER}`}><Lock className="w-4 h-4" />{frozen} مجمّدة، والمتاح {available}</p>
          {ledger.active_freezes.filter((f) => f.reason).map((f) => <p key={f.id} className="mt-1 text-foreground">{f.reason}</p>)}
        </div>
      )}

      <Section title="من أين جاءت؟">
        <ul className={`${card} divide-y divide-border`} data-testid="my-points-parts">
          {parts.map(([key, label, value = 0, hint]) => {
            const Icon = SOURCES[key][1];
            return (
              <li key={key} className="min-h-[56px] px-4 py-2 flex items-center gap-3">
                <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
                <span className="flex-1 min-w-0"><span className="block font-medium text-foreground">{label}</span>{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</span>
                <b className={`text-lg ${value < 0 ? RED : value ? 'text-foreground' : 'text-muted-foreground'}`} dir="ltr">{value}</b>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="سجل النقاط">
        {sources.length > 1 && <Pick value={source} onChange={(v) => { setSource(v); setAll(false); }} label="نوع الحركة" testId="my-points-source" className="block mb-2" options={[['', 'كل الحركات'], ...sources.map((k) => [k, SOURCES[k][0]])]} />}
        {shown.length === 0 ? <p className={`${card} px-4 py-4 text-sm text-muted-foreground`}>لا توجد نقاط بعد. أول حضور أو تسميع يظهر هنا.</p> : (
          <ul className={`${card} divide-y divide-border`} data-testid="my-points-log">
            {(all ? shown : shown.slice(0, LOG_FIRST)).map((e, i) => {
              const Icon = SOURCES[e.source]?.[1] || Star;
              const frozenEntry = e.source === 'freeze';
              return (
                <li key={`${e.source}-${e.date}-${i}`} className="min-h-[56px] px-4 py-2 flex items-center gap-3">
                  <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
                  <span className="flex-1 min-w-0"><span className="block text-sm text-foreground break-words">{entryText(e)}</span><span className="block text-xs text-muted-foreground">{formatDate(e.date)}{frozenEntry && (e.active ? '، سارٍ' : '، انتهى')}</span></span>
                  <b className={`shrink-0 ${frozenEntry ? AMBER : e.points > 0 ? 'text-brand' : RED}`} dir="ltr">{!frozenEntry && e.points > 0 ? '+' : ''}{e.points}</b>
                </li>
              );
            })}
          </ul>
        )}
        {shown.length > LOG_FIRST && <button type="button" onClick={() => setAll(!all)} data-testid="my-points-more" className={`${secondary} w-full mt-2`}>{all ? 'آخر الحركات فقط' : `عرض السجل كله (${shown.length})`}</button>}
      </Section>
    </div>
  );
};

export default MyPointsPhone;
