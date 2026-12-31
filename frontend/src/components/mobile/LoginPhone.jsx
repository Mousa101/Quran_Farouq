import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useSave } from '../../hooks/usePhonePage';
import { lastLoginRole, registerPathFor } from '../../lib/authRoutes';
import { isNativeApp } from '../../lib/nativeApp';
import { EmailField, fullEmail, textLink } from './AuthParts';
import { PasswordField } from './FormParts';
import { secondary } from './ListParts';
import { MainButton } from './PhoneSheet';

const TITLES = { student: 'دخول الطلاب', sheikh: 'دخول المشرفين', admin: 'دخول الإدارة' };
const NEW_ACCOUNT = { student: 'إنشاء حساب طالب', sheikh: 'إنشاء حساب مشرف', admin: 'إنشاء حساب مدير' };

const LoginPhone = ({ role }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  // كل نوع حساب يرى صفحته وحدها. أول فتح للتطبيق لا يُعرف فيه الدور، فلا يُكتب
  const titled = !isNativeApp() || lastLoginRole() === role;

  const submit = async () => {
    if (busy) return;
    setChecked(true);
    if (!email.trim() || !password) { toast.error(email.trim() ? 'اكتب كلمة المرور' : 'اكتب البريد الإلكتروني'); return; }
    // بعد النجاح يصير له حساب مفتوح، فتنقله الصفحة إلى الرئيسية
    await save(() => login(fullEmail(email), password, role), 'لم يتم الدخول');
  };

  return (
    <div dir="rtl" data-testid="login-phone" className="min-h-[100dvh] bg-background text-foreground flex flex-col px-5 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="text-center">
        <span className="w-24 h-24 mx-auto rounded-full bg-white border border-border p-1.5 flex items-center justify-center"><img src="/logo.png" alt="" className="w-full h-full object-contain" /></span>
        <h1 className="mt-4 text-2xl font-bold font-cairo">مركز الفاروق القرآني</h1>
        {titled && <p className="mt-1 text-muted-foreground" data-testid="login-title">{TITLES[role]}</p>}
      </div>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submit(); }} className="mt-7 space-y-3">
        <EmailField value={email} onChange={setEmail} testId="login-email-input" name="email" bad={checked && !email.trim()} />
        <PasswordField label="كلمة المرور" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" name="password" bad={checked && !password} testId="login-password-input" />
        <div className="pt-2 flex"><MainButton type="submit" busy={busy} data-testid="login-submit-btn">دخول</MainButton></div>
      </form>
      <div className="mt-1 flex items-center justify-between">
        <Link to="/forgot-password" className={textLink} data-testid="forgot-link">نسيت كلمة المرور؟</Link>
        <Link to="/activate" state={{ email }} className={textLink} data-testid="activate-link">معي رمز تفعيل</Link>
      </div>
      <Link to={registerPathFor(role)} data-testid="register-link" className={`${secondary} mt-auto w-full`}>{NEW_ACCOUNT[role]}</Link>
    </div>
  );
};

export default LoginPhone;
