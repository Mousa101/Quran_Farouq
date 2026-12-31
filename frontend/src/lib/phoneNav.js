import {
  Award, BookOpen, BookText, ClipboardList, DollarSign, FileText, Megaphone, MessageSquare,
  PhoneCall, Star, UserCheck, UserCog, UserPlus, ClipboardCheck, LayoutDashboard,
} from 'lucide-react';
import { can, canOpenRoute } from './permissions';
import { hiddenPathsFor } from './navItems';

// تنقّل الجوال: الشريط السفلي، وزر «+» للإجراءات السريعة، وأقسام صفحة «المزيد».

// تبويبات كل دور بين «الرئيسية» و«المحادثات»، والمسموح منها فقط.
// إن لم يُسمح بشيء منها (مدير مساعد، أو قسم مخفي) فأول المسموح من instead
const TABS = {
  admin: { tabs: ['/student-management', '/group-management', '/sheikh-management'], instead: ['/groups-overview', '/statistics', '/fees', '/homework'] },
  sheikh: { tabs: ['/groups'], instead: ['/attendance', '/recitations'] },
  student: { tabs: ['/my-plan'], instead: ['/student-tracking', '/my-progress'] },
};
const SHORT_LABEL = {
  '/student-management': 'الطلاب', '/group-management': 'المجموعات', '/sheikh-management': 'المشرفون',
  '/groups-overview': 'المجموعات', '/statistics': 'الإحصائيات',
  '/fees': 'الرسوم', '/student-tracking': 'المتابعة', '/notifications': 'الإشعارات',
};

const asTab = (item) => item && { ...item, label: SHORT_LABEL[item.to] || item.label };

export const roleTabs = (role, navItems) => {
  const { tabs = [], instead = [] } = TABS[role] || {};
  const allowed = (paths) => paths.map((to) => asTab(navItems.find((i) => i.to === to))).filter(Boolean);
  const mine = allowed(tabs);
  return mine.length ? mine : allowed(instead).slice(0, 1);
};

// بديل المحادثة لمن لا يملكها
export const notificationsTab = (navItems) => asTab(navItems.find((i) => i.to === '/notifications'));

// درجات هادئة لخلفيات الأيقونات
export const TONES = {
  emerald: 'bg-emerald-400/10 text-brand',
  purple: 'bg-purple-400/10 text-purple-700 dark:text-purple-300/80',
  blue: 'bg-blue-400/10 text-blue-700 dark:text-blue-300/80',
  amber: 'bg-amber-400/10 text-amber-700 dark:text-amber-200/80',
  pink: 'bg-pink-400/10 text-pink-700 dark:text-pink-300/80',
  cyan: 'bg-cyan-400/10 text-cyan-700 dark:text-cyan-200/80',
};

const RECORDING = [
  { to: '/attendance', icon: UserCheck, label: 'الحضور', tone: 'emerald' },
  { to: '/recitations', icon: BookOpen, label: 'التسميع', tone: 'purple' },
  { to: '/initial-assessment', search: '?tab=again', icon: ClipboardList, label: 'إعادة تقييم', tone: 'blue' },
];

const QUICK = {
  admin: {
    main: RECORDING,
    more: [
      { to: '/pending-students', icon: UserPlus, label: 'طلبات التسجيل', tone: 'amber' },
      { to: '/points-manager', icon: Star, label: 'نقاط الطلاب', tone: 'amber' },
      { to: '/announcements', icon: Megaphone, label: 'الإعلانات', tone: 'pink' },
      { to: '/tasks', icon: ClipboardCheck, label: 'المهام', tone: 'cyan' },
      { to: '/fees', icon: DollarSign, label: 'الرسوم المالية', tone: 'emerald' },
      { to: '/parent-contacts', icon: PhoneCall, label: 'تواصل مع الأهل', tone: 'blue' },
    ],
  },
  sheikh: {
    main: RECORDING,
    more: [
      { to: '/tracking', icon: FileText, label: 'ورق المتابعة', tone: 'cyan' },
      { to: '/points-manager', icon: Star, label: 'نقاط الطلاب', tone: 'amber' },
      { to: '/homework', icon: BookText, label: 'الواجبات', tone: 'pink' },
      { to: '/sheikh-message', icon: MessageSquare, label: 'مراسلة الطلاب', tone: 'blue' },
    ],
  },
  student: {
    main: [
      { to: '/student-tracking', icon: FileText, label: 'ورقة المتابعة', tone: 'emerald' },
      { to: '/homework', icon: BookText, label: 'واجباتي', tone: 'purple' },
      { to: '/exams', icon: Award, label: 'اختباراتي', tone: 'blue' },
    ],
    more: [], // «نقاطي» و«تقدّمي» في الرئيسية
  },
};

export const quickActionsFor = (user, uiSettings, isGroupAssistant) => {
  const set = QUICK[user?.role] || QUICK.student;
  const hidden = hiddenPathsFor(user?.role, uiSettings);
  const allowed = (list) => list.filter((a) => canOpenRoute(user, a.to) && !hidden.includes(a.to));
  const main = allowed(set.main);
  if (isGroupAssistant) main.unshift({ to: '/assistant', icon: UserCog, label: 'تسجيل المجموعة', tone: 'cyan' });
  return { main, more: allowed(set.more) };
};

