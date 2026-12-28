import { AlertTriangle, CalendarDays, ClipboardCheck, ClipboardList, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../hooks/useLiveData';
import { can, canOpenRoute, OWNER } from '../../lib/permissions';
import { formatDate } from '../../lib/utils';
import { countAr } from '../../lib/arabicCount';
import { AlertList, GroupToday, HeroSkeleton, LoadFailed, Section, StatTiles, TodayHero } from '../../components/mobile/HomeParts';
import { HomeStage } from '../../components/mobile/HomeStage';

const MAX_GROUPS = 6;
// الأحوج للمتابعة أولًا
const ORDER = { none: 0, partial: 1, done: 2, empty: 3 };

const AdminHome = () => {
  const { user } = useAuth();
  const isOwner = can(user, OWNER);
  // نفس صلاحيات الخادم لنظرة المجموعات
  const canOverview = ['groups', 'attendance', 'recitations', 'statistics'].some((p) => can(user, p));
  const { data: today, failed } = useLiveData('/reports/groups-overview', canOverview);
  const { data: stats } = useLiveData('/admin/dashboard-stats');
  const { data: late } = useLiveData('/reports/late-sheikhs', can(user, 'sheikhs'));
  const { data: tasks } = useLiveData('/tasks/summary', isOwner);

  const s = stats?.summary || {};
  const link = (to) => (canOpenRoute(user, to) ? to : undefined);
  const groups = [...(today?.groups || [])].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

  return (
    <HomeStage data-testid="admin-home">
      {canOverview && (today ? <TodayHero overview={today} /> : failed ? <LoadFailed /> : <HeroSkeleton />)}
      {today && failed && <LoadFailed />}

      <AlertList items={[
        s.pending_students > 0 && can(user, 'students') && { to: '/pending-students', icon: UserPlus, tone: 'amber', text: `${countAr(s.pending_students, ['طلب تسجيل واحد', 'طلبا تسجيل', 'طلبات تسجيل', 'طلب تسجيل'])} بانتظار الموافقة` },
        late?.count > 0 && { to: '/dashboard?full=1#late-sheikhs', icon: AlertTriangle, tone: 'pink', text: `${countAr(late.count, ['مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة'])} بلا حضور مسجّل منذ أيام` },
        today?.totals?.needs_assessment > 0 && can(user, 'students') && { to: '/initial-assessment', icon: ClipboardList, tone: 'blue', text: `${countAr(today.totals.needs_assessment, ['طالب واحد', 'طالبان', 'طلاب', 'طالبًا'])} بحاجة إلى تقييم` },
        tasks?.open > 0 && { to: '/tasks', icon: ClipboardCheck, tone: 'cyan', text: `${countAr(tasks.open, ['مهمة واحدة مفتوحة', 'مهمتان مفتوحتان', 'مهام مفتوحة', 'مهمة مفتوحة'])}${tasks.overdue > 0 ? ` (متأخرة: ${tasks.overdue})` : ''}` },
        tasks?.next_meeting && { to: '/meetings', icon: CalendarDays, tone: 'emerald', text: `${tasks.next_meeting.title}: ${formatDate(tasks.next_meeting.date, { short: true })}` },
      ]} />

      {stats && (
        <Section title="هذا الأسبوع">
          <StatTiles items={[
            { label: 'نسبة الحضور', value: `${Math.round(s.week_attendance_rate || 0)}%`, to: link('/groups-overview') },
            { label: 'نسبة التسميع', value: `${Math.round(s.week_recitation_rate || 0)}%`, to: link('/groups-overview') },
            { label: 'صفحات جديدة', value: s.week_pages || 0, to: link('/statistics') },
          ]} />
        </Section>
      )}

      {groups.length > 0 && (
        <Section title="مجموعات اليوم" to={link('/groups-overview')} linkText={groups.length > MAX_GROUPS ? `الكل (${groups.length})` : 'التفاصيل'}>
          <div className="space-y-2">
            {groups.slice(0, MAX_GROUPS).map((g) => (
              <GroupToday key={g.group_id} group={g} isLessonDay={today.is_lesson_day}
                canAttendance={can(user, 'attendance')} canRecitation={can(user, 'recitations')} />
            ))}
          </div>
        </Section>
      )}

      {stats && (
        <Section title="المركز">
          <StatTiles items={[
            { label: 'الطلاب', value: s.total_students || 0, to: link('/student-management') },
            { label: 'المشرفون', value: s.total_sheikhs || 0, to: link('/sheikh-management') },
            { label: 'المجموعات', value: s.total_groups || 0, to: link('/group-management') },
          ]} />
        </Section>
      )}
    </HomeStage>
  );
};

export default AdminHome;
