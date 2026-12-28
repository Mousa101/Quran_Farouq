import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { CalendarDays, ChevronDown, ChevronLeft, Pencil, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import { MEETING_STATUS, MEETING_TYPE, TASK_STATUS } from '../../lib/tasks';
import { formatClock, formatDate } from '../../lib/utils';
import { RichText } from '../RichText';
import ConfirmSheet from './ConfirmSheet';
import { SwitchRow } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Empty, Loading, secondary } from './ListParts';
import { ItemForm, MeetingForm, MeetingText, saveMeeting } from './MeetingForms';
import { AMBER, RED } from './PhoneSheet';
import RowMenu from './RowMenu';
import { categoryDot } from './TaskParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const ITEMS = ['بند واحد', 'بندان', 'بنود', 'بندًا'];
const TASKS = ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'];

const whenText = (m) => [m.date ? formatDate(m.date, { withWeekday: true }) : 'بلا تاريخ', formatClock(m.time)].filter(Boolean).join(' · ');
const isUpcoming = (m) => m.status === 'scheduled' && (!m.date || m.date >= jordanToday());
const progress = (done, total) => {
  if (done === total) return 'أُنجزت مهامه';
  return done ? `أُنجزت ${done} من ${total} مهام` : `${countAr(total, TASKS)} لم تُنجز`;
};

const MeetingRow = ({ meeting: m, onOpen }) => {
  const content = [m.items_total > 0 && countAr(m.items_total, ITEMS), m.tasks_total > 0 && progress(m.tasks_done, m.tasks_total)].filter(Boolean);
  const upcoming = isUpcoming(m);
  return (
    <li>
      <button type="button" onClick={() => onOpen(m.id)} data-testid="meeting-row" className="w-full min-h-[76px] px-4 py-3 flex items-center gap-3 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <b className="block leading-6 text-foreground break-words">{m.title}</b>
          <span className="block text-sm text-muted-foreground">{whenText(m)}</span>
          <span className="block text-xs leading-5 text-muted-foreground">{[MEETING_TYPE[m.type], ...content].join(' · ')}</span>
          {m.status === 'cancelled' && <span className={`block text-xs leading-5 font-bold ${RED}`}>{MEETING_STATUS.cancelled.label}</span>}
          {m.status === 'scheduled' && !upcoming && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>فات موعده ولم تُحدَّد حالته</span>}
        </span>
        <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
      </button>
    </li>
  );
};

// جدول الأعمال أو المحضر: نصه كاملًا والقلم لتعديله، أو زر لكتابته
const TextCard = ({ title, text, onEdit, testId }) => (text ? (
  <section className={`${card} pr-4 pl-1 pt-1 pb-4`} data-testid={testId}>
    <div className="flex items-center justify-between">
      <h2 className="font-bold text-foreground">{title}</h2>
      <button type="button" onClick={onEdit} aria-label={`تعديل ${title}`} data-testid={`${testId}-edit`} className="w-12 h-12 rounded-xl flex items-center justify-center text-muted-foreground active:bg-muted"><Pencil className="w-5 h-5" /></button>
    </div>
    <RichText text={text} className="pl-3 text-foreground break-words" />
  </section>
) : (
  <button type="button" onClick={onEdit} data-testid={`${testId}-edit`} className={`${secondary} w-full`}><Plus className="w-5 h-5" />{`كتابة ${title}`}</button>
));

const taskState = (t) => {
  if (t.batch) return [`أنجزها ${t.batch.done} من ${t.batch.count}`, t.batch.done === t.batch.count ? 'text-brand' : 'text-foreground'];
  if (t.is_overdue) return ['متأخرة', RED];
  return [TASK_STATUS[t.status].label, t.status === 'done' ? 'text-brand' : t.status === 'in_progress' ? AMBER : 'text-foreground'];
};
const whoText = (t) => {
  if (!t.batch) return t.assignee_name || 'الإدارة';
  return t.batch.names.length > 2 ? countAr(t.batch.names.length, ['مشرف', 'مشرفان', 'مشرفين', 'مشرفًا']) : t.batch.names.join('، ');
};

