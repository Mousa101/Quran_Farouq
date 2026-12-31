import { CalendarDays } from 'lucide-react';
import { jordanToday } from '../../lib/day';
import { DAYS, dayIndex, lessonDaysOf } from '../../lib/schedule';
import { shortDate } from './FormParts';
import { Section, card } from './HomeParts';
import { Empty, Pick } from './ListParts';

// ما يراه المشرف والمدير من الجدول: مدته وأيام دوامه، وحصص الأسبوع

export const ScheduleInfo = ({ schedule: s, slots }) => {
  const lessonDays = lessonDaysOf(s, slots);
  return (
    <div className="px-1 space-y-1 text-sm text-muted-foreground">
      <p>من {shortDate(s.start_date)}{s.end_date && ` إلى ${shortDate(s.end_date)}`}</p>
      {s.description && <p className="leading-6 whitespace-pre-line break-words">{s.description}</p>}
      {lessonDays.length > 0 && <p className="leading-6" data-testid="schedule-days">أيام الدوام: <span className="text-foreground">{lessonDays.join('، ')}</span>{s.is_active && lessonDays.length < 7 && '. لا يُسجَّل الحضور والتسميع في غيرها.'}</p>}
    </div>
  );
};

const Slot = ({ slot, group, onOpen }) => {
  const Row = onOpen ? 'button' : 'div';
  return (
    <li data-testid="schedule-slot">
      <Row {...(onOpen && { type: 'button', onClick: () => onOpen(slot) })} className={`w-full px-4 py-3 flex gap-4 text-right ${onOpen ? 'active:bg-muted' : ''}`}>
        <span className="w-12 shrink-0 text-center leading-6">
          <b className="block text-foreground">{slot.start_time}</b>
          <span className="block text-sm text-muted-foreground">{slot.end_time}</span>
        </span>
        <span className="flex-1 min-w-0">
          <b className="block text-foreground break-words">{slot.subject}</b>
          {(group || slot.period_name) && <span className="block text-sm text-muted-foreground break-words">{[group, slot.period_name].filter(Boolean).join(' · ')}</span>}
          {slot.description && <span className="block mt-1 text-sm text-foreground leading-6 whitespace-pre-line break-words">{slot.description}</span>}
        </span>
      </Row>
    </li>
  );
};

// slots: الحصص التي تخص من يراها. onOpen: للمدير، النقر على الحصة يفتحها
export const WeekList = ({ schedule: s, slots, groups, group, onGroup, onOpen }) => {
  const today = jordanToday();
  const running = s.is_active && s.start_date <= today && (!s.end_date || today <= s.end_date);
  const todayIndex = dayIndex(today);
  // الأسبوع من اليوم إن كان الجدول ساريًا، وإلا من السبت
  const week = running ? [...DAYS.slice(todayIndex), ...DAYS.slice(0, todayIndex)] : DAYS;
  const shown = slots.filter((x) => !group || !x.group_id || x.group_id === group);
  const slotsOf = (day) => shown.filter((x) => x.day === day).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const groupName = (x) => (onOpen || groups.length > 1) && (x.group_id ? groups.find((g) => g.id === x.group_id)?.name || 'مجموعة محذوفة' : 'كل المجموعات');
  const title = (day) => (!running ? day : day === week[0] ? `اليوم، ${day}` : day === week[1] ? `غدًا، ${day}` : day);
  const yours = onOpen ? '' : ' لك';

  return (
    <>
      {groups.length > 1 && slots.length > 0 && <Pick value={group} onChange={onGroup} label="المجموعة" testId="schedule-group" className="block" options={[['', onOpen ? 'كل المجموعات' : 'كل مجموعاتي'], ...groups.map((g) => [g.id, g.name])]} />}
      {shown.length === 0 ? <Empty icon={CalendarDays}>{group ? 'لا حصص لهذه المجموعة' : `لا حصص${yours} في هذا الجدول بعد`}</Empty> : week.map((day, i) => {
        const list = slotsOf(day);
        if (list.length === 0 && !(running && i === 0)) return null;
        return (
          <Section key={day} title={title(day)}>
            {list.length > 0
              ? <ul className={`${card} divide-y divide-border`} data-testid="schedule-day">{list.map((x) => <Slot key={x.id} slot={x} group={groupName(x)} onOpen={onOpen} />)}</ul>
              : <p className={`${card} px-4 py-3 text-muted-foreground`} data-testid="schedule-no-today">لا حصص{yours} اليوم</p>}
          </Section>
        );
      })}
    </>
  );
};
