/* عامل الخدمة لتطبيق الفاروق (PWA).
   - واجهة التطبيق (HTML/JS/CSS/الصور) تُحفظ ليفتح التطبيق بسرعة، وتُحدَّث من الشبكة دائمًا عند توفرها.
   - طلبات الـ API لا تُخزَّن أبدًا: البيانات (الحضور، التسميع، النقاط...) حيّة من الخادم.
   - بدون إنترنت تظهر آخر نسخة محفوظة من الواجهة مع رسالة عدم الاتصال من التطبيق نفسه. */
const CACHE = 'farouq-shell-v1';
const SHELL = ['/', '/index.html', '/manifest.json', '/logo.png', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // لا نتدخل في الـ API ولا في أي نطاق آخر (الخادم قد يكون على نطاق مختلف)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // التنقل بين الصفحات: الشبكة أولًا، وعند انقطاعها آخر index.html محفوظ (تطبيق صفحة واحدة)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/index.html', copy));
          return res;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  // الملفات الثابتة: الشبكة أولًا مع حفظ نسخة، والنسخة المحفوظة عند الانقطاع
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (url.pathname.startsWith('/static/') || /\.(png|jpe?g|svg|ico|woff2?|json)$/.test(url.pathname))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
