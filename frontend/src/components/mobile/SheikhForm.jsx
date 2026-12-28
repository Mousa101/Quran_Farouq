import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { buildEmail, EMAIL_DOMAIN, emailLocalPart } from '../../lib/constants';
import { TeacherFields, teacherProblem, yearsValue } from './DataFields';
import { FormCard, OpenRow, PasswordField, TextField } from './FormParts';
import { Pick } from './ListParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';
import { PhotoField } from './ProfileParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const DETAILS = ['profile_image', 'student_phone', 'specialization', 'experience_years', 'mosque_name', 'birth_date', 'join_date'];
const EMPTY = { name: '', email: '', password: '', group_id: '', ...Object.fromEntries(DETAILS.map((k) => [k, ''])) };

// إضافة مشرف في الجوال: بيانات الدخول ومجموعته، والباقي اختياري: نفس ما يُكتب عند إنشاء الحساب. الحساب يعمل فورًا
const SheikhForm = ({ open, groups, onClose, onSaved }) => {
  const [form, setForm] = useState(EMPTY);
  const [more, setMore] = useState(false);
  const [checked, setChecked] = useState(false); // بعد أول محاولة حفظ تُعلَّم الحقول الناقصة
  const [reading, setReading] = useState(false);
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setForm(EMPTY); setMore(false); setChecked(false); } }, [open]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const missing = [
    !form.name.trim() && ['name', 'اكتب اسم المشرف'],
    !form.email && ['email', 'اكتب البريد الإلكتروني'],
    form.password.length < 6 && ['password', 'كلمة المرور 6 أحرف على الأقل'],
  ].filter(Boolean);
  const bad = (key) => checked && missing.some(([k]) => k === key);

  const submit = async () => {
    setChecked(true);
    if (missing.length) { toast.error(missing[0][1]); return; }
    const problem = teacherProblem(form);
    if (problem) { setMore(true); toast.error(problem); return; }
    await save(async () => {
      const name = form.name.trim();
      const { data } = await axios.post(`${API}/admin/sheikhs`, { ...form, name, group_id: form.group_id || null, experience_years: yearsValue(form.experience_years) });
      toast.success(`أُضيف ${name}، ويستطيع الدخول الآن`);
      await onSaved(data.sheikh_id);
    }, 'لم يُضف المشرف');
  };

  const written = DETAILS.filter((k) => form[k]).length;
  const group = groups.find((g) => g.id === form.group_id);
  const teachers = (group?.sheikh_names || []).join(' و');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="مشرف جديد" testId="sheikh-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={reading} data-testid="sheikh-save">إضافة المشرف</MainButton>}>
      <TextField label="اسم المشرف" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={bad('name')} className="font-bold" data-testid="sheikh-name" />
      <TextField label="البريد الإلكتروني (للدخول)" value={emailLocalPart(form.email)} onChange={(e) => set({ email: buildEmail(e.target.value) })} bad={bad('email')}
        dir="ltr" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="example" suffix={EMAIL_DOMAIN} data-testid="sheikh-email" />
      <PasswordField label="كلمة المرور" value={form.password} onChange={(e) => set({ password: e.target.value })} bad={bad('password')} testId="sheikh-password" />
      <div>
        <p className="px-1 mb-1 text-sm text-muted-foreground">المجموعة</p>
        <Pick value={form.group_id} onChange={(group_id) => set({ group_id })} label="المجموعة" testId="sheikh-group" className="block" options={[['', 'بلا مجموعة'], ...groups.map((g) => [g.id, g.name])]} />
        {teachers && <p className={`px-1 mt-1.5 text-sm font-bold ${AMBER}`} data-testid="sheikh-group-moves">تنتقل هذه المجموعة من {teachers} إلى المشرف الجديد.</p>}
      </div>
      <FormCard>
        <OpenRow label="بيانات أخرى" value={written ? `${written} من ${DETAILS.length}` : ''} empty="الهاتف والتخصص..." open={more} onToggle={() => setMore(!more)} testId="sheikh-more">
          <div className="px-3 pb-3 space-y-3">
            <PhotoField role="sheikh" value={form.profile_image} onChange={(profile_image) => set({ profile_image })} reading={reading} setReading={setReading} />
            <TeacherFields form={form} set={set} checked={checked} />
          </div>
        </OpenRow>
      </FormCard>
    </PhoneSheet>
  );
};

export default SheikhForm;
