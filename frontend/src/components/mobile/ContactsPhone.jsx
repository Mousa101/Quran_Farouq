import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Phone, PhoneCall, Plus, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { convoQuery } from '../../lib/chat';
import { localPhone } from '../../lib/constants';
import { jordanToday } from '../../lib/day';
import { isNativeApp } from '../../lib/nativeApp';
import { can } from '../../lib/permissions';
import { formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { CallRows, MessageRow, optionBox } from './ContactRows';
import { DateField, FormCard, FormRow, TextArea } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, Segments, Tiles } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const METHODS = ['اتصال', 'واتساب', 'رسالة', 'زيارة', 'لقاء في المركز', 'أخرى'];
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data || []);

// أرقام الطالب المكتوبة: [[صاحبه، الرقم]]. الرقم المشترك (هاتف الأب مكتوب للطالب أيضًا) مرة واحدة
const numbersOf = (r) => {
  const byNumber = new Map();
  const parents = r.father_phone || r.mother_phone;
  [['الأب', r.father_phone], ['الأم', r.mother_phone], ['ولي الأمر', !parents && r.parent_phone], ['الطالب', r.student_phone]].forEach(([who, phone]) => {
    const number = localPhone(phone || '');
    if (number) byNumber.set(number, [...(byNumber.get(number) || []), who]);
  });
  return [...byNumber].map(([number, who]) => [who.join(' و'), number]);
};

const status = (r) => {
  const c = r.last_contact;
  if (!c) return ['لم يتم التواصل بعد', 'text-muted-foreground'];
  const when = `${formatDate(c.contact_date)}${c.method ? ` · ${c.method}` : ''}`;
  return c.contacted ? [`آخر تواصل ${when}`, 'text-brand'] : [`لم يُرَد عليك ${when}`, AMBER];
};

// تسجيل تواصل جديد
const ContactForm = ({ open, row, onClose, onSaved }) => {
  const [form, setForm] = useState({});
  const [busy, save] = useSave();
  useEffect(() => { if (open) setForm({ contacted: true, contact_date: jordanToday(), method: METHODS[0], notes: '' }); }, [open]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const submit = () => save(async () => {
    await axios.post(`${API}/parent-contacts`, { ...form, contact_date: form.contact_date || jordanToday(), student_id: row.student_id });
    toast.success('سُجّل التواصل');
    await onSaved();
  }, 'لم يُحفظ التواصل');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="تسجيل تواصل" subtitle={`مع أهل ${row?.student_name}`} testId="contact-form"
      footer={<MainButton onClick={submit} busy={busy} data-testid="contact-save">حفظ</MainButton>}>
      <Segments items={[['yes', 'تم التواصل'], ['no', 'لم يُرَد']]} value={form.contacted ? 'yes' : 'no'} onChange={(v) => set({ contacted: v === 'yes' })} label="هل تم التواصل؟" testId="contact-done" />
      <FormCard>
        <FormRow label="التاريخ" htmlFor="contact-date"><DateField id="contact-date" label="تاريخ التواصل" value={form.contact_date || ''} onChange={(contact_date) => set({ contact_date })} /></FormRow>
        <FormRow label="الطريقة"><Pick value={form.method || ''} onChange={(method) => set({ method })} label="طريقة التواصل" testId="contact-method" className="w-[150px]" options={METHODS.map((m) => [m, m])} /></FormRow>
      </FormCard>
      <TextArea label="الملاحظات" rows={4} value={form.notes || ''} onChange={(e) => set({ notes: e.target.value })} placeholder="ما الذي تم الحديث عنه..." data-testid="contact-notes" />
    </PhoneSheet>
  );
};