// بند المحضر. بعد ترحيله يُقرأ المسؤول والموعد والحالة من المهمة، والضغط عليها يفتحها
const ItemRow = ({ item, n, busy, onTransfer, onEdit, onDelete }) => {
  const now = item.task || item;
  const [state, tone] = item.task ? taskState(item.task) : [];
  return (
    <li className="pr-4 pt-3 pb-3 flex items-start" data-testid="meeting-item">
      <div className="flex-1 min-w-0">
        <p className="font-bold leading-6 text-foreground break-words">{n}. {item.text}</p>
        <p className="text-xs leading-5 text-muted-foreground">
          {whoText(now)}{now.due_date && ` · ${formatDate(now.due_date)}`}
          {item.category_name && <> · <span className={`inline-block w-2 h-2 rounded-full ml-1 ${categoryDot(item.category_color)}`} />{item.category_name}</>}
          {item.priority === 'high' && <> · <span className={RED}>أولوية عالية</span></>}
          {item.priority === 'low' && ' · أولوية منخفضة'}
        </p>
        {item.details && <RichText text={item.details} className="mt-1 text-muted-foreground break-words" />}
        {item.task ? (
          <Link to={`/tasks?open=${item.task.id}`} data-testid="item-task" className="mt-1 min-h-[44px] inline-flex items-center gap-1 text-sm active:opacity-60">
            <span className="text-muted-foreground">في المهام:</span><b className={tone}>{state}</b><ChevronLeft className="w-4 h-4 text-muted-foreground" />
          </Link>
        ) : (
          <button type="button" onClick={() => onTransfer(item)} disabled={busy} data-testid="item-transfer" className="mt-2 h-11 px-4 rounded-xl border border-border text-sm font-bold text-foreground inline-flex items-center gap-2 active:bg-muted disabled:opacity-40"><Send className="w-4 h-4" />ترحيل إلى المهام</button>
        )}
      </div>
      <RowMenu label={`خيارات البند ${n}`} testId="item-menu" actions={[['تعديل البند', Pencil, () => onEdit(item)]]} danger={['حذف البند', Trash2, () => onDelete(item)]} />
    </li>
  );
};

