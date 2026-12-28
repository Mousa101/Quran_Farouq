// الموقع داخل تطبيق أندرويد (مجلد mobile/). WebView لا يعرف التنزيل ولا الطباعة ولا زر الرجوع،
// فنحوّلها هنا إلى AppBridge الأصلي مرة واحدة بدل تعديل كل صفحة. في المتصفح لا يعمل شيء من هذا.

export const bridge = () => (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.AppBridge) || null;

export const isNativeApp = () => !!bridge();

export const FILE_SAVED_EVENT = 'app:file-saved';
export const BACK_EVENT = 'app:back';

// شاشة بداية التطبيق تغطي الموقع حتى تجهز أول شاشة (appReady)، وحركة الافتتاح تنتظر انكشافه (pageShown).
// في المتصفح ومع نسخة أقدم من التطبيق لا يوجد ما يُنتظر
let shown = Promise.resolve();
let uncover;
export const pageShown = () => shown;
export const appReady = () => {
  if (!uncover) return;
  setTimeout(uncover, 3000); // لا تبقى الصفحة ساكنة إن لم يصل الرد
  bridge().ready().then(uncover, uncover);
};
const waitForSplash = () => {
  if (!bridge().ready) return;
  const page = document.documentElement.classList;
  page.add('under-splash');
  shown = new Promise((resolve) => { uncover = () => { page.remove('under-splash'); resolve(); }; });
};

export const openSavedFile = (file) => bridge().openFile(file);
export const shareSavedFile = (file) => bridge().shareFile(file);

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// الصفحات تلغي رابط blob فور النقر، فنحتفظ بالملف نفسه حتى يُلغى
const blobs = new Map();

const isLocalFile = (url) => /^(blob|data):/i.test(url || '');

const saveFromUrl = (url, name) => {
  const known = blobs.get(url); // يُقرأ قبل أي await (قبل revokeObjectURL)
  return (async () => {
    try {
      const blob = known || await (await fetch(url)).blob();
      const file = await bridge().saveFile({
        name: name || `ملف.${(blob.type.split('/')[1] || 'bin').split(/[+;]/)[0]}`,
        mime: blob.type,
        data: await toBase64(blob),
      });
      window.dispatchEvent(new CustomEvent(FILE_SAVED_EVENT, { detail: file }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent(FILE_SAVED_EVENT, { detail: { error: true } }));
    }
  })();
};

const patchDownloads = () => {
  const createUrl = URL.createObjectURL.bind(URL);
  const revokeUrl = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (object) => {
    const url = createUrl(object);
    if (object instanceof Blob) blobs.set(url, object);
    return url;
  };
  URL.revokeObjectURL = (url) => { blobs.delete(url); revokeUrl(url); };

  // link.click() من الكود (أغلب أزرار التصدير)
  const anchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function click() {
    if (this.hasAttribute('download') && isLocalFile(this.href)) saveFromUrl(this.href, this.download);
    else anchorClick.call(this);
  };
  // نقرة المستخدم على رابط تنزيل ظاهر
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[download]');
    if (!link || !isLocalFile(link.href)) return;
    event.preventDefault();
    saveFromUrl(link.href, link.download);
  }, true);

  const openWindow = window.open.bind(window);
  window.open = (url, ...rest) => {
    if (!isLocalFile(url)) return openWindow(url, ...rest);
    saveFromUrl(url);
    return null;
  };
};

// يستدعيها زر الرجوع في MainActivity.java. ترجع 'handled' أو 'exit' (التطبيق ينتقل للخلفية).
const nativeBack = () => {
  // نافذة أو قائمة مفتوحة (Radix): Escape يغلقها
  const overlay = document.querySelector(
    '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]');
  if (overlay) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return 'handled';
  }
  // المحادثة تغلق نفسها وتلغي الحدث
  if (!window.dispatchEvent(new CustomEvent(BACK_EVENT, { cancelable: true }))) return 'handled';

  const { pathname: path, search } = window.location;
  const isRoot = path === '/' || (path === '/dashboard' && !search) || path.startsWith('/login');
  if (!isRoot && window.history.state?.idx > 0) {
    window.history.back();
    return 'handled';
  }
  return 'exit';
};

// شريطا الحالة والتنقل بلون الصفحة، ويتبعان تبديل الوضع الداكن/الفاتح
const syncBars = () => {
  const paint = () => {
    const light = document.documentElement.classList.contains('light');
    bridge().setBars({ dark: !light, color: light ? '#ffffff' : '#020817' }).catch(() => {});
  };
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
};

// التطبيق قد يبقى في الخلفية أيامًا؛ عند العودة بعد غياب طويل نحمّل آخر نسخة من الموقع
const RELOAD_AFTER_MS = 6 * 60 * 60 * 1000;
const refreshWhenStale = () => {
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && navigator.onLine && Date.now() - hiddenAt > RELOAD_AFTER_MS) window.location.reload();
  });
};

export const setupNativeApp = () => {
  if (!isNativeApp()) return;
  document.documentElement.classList.add('native-app');
  waitForSplash();
  patchDownloads();
  window.print = () => { bridge().print({ title: document.title }).catch(() => {}); };
  window.__nativeBack = nativeBack;
  syncBars();
  refreshWhenStale();
};
