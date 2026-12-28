import { useState } from 'react';
import axios from 'axios';
import { ArrowLeftRight, BookMarked, ClipboardList, GraduationCap, ScrollText, Shield, Star, Trash2, UserCog } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { AUDIT_GROUPS, describeAudit } from '../../lib/auditLog';
import { dayLabel, timeOf } from '../../lib/chat';
import { isAssistant } from '../../lib/permissions';
import { TONES } from '../../lib/phoneNav';
import { formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary } from './ListParts';
import { RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PAGE = 50; // ما يُعرض، ويزيد بالضغط على «الأقدم»
const [FIRST, MOST] = [300, 1000]; // ما يُطلب من الخادم أولًا، وأكثر ما يرسله
const GONE = 'gone';
const ICONS = {
  'الطلاب': [GraduationCap, 'emerald'], 'النقاط والرسوم': [Star, 'amber'], 'الحسابات': [UserCog, 'blue'], 'المشرفون': [ClipboardList, 'cyan'],
  'المهام والمستندات': [ScrollText, 'purple'], 'الإشراف الفني والمسابقات': [BookMarked, 'cyan'], 'الإدارة': [ArrowLeftRight, 'blue'],
};

const operations = (n) => countAr(n, ['عملية واحدة', 'عمليتان', 'عمليات', 'عملية']);
const dayOf = (value) => { const day = dayLabel(value); return day === 'اليوم' || day === 'أمس' ? day : formatDate(value, { withWeekday: true }); };
const byDay = (list) => list.reduce((days, log) => {
  const day = dayOf(log.created_at);
  if (days[days.length - 1]?.[0] !== day) days.push([day, []]);
  days[days.length - 1][1].push(log);
  return days;
}, []);
const tally = (list) => list.reduce((map, key) => map.set(key, (map.get(key) || 0) + 1), new Map());

const LogRow = ({ log, who }) => {
  const [Icon, tone] = log.gone ? [Trash2, 'pink'] : ICONS[log.group] || [Shield, 'blue'];
  return (
    <li className="px-3 py-3 flex items-start gap-3" data-testid="audit-row">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONES[tone]}`}><Icon className="w-5 h-5" /></span>
      <span className="flex-1 min-w-0">
        <span className="flex items-baseline justify-between gap-2">
          <span className="font-bold text-foreground">{log.label}</span>
          <span className="text-xs text-muted-foreground shrink-0">{timeOf(log.created_at)}</span>
        </span>
        {log.name && <span className="block text-sm leading-6 text-foreground break-words">{log.name}</span>}
        {log.note && <span className="block text-sm leading-6 text-muted-foreground break-words">{log.note}</span>}
        {who && <span className="block text-xs leading-5 text-muted-foreground" data-testid="audit-who">{who}</span>}
      </span>
    </li>
  );
};

// سجل العمليات في الجوال: من فعل ماذا ومتى، مجموعًا بالأيام
const AuditLogPhone = () => {
  const { user } = useAuth();
  const [search, setSearch] = useKept('audit-search', '');
  const [kind, setKind] = useKept('audit-kind', '');
  const [admin, setAdmin] = useKept('audit-admin', '');
  const [shown, setShown] = useKept('audit-shown', PAGE);
  const [limit, setLimit] = useKept('audit-limit', FIRST);
  const [clearing, setClearing] = useState(false);
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:audit:${limit}`, () => axios.get(`${API}/admin/audit-logs`, { params: { limit } })
    .then((r) => r.data.logs.map((log) => ({ ...log, ...describeAudit(log) }))));
  const [last, setLast] = useState(data); // أثناء تحميل الأقدم يبقى ما ظهر
  if (data && data !== last) setLast(data);
  const logs = data || last;
  const filter = (set) => (value) => { set(value); setShown(PAGE); };

  if (!logs) return failed ? <LoadFailed /> : <Loading rows={[48, 44, 84, 84, 84]} testId="audit-loading" />;

  const words = search.trim();
  const list = logs.filter((l) => (!kind || (kind === GONE ? l.gone : l.label === kind)) && (!admin || l.admin_id === admin) && `${l.name} ${l.note}`.includes(words));
  const labels = tally(logs.map((l) => l.label));
  const gone = logs.filter((l) => l.gone).length;
  const kinds = AUDIT_GROUPS.map((group) => [group, [...labels].filter(([label]) => logs.find((l) => l.label === label).group === group).map(([label, n]) => [label, `${label} (${n})`])])
    .filter(([, options]) => options.length > 0);
  const people = [...new Map(logs.map((l) => [l.admin_id, l.admin_name || 'غير معروف']))];
  const whoOf = (l) => (l.admin_id === user.id ? 'أنت' : l.admin_name || 'غير معروف');
  const onServer = logs.length >= limit && limit < MOST; // قد يكون عند الخادم ما هو أقدم
  const older = () => { if (list.length > shown) setShown(shown + PAGE); else { setLimit(MOST); setShown(shown + PAGE); } };

  const clear = () => save(async () => {
    await axios.delete(`${API}/admin/audit-logs`);
    toast.success('صُفّر سجل العمليات');
    setClearing(false);
    setSearch(''); setKind(''); setAdmin(''); setShown(PAGE);
    await load();
  }, 'لم يُصفَّر السجل');

  return (
    <div className="space-y-3" data-testid="audit-phone">
      {failed && <LoadFailed />}
      {logs.length === 0 ? <Empty icon={Shield}>لا توجد عمليات مسجّلة</Empty> : (
        <>
          <SearchBox value={search} onChange={filter(setSearch)} placeholder="ابحث بالاسم أو التفاصيل" testId="audit-search" />
          <div className="flex gap-2">
            <Pick value={kind} onChange={filter(setKind)} label="نوع العملية" testId="audit-kind" className="flex-1" options={[['', 'كل العمليات'], ...(gone ? [[GONE, `الحذف (${gone})`]] : []), ...kinds]} />
            {people.length > 1 && <Pick value={admin} onChange={filter(setAdmin)} label="من قام بها" testId="audit-admin" className="flex-1" options={[['', 'كل الأشخاص'], ...people.map(([id, name]) => [id, id === user.id ? 'أنت' : name])]} />}
          </div>
          <div className="px-1 min-h-[32px] flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground" data-testid="audit-count">{list.length > 0 && `${onServer && !words && !kind && !admin ? 'آخر ' : ''}${operations(list.length)}${people.length === 1 ? `، ${people[0][0] === user.id ? 'قمت بها أنت' : `قام بها ${people[0][1]}`}` : ''}`}</span>
            {!isAssistant(user) && <button type="button" onClick={() => setClearing(true)} data-testid="audit-clear" className={`h-11 px-2 font-bold shrink-0 ${RED}`}>تصفير السجل</button>}
          </div>
          {list.length === 0 && <Empty icon={Shield}>لا توجد عمليات بهذه التصفية</Empty>}
          {byDay(list.slice(0, shown)).map(([day, rows]) => (
            <section key={rows[0].id} data-testid="audit-day">
              <h2 className="px-1 mb-1.5 text-sm font-bold text-muted-foreground">{day}</h2>
              <ul className={`${card} divide-y divide-border`}>{rows.map((log) => <LogRow key={log.id} log={log} who={people.length > 1 && whoOf(log)} />)}</ul>
            </section>
          ))}
          {(list.length > shown || onServer) && <button type="button" onClick={older} disabled={!data} data-testid="audit-older" className={`${secondary} w-full`}>عرض الأقدم</button>}
        </>
      )}
      <ConfirmSheet open={clearing} busy={busy} title="تصفير سجل العمليات؟" action="تصفير السجل" onConfirm={clear} onClose={() => setClearing(false)}
        description="تُحذف كل العمليات المسجّلة نهائيًا ولا يمكن استرجاعها. يبقى سطر واحد يذكر من صفّر السجل ومتى." />
    </div>
  );
};

export default AuditLogPhone;
