import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { buildEmail, EMAIL_DOMAIN } from '../../lib/constants';
import { TextField } from './FormParts';

// أجزاء صفحات ما قبل الدخول في الجوال: الدخول، وإنشاء الحساب، وتفعيله، ونسيان كلمة المرور

export const textLink = 'h-12 px-2 flex items-center text-sm font-bold text-muted-foreground active:text-foreground';

// backTo: وجهة الرجوع حين تُفتح الصفحة من رابط مباشر. footer: زر ثابت أسفل الشاشة، ويعود إلى مكانه أثناء الكتابة
export const AuthPage = ({ title, hint, backTo, footer, onSubmit, children, ...props }) => {
  const navigate = useNavigate();
  const typing = useKeyboardOpen();
  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(backTo, { replace: true }));
  return (
    <div dir="rtl" className="min-h-[100dvh] bg-background text-foreground flex flex-col" {...props}>
      <header className="sticky top-0 z-30 bg-card border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="h-14 px-2 flex items-center gap-1">
          <button type="button" onClick={goBack} aria-label="رجوع" data-testid="auth-back" className="w-11 h-11 rounded-full flex items-center justify-center active:bg-muted"><ArrowRight className="w-5 h-5" /></button>
          <h1 className="flex-1 min-w-0 truncate text-[17px] font-bold font-cairo" data-testid="auth-title">{title}</h1>
        </div>
      </header>
      <form noValidate onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }} className="flex-1 flex flex-col">
        <div className="flex-1 px-4 pt-4 pb-4 space-y-3">
          {hint && <p className="px-1 text-sm leading-6 text-muted-foreground">{hint}</p>}
          {children}
        </div>
        {footer && <div className={`px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-background ${typing ? '' : 'sticky bottom-0 z-20'}`}>{footer}</div>}
      </form>
    </div>
  );
};

// البريد كما كتبه: اسم المستخدم وحده يكفي، ويُكمَّل بنطاق المركز
export const fullEmail = (typed) => (typed.includes('@') ? typed.trim() : buildEmail(typed));

export const EmailField = ({ value, onChange, testId, ...props }) => (
  <TextField label="البريد الإلكتروني" value={value} onChange={(e) => onChange(e.target.value)} suffix={value.includes('@') ? null : EMAIL_DOMAIN} dir="ltr" inputMode="email" autoComplete="username"
    autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="example" data-testid={testId} {...props} />
);
