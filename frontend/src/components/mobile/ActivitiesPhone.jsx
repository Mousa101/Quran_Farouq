import { useEffect, useState } from 'react';
import axios from 'axios';
import { Calendar, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { jordanToday } from '../../lib/day';
import { formatClock, formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { DateField, decimal, digits, FormCard, FormRow, TextArea, TextField, TimeField } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Empty, Loading, studentsText } from './ListParts';
import PhoneSheet, { MainButton, RED, SideButton } from './PhoneSheet';
import { NO_FILTER, PickerBar, PickerList } from './StudentPicker';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);
const EMPTY = { title: '', description: '', date: '', time: '', end_time: '', location: '', required_fee: '', required_points: '' };

const dayOf = (a) => String(a.date).slice(0, 10);
const when = (a) => `${formatDate(a.date, { withWeekday: true })}${a.time ? `، ${formatClock(a.time)}` : ''}${a.end_time ? ` إلى ${formatClock(a.end_time)}` : ''}`;
const needs = (a) => [a.required_fee > 0 && `رسوم ${a.required_fee}`, a.required_points > 0 && `${a.required_points} نقطة`].filter(Boolean).join(' أو ');

const NewSheet = ({ open, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [busy, save] = useSave();
  const set = (patch) => setForm({ ...form, ...patch });
  const missing = [!form.title.trim() && 'العنوان', !form.date && 'التاريخ', !form.time && 'الوقت'].filter(Boolean);
  const wrong = form.time && form.end_time && form.end_time < form.time;

  const submit = () => save(async () => {
    await axios.post(`${API}/activities`, {
      ...form, title: form.title.trim(), description: form.description.trim(), location: form.location.trim() || null, end_time: form.end_time || null,
      required_fee: form.required_fee === '' ? null : Number(form.required_fee), required_points: form.required_points === '' ? null : Number(form.required_points),
    });
    toast.success('أُضيف النشاط، ووصل إشعاره للمشرفين والطلاب');
    setForm(EMPTY);
    await onSaved();
  }, 'لم يُضف النشاط');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="نشاط جديد" subtitle="يصل إشعاره للمشرفين والطلاب" testId="activity-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={missing.length > 0 || wrong} data-testid="activity-save">{missing.length ? `ينقص: ${missing.join('، ')}` : wrong ? 'وقت النهاية قبل البداية' : 'إضافة النشاط'}</MainButton>}>
      <TextField label="العنوان" value={form.title} onChange={(e) => set({ title: e.target.value })} className="font-bold" data-testid="activity-title" />
      <FormCard>
        <FormRow label="التاريخ"><DateField id="activity-date" label="التاريخ" value={form.date} onChange={(date) => set({ date })} /></FormRow>
        <FormRow label="من الساعة"><TimeField id="activity-time" label="من الساعة" value={form.time} onChange={(time) => set({ time })} /></FormRow>
        <FormRow label="إلى الساعة" hint="اختياري"><TimeField id="activity-end" label="إلى الساعة" value={form.end_time} onChange={(end_time) => set({ end_time })} /></FormRow>
      </FormCard>
      <TextField label="المكان (اختياري)" value={form.location} onChange={(e) => set({ location: e.target.value })} data-testid="activity-place" />
      <TextArea label="التفاصيل (اختياري)" value={form.description} onChange={(e) => set({ description: e.target.value })} data-testid="activity-details" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="الرسوم (اختياري)" inputMode="decimal" value={form.required_fee} onChange={(e) => set({ required_fee: decimal(e.target.value) })} data-testid="activity-fee" />
        <TextField label="أو نقاط (اختياري)" inputMode="numeric" value={form.required_points} onChange={(e) => set({ required_points: digits(e.target.value, 99999) })} data-testid="activity-points" />
      </div>
    </PhoneSheet>
  );
};

// من شارك في النشاط: المدير من كل الطلاب، والمشرف من طلابه
const PeopleSheet = ({ open, activity, people, onClose, onSaved }) => {
  const [filter, setFilter] = useState(NO_FILTER);
  const [picked, setPicked] = useState([]);
  const [busy, save] = useSave();
  const id = activity.id;
  useEffect(() => { if (open) { setFilter(NO_FILTER); setPicked(activity.participants); } }, [open, id]);

  const add = picked.filter((i) => !activity.participants.includes(i));
  const remove = activity.participants.filter((i) => !picked.includes(i));
  const picker = { pool: people.students, groups: people.groups, filter, onFilter: setFilter, picked, onPicked: setPicked, testId: 'activity' };
  const submit = () => save(async () => {
    await axios.put(`${API}/activities/${id}/participants`, { add, remove });
    toast.success('حُفظ المشاركون');
    await onSaved();
  }, 'لم يُحفظ المشاركون');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title="المشاركون" subtitle={activity.title} testId="activity-people" header={<PickerBar {...picker} />}
      footer={<MainButton onClick={submit} busy={busy} disabled={!add.length && !remove.length} data-testid="people-save">حفظ ({studentsText(picked.length)})</MainButton>}>
      <PickerList {...picker} />
    </PhoneSheet>
  );
};

