import { Link } from 'react-router-dom';
import { BookOpen, Check, ClipboardCheck, ClipboardList, Eye, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../hooks/useLiveData';
import { hiddenPathsFor } from '../../lib/navItems';
import { countAr } from '../../lib/arabicCount';
import AnnouncementCards from '../../components/mobile/AnnouncementCards';
import { AlertList, card, Hero, HeroFigures, HeroSkeleton, LoadFailed, Ring, Section } from '../../components/mobile/HomeParts';
import { HomeStage, Num } from '../../components/mobile/HomeStage';
import { AMBER } from '../../components/mobile/PhoneSheet';

// أرقام اليوم لكل طلاب المشرف. قبل التسجيل لا نعرض «0 حضور» كأن الجميع غاب
const Today = ({ overview }) => {
  const t = overview.totals;
  const waiting = t.students - t.attendance_recorded;
  const absent = overview.groups.reduce((sum, g) => sum + g.absent + g.excused, 0);
  const started = t.attendance_recorded > 0;
  return (
    <Hero data-testid="home-today">
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm opacity-85">حضور {overview.day_name}</p>
          {started
            ? <p className="mt-1 text-4xl font-bold leading-tight"><Num value={t.present} /><span className="text-lg font-medium opacity-85"> من {t.students}</span></p>
            : <p className="mt-1 text-2xl font-bold leading-tight">{overview.is_lesson_day ? 'لم يُسجّل بعد' : overview.holiday || 'ليس يوم دوام'}</p>}
        </div>
        {started && <Ring value={(t.present / t.students) * 100} label="حضور" />}
      </div>
      {(started || t.recited > 0) && (
        <HeroFigures items={[
          { label: 'سمّعوا', value: t.recited },
          { label: 'غائبون', value: absent },
          { label: 'لم يُسجّلوا بعد', value: waiting },
        ]} />
      )}
    </Hero>
  );
};

// ما بقي على المشرف في المجموعة اليوم. الغائب والمعذور لا يُنتظر تسميعهما
const leftIn = (group) => {
  const here = group.students.filter((s) => !['absent', 'excused'].includes(s.attendance));
  return {
    attendance: { left: group.students.filter((s) => !s.attendance).length, of: group.students.length },
    recitation: { left: here.filter((s) => !s.recitation_recorded).length, of: here.length },
  };
};

const Work = ({ to, label, icon: Icon, left, of, urgent }) => {
  const done = left === 0;
  const text = of === 0 ? 'لا حاضرين' : done ? 'تم' : left === of ? 'لم يُسجّل' : `بقي ${left}`;
  return (
    <Link to={to} className="min-h-[60px] rounded-xl border border-border px-3 flex items-center gap-2.5 active:bg-muted">
      <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
      <span className="min-w-0">
        <span className="block font-bold text-foreground leading-6">{label}</span>
        <span className={`flex items-center gap-1 text-xs leading-5 ${done && of > 0 ? 'text-brand' : urgent && !done ? AMBER : 'text-muted-foreground'}`}>
          {done && of > 0 && <Check className="w-3.5 h-3.5" />}{text}
        </span>
      </span>
    </Link>
  );
};

const SheikhHome = () => {
  const { uiSettings } = useAuth();
  const hidden = hiddenPathsFor('sheikh', uiSettings);
  const shown = (path) => !hidden.includes(path);
  const { data: today, failed } = useLiveData('/reports/groups-overview');
  const { data: tasks } = useLiveData('/tasks/summary');
  const { data: visits } = useLiveData('/lesson-observations', shown('/lesson-observations'));
  const waiting = today?.totals?.needs_assessment || 0;
  const unread = (visits?.observations || []).filter((v) => !v.acknowledged_at).length;

  const works = [['attendance', '/attendance', 'الحضور', UserCheck], ['recitation', '/recitations', 'التسميع', BookOpen]].filter(([, to]) => shown(to));
  const pending = (g) => works.some(([key]) => g.left[key].left > 0);
  const groups = (today?.groups || []).filter((g) => g.students_count > 0).map((g) => ({ ...g, left: leftIn(g) }))
    .sort((a, b) => pending(b) - pending(a)); // المكتملة آخرًا

  return (
    <HomeStage data-testid="sheikh-home">
      <AnnouncementCards />
      {today ? groups.length > 0 && <Today overview={today} /> : failed ? <LoadFailed /> : <HeroSkeleton />}
      {today && failed && <LoadFailed />}

      {today && groups.length === 0 && (
        <p className={`${card} p-4 text-sm text-muted-foreground`}>
          {today.groups.length === 0 ? 'لم تُسند إليك مجموعة بعد. تواصل مع الإدارة.' : 'لا يوجد طلاب في مجموعاتك بعد.'}
        </p>
      )}
      {groups.length > 0 && works.length > 0 && (
        <Section title="عملك اليوم">
          <div className={`${card} divide-y divide-border`}>
            {groups.map((g) => (
              <div key={g.group_id} className="p-3" data-testid="home-group">
                <p className="mb-2 px-1 truncate font-bold text-foreground">{g.group_name}{g.holiday && <span className="text-sm font-medium text-muted-foreground"> · {g.holiday}</span>}</p>
                <div className={`grid gap-2 ${works.length > 1 ? 'grid-cols-2' : ''}`}>
                  {works.map(([key, to, label, icon]) => <Work key={key} to={`${to}?group=${g.group_id}`} label={label} icon={icon} {...g.left[key]} urgent={today.is_lesson_day && !g.holiday} />)}
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <AlertList items={[
        unread > 0 && { to: '/lesson-observations', icon: Eye, tone: 'cyan', text: `${countAr(unread, ['تقرير زيارة واحد', 'تقريرا زيارة', 'تقارير زيارات', 'تقرير زيارة'])} بانتظار اطّلاعك` },
        tasks?.open > 0 && shown('/my-tasks') && { to: '/my-tasks', icon: ClipboardCheck, tone: 'amber', text: `${countAr(tasks.open, ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'])} من الإدارة${tasks.overdue > 0 ? ` (متأخرة: ${tasks.overdue})` : ''}` },
        waiting > 0 && shown('/initial-assessment') && { to: '/initial-assessment', icon: ClipboardList, tone: 'blue', text: `${countAr(waiting, ['طالب واحد', 'طالبان', 'طلاب', 'طالبًا'])} بحاجة إلى تقييم` },
      ]} />
    </HomeStage>
  );
};

export default SheikhHome;