// الطالب: رسالة في التطبيق أو اتصال بمن له رقم، وسجل ما سبق
const ContactSheet = ({ row, open, onClose, onChanged }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: history, failed, load } = usePageData(`${user.id}:contacts:${row.student_id}`, () => get('/parent-contacts', { student_id: row.student_id }));
  const [writing, setWriting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, save] = useSave();
  const refresh = () => Promise.all([load(), onChanged()]);
  // المشرف في محادثته مع الطالب، والإدارة في محادثتها الخاصة معه
  const openChat = () => navigate(`/chat?${convoQuery({ type: user.role === 'admin' ? 'student_admin' : 'student_room', student_id: row.student_id })}`, { state: { name: row.student_name } });
  const remove = () => save(async () => {
    await axios.delete(`${API}/parent-contacts/${removing.id}`);
    toast.success('حُذف التسجيل');
    setRemoving(null);
    await refresh();
  }, 'لم يُحذف التسجيل');
  return (
    <PhoneSheet open={open} onClose={onClose} title={row.student_name} subtitle={row.group_name} testId="contact-sheet"
      footer={(
        <>
          <MainButton onClick={() => setWriting(true)} data-testid="contact-add"><Plus className="w-5 h-5" />تسجيل تواصل</MainButton>
          <SideButton onClick={() => navigate(`/student/${row.student_id}`)} data-testid="contact-student"><User className="w-5 h-5" />صفحته</SideButton>
        </>
      )}>
      <div className={optionBox} data-testid="contact-options">
        {can(user, 'chat') && <MessageRow onClick={openChat} hint="لحساب الطالب" />}
        <CallRows numbers={numbersOf(row)} whatsapp={isNativeApp()} />
      </div>
      {failed && !history && <LoadFailed />}
      {!history ? !failed && <Loading rows={[72, 72]} /> : history.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">لم يُسجّل أي تواصل بعد</p> : (
        <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border" data-testid="contact-history">
          {history.map((h) => (
            <li key={h.id} className="px-4 py-3 flex items-start gap-2" data-testid="contact-entry">
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-bold ${h.contacted ? 'text-brand' : AMBER}`}>{h.contacted ? 'تم التواصل' : 'لم يُرَد'} · {formatDate(h.contact_date)}{h.method ? ` · ${h.method}` : ''}</p>
                {h.notes && <p className="mt-1 text-sm text-foreground whitespace-pre-wrap break-words">{h.notes}</p>}
                <p className="mt-1 text-xs text-muted-foreground">سجّله {h.created_by_name || '—'}</p>
              </div>
              {(user.role === 'admin' || h.created_by === user.id) && (
                <button type="button" onClick={() => setRemoving(h)} aria-label="حذف هذا التسجيل" data-testid="contact-remove" className={`w-11 h-11 -ml-2 rounded-xl flex items-center justify-center shrink-0 active:bg-muted ${RED}`}><Trash2 className="w-5 h-5" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ContactForm open={writing} row={row} onClose={() => setWriting(false)} onSaved={async () => { await refresh(); setWriting(false); }} />
      <ConfirmSheet open={!!removing} busy={busy} title="حذف هذا التسجيل؟" action="حذف" onConfirm={remove} onClose={() => setRemoving(null)} description="يُحذف من سجل التواصل ولا يمكن استرجاعه." />
    </PhoneSheet>
  );
};

// زر الاتصال السريع في القائمة: رقم واحد يتصل مباشرة، وأكثر من رقم يسأل بمن
const callButton = 'w-12 h-12 ml-1 rounded-xl flex items-center justify-center text-brand shrink-0 active:bg-muted';
const QuickCall = ({ row, onChoose }) => {
  const numbers = numbersOf(row);
  const label = `اتصال: ${row.student_name}`;
  if (!numbers.length) return <span className="w-12 ml-1 text-center text-[11px] leading-4 text-muted-foreground shrink-0" data-testid="contact-row-none">لا يوجد رقم</span>;
  if (numbers.length === 1) return <a href={`tel:${numbers[0][1]}`} aria-label={label} data-testid="contact-row-call" className={callButton}><Phone className="w-5 h-5" /></a>;
  return <button type="button" onClick={onChoose} aria-label={label} data-testid="contact-row-call" className={callButton}><Phone className="w-5 h-5" /></button>;
};

// ملف التواصل مع الأهل في الجوال: من لم نتواصل مع أهله أولًا، والضغط يفتح الاتصال والسجل والتسجيل
const ContactsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('student');
  const [search, setSearch] = useKept('contacts-search', '');
  const [group, setGroup] = useKept('contacts-group', '');
  const [view, setView] = useKept('contacts-view', '');
  const { data, failed, load } = usePageData(`${user.id}:contacts`, async () => {
    const [rows, groups] = await Promise.all([get('/parent-contacts/summary'), get('/groups')]);
    return { rows, groups };
  });
  const { rows = [], groups = [] } = data || {};
  const known = groups.some((g) => g.id === group) ? group : '';
  const inGroup = rows.filter((r) => !known || r.group_id === known);
  const done = (r) => !!r.last_contact?.contacted;
  const list = inGroup.filter((r) => (!view || done(r) === (view === 'done')) && r.student_name.includes(search.trim()));
  const current = rows.find((r) => r.student_id === openId);
  const last = useLast(current);
  const [calling, setCalling] = useState(null); // نختار أي رقم نتصل به
  const lastCalling = useLast(calling);

  return (
    <div className="space-y-3" data-testid="contacts-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading testId="contacts-loading" />) : (
        <>
          <Tiles label="تصفية حسب التواصل" testId="contacts-view" cols="grid-cols-3" value={view} onChange={setView} tiles={[
            ['', 'الكل', inGroup.length], ['not', 'لم يتم', inGroup.filter((r) => !done(r)).length, AMBER], ['done', 'تم التواصل', inGroup.filter(done).length, 'text-brand'],
          ]} />
          <SearchBox value={search} onChange={setSearch} testId="contacts-search" />
          {groups.length > 1 && <Pick value={known} onChange={setGroup} label="المجموعة" testId="contacts-group" className="block" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name])]} />}
          {list.length === 0 ? <Empty icon={PhoneCall}>{search ? 'لا يوجد طالب بهذا الاسم' : 'لا أحد هنا'}</Empty> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((r) => {
                const [text, tone] = status(r);
                return (
                  <li key={r.student_id} className="flex items-center" data-testid="contact-row">
                    <button type="button" onClick={() => show(r.student_id)} data-testid="contact-open" className="flex-1 min-w-0 min-h-[72px] px-3 py-2.5 text-right active:bg-muted">
                      <span className="block">
                        <span className="flex items-baseline gap-2"><span className="min-w-0 truncate font-bold text-foreground">{r.student_name}</span><span className="text-xs text-muted-foreground shrink-0 max-w-[40%] truncate">{r.group_name}</span></span>
                        <span className={`block text-xs leading-5 ${tone}`}>{text}{r.contacts_count > 1 && ` · ${countAr(r.contacts_count, ['مرة', 'مرتان', 'مرات', 'مرة'])}`}</span>
                        {r.last_contact?.notes && <span className="block truncate text-xs leading-5 text-muted-foreground">{r.last_contact.notes}</span>}
                      </span>
                    </button>
                    <QuickCall row={r} onChoose={() => setCalling(r)} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {lastCalling && (
        <PhoneSheet open={!!calling} onClose={() => setCalling(null)} title="بمن تتصل؟" subtitle={lastCalling.student_name} testId="contact-choose">
          <div className={optionBox}><CallRows numbers={numbersOf(lastCalling)} onCall={() => setCalling(null)} /></div>
        </PhoneSheet>
      )}
      {last && <ContactSheet row={last} open={!!current} onClose={close} onChanged={load} />}
    </div>
  );
};

export default ContactsPhone;
