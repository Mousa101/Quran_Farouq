import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useSave } from '../../hooks/usePhonePage';
import { lastLoginPath, loginPathFor } from '../../lib/authRoutes';
import { latinDigits } from '../../lib/constants';
import CodeTries, { triesFrom } from '../CodeTries';
import { AuthPage, EmailField, fullEmail } from './AuthParts';
import { TextField } from './FormParts';
import { MainButton } from './PhoneSheet';

const LENGTH = 6;

// رمز التفعيل: تأتي هنا بعد إنشاء الحساب مباشرة (state.role)، أو لاحقًا من صفحة الدخول
const ActivatePhone = () => {
  const { activate } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email || '');
  const [code, setCode] = useState('');
  const [checked, setChecked] = useState(false);
  const [tries, setTries] = useState(null);
  const [busy, save] = useSave();

  const submit = async () => {
    if (busy) return;
    setChecked(true);
    if (!email.trim() || code.length !== LENGTH) { toast.error(email.trim() ? `رمز التفعيل ${LENGTH} أرقام` : 'اكتب البريد الإلكتروني'); return; }
    // بعد النجاح يصير له حساب مفتوح، فتنقله الصفحة إلى الرئيسية
    const send = () => activate(fullEmail(email), code).catch((e) => { setTries(triesFrom(e)); throw e; });
    if (await save(send, 'لم يُفعَّل الحساب')) toast.success('فُعّل حسابك');
  };

  return (
    <AuthPage title="تفعيل الحساب" backTo={state?.role ? loginPathFor(state.role) : lastLoginPath()} onSubmit={submit} data-testid="activate-phone"
      footer={<div className="flex"><MainButton type="submit" busy={busy} data-testid="activate-submit">تفعيل الحساب</MainButton></div>}>
      {state?.role && <p className="rounded-2xl border border-border bg-card p-4 flex items-center gap-3 font-bold" data-testid="activate-registered"><CheckCircle2 className="w-6 h-6 text-brand shrink-0" />سُجّلت بياناتك</p>}
      <p className="px-1 text-sm leading-6 text-muted-foreground">خذ رمز التفعيل من إدارة المركز واكتبه هنا. وإن فعّلت الإدارة حسابك مباشرة، فادخل ببريدك وكلمة مرورك.</p>
      <EmailField value={email} onChange={(value) => { setEmail(value); setTries(null); }} testId="activate-email" bad={checked && !email.trim()} />
      <TextField label="رمز التفعيل" value={code} onChange={(e) => setCode(latinDigits(e.target.value).replace(/\D/g, '').slice(0, LENGTH))} bad={checked && code.length !== LENGTH}
        dir="ltr" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" className="text-center text-2xl font-bold tracking-[0.4em]" data-testid="activate-code" />
      <CodeTries tries={tries} />
    </AuthPage>
  );
};

export default ActivatePhone;
