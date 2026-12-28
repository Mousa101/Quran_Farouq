import { Link } from 'react-router-dom';
import { lastLoginPath } from '../../lib/authRoutes';
import { AuthPage } from './AuthParts';
import { FormCard } from './FormParts';
import { secondary } from './ListParts';

const STEPS = ['تواصل مع إدارة المركز.', 'أعطهم اسمك الكامل وبريدك الإلكتروني.', 'تعطيك الإدارة كلمة مرور جديدة تدخل بها.'];

// كلمة المرور يعيدها المدير من عنده
const ForgotPhone = () => (
  <AuthPage title="نسيت كلمة المرور" backTo={lastLoginPath()} data-testid="forgot-phone" footer={<Link to={lastLoginPath()} replace data-testid="forgot-login" className={`${secondary} w-full`}>العودة إلى الدخول</Link>}>
    <FormCard>
      {STEPS.map((text, i) => (
        <p key={text} className="min-h-[60px] px-4 py-3 flex items-center gap-3"><b className="w-7 h-7 rounded-full bg-muted text-sm flex items-center justify-center shrink-0">{i + 1}</b>{text}</p>
      ))}
    </FormCard>
  </AuthPage>
);

export default ForgotPhone;
