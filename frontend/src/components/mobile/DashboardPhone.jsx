import { useEffect, useState } from 'react';
import axios from 'axios';
import { Bell, Check, CheckCheck, ChevronLeft, LayoutDashboard } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import { can, OWNER } from '../../lib/permissions';
import ConfirmSheet from './ConfirmSheet';
import { shortDate } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Empty, Loading, studentsText } from './ListParts';
import PhoneSheet, { AMBER } from './PhoneSheet';
import PointsRulesPhone from './PointsRulesPhone';
import TermsPhone from './TermsPhone';
import { pointsText } from './TrackingParts';
import { firstWeek, weekName } from './WeekBar';
import WeekSheetsPhone, { sheetsText, useWeekSheets } from './WeekSheetsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);

const daysText = (n) => countAr(n, ['يوم', 'يومين', 'أيام', 'يومًا']);
const groupsText = (n) => countAr(n, ['مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة']);
const sheikhsText = (n) => countAr(n, ['مشرف واحد', 'مشرفان', 'مشرفين', 'مشرفًا']);

const alerted = new Set(); // من نُبّه اليوم من هذا الجهاز: لا يتكرر التنبيه بالخطأ

const LateGroups = ({ rows }) => {
  const { user } = useAuth();
  const [asking, setAsking] = useState(null); // صفوف من سيُنبَّه
  const [busy, save] = useSave();
  const last = useLast(asking) || [];
  const keyOf = (r) => `${user.id}:${r.key}:${jordanToday()}`;
  const left = rows.filter((r) => !alerted.has(keyOf(r)));
  const one = last.length === 1 && last[0];
  const missing = one && (one.days_since === null ? `لم يُسجَّل حضور «${one.groups[0]}» بعد` : `لم يُسجَّل حضور «${one.groups[0]}» منذ ${daysText(one.days_since)}`);
  const send = () => save(async () => {
    await axios.post(`${API}/reports/late-sheikhs/alert`, { sheikh_ids: [...new Set(asking.flatMap((r) => r.sheikh_ids))], ...(one && { message: `${missing}. يرجى تسجيله في أقرب وقت.` }) });
    asking.forEach((r) => alerted.add(keyOf(r)));
    setAsking(null);
    toast.success('أُرسل التنبيه');
  }, 'لم يُرسل التنبيه');

  if (rows.length === 0) {
    return <p className={`${card} px-4 py-4 flex items-center gap-3 text-sm text-foreground`} data-testid="late-none"><CheckCheck className="w-5 h-5 text-brand shrink-0" />حضور كل المجموعات مسجّل أولًا بأول.</p>;
  }
  return (
    <>
      <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid="late-list">
        {rows.map((r) => (
          <li key={r.key} className="min-h-[72px] pr-4 pl-2 py-2 flex items-center gap-2" data-testid="late-group">
            <span className="flex-1 min-w-0">
              <b className="block text-foreground break-words">{r.groups[0]}</b>
              <span className="block text-sm text-muted-foreground">{r.sheikh_name}</span>
              <span className={`block text-sm ${AMBER}`}>{r.days_since === null ? 'لم يُسجَّل حضورها بعد' : `آخر تسجيل قبل ${daysText(r.days_since)}`}</span>
            </span>
            {alerted.has(keyOf(r))
              ? <span className="px-2 flex items-center gap-1 text-sm text-muted-foreground shrink-0" data-testid="late-done"><Check className="w-4 h-4 text-brand" />نُبّه</span>
              : <button type="button" onClick={() => setAsking([r])} aria-label={`تنبيه مشرف ${r.groups[0]}`} data-testid="late-alert" className="w-12 h-12 rounded-xl flex items-center justify-center text-foreground shrink-0 active:bg-muted"><Bell className="w-5 h-5" /></button>}
          </li>
        ))}
      </ul>
      {left.length > 1 && <button type="button" onClick={() => setAsking(left)} data-testid="late-alert-all" className="mt-1 w-full h-11 text-sm font-bold text-brand rounded-xl active:bg-muted">{left.length === rows.length ? 'تنبيه الكل' : 'تنبيه الباقين'}</button>}
      <ConfirmSheet open={!!asking} calm busy={busy} action="إرسال" onConfirm={send} onClose={() => setAsking(null)}
        title={one ? `تنبيه ${one.sheikh_ids.length > 1 ? 'مشرفي' : 'مشرف'} «${one.groups[0]}»؟` : `تنبيه مشرفي ${groupsText(last.length)}؟`}
        description={one ? `يصل إشعار بأن حضور المجموعة لم يُسجَّل ${one.days_since === null ? 'بعد' : `منذ ${daysText(one.days_since)}`}.` : 'يصل كل مشرف إشعار واحد بأن حضور طلابه لم يُسجَّل منذ عدة أيام.'} />
    </>
  );
};

