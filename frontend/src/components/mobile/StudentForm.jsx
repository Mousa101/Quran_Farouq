import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { buildEmail, EMAIL_DOMAIN, emailLocalPart, MOSQUE_OTHER, MOSQUES, SCHOOL_GRADES } from '../../lib/constants';
import { DateField, decimal, FormCard, FormRow, OpenRow, PasswordField, TextField } from './FormParts';
import { Pick } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY = { name: '', email: '', password: '', group_id: '', birth_date: '', mosque_name: '', school_name: '', school_grade: '', school_average: '' };

// إضافة طالب في الجوال: بيانات الدخول أولًا، والباقي اختياري ويُفتح عند الحاجة
const StudentForm = ({ open, groups, startGroup, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [otherMosque, setOtherMosque] = useState(false);
  const [more, setMore] = useState(false);
  const [checked, setChecked] = useState(false); // بعد أول محاولة حفظ تُعلَّم الحقول الناقصة
  const [busy, save] = useSave();
  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, group_id: startGroup }); setOtherMosque(false); setMore(false); setChecked(false);
  }, [open, startGroup]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const missing = [
    !form.name.trim() && ['name', 'اكتب اسم الطالب'],
    !form.email && ['email', 'اكتب البريد الإلكتروني'],
    form.password.length < 4 && ['password', 'كلمة المرور 4 أحرف على الأقل'],
  ].filter(Boolean);
  const bad = (key) => checked && missing.some(([k]) => k === key);

  const submit = async () => {
    setChecked(true);
    if (missing.length) { toast.error(missing[0][1]); return; }
    await save(async () => {
      await axios.post(`${API}/admin/students`, { ...form, name: form.name.trim(), group_id: form.group_id || null, role: 'student' });
      toast.success(`أُضيف ${form.name.trim()}`);
      await onSaved();
    }, 'لم يُضف الطالب');
  };

  const extras = [form.birth_date, form.mosque_name, form.school_name, form.school_grade, form.school_average].filter(Boolean).length;
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="طالب جديد" testId="student-form"
      footer={<MainButton onClick={submit} busy={busy} data-testid="student-save">إضافة الطالب</MainButton>}>
      <TextField label="اسم الطالب" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={bad('name')} className="font-bold" data-testid="student-name" />
      <TextField label="البريد الإلكتروني (للدخول)" value={emailLocalPart(form.email)} onChange={(e) => set({ email: buildEmail(e.target.value) })} bad={bad('email')}
        dir="ltr" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="example" suffix={EMAIL_DOMAIN} data-testid="student-email" />
      <PasswordField label="كلمة المرور" value={form.password} onChange={(e) => set({ password: e.target.value })} bad={bad('password')} testId="student-password" />
      <div>
        <p className="px-1 mb-1 text-sm text-muted-foreground">المجموعة</p>
        <Pick value={form.group_id} onChange={(group_id) => set({ group_id })} label="المجموعة" testId="student-group" className="block" options={[['', 'بلا مجموعة'], ...groups.map((g) => [g.id, g.name])]} />
      </div>
      <FormCard>
        <OpenRow label="بيانات أخرى" value={extras ? `${extras} من 5` : ''} empty="المسجد والمدرسة..." open={more} onToggle={() => setMore(!more)} testId="student-more">
          <div className="px-3 pb-3 space-y-3">
            <FormRow label="تاريخ الميلاد" htmlFor="student-birth"><DateField id="student-birth" label="تاريخ الميلاد" value={form.birth_date} onChange={(birth_date) => set({ birth_date })} /></FormRow>
            <Pick value={otherMosque ? MOSQUE_OTHER : form.mosque_name} label="المسجد" testId="student-mosque" className="block"
              onChange={(v) => { setOtherMosque(v === MOSQUE_OTHER); set({ mosque_name: v === MOSQUE_OTHER ? '' : v }); }} options={[['', 'اختر المسجد'], ...MOSQUES.map((m) => [m, m])]} />
            {otherMosque && <TextField label="اسم المسجد" value={form.mosque_name} onChange={(e) => set({ mosque_name: e.target.value })} data-testid="student-mosque-name" />}
            <TextField label="المدرسة" value={form.school_name} onChange={(e) => set({ school_name: e.target.value })} data-testid="student-school" />
            <Pick value={form.school_grade} onChange={(school_grade) => set({ school_grade })} label="الصف الدراسي" testId="student-grade" className="block" options={[['', 'اختر الصف'], ...SCHOOL_GRADES.map((g) => [g, g])]} />
            <TextField label="المعدل الدراسي (%)" inputMode="decimal" value={form.school_average} onChange={(e) => set({ school_average: decimal(e.target.value) })} data-testid="student-average" />
          </div>
        </OpenRow>
      </FormCard>
    </PhoneSheet>
  );
};

export default StudentForm;
