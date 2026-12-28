// بناء تطبيق أندرويد بأمر واحد:
//   npm run apk        نسخة موقّعة للتوزيع، تفتح siteUrl من app.config.json
//   npm run apk:test   نسخة تجريبية تُثبَّت بجانب الأصلية؛ عنوانها من APP_SITE_URL
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const release = process.argv[2] !== 'debug';
const app = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'));
const siteUrl = (process.env.APP_SITE_URL || app.siteUrl || '').replace(/\/+$/, '');

const fail = (message) => { console.error(`\n✗ ${message}`); process.exit(1); };
const run = (command, cwd, env = {}) => {
  const { status } = spawnSync(command, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, ...env } });
  if (status !== 0) fail(`فشل الأمر: ${command}`);
};

if (!siteUrl) fail('اكتب عنوان الموقع في siteUrl داخل mobile/app.config.json');
if (release && !/^https:\/\/[^/]+$/.test(siteUrl)) fail(`نسخة التوزيع تحتاج عنوان https بلا مسار — الحالي: ${siteUrl}`);

// Gradle 8 لا يعمل على JDK 25؛ نستخدم JDK 21
const adoptium = 'C:/Program Files/Eclipse Adoptium';
const jdk = process.env.JAVA21_HOME
  || (existsSync(adoptium) && readdirSync(adoptium).filter((d) => d.startsWith('jdk-21')).map((d) => join(adoptium, d)).pop());
if (!jdk) fail('لم يُعثر على JDK 21 (ثبّت Temurin 21 أو اضبط JAVA21_HOME)');
const sdk = process.env.ANDROID_HOME || join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
if (!existsSync(sdk)) fail(`لم يُعثر على Android SDK في ${sdk}`);

// صفحة «لا يوجد اتصال» هي الوحيدة داخل التطبيق
const www = join(root, 'www');
rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
// الشعار داخل الصفحة نفسها: عند انقطاع الاتصال لا يُحمَّل أي ملف آخر
const logo = readFileSync(join(root, '../frontend/public/icons/icon-192.png')).toString('base64');
const page = readFileSync(join(root, 'templates/offline.html'), 'utf8')
  .replaceAll('__SITE_URL__', siteUrl).replace('__LOGO__', `data:image/png;base64,${logo}`);
writeFileSync(join(www, 'offline.html'), page);
writeFileSync(join(www, 'index.html'), page);

if (!existsSync(join(root, 'node_modules'))) run('npm install --no-fund --no-audit', root);
run('npx cap sync android', root, { APP_SITE_URL: siteUrl });

const variant = release ? 'release' : 'debug';
run(`${process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew'} assemble${release ? 'Release' : 'Debug'} --max-workers=2`,
  join(root, 'android'), { JAVA_HOME: jdk, ANDROID_HOME: sdk });

const built = join(root, `android/app/build/outputs/apk/${variant}/app-${variant}.apk`);
const out = join(root, 'release', `${app.appId.split('.').at(-2)}-${app.version}${release ? '' : '-test'}.apk`);
mkdirSync(dirname(out), { recursive: true });
copyFileSync(built, out);
console.log(`\n✓ ${out}  (${(statSync(out).size / 1048576).toFixed(1)} MB)\n  يفتح: ${siteUrl}`);
