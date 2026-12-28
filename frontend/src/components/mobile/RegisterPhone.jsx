import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { loginPathFor, registerPathFor } from '../../lib/authRoutes';
import { buildEmail, emailLocalPart } from '../../lib/constants';
import { AuthPage, EmailField } from './AuthParts';
import { StudentFields, studentProblem, TeacherFields, teacherProblem, yearsValue } from './DataFields';
import { PasswordField, TextField } from './FormParts';
import { MainButton } from './PhoneSheet';
import { PhotoField } from './ProfileParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const TITLES = { student: 'حساب طالب جديد', sheikh: 'حساب مشرف جديد', admin: 'حساب مدير جديد' };
const COMMON = ['name', 'email', 'password', 'confirm_password', 'student_phone', 'mosque_name', 'birth_date', 'join_date', 'profile_image'];
const FIELDS = {
  student: [...COMMON, 'father_phone', 'mother_phone', 'school_name', 'school_grade', 'school_average'],
  staff: [...COMMON, 'specialization', 'experience_years'],
};
const EMAIL_NAME = /^[\w+-]+(\.[\w+-]+)*$/;

// إنشاء حساب على خطوتين: ما يلزم للدخول، ثم بياناته (اختيارية). الخطوة في الرابط ليعيد زر الرجوع إلى الأولى
const RegisterPhone = ({ role }) => {
  const isStudent = role === 'student';
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS[isStudent ? 'student' : 'staff'].map((k) => [k, ''])));
  const [checked, setChecked] = useState(0); // آخر خطوة حاول إكمالها
  const [taken, setTaken] = useState(''); // بريد رفضه الخادم لأنه مسجّل
  const [reading, setReading] = useState(false);
  const [busy, save] = useSave();
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const missing = [
    !form.name.trim() && ['name', 'اكتب اسمك الكامل'],
    !form.email && ['email', 'اكتب البريد الإلكتروني'],
    form.email && !EMAIL_NAME.test(emailLocalPart(form.email)) && ['email', 'البريد بحروف إنجليزية وأرقام بلا فراغات'],
    form.email && form.email === taken && ['email', 'هذا البريد مسجّل. اكتب غيره، أو ادخل بحسابك'],
    form.password.length < 6 && ['password', 'كلمة المرور 6 أحرف على الأقل'],
    form.password !== form.confirm_password && ['confirm', 'كلمتا المرور غير متطابقتين'],
  ].filter(Boolean);
  const bad = (key) => checked > 0 && missing.some(([k]) => k === key);
  const step = params.get('step') === '2' && !missing.length ? 2 : 1;
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const next = () => {
    setChecked(1);
    if (missing.length) { toast.error(missing[0][1]); return; }
    setChecked(0);
    navigate(`${registerPathFor(role)}?step=2`);
  };

  const submit = async () => {
    if (busy || reading) return;
    setChecked(2);
    const problem = isStudent ? studentProblem(form, true) : teacherProblem(form, true);
    if (problem) { toast.error(problem); return; }
    let refused = false;
    const ok = await save(async () => {
      const body = { ...form, name: form.name.trim(), role };
      if (!isStudent) body.experience_years = yearsValue(form.experience_years);
      try { await axios.post(`${API}/auth/register`, body); } catch (e) { refused = e.response?.status === 400; throw e; }
    }, 'لم يُسجَّل الحساب');
    if (ok) navigate('/activate', { replace: true, state: { email: form.email, role } });
    else if (refused) { setTaken(form.email); setChecked(1); navigate(-1); } // البريد مسجّل: نعود إلى حقله
  };

  if (step === 1) {
    return (
      <AuthPage title={TITLES[role]} hint={`الخطوة 1 من 2. بعدها ${isStudent ? 'أرقام الهواتف والمدرسة' : 'هاتفك وتخصصك'} وباقي بياناتك.`} backTo={loginPathFor(role)} onSubmit={next} data-testid="register-phone" footer={<div className="flex"><MainButton type="submit" data-testid="register-next">التالي</MainButton></div>}>
        <TextField label="الاسم الكامل" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={bad('name')} placeholder="الاسم الرباعي" autoComplete="name" className="font-bold" data-testid="register-name" />
        <EmailField value={emailLocalPart(form.email)} onChange={(v) => set({ email: buildEmail(v) })} bad={bad('email')} testId="register-email" />
        <PasswordField label="كلمة المرور" value={form.password} onChange={(e) => set({ password: e.target.value })} bad={bad('password')} testId="register-password" />
        <PasswordField label="أعد كتابة كلمة المرور" value={form.confirm_password} onChange={(e) => set({ confirm_password: e.target.value })} bad={bad('confirm')} testId="register-confirm" />
      </AuthPage>
    );
  }
  const Fields = isStudent ? StudentFields : TeacherFields;
  return (
    <AuthPage title="بياناتك" hint={`الخطوة 2 من 2. كلها اختيارية${role === 'admin' ? '' : '، وتقدر تكملها لاحقًا من «ملفي»'}.`} backTo={loginPathFor(role)} onSubmit={submit} data-testid="register-phone"
      footer={<div className="flex"><MainButton type="submit" busy={busy} disabled={reading} data-testid="register-submit">إنشاء الحساب</MainButton></div>}>
      <PhotoField role={role} value={form.profile_image} onChange={(profile_image) => set({ profile_image })} reading={reading} setReading={setReading} />
      <Fields own joined form={form} set={set} checked={checked === 2} />
    </AuthPage>
  );
};

export default RegisterPhone;
