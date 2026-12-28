// التطبيق غلاف أصلي يفتح الموقع الحي: كل نشر للموقع يصل للتطبيق دون APK جديد.
// العنوان من app.config.json، أو من APP_SITE_URL عند بناء نسخة تجريبية (scripts/build.mjs).
const app = require('./app.config.json');

const siteUrl = (process.env.APP_SITE_URL || app.siteUrl || '').replace(/\/+$/, '');

module.exports = {
  appId: app.appId,
  appName: app.appName,
  webDir: 'www',
  server: {
    // مضيف داخلي لصفحة «لا يوجد اتصال» فقط، مختلف عن عنوان الموقع
    hostname: 'app.internal',
    androidScheme: 'https',
    ...(siteUrl ? { url: siteUrl, cleartext: siteUrl.startsWith('http:') } : {}),
    errorPath: 'offline.html',
  },
  android: {
    backgroundColor: '#0f172a',
    // أندرويد 15+ يرسم التطبيق تحت شريط الحالة؛ نُبقي المحتوى أسفل الساعة والبطارية
    adjustMarginsForEdgeToEdge: 'disable',
  },
};