// ===== صفحة «المزيد» =====
const SECTIONS = [
  { title: 'التسجيل اليومي',
    paths: ['/attendance', '/recitations', '/initial-assessment', '/tracking', '/homework', '/exams', '/groups-overview', '/my-tasks', '/tasks'] },
  { title: 'الطلاب والمجموعات',
    paths: ['/student-management', '/pending-students', '/groups', '/group-management', '/parent-contacts', '/points-manager', '/struggling-students', '/fees'] },
  { title: 'التقارير',
    paths: ['/statistics', '/student-stats', '/group-report', '/competitions', '/dashboard?full=1'] },
  { title: 'الإشراف والمنهج',
    paths: ['/sheikh-management', '/lesson-observations', '/technical-supervision', '/meetings', '/documents', '/curriculum', '/schedule', '/activities'] },
  { title: 'التواصل', paths: ['/announcements', '/sheikh-message', '/chat', '/notifications'] },
  { title: 'الإعدادات',
    paths: ['/display-settings', '/tracking-settings', '/users', '/admin-accounts', '/audit-log'] },
];

const STUDENT_SECTIONS = [
  { title: 'متابعتي', paths: ['/assistant', '/student-tracking', '/homework', '/exams'] },
  { title: 'نتائجي', paths: ['/my-plan', '/my-progress', '/my-points', '/my-warnings'] },
  { title: 'حسابي', paths: ['/fees', '/notifications'] },
];

// روابط لا تظهر في القائمة الجانبية لكنها تلزم الجوال
// اللوحة التفصيلية وصفحاتها الداخلية (‎/dashboard?full=1&view=‎). غيرها هو الشاشة الرئيسية
const BOARD_VIEWS = { sheets: 'أوراق المتابعة', terms: 'الفصول الدراسية', points: 'نظام النقاط' };
export const dashboardTitle = (search) => {
  const params = new URLSearchParams(search);
  return params.has('full') ? BOARD_VIEWS[params.get('view')] || 'اللوحة التفصيلية' : null;
};

const extraItems = (user) => {
  if (user?.role !== 'admin') return [];
  return [
    ...(can(user, 'sheikhs') || can(user, 'statistics') ? [{ to: '/dashboard?full=1', icon: LayoutDashboard, label: dashboardTitle('?full=1') }] : []),
    { to: '/initial-assessment', icon: ClipboardList, label: 'تقييم الطلاب' },
  ].filter((i) => canOpenRoute(user, i.to));
};

// دخلت في «إحصائيات الطلاب» في الجوال، وتبقى في الموقع
const MERGED = ['/sheikh-rankings', '/sheikh-analytics'];

// ملف الطالب والمشرف يُفتح من بطاقته أعلى الصفحة
export const PROFILE_PATHS = ['/edit-profile', '/sheikh-edit-profile'];

export const moreSections = (user, navItems) => {
  const items = [...navItems, ...extraItems(user)].filter((i) => i.to !== '/dashboard' && !PROFILE_PATHS.includes(i.to) && !MERGED.includes(i.to))
    .map((i) => (i.to === '/chat-monitor' ? { ...i, to: '/chat', label: 'المحادثات' } : i)) // صفحة واحدة للقراءة والرد والحذف
    .map((i) => (i.to === '/statistics' ? { ...i, label: TITLES[i.to] } : i)); // فيها المجموعات والمشرفون أيضًا
  const used = new Set();
  const sections = (user?.role === 'student' ? STUDENT_SECTIONS : SECTIONS).map((s) => ({
    title: s.title,
    items: s.paths.map((p) => items.find((i) => i.to === p)).filter(Boolean),
  }));
  sections.forEach((s) => s.items.forEach((i) => used.add(i.to)));
  // قسم جديد أُضيف للقائمة ولم يُصنَّف هنا يبقى ظاهرًا
  sections.push({ title: 'أخرى', items: items.filter((i) => !used.has(i.to)) });
  return sections.filter((s) => s.items.length > 0);
};

const TITLES = {
  '/more': 'المزيد',
  '/statistics': 'الإحصائيات',
  '/chat': 'المحادثات',
  '/initial-assessment': 'تقييم الطلاب',
  '/attendance': 'تسجيل الحضور',
  '/recitations': 'تسجيل التسميع',
  '/assistant': 'مساعد المشرف',
  '/edit-profile': 'ملفي',
  '/sheikh-edit-profile': 'ملفي',
  '/online-exams': 'اختباراتي',
  '/bulk-operations': 'عمليات جماعية',
  '/admin-rankings': 'ترتيب الطلاب',
  '/admin-analytics': 'التحليلات',
  '/technical-supervision/young-hafiz': 'الحافظ الصغير',
  '/technical-supervision/tajweed': 'التلاوة والتجويد',
  '/technical-supervision/mufassal': 'المفصّل الإداري',
  '/annual-competition': 'المسابقة السنوية',
};
const DETAIL_TITLES = { student: 'صفحة الطالب', 'student-record': 'سجل الطالب' };

// عنوان الشريط العلوي. exact: العنوان نفسه مكتوب أعلى الصفحة فنخفيه هناك
export const phoneTitle = (pathname, navItems) => {
  const exact = TITLES[pathname] || navItems.find((i) => i.to === pathname && i.to !== '/dashboard')?.label;
  if (exact) return { text: exact, exact: true };
  return { text: DETAIL_TITLES[pathname.split('/')[1]] || 'مركز الفاروق', exact: false };
};
