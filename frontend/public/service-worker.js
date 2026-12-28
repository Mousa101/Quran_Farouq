/* عامل الخدمة لتطبيق الفاروق (PWA وتطبيق أندرويد).
   - واجهة التطبيق (HTML/JS/CSS/الصور) تُحفظ ليفتح التطبيق بلا إنترنت، وتُحدَّث من الشبكة دائمًا عند توفرها.
   - طلبات الـ API لا تُخزَّن أبدًا: البيانات (الحضور، التسميع، النقاط...) حيّة من الخادم.
   - بدون إنترنت تظهر آخر نسخة محفوظة من الواجهة مع رسالة عدم الاتصال من التطبيق نفسه. */
const CACHE = 'farouq-shell-v2';
const EXTRAS = ['/manifest.json', '/logo.png', '/icons/icon-192.png', '/icons/icon-512.png'];

const pathOf = (request) => new URL(request.url).pathname;

/* نحفظ الصفحة مع ملفات JS/CSS التي تطلبها هي بالذات (صفحة بلا ملفاتها = شاشة فارغة)، ونحذف ملفات النسخ القديمة */
const saveShell = async (response) => {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const files = new Set(html.match(/\/static\/[^"'\s)]+\.(?:js|css)/g) || []);
  await Promise.all([...files].map(async (file) => (await cache.match(file)) || cache.add(file)));
  await cache.put('/index.html', response);
  const stale = (await cache.keys()).filter((k) => pathOf(k).startsWith('/static/') && !files.has(pathOf(k)));
  await Promise.all(stale.map((k) => cache.delete(k)));
};

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const page = await fetch('/index.html', { cache: 'no-cache' });
    if (!page.ok) throw new Error('shell unavailable');
    await saveShell(page);
    await (await caches.open(CACHE)).addAll(EXTRAS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const savedShell = async () => (await caches.open(CACHE)).match('/index.html');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // لا نتدخل في الـ API ولا في أي نطاق آخر (الخادم قد يكون على نطاق مختلف)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // التنقل بين الصفحات: الشبكة أولًا، وعند انقطاعها آخر واجهة محفوظة (تطبيق صفحة واحدة)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.type === 'opaqueredirect') return res; // تحويل عادي يكمله المتصفح
        // صفحة خطأ من الاستضافة (502 أثناء إعادة التشغيل) لا تُحفظ، وتُعرض مكانها آخر واجهة سليمة
        if (!res.ok) return (await savedShell()) || res;
        event.waitUntil(saveShell(res.clone()).catch(() => {}));
        return res;
      } catch (offline) {
        return (await savedShell()) || Response.error();
      }
    })());
    return;
  }

  // الملفات الثابتة: الشبكة أولًا مع حفظ نسخة، والنسخة المحفوظة عند الانقطاع
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && (url.pathname.startsWith('/static/') || /\.(png|jpe?g|svg|ico|woff2?|json)$/.test(url.pathname))) {
        const copy = res.clone();
        event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
      }
      return res;
    } catch (offline) {
      return (await caches.match(req)) || Response.error();
    }
  })());
});
