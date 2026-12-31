import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { format } from 'date-fns';
import { BookOpen, ChevronLeft, LayoutGrid, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePolling } from '../../hooks/usePolling';
import { dayFromParams, jordanToday } from '../../lib/day';
import { hiddenPathsFor } from '../../lib/navItems';
import { can } from '../../lib/permissions';
import { sardText } from '../../lib/recitation';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import DayBar from './DayBar';
import { card, GROUP_STATUS, LoadFailed } from './HomeParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const DAY = 'yyyy-MM-dd';
const RED = 'text-red-700 dark:text-red-300/90';
const AMBER = 'text-amber-700 dark:text-amber-200/80';

// آخر ما حُمّل لكل يوم: الرجوع من صفحة طالب يعرضه فورًا ثم يحدّثه
const cache = new Map();

const teachers = (g) => [
  ...g.sheikhs.map((s, i) => (i === 0 ? s.name : `${s.name} (مساعد)`)),
  ...(g.assistants || []).map((a) => `${a.name} (طالب مساعد)`),
].join('، ') || 'بلا مشرف';

const Tile = ({ value, label, tone, active, onClick, testId }) => (
  <button type="button" aria-pressed={active} onClick={onClick} data-testid={testId}
    className={`rounded-xl border py-1.5 text-center ${active ? 'border-foreground/40 bg-muted' : 'border-border bg-card'}`}>
    <span className={`block text-lg font-bold leading-6 ${value ? tone : 'text-muted-foreground'}`}>{value}</span>
    <span className="block text-[11px] text-muted-foreground">{label}</span>
  </button>
);

const Figure = ({ label, value, total }) => (
  <div className="px-1 text-center">
    <p className="text-xl font-bold text-foreground leading-7">{value}<span className="text-xs font-medium text-muted-foreground"> من {total}</span></p>
    <p className="text-[11px] text-muted-foreground">{label}</p>
    <div className="h-1 mt-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-emerald-600/70" style={{ width: `${total ? Math.min(100, (value / total) * 100) : 0}%` }} /></div>
  </div>
);

const ATTENDANCE = {
  present: ['حاضر', 'text-brand'], late: ['متأخر', AMBER], excused: ['معذور', AMBER], absent: ['غائب', RED],
};
const pages = (n, juz) => `${n} ص${juz?.length ? ` من جزء ${juz.join('، ')}` : ''}`;

const StudentRow = ({ student: s, onOpen }) => {
  const marks = [
    ATTENDANCE[s.attendance] || [s.attendance || 'بلا حضور', 'text-muted-foreground'],
    s.recited ? ['سمّع', 'text-brand'] : s.recitation_recorded ? ['لم يسمّع', RED] : ['بلا تسميع', 'text-muted-foreground'],
    s.sheet ? ['سلّم الورقة', 'text-brand'] : ['بلا ورقة', 'text-muted-foreground'],
  ];
  const work = [
    s.new_pages > 0 && `حفظ ${pages(s.new_pages, s.new_juz)}`,
    s.review_pages > 0 && `مراجعة ${pages(s.review_pages, s.review_juz)}`,
    sardText(s),
  ].filter(Boolean);
  return (
    <li>
      <button type="button" onClick={onOpen} data-testid="overview-student" className="w-full min-h-[60px] px-3 py-2 flex items-center gap-2 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-foreground leading-5">{s.name}</span>
          <span className="block text-xs leading-5 text-muted-foreground">
            {marks.map(([text, cls], i) => <span key={text}>{i > 0 && ' · '}<span className={cls}>{text}</span></span>)}
          </span>
          {work.length > 0 && <span className="block text-xs leading-5 text-muted-foreground">{work.join(' · ')}</span>}
        </span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    </li>
  );
};

// تصفية طلاب المجموعة بمن يحتاج متابعة
const MISSING = {
  absent: { label: 'غائب', tone: RED, of: (s) => s.attendance === 'absent' },
  excused: { label: 'معذور', tone: AMBER, of: (s) => !!s.attendance && !['present', 'absent'].includes(s.attendance) },
  not_recited: { label: 'لم يسمّع', tone: RED, of: (s) => s.recitation_recorded && !s.recited },
  no_sheet: { label: 'بلا ورقة', tone: AMBER, of: (s) => !s.sheet },
};

