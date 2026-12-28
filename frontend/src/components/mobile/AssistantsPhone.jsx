import { useState } from 'react';
import axios from 'axios';
import { Ban, CheckCircle, Key, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import AssistantSheet from './AssistantSheet';
import ConfirmSheet from './ConfirmSheet';
import { LoadFailed } from './HomeParts';
import { Empty, Loading } from './ListParts';
import { AMBER } from './PhoneSheet';
import RowMenu from './RowMenu';
import { PasswordSheet } from './StudentSheets';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const sectionsText = (keys, sections) => {
  if (keys.length === 0) return 'الصفحة الرئيسية فقط';
  if (keys.length === sections.length) return 'كل الأقسام';
  const names = keys.map((k) => sections.find((s) => s.key === k)?.label).filter(Boolean);
  if (names.length <= 3) return names.join('، ');
  return `${names.slice(0, 2).join('، ')} و${countAr(names.length - 2, ['قسم آخر', 'قسمان آخران', 'أقسام أخرى', 'قسمًا آخر'])}`;
};

// حسابات المساعدين في الجوال: كل مساعد يرى الأقسام المختارة له. الضغط على اسمه يفتح أقسامه
const AssistantsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('assistant');
  const [sheet, setSheet] = useState(''); // add, password, stop, delete
  const [person, setPerson] = useState(null); // يبقى بعد الإغلاق ليظهر اسمه أثناء الحركة
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:assistants`, () => axios.get(`${API}/admin/assistants`).then((r) => r.data));

  const { sections = [], assistants = [] } = data || {};
  const opened = assistants.find((a) => a.id === openId);
  const last = useLast(opened);
  const act = (kind, a) => { setPerson(a); setSheet(kind); };
  const done = () => setSheet('');

  const setActive = (a, active) => save(async () => {
    await axios.put(`${API}/admin/assistants/${a.id}`, { is_active: active });
    toast.success(active ? `يستطيع ${a.name} الدخول الآن` : `أُوقف حساب ${a.name}`);
    done();
    await load();
  }, active ? 'لم يعمل الحساب' : 'لم يُوقف الحساب');
  const remove = () => save(async () => {
    await axios.delete(`${API}/admin/assistants/${person.id}`);
    toast.success(`حُذف حساب ${person.name}`);
    done();
    await load();
  }, 'لم يُحذف الحساب');

  return (
    <div className="space-y-3" data-testid="assistants-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading testId="assistants-loading" />) : (
        <>
          <button type="button" onClick={() => setSheet('add')} data-testid="assistant-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><UserPlus className="w-5 h-5" />إضافة مساعد</button>
          {assistants.length === 0 ? <Empty icon={ShieldCheck}>لا يوجد مساعدون بعد<span className="block mt-1 text-sm">يدخل المساعد لوحة الإدارة، ويرى الأقسام التي تختارها له فقط</span></Empty> : (
            <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
              {assistants.map((a) => (
                <li key={a.id} className="flex items-center" data-testid="assistant-row">
                  <button type="button" onClick={() => show(a.id)} data-testid="assistant-open" className="flex-1 min-w-0 min-h-[76px] pr-3 py-2.5 flex items-center gap-3 text-right active:bg-muted">
                    <span className="w-11 h-11 rounded-full bg-muted text-brand flex items-center justify-center shrink-0"><ShieldCheck className="w-5 h-5" /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-foreground truncate">{a.name}</span>
                      {!a.is_active && <span className={`block text-sm font-bold ${AMBER}`} data-testid="assistant-stopped">حسابه موقوف</span>}
                      <span className="block text-sm leading-6 text-muted-foreground">{sectionsText(a.permissions, sections)}</span>
                    </span>
                  </button>
                  <RowMenu label={`خيارات ${a.name}`} testId="assistant-menu" danger={['حذف الحساب', Trash2, () => act('delete', a)]}
                    actions={[['تغيير كلمة المرور', Key, () => act('password', a)], a.is_active ? ['إيقاف الحساب', Ban, () => act('stop', a)] : ['تشغيل الحساب', CheckCircle, () => setActive(a, true)]]} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <AssistantSheet open={sheet === 'add'} sections={sections} onClose={done} onSaved={async () => { await load(); done(); }} />
      {last && <AssistantSheet open={!!opened} person={last} sections={sections} onClose={close} onSaved={async () => { await load(); close(); }} />}
      <PasswordSheet open={sheet === 'password'} person={person} onClose={done} />
      <ConfirmSheet open={sheet === 'stop'} busy={busy} calm title={`إيقاف حساب ${person?.name || ''}؟`} action="إيقاف الحساب" onConfirm={() => setActive(person, false)} onClose={done}
        description="يخرج من حسابه، ولا يستطيع الدخول حتى تشغّله من جديد. أقسامه تبقى كما هي." />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف حساب ${person?.name || ''}؟`} action="حذف الحساب" onConfirm={remove} onClose={done}
        description="يُحذف حسابه نهائيًا ولا يمكن استرجاعه. ما سجّله من حضور وتسميع وغيره يبقى." />
    </div>
  );
};

export default AssistantsPhone;
