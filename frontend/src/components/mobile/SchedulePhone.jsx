import { useState } from 'react';
import axios from 'axios';
import { CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { jordanToday } from '../../lib/day';
import { bellAvailable } from '../../lib/lessonBell';
import { DAYS, dayIndex, lessonDaysOf, teacherSlots } from '../../lib/schedule';
import Holidays from '../Holidays';
import { shortDate } from './FormParts';
import { LoadFailed, Section, card } from './HomeParts';
import LessonBellRow from './LessonBellRow';
import { Empty, Loading, Pick } from './ListParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Slot = ({ slot, group }) => (
  <li className="px-4 py-3 flex gap-4" data-testid="schedule-slot">
    <span className="w-12 shrink-0 text-center leading-6">
      <b className="block text-foreground">{slot.start_time}</b>
      <span className="block text-sm text-muted-foreground">{slot.end_time}</span>
    </span>
    <span className="flex-1 min-w-0">
      <b className="block text-foreground break-words">{slot.subject}</b>
      {(group || slot.period_name) && <span className="block text-sm text-muted-foreground break-words">{[group, slot.period_name].filter(Boolean).join(' · ')}</span>}
      {slot.description && <span className="block mt-1 text-sm text-foreground leading-6 whitespace-pre-line break-words">{slot.description}</span>}
    </span>
  </li>
);

const Week = ({ schedule: s, groups }) => {
  const { data, failed } = usePageData(`schedule:${s.id}`, () => axios.get(`${API}/schedule/${s.id}`).then((r) => r.data.slots));
  const [group, setGroup] = useKept('schedule-group', '');
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[44, 90, 90]} />;

  const today = jordanToday();
  const running = s.is_active && s.start_date <= today && (!s.end_date || today <= s.end_date);
  const todayIndex = dayIndex(today);
  const lessonDays = lessonDaysOf(s, data);
  // الأسبوع من اليوم إن كان الجدول ساريًا، وإلا من السبت
  const week = running ? [...DAYS.slice(todayIndex), ...DAYS.slice(0, todayIndex)] : DAYS;
  const chosen = groups.some((g) => g.id === group) ? group : '';
  const mine = teacherSlots(s, data, groups).filter((x) => !chosen || !x.group_id || x.group_id === chosen);
  const slotsOf = (day) => mine.filter((x) => x.day === day).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const groupName = (x) => groups.length > 1 && (groups.find((g) => g.id === x.group_id)?.name || 'كل المجموعات');
  const title = (day) => (!running ? day : day === week[0] ? `اليوم، ${day}` : day === week[1] ? `غدًا، ${day}` : day);

  return (
    <div className="space-y-5" data-testid="schedule-week">
      <div className="px-1 space-y-1 text-sm text-muted-foreground">
        <p>من {shortDate(s.start_date)}{s.end_date && ` إلى ${shortDate(s.end_date)}`}</p>
        {s.description && <p className="leading-6 whitespace-pre-line break-words">{s.description}</p>}
        {lessonDays.length > 0 && <p className="leading-6" data-testid="schedule-days">أيام الدوام: <span className="text-foreground">{lessonDays.join('، ')}</span>{s.is_active && lessonDays.length < 7 && '. لا يُسجَّل الحضور والتسميع في غيرها.'}</p>}
      </div>
      {s.is_active && bellAvailable() && <LessonBellRow />}
      {failed && <LoadFailed />}
      {groups.length > 1 && mine.length + (chosen ? 1 : 0) > 0 && <Pick value={chosen} onChange={setGroup} label="المجموعة" testId="schedule-group" className="block" options={[['', 'كل مجموعاتي'], ...groups.map((g) => [g.id, g.name])]} />}
      {mine.length === 0 ? <Empty icon={CalendarDays}>{chosen ? 'لا حصص لهذه المجموعة' : 'لا حصص لك في هذا الجدول بعد'}</Empty> : week.map((day, i) => {
        const slots = slotsOf(day);
        if (slots.length === 0 && !(running && i === 0)) return null;
        return (
          <Section key={day} title={title(day)}>
            {slots.length > 0
              ? <ul className={`${card} divide-y divide-border`} data-testid="schedule-day">{slots.map((x) => <Slot key={x.id} slot={x} group={groupName(x)} />)}</ul>
              : <p className={`${card} px-4 py-3 text-muted-foreground`} data-testid="schedule-no-today">لا حصص لك اليوم</p>}
          </Section>
        );
      })}
    </div>
  );
};

// جدول المشرف: قراءة فقط. حصص مجموعاته والحصص المشتركة، تبدأ من اليوم
const SchedulePhone = () => {
  const { user } = useAuth();
  const [picked, setPicked] = useState('');
  const { data, failed } = usePageData(`${user.id}:schedules`, () => Promise.all([axios.get(`${API}/schedule`), axios.get(`${API}/groups`)]).then(([s, g]) => ({ schedules: s.data, groups: g.data })));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[44, 44, 90, 90]} testId="schedule-loading" />;
  const { schedules, groups } = data;
  if (schedules.length === 0) return <Empty icon={CalendarDays}>لم تضف الإدارة جدولًا بعد</Empty>;

  const schedule = schedules.find((s) => s.id === picked) || schedules.find((s) => s.is_active) || schedules[0];
  return (
    <div className="space-y-3" data-testid="schedule-phone">
      {schedules.length > 1
        ? <Pick value={schedule.id} onChange={setPicked} label="الجدول" testId="schedule-pick" className="block" options={schedules.map((s) => [s.id, s.is_active ? `${s.name} (الحالي)` : s.name])} />
        : <h2 className="px-1 text-lg font-bold text-foreground break-words">{schedule.name}</h2>}
      <Holidays />
      <Week key={schedule.id} schedule={schedule} groups={groups} />
    </div>
  );
};

export default SchedulePhone;