// ما بقي من مهام الاجتماعات السابقة، لمراجعته في هذا الاجتماع
const CarriedOver = ({ tasks }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className={`${card} overflow-hidden`} data-testid="meeting-carried">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="meeting-carried-open" className="w-full min-h-[60px] px-4 py-2 flex items-center justify-between gap-3 text-right active:bg-muted">
        <span>
          <b className="block text-foreground">من اجتماعات سابقة</b>
          <span className={`block text-sm ${AMBER}`}>{countAr(tasks.length, TASKS)} لم تُنجز</span>
        </span>
        <ChevronDown className={`w-5 h-5 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="border-t border-border divide-y divide-border">
          {tasks.map((t) => {
            const [state, tone] = t.is_overdue ? ['متأخرة', RED] : taskState({ ...t, batch: null });
            return (
              <li key={t.id}>
                <Link to={`/tasks?open=${t.id}`} data-testid="carried-task" className="min-h-[64px] px-4 py-2.5 flex items-center gap-3 active:bg-muted">
                  <span className="flex-1 min-w-0">
                    <b className="block leading-6 text-foreground break-words">{t.title}</b>
                    <span className="block text-xs leading-5 text-muted-foreground">{t.assignee_name || 'الإدارة'}{t.due_date && ` · ${formatDate(t.due_date)}`} · <span className={tone}>{state}</span></span>
                    <span className="block text-xs leading-5 text-muted-foreground">{t.meeting_title}</span>
                  </span>
                  <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

const Meeting = ({ id, sheikhs, categories, onDeleted }) => {
  const { user } = useAuth();
  // 404: اجتماع محذوف وصلنا إليه من رابط قديم
  const { data: m, failed, load } = usePageData(`${user.id}:meeting:${id}`, () => get(`/meetings/${id}`).catch((e) => { if (e.response?.status === 404) return { missing: true }; throw e; }));
  const [busy, save] = useSave();
  const [sheet, setSheet] = useState(null); // form | agenda | minutes | item | all | delete | delete-item
  const [picked, setPicked] = useState(null);
  const [withTasks, setWithTasks] = useState(false);
  const field = useLast(['agenda', 'minutes'].includes(sheet) ? sheet : null) || 'minutes';

  if (!m) return failed ? <LoadFailed /> : <Loading rows={[110, 48, 48, 120]} testId="meeting-loading" />;
  if (m.missing) return <Empty icon={CalendarDays}><p data-testid="meeting-missing">هذا الاجتماع محذوف</p><Link to="/meetings" replace className="mt-3 inline-flex h-11 items-center font-bold text-brand">كل الاجتماعات</Link></Empty>;

  const waiting = m.items.filter((i) => !i.task).length;
  const people = [...m.attendees.map((a) => a.name), m.other_attendees].filter(Boolean).join('، ');
  const close = () => setSheet(null);
  const openItem = (name, item) => { setPicked(item); setSheet(name); };

  const setStatus = (status) => save(async () => { await saveMeeting(m, { status }); await load(); }, 'لم تُحفظ حالة الاجتماع');
  const transfer = (item) => save(async () => {
    await axios.post(`${API}/meeting-items/${item.id}/transfer`);
    toast.success('رُحّل البند إلى المهام');
    await load();
  }, 'لم يُرحَّل البند');
  const transferAll = () => save(async () => {
    const { data } = await axios.post(`${API}/meetings/${id}/transfer-all`);
    toast.success(`رُحّل ${countAr(data.transferred, ['بند واحد', 'بندان', 'بنود', 'بندًا'])} إلى المهام`);
    close();
    await load();
  }, 'لم تُرحَّل البنود');
  const removeItem = () => save(async () => {
    await axios.delete(`${API}/meeting-items/${picked.id}`);
    toast.success('حُذف البند');
    close();
    await load();
  }, 'لم يُحذف البند');
  const remove = () => save(async () => {
    await axios.delete(`${API}/meetings/${id}`, { params: { delete_tasks: withTasks } });
    toast.success('حُذف الاجتماع');
    close();
    onDeleted();
  }, 'لم يُحذف الاجتماع');

  return (
    <div className="space-y-4" data-testid="meeting-page">
      {failed && <LoadFailed />}
      <section className={`${card} pr-4 flex items-start`}>
        <div className="flex-1 min-w-0 py-4">
          <h2 className="text-lg font-bold leading-7 text-foreground break-words" data-testid="meeting-name">{m.title}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{whenText(m)}</p>
          <p className="text-sm leading-6 text-muted-foreground">{MEETING_TYPE[m.type]} · <span data-testid="meeting-state" className={{ held: 'text-brand', cancelled: RED }[m.status] || ''}>{MEETING_STATUS[m.status]?.label}</span></p>
          {people && <p className="mt-2 text-sm leading-6 text-foreground break-words" data-testid="meeting-attendees"><span className="text-muted-foreground">الحضور: </span>{people}</p>}
        </div>
        <RowMenu label="خيارات الاجتماع" testId="meeting-menu" actions={[['تعديل الاجتماع', Pencil, () => setSheet('form')]]} danger={['حذف الاجتماع', Trash2, () => { setWithTasks(false); setSheet('delete'); }]} />
      </section>

      {m.status === 'scheduled' && m.date && m.date <= jordanToday() && (
        <div className="px-1 flex items-center justify-between gap-2" data-testid="meeting-ask">
          <p className="font-bold text-foreground">هل انعقد الاجتماع؟</p>
          <span className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => setStatus('held')} data-testid="meeting-held" className={`${secondary} px-4`}>نعم</button>
            <button type="button" disabled={busy} onClick={() => setStatus('cancelled')} data-testid="meeting-cancelled" className={`${secondary} px-4`}>أُلغي</button>
          </span>
        </div>
      )}

      {m.carried_over.length > 0 && <CarriedOver tasks={m.carried_over} />}
      <TextCard title="جدول الأعمال" text={m.agenda} onEdit={() => setSheet('agenda')} testId="meeting-agenda" />
      <TextCard title="المحضر" text={m.minutes} onEdit={() => setSheet('minutes')} testId="meeting-minutes" />

      <Section title="البنود والقرارات" action={waiting > 1 && <button type="button" onClick={() => setSheet('all')} data-testid="transfer-all" className="h-11 px-1 text-sm font-bold text-brand">{`ترحيل الكل (${waiting})`}</button>}>
        <div className="space-y-2">
          {m.items.length > 0 && (
            <ul className={`${card} divide-y divide-border`}>
              {m.items.map((item, i) => <ItemRow key={item.id} item={item} n={i + 1} busy={busy} onTransfer={transfer} onEdit={(it) => openItem('item', it)} onDelete={(it) => openItem('delete-item', it)} />)}
            </ul>
          )}
          <button type="button" onClick={() => openItem('item', null)} data-testid="item-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />إضافة بند أو قرار</button>
        </div>
      </Section>

      <MeetingForm open={sheet === 'form'} meeting={m} sheikhs={sheikhs} onClose={close} onSaved={async () => { await load(); close(); }} />
      <MeetingText open={sheet === 'agenda' || sheet === 'minutes'} meeting={m} field={field} title={field === 'agenda' ? 'جدول الأعمال' : 'المحضر'} onClose={close} onSaved={async () => { await load(); close(); }} />
      <ItemForm open={sheet === 'item'} meetingId={id} item={picked} sheikhs={sheikhs} categories={categories} onClose={close} onSaved={async (more) => { await load(); if (!more) close(); }} />
      <ConfirmSheet open={sheet === 'all'} busy={busy} calm title={`ترحيل ${countAr(waiting, ['بند واحد', 'بندين', 'بنود', 'بندًا'])} إلى المهام؟`} action="ترحيل" onConfirm={transferAll} onClose={close}
        description="تبقى في المحضر، وتُتابَع من صفحة المهام. ويصل إشعار لكل مشرف مسؤول عن بند منها." />
      <ConfirmSheet open={sheet === 'delete-item'} busy={busy} title={`حذف البند «${picked?.text || ''}»؟`} action="حذف البند" onConfirm={removeItem} onClose={close}
        description={picked?.task ? 'يُحذف من المحضر فقط، ومهمته تبقى في صفحة المهام.' : 'لا يمكن استرجاعه بعد الحذف.'} />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف اجتماع «${m.title}»؟`} action="حذف الاجتماع" onConfirm={remove} onClose={close}
        description="يُحذف معه المحضر وبنوده، ولا يمكن استرجاعها.">
        {m.tasks.length > 0 && (
          <div className="mt-4 rounded-2xl border border-border">
            <SwitchRow id="delete-tasks" label="حذف مهامه أيضًا" hint={withTasks ? `تُحذف ${countAr(m.tasks.length, TASKS)}` : `تبقى ${countAr(m.tasks.length, TASKS)} في صفحة المهام`} checked={withTasks} onChange={setWithTasks} />
          </div>
        )}
      </ConfirmSheet>
    </div>
  );
};