const Row = ({ activity: a, isStudent, onOpen }) => (
  <li>
    <button type="button" onClick={onOpen} data-testid="activity-row" className="w-full px-4 py-3 text-right active:bg-muted">
      <b className="block text-foreground break-words">{a.title}</b>
      <span className="block text-sm leading-6 text-brand">{when(a)}</span>
      {a.location && <span className="block text-sm leading-6 text-muted-foreground break-words">{a.location}</span>}
      {isStudent ? a.joined && <span className="block text-sm font-bold text-foreground" data-testid="activity-joined">أنت من المشاركين</span>
        : <span className="block text-sm text-muted-foreground">{a.participants_count ? `المشاركون: ${studentsText(a.participants_count)}` : 'لم يُحدَّد المشاركون'}</span>}
    </button>
  </li>
);

// الأنشطة في الجوال: القادمة ثم السابقة. الضغط على نشاط يعرض تفاصيله، ومنه يحدّد المدير والمشرف من شارك
const ActivitiesPhone = () => {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const isStudent = user.role === 'student';
  const [openId, show, close] = useOpenItem('activity');
  const [sheet, setSheet] = useState(''); // new، people، delete
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:activities`, () => get('/activities'));
  const { data: people } = usePageData(`${user.id}:activity-people`, async () => {
    if (isStudent) return { groups: [], students: [] };
    const groups = await get('/groups');
    const students = isAdmin ? await get('/users', { role: 'student' })
      : (await Promise.all(groups.map((g) => get(`/groups/${g.id}/students`).then((list) => list.map((s) => ({ ...s, group_id: g.id })))))).flat();
    return { groups, students };
  });
  const opened = data?.find((a) => a.id === openId);
  const last = useLast(opened);
  const names = (last?.participants || []).map((id) => people?.students.find((s) => s.id === id)?.name).filter(Boolean);
  const others = last ? (last.participants_count || 0) - (last.participants?.length || 0) : 0; // مشاركون من مجموعات مشرف آخر

  const remove = () => save(async () => {
    await axios.delete(`${API}/activities/${last.id}`);
    toast.success('حُذف النشاط');
    setSheet('');
    close();
    await load();
  }, 'لم يُحذف النشاط');

  const today = jordanToday();
  const byDate = (dir) => (a, b) => dir * dayOf(a).localeCompare(dayOf(b));
  const coming = (data || []).filter((a) => dayOf(a) >= today).sort(byDate(1));
  const past = (data || []).filter((a) => dayOf(a) < today).sort(byDate(-1));
  const list = (items, testId) => <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid={testId}>{items.map((a) => <Row key={a.id} activity={a} isStudent={isStudent} onOpen={() => show(a.id)} />)}</ul>;

  return (
    <div className="space-y-4" data-testid="activities-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading rows={[48, 96, 96]} testId="activities-loading" />) : (
        <>
          {isAdmin && <button type="button" onClick={() => setSheet('new')} data-testid="activity-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />نشاط جديد</button>}
          {data.length === 0 && <Empty icon={Calendar}>لا توجد أنشطة بعد</Empty>}
          {coming.length > 0 && <Section title="القادمة">{list(coming, 'activities-coming')}</Section>}
          {past.length > 0 && <Section title="السابقة">{list(past, 'activities-past')}</Section>}
        </>
      )}

      {isAdmin && <NewSheet open={sheet === 'new'} onClose={() => setSheet('')} onSaved={async () => { await load(); setSheet(''); }} />}
      {last && (
        <PhoneSheet open={!!opened} onClose={close} title={last.title} subtitle={when(last)} testId="activity-sheet"
          footer={!isStudent && (
            <>
              <MainButton onClick={() => setSheet('people')} disabled={!people} data-testid="activity-pick"><Users className="w-5 h-5" />{last.participants.length ? 'تعديل المشاركين' : 'تحديد المشاركين'}</MainButton>
              {isAdmin && <SideButton onClick={() => setSheet('delete')} aria-label="حذف النشاط" className={RED} data-testid="activity-delete"><Trash2 className="w-5 h-5" /></SideButton>}
            </>
          )}>
          {last.location && <p className="px-1 text-foreground break-words">المكان: {last.location}</p>}
          {last.description && <p className="px-1 leading-7 text-foreground whitespace-pre-line break-words">{last.description}</p>}
          {needs(last) && <p className="px-1 text-foreground">المطلوب للمشاركة: {needs(last)}</p>}
          {isStudent ? last.joined && <p className="px-1 font-bold text-brand">أنت من المشاركين</p> : (
            <div className="px-1" data-testid="activity-names">
              <p className="text-sm text-muted-foreground">المشاركون</p>
              <p className="leading-7 text-foreground break-words">{names.join('، ') || 'لم يُحدَّد أحد بعد'}</p>
              {others > 0 && <p className="text-sm text-muted-foreground">ومن مجموعات أخرى: {studentsText(others)}</p>}
            </div>
          )}
        </PhoneSheet>
      )}
      {last && !isStudent && people && <PeopleSheet open={!!opened && sheet === 'people'} activity={last} people={people} onClose={() => setSheet('')} onSaved={async () => { await load(); setSheet(''); }} />}
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title="حذف النشاط؟" action="حذف" onConfirm={remove} onClose={() => setSheet('')} description="يُحذف النشاط ومعه أسماء المشاركين، ولا يظهر في التقارير." />
    </div>
  );
};

export default ActivitiesPhone;
