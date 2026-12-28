import { countAr } from '../lib/arabicCount';

// ما بقي من محاولات رمز التفعيل كما يعدّها الخادم، فلا يصفّرها تحديث الصفحة. null: لم يُكتب رمز خاطئ
export const triesFrom = (error) => (error.response?.data?.attempts_max ? error.response.data : null);

const CodeTries = ({ tries }) => {
  if (!tries) return null;
  const { attempts_left: left, attempts_max: max } = tries;
  return (
    <div role="status" data-testid="code-tries" className="space-y-2 text-center text-sm text-amber-700 dark:text-amber-200/80">
      <div className="flex justify-center gap-2" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => <span key={i} data-left={i < left} className={`w-2.5 h-2.5 rounded-full ${i < left ? 'bg-amber-500/70' : 'bg-muted-foreground/30'}`} />)}
      </div>
      <p className="font-bold leading-6">{left
        ? `بقيت لك ${countAr(left, ['محاولة واحدة', 'محاولتان', 'محاولات', 'محاولة'])}`
        : 'انتهت محاولاتك ولم يعد هذا الرمز يعمل. اطلب من إدارة المركز رمزًا جديدًا أو أن تفعّل حسابك.'}</p>
    </div>
  );
};

export default CodeTries;
