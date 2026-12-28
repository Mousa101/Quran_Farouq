import { NAV_ITEMS, offPaths } from './navItems';

// محتوى «إعدادات العرض» المشترك بين الموقع والجوال

// أقسام مطفأة افتراضيًا (UI_FEATURES في الخادم)
export const FEATURES = [
  { key: 'homework', label: 'الواجبات', hint: 'يراها المشرفون والطلاب' },
  { key: 'exams', label: 'الاختبارات', hint: 'يراها المشرفون والطلاب' },
  { key: 'fees', label: 'المستحقات المالية', hint: 'يراها الطالب' },
  { key: 'student_rank', label: 'ترتيب الطالب في مجموعته', hint: 'يراه الطالب في «نقاطي»' },
];

export const NOTIFICATION_TYPES = [
  { key: 'system', label: 'إشعارات النظام', hint: 'التسميع والحضور والنقاط والإنذارات' },
  { key: 'announcement', label: 'الإعلانات والرسائل الجماعية', hint: 'إعلانات الإدارة ورسائل المشرف لطلابه' },
  { key: 'chat', label: 'تنبيهات المحادثة', hint: 'عند وصول رسالة جديدة في المحادثة' },
];

// الإشعارات تُدار من قسمها الخاص، والرئيسية لا تُخفى، والقسم المطفأ لا يحتاج إخفاءً
export const configurableItems = (role, settings) => {
  const off = offPaths(settings);
  return NAV_ITEMS[role].filter((i) => i.to !== '/dashboard' && i.to !== '/notifications' && !off.includes(i.to));
};
