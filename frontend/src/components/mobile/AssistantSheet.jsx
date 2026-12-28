import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { EmailField, fullEmail } from './AuthParts';
import { FormCard, PasswordField, TextField } from './FormParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';
import { CheckRow } from './StudentPicker';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// ترتيب الأقسام على الشاشة. الأسماء من الخادم (ASSISTANT_SECTIONS)، وما يُضاف هناك ولم يُصنَّف هنا يظهر في «أخرى»
const PLACES = [
  ['التسجيل اليومي', ['attendance', 'recitations', 'tracking', 'homework', 'exams']],
  ['الطلاب والمجموعات', ['students', 'groups', 'points', 'struggling', 'fees']],
  ['المشرفون والمنهج', ['sheikhs', 'curriculum', 'schedule', 'activities']],
  ['التقارير', ['statistics', 'competitions', 'audit']],
  ['التواصل', ['announcements', 'chat']],
];
const HINTS = {
  students: 'ومعها التقييم وكلمات المرور وملف التواصل',
  groups: 'ومعها النظرة العامة على المجموعات',
  sheikhs: 'ومعها كلمات المرور وزيارات الدروس',
  statistics: 'ومعها تقرير الشعبة',
  chat: 'قراءتها والرد عليها وحذفها',
};
const placesOf = (sections) => {
  const placed = PLACES.flatMap(([, keys]) => keys);
  return [...PLACES, ['أخرى', sections.map((s) => s.key).filter((k) => !placed.includes(k))]]
    .map(([title, keys]) => [title, keys.map((k) => sections.find((s) => s.key === k)).filter(Boolean)])
    .filter(([, list]) => list.length > 0);
};

const same = (a, b) => a.length === b.length && a.every((k) => b.includes(k));

// مساعد جديد (بلا person)، أو تعديل اسمه وأقسامه. كلمة مروره وإيقافه وحذفه من قائمة صفه
const AssistantSheet = ({ open, person, sections, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: '', email: '', password: '', permissions: [] });
  const [checked, setChecked] = useState(false); // بعد أول محاولة حفظ تُعلَّم الحقول الناقصة
  const [busy, save] = useSave();
  const id = person?.id;
  useEffect(() => {
    if (!open) return;
    setForm({ name: person?.name || '', email: '', password: '', permissions: person?.permissions || [] });
    setChecked(false);
  }, [open, id]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { permissions } = form;
  const name = form.name.trim();
  const email = fullEmail(form.email);
  const all = permissions.length === sections.length;
  const toggle = (key) => set({ permissions: permissions.includes(key) ? permissions.filter((k) => k !== key) : [...permissions, key] });
  const changed = !person || name !== person.name || !same(permissions, person.permissions);
  const missing = [
    !name && ['name', 'اكتب الاسم'],
    !person && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && ['email', email ? 'البريد الإلكتروني غير صحيح' : 'اكتب البريد الإلكتروني'],
    !person && form.password.length < 6 && ['password', 'كلمة المرور 6 أحرف على الأقل'],
  ].filter(Boolean);
  const bad = (key) => checked && missing.some(([k]) => k === key);

  const submit = async () => {
    setChecked(true);
    if (missing.length) { toast.error(missing[0][1]); return; }
    await save(async () => {
      if (person) {
        await axios.put(`${API}/admin/assistants/${id}`, { ...(name !== person.name && { name }), ...(!same(permissions, person.permissions) && { permissions }) });
        toast.success(`حُفظ التعديل على حساب ${name}`);
      } else {
        await axios.post(`${API}/admin/assistants`, { name, email, password: form.password, permissions });
        toast.success(`أُضيف ${name}، ويستطيع الدخول الآن`);
      }
      await onSaved();
    }, person ? 'لم يُحفظ التعديل' : 'لم يُضف المساعد');
  };

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title={person ? person.name : 'مساعد جديد'} subtitle={person ? <bdi dir="ltr">{person.email}</bdi> : 'يختار «إدارة» في شاشة الدخول'} testId="assistant-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!changed} data-testid="assistant-save">{person ? 'حفظ التعديل' : 'إضافة المساعد'}</MainButton>}>
      <TextField label="الاسم" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={bad('name')} className="font-bold" data-testid="assistant-name" />
      {!person && (
        <>
          <EmailField label="البريد الإلكتروني (للدخول)" value={form.email} onChange={(value) => set({ email: value })} bad={bad('email')} autoComplete="off" testId="assistant-email" />
          <PasswordField label="كلمة المرور" value={form.password} onChange={(e) => set({ password: e.target.value })} bad={bad('password')} testId="assistant-password" />
        </>
      )}
      <h3 className="px-1 pt-2 font-bold text-foreground">الأقسام التي يراها <span className="text-sm font-normal text-muted-foreground" data-testid="assistant-count">{permissions.length} من {sections.length}</span></h3>
      {permissions.length === 0 && <p className={`px-1 text-sm font-bold ${AMBER}`} data-testid="assistant-none">بلا أقسام يرى الصفحة الرئيسية فقط</p>}
      <FormCard><CheckRow on={all} onClick={() => set({ permissions: all ? [] : sections.map((s) => s.key) })} label="كل الأقسام" testId="assistant-all" /></FormCard>
      {placesOf(sections).map(([title, list]) => (
        <FormCard key={title} title={title}>
          {list.map(({ key, label }) => <CheckRow key={key} on={permissions.includes(key)} onClick={() => toggle(key)} label={label} hint={HINTS[key]} testId={`section-${key}`} />)}
        </FormCard>
      ))}
      <p className="px-1 text-sm leading-6 text-muted-foreground">يبقى لك وحدك: حسابات المساعدين، وقائمة المستخدمين، والمهام، والاجتماعات، والمستندات، والإشراف الفني، والفصول، وقواعد النقاط، وإعدادات العرض.</p>
    </PhoneSheet>
  );
};

export default AssistantSheet;