const action = 'h-[52px] rounded-2xl font-bold flex items-center justify-center gap-2';

const GroupSheet = ({ group, open, onClose, day, dayName, canAttendance, canRecitation }) => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('');
  useEffect(() => { setFilter(''); }, [group?.group_id, day]);
  if (!group) return null;
  const list = filter ? group.students.filter(MISSING[filter].of) : group.students;
  const query = `?group=${group.group_id}&date=${day}`;

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="overview-group"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">{group.group_name}</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">{dayName} · {teachers(group)}</SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-background/40 py-3 px-2">
            <Figure label="حضروا" value={group.present} total={group.students_count} />
            <Figure label="سمّعوا" value={group.recited} total={group.students_count} />
            <Figure label="سلّموا الورقة" value={group.tracking_sheets} total={group.students_count} />
          </div>
          <p className="px-1 text-xs text-muted-foreground">
            {group.recorded_by.length ? `سجّل: ${group.recorded_by.map((u) => (u.role ? `${u.name} (${u.role})` : u.name)).join('، ')}` : 'لم يُسجّل أحد شيئًا في هذا اليوم'}
          </p>

          {group.students.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="عرض من يحتاج متابعة">
              {Object.entries(MISSING).map(([key, m]) => (
                <Tile key={key} testId={`student-filter-${key}`} label={m.label} tone={m.tone} value={group.students.filter(m.of).length}
                  active={filter === key} onClick={() => setFilter(filter === key ? '' : key)} />
              ))}
            </div>
          )}

          {list.length === 0 ? (
            <p className="text-center py-8 text-sm text-muted-foreground">{filter ? 'لا أحد في هذه الحالة' : 'لا يوجد طلاب في هذه المجموعة'}</p>
          ) : (
            <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
              {list.map((s) => <StudentRow key={s.student_id} student={s} onOpen={() => navigate(`/student/${s.student_id}`)} />)}
            </ul>
          )}
        </div>

        {group.students.length > 0 && (canAttendance || canRecitation) && (
          <footer className={`px-4 py-3 border-t border-border grid gap-2 ${canAttendance && canRecitation ? 'grid-cols-2' : ''}`}>
            {canAttendance && <Link to={`/attendance${query}`} data-testid="overview-attendance" className={`${action} btn-brand`}><UserCheck className="w-5 h-5" />الحضور</Link>}
            {canRecitation && <Link to={`/recitations${query}`} data-testid="overview-recitations" className={`${action} ${canAttendance ? 'border border-border text-foreground active:bg-muted' : 'btn-brand'}`}><BookOpen className="w-5 h-5" />التسميع</Link>}
          </footer>
        )}
      </SheetContent>
    </Sheet>
  );
};

