import { useEffect, useState } from 'react';
import { WifiOff, Loader2 } from 'lucide-react';
import { Button } from './ui/button';

// الجلسة محفوظة لكن الخادم لا يرد (انقطاع إنترنت أو إعادة تشغيل): نعيد المحاولة بدل تسجيل الخروج.
const ConnectionLost = ({ onRetry }) => {
  const [trying, setTrying] = useState(false);

  const retry = async () => {
    setTrying(true);
    await onRetry();
    setTrying(false);
  };

  useEffect(() => {
    const timer = setInterval(onRetry, 15000);
    window.addEventListener('online', onRetry);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onRetry);
    };
  }, [onRetry]);

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6" dir="rtl" data-testid="connection-lost">
      <div className="max-w-xs text-center space-y-3">
        <WifiOff className="w-12 h-12 mx-auto text-amber-500" />
        <h1 className="text-xl font-bold">تعذّر الاتصال بالخادم</h1>
        <p className="text-sm text-muted-foreground">تأكد من اتصال الإنترنت. ما زلت مسجّل الدخول، وسنعيد المحاولة تلقائيًا.</p>
        <Button onClick={retry} disabled={trying} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white">
          {trying && <Loader2 className="w-4 h-4 ml-1 animate-spin" />}إعادة المحاولة
        </Button>
      </div>
    </div>
  );
};

export default ConnectionLost;
