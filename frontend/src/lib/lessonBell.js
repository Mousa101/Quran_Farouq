import axios from 'axios';
import { toast } from 'sonner';
import { bridge } from './nativeApp';
import { bellEvents } from './schedule';

// جرس الحصص في تطبيق أندرويد: نرسل المواعيد القادمة إلى الهاتف فيرنّ وحده (LessonBell.java).
// تتجدد المواعيد عند فتح التطبيق أو العودة إليه. في المتصفح وفي نسخة قديمة من التطبيق لا يعمل شيء.

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const OFF = 'lesson_bell_off';
const ASKED = 'lesson_bell_asked';
export const BELL_ANSWERED = 'lesson-bell-answered'; // أجاب المستخدم سؤال أندرويد عن الإشعارات

export const bellAvailable = () => !!bridge()?.setLessonBell;
export const bellOn = () => !localStorage.getItem(OFF);
// {allowed: الإشعارات مسموحة، whenClosed: يرنّ والتطبيق مغلق}
export const bellState = async (ask = false) => {
  const state = await bridge().lessonBellState({ ask });
  if (ask) window.dispatchEvent(new Event(BELL_ANSWERED));
  return state;
};
export const openBellSettings = () => bridge().openNotificationSettings();
export const openAutoStart = () => bridge().openAutoStartSettings();
export const CLOSED_NOTE = 'هذا الهاتف يوقف الجرس إذا كان التطبيق مغلقًا. فعّل «التشغيل التلقائي» (Autostart) لتطبيق الفاروق.';
export const tryBell = () => bridge().tryLessonBell({ title: 'انتهى وقت «حفظ جديد»', text: 'هذه تجربة لصوت جرس الحصص' });

// teacher: مشرف يظهر له الجدول. isCurrent: ما زال الحساب نفسه بعد وصول الرد
export const syncBell = async (teacher, isCurrent = () => true) => {
  if (!teacher || !bellOn()) { await bridge().setLessonBell({ events: [] }); return; }
  const [schedule, groups, holidays] = (await Promise.all(['/schedule/active', '/groups', '/schedule/holidays'].map((path) => axios.get(`${API}${path}`)))).map((r) => r.data);
  if (!isCurrent() || !bellOn()) return;
  const events = schedule ? bellEvents(schedule, schedule.slots, groups, holidays) : [];
  await bridge().setLessonBell({ events });
  if (events.length === 0 || localStorage.getItem(ASKED)) return;
  localStorage.setItem(ASKED, '1');
  const { allowed, whenClosed } = await bellState(true);
  if (allowed && !whenClosed) toast(CLOSED_NOTE, { duration: 20000, action: { label: 'فتح الإعداد', onClick: openAutoStart } });
};

export const setBellOn = async (on) => {
  if (on) localStorage.removeItem(OFF); else localStorage.setItem(OFF, '1');
  await syncBell(true);
};