const GroupRow = ({ group: g, quiet, onOpen }) => {
  const status = GROUP_STATUS[g.status] || GROUP_STATUS.none;
  return (
    <li>
      <button type="button" onClick={onOpen} data-testid="overview-row" className="w-full min-h-[72px] px-3 py-2.5 flex items-center gap-2 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="flex-1 min-w-0 truncate font-bold text-foreground">{g.group_name}</span>
            {!(quiet && g.status === 'none') && <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 ${status.cls}`}>{status.text}</span>}
          </span>
          <span className="block truncate text-xs leading-5 text-muted-foreground">{teachers(g)}</span>
          {g.students_count > 0 && (
            <span className="block text-sm leading-6 text-foreground">{g.holiday && `${g.holiday} · `}حضر {g.present} من {g.students_count} · سمّع {g.recited} · سلّم الورقة {g.tracking_sheets}</span>
          )}
        </span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    </li>
  );
};

// نظرة عامة على المجموعات في الجوال. اليوم والمجموعة المفتوحة في الرابط، فالرجوع من صفحة طالب أو من الحضور يعيد إلى المكان نفسه
const GroupsOverviewPhone = () => {
  const { user, uiSettings } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const date = dayFromParams(params);
  const day = format(date, DAY);
  const key = `${user.id}:${day}`;
  const [loaded, setLoaded] = useState({ key, data: cache.get(key), failed: false });
  const [filter, setFilter] = useState('');
  const [last, setLast] = useState(null); // تبقى المجموعة ظاهرة أثناء إغلاق نافذتها

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/reports/groups-overview`, { params: { date: day } });
      cache.set(key, res.data);
      setLoaded({ key, data: res.data, failed: false });
    } catch (e) { setLoaded({ key, data: cache.get(key), failed: true }); }
  }, [key, day]);
  usePolling(load, 60000);

  // عند تبديل اليوم لا تظهر أرقام اليوم السابق
  const { data, failed } = loaded.key === key ? loaded : { data: cache.get(key), failed: false };
  const openId = params.get('group');
  const openGroup = data?.groups.find((g) => g.group_id === openId);
  useEffect(() => { if (openGroup) setLast(openGroup); }, [openGroup]);

  const dayQuery = day === jordanToday() ? '' : `date=${day}`;
  const url = (group) => `/groups-overview?${[dayQuery, group && `group=${group}`].filter(Boolean).join('&')}`.replace(/\?$/, '');
  const setDate = (d) => {
    const next = format(d, DAY);
    navigate(next === jordanToday() ? '/groups-overview' : `/groups-overview?date=${next}`, { replace: true });
  };
  const close = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(url(), { replace: true }));

  // نفس ما يُسمح به في الشاشة الرئيسية: صلاحيات المدير المساعد، وما أخفاه المدير عن المشرفين
  const hidden = hiddenPathsFor(user.role, uiSettings);
  const canAttendance = can(user, 'attendance') && !hidden.includes('/attendance');
  const canRecitation = can(user, 'recitations') && !hidden.includes('/recitations');

  const t = data?.totals || {};
  const groups = data?.groups || [];
  const list = filter ? groups.filter((g) => g.status === filter) : groups;
  const statuses = ['none', 'partial', 'done', 'empty'].map((s) => [s, groups.filter((g) => g.status === s).length]).filter(([s, n]) => s !== 'empty' || n > 0);

  return (
    <div className="space-y-3" data-testid="overview-phone">
      <DayBar date={date} onDate={setDate} />

      {failed && <LoadFailed />}
      {!data ? (!failed && (
        <div className="space-y-2" data-testid="overview-loading">{[88, 60, 230].map((h) => <div key={h} className="rounded-2xl bg-muted animate-pulse" style={{ height: h }} />)}</div>
      )) : (
        <>
          {!data.is_lesson_day && <p className={`px-1 text-sm ${AMBER}`} data-testid="overview-day-note">{data.holiday || `${data.day_name} ليس من أيام الدوام`}</p>}
          <section className={`${card} grid grid-cols-3 gap-1 py-3 px-2`} aria-label="مجموع المجموعات">
            <Figure label="حضروا" value={t.present || 0} total={t.students || 0} />
            <Figure label="سمّعوا" value={t.recited || 0} total={t.students || 0} />
            <Figure label="ورق هذا الأسبوع" value={t.tracking_sheets || 0} total={t.students || 0} />
          </section>

          {groups.length === 0 ? (
            <div className="text-center py-14 text-muted-foreground"><LayoutGrid className="w-12 h-12 mx-auto mb-3 opacity-50" />لا توجد مجموعات</div>
          ) : (
            <>
              <div className={`grid gap-1.5 ${statuses.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`} role="group" aria-label="تصفية المجموعات">
                {statuses.map(([s, n]) => (
                  <Tile key={s} testId={`overview-filter-${s}`} value={n} label={GROUP_STATUS[s].text} active={filter === s} onClick={() => setFilter(filter === s ? '' : s)}
                    tone={{ none: data.is_lesson_day ? RED : 'text-foreground', partial: AMBER, done: 'text-brand', empty: 'text-foreground' }[s]} />
                ))}
              </div>
              {list.length === 0 ? <p className="text-center py-10 text-sm text-muted-foreground">لا توجد مجموعات في هذه الحالة</p> : (
                <ul className={`${card} divide-y divide-border overflow-hidden`}>
                  {list.map((g) => <GroupRow key={g.group_id} group={g} quiet={!data.is_lesson_day || !!g.holiday} onOpen={() => navigate(url(g.group_id))} />)}
                </ul>
              )}
            </>
          )}
        </>
      )}

      <GroupSheet group={openGroup || last} open={!!openGroup} onClose={close} day={day} dayName={data?.day_name || ''} canAttendance={canAttendance} canRecitation={canRecitation} />
    </div>
  );
};

export default GroupsOverviewPhone;