const People = ({ title, list }) => list.length > 0 && (
  <Section title={title}>
    <ul className="rounded-2xl border border-border divide-y divide-border">
      {list.map((u) => (
        <li key={u.id} className="min-h-[52px] px-4 py-2 flex flex-col justify-center" data-testid="online-person">
          <span className="font-medium text-foreground">{u.name}</span>
          {u.group_name && <span className="text-xs text-muted-foreground">{u.group_name}</span>}
        </li>
      ))}
    </ul>
  </Section>
);

const row = 'w-full min-h-[72px] px-4 py-3 flex items-center gap-3 text-right active:bg-muted';
const Row = ({ title, hint, onOpen, testId }) => (
  <li>
    <button type="button" onClick={onOpen} data-testid={testId} className={row}>
      <span className="flex-1 min-w-0"><b className="block text-foreground">{title}</b>{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</span>
      <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
    </button>
  </li>
);

// ما ليس في الشاشة الرئيسية ولا في صفحة أخرى: المتأخرون، والمتصلون الآن، وأوراق الأسبوع، والفصول، ونظام النقاط
const Board = ({ onOpen }) => {
  const { user } = useAuth();
  const isOwner = can(user, OWNER);
  const seesLate = can(user, 'sheikhs');
  const seesSheets = can(user, 'statistics');
  const [showOnline, setShowOnline] = useState(false);
  const { data, failed } = usePageData(`${user.id}:board`, async () => {
    const [late, online, term, points] = await Promise.all([
      seesLate ? get('/reports/late-sheikhs') : null, ...(isOwner ? [get('/admin/online-users'), get('/terms/active'), get('/config/points')] : []),
    ]);
    return { late, online, term, points };
  });
  const { data: sheets } = useWeekSheets(firstWeek(), seesSheets);

  if (!isOwner && !seesLate && !seesSheets) return <Empty icon={LayoutDashboard}>لا شيء هنا ضمن صلاحياتك</Empty>;
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 72, 72, 24, 60, 216]} testId="board-loading" />;
  const { late, online, term, points } = data;
  const connected = online && [online.sheikhs.length && sheikhsText(online.sheikhs.length), online.students.length && studentsText(online.students.length)].filter(Boolean);

  return (
    <div className="space-y-5" data-testid="board-phone">
      {failed && <LoadFailed />}
      {late && <Section title="تأخّر تسجيل الحضور"><LateGroups rows={late.sheikhs} /></Section>}

      {(isOwner || seesSheets) && (
        <ul className={`${card} divide-y divide-border overflow-hidden`}>
          {online && (connected.length ? <Row title="المتصلون الآن" hint={connected.join(' و')} onOpen={() => setShowOnline(true)} testId="board-online" />
            : <li className="min-h-[72px] px-4 py-3" data-testid="board-online-none"><b className="block text-foreground">المتصلون الآن</b><span className="block text-sm text-muted-foreground">لا أحد من المشرفين والطلاب</span></li>)}
          {seesSheets && <Row title="أوراق المتابعة" hint={sheets && `${weekName(sheets.week_start)}: ${sheetsText(sheets.summary)}`} onOpen={() => onOpen('sheets')} testId="board-sheets" />}
          {isOwner && <Row title="الفصول الدراسية" hint={`${term.name}، بدأ ${shortDate(term.start_date)}`} onOpen={() => onOpen('terms')} testId="board-terms" />}
          {isOwner && <Row title="نظام النقاط" hint={`يوم الحضور ${pointsText(points.attendance_points)}، والتسميع ${pointsText(points.recitation_pass_points)}`} onOpen={() => onOpen('points')} testId="board-points" />}
        </ul>
      )}

      {online && (
        <PhoneSheet open={showOnline} onClose={() => setShowOnline(false)} title="المتصلون الآن" subtitle="من فتح الموقع أو التطبيق خلال آخر دقيقتين" testId="online-sheet">
          <People title="المشرفون" list={online.sheikhs} />
          <People title="الطلاب" list={online.students} />
          {connected.length === 0 && <p className="py-6 text-center text-muted-foreground">لا أحد الآن</p>}
        </PhoneSheet>
      )}
    </div>
  );
};

const VIEWS = { sheets: [WeekSheetsPhone, 'statistics'], terms: [TermsPhone, OWNER], points: [PointsRulesPhone, OWNER] };

const DashboardPhone = () => {
  const { user } = useAuth();
  const [view, openView] = useOpenItem('view', 'full');
  useEffect(() => { window.scrollTo(0, 0); }, [view]);
  const [View, perm] = VIEWS[view] || [];
  return View && can(user, perm) ? <View /> : <Board onOpen={openView} />;
};

export default DashboardPhone;
