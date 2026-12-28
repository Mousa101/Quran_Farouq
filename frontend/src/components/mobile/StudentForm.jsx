import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { buildEmail, EMAIL_DOMAIN, emailLocalPart } from '../../lib/constants';
import { StudentFields, studentProblem } from './DataFields';
import { FormCard, OpenRow, PasswordField, TextField } from './FormParts';
import { Pick } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { PhotoField } from './ProfileParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const DETAILS = ['profile_image', 'student_phone', 'father_phone', 'mother_phone', 'birth_date', 'join_date', 'school_name', 'school_grade', 'school_average', 'mosque_name'];
const EMPTY = { name: '', email: '', password: '', group_id: '', ...Object.fromEntries(DETAILS.map((k) => [k, ''])) };

// إضافة طالب في الجوال: بيانات الدخول أولًا، والباقي اختياري: نفس ما يُكتب عند إنشاء الحساب
const StudentForm = ({ open, groups, startGroup, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [more, setMore] = useState(false);
  const [checked, setChecked] = useState(false); // بعد أول محاولة حفظ تُعلَّم الحقول الناقصة
  const [reading, setReading] = useState(false);
  const [busy, save] = useSave();
  useEffect(() => {
    if (!open) return;
    setForm({ ...EMPTY, group_id: startGroup }); setMore(false); setChecked(false);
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
    const problem = studentProblem(form);
    if (problem) { setMore(true); toast.error(problem); return; }
    await save(async () => {
      await axios.post(`${API}/admin/students`, { ...form, name: form.name.trim(), group_id: form.group_id || null, role: 'student' });
      toast.success(`أُضيف ${form.name.trim()}`);
      await onSaved();
    }, 'لم يُضف الطالب');
  };

  const written = DETAILS.filter((k) => form[k]).length;
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="طالب جديد" testId="student-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={reading} data-testid="student-save">إضافة الطالب</MainButton>}>
      <TextField label="اسم الطالب" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={bad('name')} className="font-bold" data-testid="student-name" />
      <TextField label="البريد الإلكتروني (للدخول)" value={emailLocalPart(form.email)} onChange={(e) => set({ email: buildEmail(e.target.value) })} bad={bad('email')}
        dir="ltr" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="example" suffix={EMAIL_DOMAIN} data-testid="student-email" />
      <PasswordField label="كلمة المرور" value={form.password} onChange={(e) => set({ password: e.target.value })} bad={bad('password')} testId="student-password" />
      <div>
        <p className="px-1 mb-1 text-sm text-muted-foreground">المجموعة</p>
        <Pick value={form.group_id} onChange={(group_id) => set({ group_id })} label="المجموعة" testId="student-group" className="block" options={[['', 'بلا مجموعة'], ...groups.map((g) => [g.id, g.name])]} />
      </div>
      <FormCard>
        <OpenRow label="بيانات أخرى" value={written ? `${written} من ${DETAILS.length}` : ''} empty="الهواتف والمدرسة..." open={more} onToggle={() => setMore(!more)} testId="student-more">
          <div className="px-3 pb-3 space-y-3">
            <PhotoField role="student" value={form.profile_image} onChange={(profile_image) => set({ profile_image })} reading={reading} setReading={setReading} />
            <StudentFields joined form={form} set={set} checked={checked} />
          </div>
        </OpenRow>
      </FormCard>
    </PhoneSheet>
  );
};

export default StudentForm;
