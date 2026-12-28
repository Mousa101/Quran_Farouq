// إعادة تحميل بيانات الصفحة المفتوحة: عند عودة الإنترنت، أو من زر «إعادة المحاولة»
const EVENT = 'app:retry-load';

export const retryLoad = () => window.dispatchEvent(new Event(EVENT));

export const onRetry = (load) => {
  window.addEventListener(EVENT, load);
  window.addEventListener('online', load);
  return () => {
    window.removeEventListener(EVENT, load);
    window.removeEventListener('online', load);
  };
};
