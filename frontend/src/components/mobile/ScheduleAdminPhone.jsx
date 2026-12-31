import { useState } from 'react';
import axios from 'axios';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useKept, useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import { jordanToday } from '../../lib/day';
import { DAYS, dayIndex, lessonDaysOf, outsideSlots } from '../../lib/schedule';
import Holidays from '../Holidays';
import ConfirmSheet from './ConfirmSheet';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, Segments, secondary } from './ListParts';
import { AMBER } from './PhoneSheet';
import RowMenu from './RowMenu';
import { OutsideNote, ScheduleForm, SlotForm, slotsText } from './ScheduleForms';
import { ScheduleInfo, WeekList } from './ScheduleParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api/schedule`;

// title: اسم الجدول أو قائمة الجداول. active: الجدول المفعّل. reload: تحديث قائمة الجداول
const Schedule = ({ schedule: s, active, title, groups, onNew, reload, onDeleted }) => {
  const { data, failed, load } = usePageData(`schedule:${s.id}`, () => axios.get(`${API}/${s.id}`).then((r) => r.data.slots));
  const [keptGroup, setGroup] = useKept('schedule-group', '');
  const group = groups.some((g) => g.id === keptGroup) ? keptGroup : '';
  const [sheet, setSheet] = useState(null); // edit | activate | delete | slot | delete-slot
  const [slot, setSlot] = useState(null);
  const lastSlot = useLast(slot);
  const [added, setAdded] = useState(null); // آخر حصة أُضيفت: التالية تبدأ بيومها ومجموعتها
  const [busy, save] = useSave();
  const hide = () => setSheet(null);
  const openSlot = (x) => { setSlot(x); setSheet('slot'); };
  const changed = async () => { await Promise.all([load(), reload()]); hide(); };

  const activate = () => save(async () => {
    await axios.put(`${API}/${s.id}/activate`);
    toast.success('فُعّل الجدول');
    await changed();
  }, 'لم يُفعَّل الجدول');
  const remove = () => save(async () => {
    await axios.delete(`${API}/${s.id}`);
    toast.success('حُذف الجدول');
    await onDeleted();
  }, 'لم يُحذف الجدول');
  const removeSlot = () => save(async () => {
    await axios.delete(`${API}/slots/${slot.id}`);
    toast.success('حُذفت الحصة');
    await changed();
  }, 'لم تُحذف الحصة');
  const slotSaved = async (form) => {
    if (!slot) setAdded(form);
    if (group && form.group_id && form.group_id !== group) setGroup(''); // وإلا لا تظهر الحصة بعد حفظها
    await changed();
  };

  const days = data ? lessonDaysOf(s, data) : [];
  const today = DAYS[dayIndex(jordanToday())];
  const start = { day: [added?.day, today].find((d) => days.includes(d)) || days[0] || DAYS[0], group_id: group || added?.group_id };

  return (
    <div className="space-y-4" data-testid="schedule-week">
      <div className="flex items-center gap-1">
        <div className="flex-1 min-w-0">{title}</div>
        <span className="-my-3 -me-2 shrink-0"><RowMenu label="خيارات الجدول" testId="schedule-menu" danger={['حذف الجدول', Trash2, () => setSheet('delete')]}
          actions={[['تعديل الجدول وأيام الدوام', Pencil, () => setSheet('edit')], ['جدول جديد', Plus, onNew]]} /></span>
      </div>
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[44, 48, 90, 90]} /> : (
        <>
          <ScheduleInfo schedule={s} slots={data} />
          <OutsideNote slots={outsideSlots(s, data)} testId="schedule-outside" />
          {!s.is_active && (
            <div className="space-y-2">
              <p className={`px-1 text-sm ${AMBER}`}>هذا الجدول غير مفعّل</p>
              <button type="button" onClick={() => setSheet('activate')} data-testid="schedule-activate" className={`${secondary} w-full`}>تفعيل الجدول</button>
            </div>
          )}
          <button type="button" onClick={() => openSlot(null)} data-testid="slot-new" className={`${secondary} w-full`}><Plus className="w-5 h-5 text-brand" />حصة</button>
          <WeekList schedule={s} slots={data.filter((x) => days.includes(x.day))} groups={groups} group={group} onGroup={setGroup} onOpen={openSlot} />

          <ScheduleForm open={sheet === 'edit'} item={s} slots={data} onClose={hide} onSaved={changed} />
          <SlotForm open={sheet === 'slot'} slot={slot} start={start} schedule={s} slots={data} groups={groups} onClose={hide} onSaved={slotSaved} onDelete={() => setSheet('delete-slot')} />
          <ConfirmSheet open={sheet === 'delete-slot'} busy={busy} title={`حذف حصة «${lastSlot?.subject}»؟`} action="حذف" onConfirm={removeSlot} onClose={hide}
            description={`${lastSlot?.day}، من ${lastSlot?.start_time} إلى ${lastSlot?.end_time}. لا يمكن التراجع عن الحذف.`} />
          <ConfirmSheet open={sheet === 'activate'} busy={busy} calm title={`تفعيل «${s.name}»؟`} action="تفعيل" onConfirm={activate} onClose={hide}
            description={`يعتمده المشرفون${active ? ` بدل «${active.name}»` : ''}. ${days.length > 0 ? `أيام الدوام فيه: ${days.join('، ')}.` : 'لا أيام دوام فيه بعد، فيُقبل تسجيل الحضور والتسميع في أي يوم.'}`} />
          <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف «${s.name}»؟`} action="حذف" onConfirm={remove} onClose={hide}
            description={`${data.length > 0 ? `فيه ${slotsText(data.length)}، وتُحذف معه. ` : ''}${s.is_active ? 'وهو الجدول المفعّل: بعد حذفه يُقبل تسجيل الحضور والتسميع في أي يوم حتى تفعّل جدولًا غيره. ' : ''}لا يمكن التراجع عن الحذف.`} />
        </>
      )}
    </div>
  );
};

// الجداول والعطل للمدير. picker(schedule): اسم الجدول، أو قائمة الجداول إن كانت أكثر من واحد
const ScheduleAdminPhone = ({ schedules, groups, schedule, picker, onPick, reload, failed }) => {
  const [tab, setTab] = useKept('schedule-tab', 'week');
  const [adding, setAdding] = useState(false);
  const active = schedules.find((s) => s.is_active);
  return (
    <div className="space-y-4" data-testid="schedule-phone">
      <Segments items={[['week', 'الجدول'], ['holidays', 'العطل']]} value={tab} onChange={setTab} label="الجدول أو العطل" testId="schedule-tab" />
      {failed && <LoadFailed />}
      {tab === 'holidays' && <Holidays canEdit groups={groups} />}
      {tab === 'week' && (schedule
        ? <Schedule key={schedule.id} schedule={schedule} active={active} title={picker} groups={groups} onNew={() => setAdding(true)} reload={reload} onDeleted={async () => { onPick(''); await reload(); }} />
        : <>
          <button type="button" onClick={() => setAdding(true)} data-testid="schedule-new" className={`${secondary} w-full`}><Plus className="w-5 h-5 text-brand" />جدول جديد</button>
          <Empty icon={CalendarDays}>لا جدول بعد. أضف جدولًا، ثم حصصه</Empty>
        </>)}
      <ScheduleForm open={adding} hasActive={!!active} onClose={() => setAdding(false)} onSaved={async (id) => { await reload(); onPick(id); setAdding(false); }} />
    </div>
  );
};

export default ScheduleAdminPhone;
