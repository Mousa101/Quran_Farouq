import { useIsPhone } from '../hooks/useIsPhone';

// قبل معرفة المستخدم. في الجوال شكل شاشة بداية التطبيق نفسه (الشعار داخل حلقة)
const LoadingScreen = () => (
  <div className="min-h-screen bg-background flex items-center justify-center" role="status" aria-label="جارٍ التحميل" data-testid="loading-screen">
    {useIsPhone()
      ? <span className="splash-logo"><img src="/logo.png" alt="" /></span>
      : <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />}
  </div>
);

export default LoadingScreen;
