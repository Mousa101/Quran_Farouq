import { useState } from 'react';
import axios from 'axios';
import { CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { bellAvailable } from '../../lib/lessonBell';
import { teacherSlots } from '../../lib/schedule';
import Holidays from '../Holidays';
import { LoadFailed } from './HomeParts';
import LessonBellRow from './LessonBellRow';
import { Empty, Loading, Pick } from './ListParts';
import ScheduleAdminPhone from './ScheduleAdminPhone';
import { ScheduleInfo, WeekList } from './ScheduleParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Week = ({ schedule: s, groups }) => {
  const { data, failed } = usePageData(`schedule:${s.id}`, () => axios.get(`${API}/schedule/${s.id}`).then((r) => r.data.slots));
  const [group, setGroup] = useKept('schedule-group', '');
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[44, 90, 90]} />;
  return (
    <div className="space-y-5" data-testid="schedule-week">
      <ScheduleInfo schedule={s} slots={data} />
      {s.is_active && bellAvailable() && <LessonBellRow />}
      {failed && <LoadFailed />}
      <WeekList schedule={s} slots={teacherSlots(s, data, groups)} groups={groups} group={groups.some((g) => g.id === group) ? group : ''} onGroup={setGroup} />
    </div>
  );
};

// المشرف يقرأ حصص مجموعاته والحصص المشتركة، والمدير يضيف الجداول والحصص والعطل ويعدّلها. الأيام تبدأ من اليوم
const SchedulePhone = () => {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [picked, setPicked] = useState('');
  const { data, failed, load } = usePageData(`${user.id}:schedules`, () => Promise.all([axios.get(`${API}/schedule`), axios.get(`${API}/groups`)]).then(([s, g]) => ({ schedules: s.data, groups: g.data })));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[44, 44, 90, 90]} testId="schedule-loading" />;
  const { schedules, groups } = data;
  if (schedules.length === 0 && !isAdmin) return <Empty icon={CalendarDays}>لم تضف الإدارة جدولًا بعد</Empty>;

  const schedule = schedules.find((s) => s.id === picked) || schedules.find((s) => s.is_active) || schedules[0];
  const picker = schedules.length > 1
    ? <Pick value={schedule.id} onChange={setPicked} label="الجدول" testId="schedule-pick" className="block" options={schedules.map((s) => [s.id, s.is_active ? `${s.name} (الحالي)` : s.name])} />
    : schedule && <h2 className="px-1 text-lg font-bold text-foreground break-words">{schedule.name}</h2>;
  if (isAdmin) return <ScheduleAdminPhone schedules={schedules} groups={groups} schedule={schedule} picker={picker} onPick={setPicked} reload={load} failed={failed} />;
  return (
    <div className="space-y-3" data-testid="schedule-phone">
      {picker}
      <Holidays />
      <Week key={schedule.id} schedule={schedule} groups={groups} />
    </div>
  );
};

export default SchedulePhone;
