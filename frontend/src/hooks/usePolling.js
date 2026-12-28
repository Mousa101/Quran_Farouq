import { useEffect } from 'react';
import { onRetry } from '../lib/retryLoad';

// تحديث مباشر: الطلب التالي بعد انتهاء السابق، ويتوقف والتطبيق في الخلفية ثم يعود فورًا عند فتحه.
// run ثابتة (useCallback) وتُرجع Promise.
export const usePolling = (run, ms, enabled = true) => {
  useEffect(() => {
    if (!enabled) return undefined;
    let chain = 0;
    let timer;
    const start = () => {
      chain += 1;
      const mine = chain;
      clearTimeout(timer);
      const tick = async () => {
        await run();
        if (mine === chain && !document.hidden) timer = setTimeout(tick, ms);
      };
      tick();
    };
    const onVisible = () => { if (!document.hidden) start(); };
    start();
    document.addEventListener('visibilitychange', onVisible);
    const offRetry = onRetry(start);
    return () => { chain += 1; clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); offRetry(); };
  }, [run, ms, enabled]);
};
