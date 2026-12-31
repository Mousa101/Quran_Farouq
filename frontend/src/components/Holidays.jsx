import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { useSave } from '../hooks/usePhonePage';
import { countAr } from '../lib/arabicCount';
import { jordanToday } from '../lib/day';
import { formatDate } from '../lib/utils';
import { DateField, FormCard, FormRow, TextField } from './mobile/FormParts';
import { card, Section } from './mobile/HomeParts';
import { Pick, secondary } from './mobile/ListParts';
import { MainButton, SideButton } from './mobile/PhoneSheet';
import { LogList } from './mobile/StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api/schedule/holidays`;
const BLANK = { date_from: '', date_to: '', name: '', group_id: '' };
const days = (h) => (h.date_from === h.date_to ? formatDate(h.date_from, { withWeekday: true }) : `من ${formatDate(h.date_from, { withWeekday: true })} إلى ${formatDate(h.date_to, { withWeekday: true })}`);
const studentsText = (n) => countAr(n, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);

// أيام العطل (الموقع والتطبيق). canEdit: المدير يضيف ويحذف في أي وقت. غيره يرى القادم فقط
const Holidays = ({ canEdit = false, groups = [] }) => {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null); // null: النموذج مغلق
  const [asking, setAsking] = useState(0); // طلاب سُجّل لهم في هذه الأيام، بانتظار موافقة المدير
  const [removing, setRemoving] = useState('');
  const [busy, save] = useSave();
  const load = () => axios.get(API).then((r) => setList(r.data));
  useEffect(() => { load().catch(() => {}); }, []);

  const set = (key) => (value) => { setForm((f) => ({ ...f, [key]: value })); setAsking(0); };
  const close = () => { setForm(null); setAsking(0); };
  const add = () => save(async () => {
    const { data } = await axios.post(API, { ...form, date_to: form.date_to || null, group_id: form.group_id || null, confirm: asking > 0 });
    if (data.needs_confirm) { setAsking(data.students); return; }
    toast.success(data.message);
    close();
    await load();
  }, 'لم تُضف العطلة');
  const remove = (id) => save(async () => {
    const { data } = await axios.delete(`${API}/${id}`);
    toast.success(data.message);
    setRemoving('');
    await load();
  }, 'لم تُحذف العطلة');

  if (!list) return null;
  const today = jordanToday();
  const next = list.filter((h) => h.date_to >= today).reverse(); // الأقرب أولًا
  const shown = canEdit ? [...next, ...list.filter((h) => h.date_to < today)] : next;
  if (!canEdit && shown.length === 0) return null;

  const row = (h) => (
    <li key={h.id} className="px-4 py-2.5" data-testid="holiday">
      <div className="min-h-[44px] flex items-center gap-3">
        <span className="flex-1 min-w-0">
          <b className="block text-foreground break-words">{h.text}{h.date_from <= today && today <= h.date_to && <span className="text-sm font-medium text-brand"> (اليوم)</span>}</b>
          <span className="block text-sm leading-6 text-muted-foreground">{days(h)}{h.group_id && ` · ${h.group_name || 'مجموعة محذوفة'}`}</span>
        </span>
        {canEdit && removing !== h.id && <button type="button" onClick={() => setRemoving(h.id)} aria-label={`حذف ${h.text}`} data-testid="holiday-delete" className="w-11 h-11 -me-2 shrink-0 rounded-xl flex items-center justify-center text-muted-foreground active:bg-muted"><Trash2 className="w-5 h-5" /></button>}
      </div>
      {removing === h.id && (
        <div className="py-2 space-y-3" data-testid="holiday-delete-ask">
          <p className="text-sm leading-6 text-foreground">تُحذف العطلة؟ ما كان مسجّلًا في أيامها يعود إلى الحساب.</p>
          <div className="flex gap-2"><MainButton busy={busy} onClick={() => remove(h.id)} data-testid="holiday-delete-yes">حذف العطلة</MainButton><SideButton disabled={busy} onClick={() => setRemoving('')}>إلغاء</SideButton></div>
        </div>
      )}
    </li>
  );

  return (
    <div data-testid="holidays">
      <Section title="أيام العطل">
        {canEdit && !form && <button type="button" onClick={() => setForm({ ...BLANK, date_from: today })} data-testid="holiday-new" className={`${secondary} w-full mb-2`}><Plus className="w-5 h-5" />يوم عطلة</button>}
        {form && (
          <div className="mb-3 max-w-xl space-y-3" data-testid="holiday-form">
            <FormCard>
              <FormRow label="يوم العطلة" htmlFor="holiday-from"><DateField id="holiday-from" label="يوم العطلة" value={form.date_from} onChange={set('date_from')} /></FormRow>
              <FormRow label="إلى يوم" hint="لأكثر من يوم فقط" htmlFor="holiday-to"><DateField id="holiday-to" label="آخر يوم في العطلة" value={form.date_to} onChange={set('date_to')} /></FormRow>
              <FormRow label="لمن"><Pick value={form.group_id} onChange={set('group_id')} label="لمن العطلة" testId="holiday-group" className="flex-1 max-w-[220px]" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name])]} /></FormRow>
            </FormCard>
            <TextField label="المناسبة (اختياري)" value={form.name} onChange={(e) => set('name')(e.target.value)} maxLength={80} data-testid="holiday-name" />
            {asking > 0 && <p className={`${card} p-3 text-sm leading-6 text-foreground`} role="alert" data-testid="holiday-ask">سُجّل حضور أو تسميع لـ{studentsText(asking)} في هذه الأيام. إن جعلتها عطلة يخرج الحضور والغياب و«لم يسمّع» ونقاط الحضور من الحساب، ويبقى لكل طالب ما سمّعه. حذف العطلة يعيد كل شيء.</p>}
            <div className="flex gap-2"><MainButton busy={busy} disabled={!form.date_from} onClick={add} data-testid="holiday-save">{asking > 0 ? 'نعم، اجعلها عطلة' : 'إضافة العطلة'}</MainButton><SideButton disabled={busy} onClick={close} data-testid="holiday-cancel">إلغاء</SideButton></div>
          </div>
        )}
        {shown.length > 0 ? <LogList items={shown} render={row} moreText="كل العطل" lessText="الأقرب فقط" testId="holiday-list" />
          : !form && <p className={`${card} px-4 py-3 text-sm leading-6 text-muted-foreground`}>لا عطل بعد. يوم العطلة لا يُسجَّل فيه حضور ولا تسميع، ولا يُحسب على الطلاب.</p>}
      </Section>
    </div>
  );
};

export default Holidays;