const List = ({ title, meetings, onOpen, testId }) => meetings.length > 0 && (
  <Section title={title}>
    <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid={testId}>
      {meetings.map((m) => <MeetingRow key={m.id} meeting={m} onOpen={onOpen} />)}
    </ul>
  </Section>
);

// محاضر الاجتماعات في الجوال (المدير الرئيسي): القادمة أولًا، والضغط على اجتماع يفتح محضره وبنوده
const MeetingsPhone = () => {
  const { user } = useAuth();
  const [openId, open, close] = useOpenItem('open');
  const [adding, setAdding] = useState(false);
  const { data: meetings, failed, load } = usePageData(`${user.id}:meetings`, () => get('/meetings'));
  const { data: lists = {} } = usePageData(`${user.id}:meeting-lists`, async () => {
    const [sheikhs, categories] = await Promise.all([get('/sheikhs'), get('/task-categories')]);
    return { sheikhs, categories };
  });
  const { sheikhs = [], categories = [] } = lists;

  if (openId) return <div data-testid="meetings-phone"><Meeting key={openId} id={openId} sheikhs={sheikhs} categories={categories} onDeleted={() => { close(); load(); }} /></div>;

  const day = (m) => `${m.date || '9999'} ${m.time || ''}`;
  const upcoming = (meetings || []).filter(isUpcoming).sort((a, b) => day(a).localeCompare(day(b)));
  return (
    <div className="space-y-4" data-testid="meetings-phone">
      {failed && <LoadFailed />}
      {!meetings ? (!failed && <Loading rows={[48, 76, 76]} testId="meetings-loading" />) : (
        <>
          <button type="button" onClick={() => setAdding(true)} data-testid="meeting-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />اجتماع جديد</button>
          {meetings.length === 0 && <Empty icon={CalendarDays}>لا توجد اجتماعات بعد</Empty>}
          <List title="القادمة" meetings={upcoming} onOpen={open} testId="meetings-next" />
          <List title="السابقة" meetings={meetings.filter((m) => !isUpcoming(m))} onOpen={open} testId="meetings-past" />
        </>
      )}
      <MeetingForm open={adding} sheikhs={sheikhs} onClose={() => setAdding(false)} onSaved={async (id) => { setAdding(false); open(id); load(); }} />
    </div>
  );
};

export default MeetingsPhone;
