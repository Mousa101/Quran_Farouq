import { useEffect, useState } from 'react';
import { Download, X, Share } from 'lucide-react';

const DISMISS_KEY = 'installBannerDismissedAt';
const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;

// شريط «ثبّت التطبيق»: أندرويد/كروم زر تثبيت مباشر، والآيفون خطوات «إضافة إلى الشاشة الرئيسية».
// لا يظهر داخل التطبيق المثبّت، ويختفي أسبوعًا عند إغلاقه.
const InstallAppBanner = () => {
  const [prompt, setPrompt] = useState(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isStandalone()) return undefined;
    try {
      const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (Date.now() - at < 7 * 24 * 3600 * 1000) return undefined;
    } catch { /* التخزين غير متاح */ }
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e); setShow(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    if (isIOS()) { setIos(true); setShow(true); }
    const onInstalled = () => setShow(false);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setShow(false);
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
  };

  const install = async () => {
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => null);
    setPrompt(null);
    setShow(false);
  };

  if (!show) return null;
  return (
    <div className="install-banner print:hidden fixed bottom-3 inset-x-3 md:right-auto md:left-6 md:w-96 z-50 rounded-xl border border-emerald-500/40 bg-slate-900 text-white shadow-2xl p-3 flex items-start gap-3"
      dir="rtl" data-testid="install-banner">
      <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-lg bg-white shrink-0" />
      <div className="flex-1 min-w-0 text-sm">
        <p className="font-bold">ثبّت تطبيق الفاروق على جهازك</p>
        {ios ? (
          <p className="text-slate-300 text-xs mt-0.5 leading-5">
            اضغط زر المشاركة <Share className="w-3.5 h-3.5 inline mx-0.5" /> في Safari ثم «إضافة إلى الشاشة الرئيسية».
          </p>
        ) : (
          <p className="text-slate-300 text-xs mt-0.5">يفتح بشاشة كاملة من أيقونة على الشاشة الرئيسية، بدون متجر.</p>
        )}
        {!ios && (
          <button type="button" onClick={install} className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold" data-testid="install-app">
            <Download className="w-3.5 h-3.5" />تثبيت التطبيق
          </button>
        )}
      </div>
      <button type="button" onClick={dismiss} aria-label="إغلاق" className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
    </div>
  );
};

export default InstallAppBanner;
