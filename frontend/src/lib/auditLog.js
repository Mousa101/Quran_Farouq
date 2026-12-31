import { countAr } from './arabicCount';
import { formatDate } from './utils';

// أسماء عمليات السجل. المفتاح: العملية، أو «العملية:نوع الهدف» حين يختلف الاسم باختلافه.
// كل عملية جديدة تُسجَّل في الخادم (log_admin_action) يُضاف اسمها هنا. gone: حذف أو تصفير لا رجوع عنه
const GROUPS = {
  'الطلاب': {
    student_edit: ['تعديل بيانات طالب'],
    warning: ['إنذار'],
    transfer_fresh_start: ['نقل طالب مع بداية جديدة', 'gone'],
    'user_delete:student': ['حذف طالب', 'gone'],
  },
  'النقاط والرسوم': {
    points_bonus: ['نقاط إضافية'],
    points_deduction: ['خصم نقاط'],
    points_freeze: ['تجميد نقاط'],
    points_reset: ['تصفير نقاط', 'gone'],
    recompute_points: ['إعادة احتساب نقاط'],
    points_config: ['تعديل نظام النقاط'],
    generate_fees: ['توليد رسوم'],
  },
  'الحسابات': {
    account_activate: ['تفعيل حساب'],
    activation_code_new: ['رمز تفعيل جديد'],
    password_reset: ['إعادة تعيين كلمة المرور'],
    'user_delete:pending': ['حذف طلب تسجيل', 'gone'],
    'create:sheikh': ['إضافة مشرف جديد'],
    user_update: ['تعديل بيانات المشرف'],
    'user_delete:sheikh': ['حذف مشرف', 'gone'],
    'create:assistant': ['إنشاء حساب مدير مساعد'],
    'update:assistant': ['تعديل مدير مساعد'],
    'delete:assistant': ['حذف حساب مدير مساعد', 'gone'],
  },
  'المشرفون': {
    alert: ['تنبيه تأخّر تسجيل الحضور'],
    delete_observation: ['حذف زيارة درس', 'gone'],
  },
  'المهام والمستندات': {
    create_task_category: ['إضافة تصنيف مهام'],
    delete_task_category: ['حذف تصنيف مهام', 'gone'],
    delete_task: ['حذف مهمة', 'gone'],
    delete_meeting: ['حذف اجتماع', 'gone'],
    upload_document: ['رفع مستند'],
    delete_document: ['حذف مستند', 'gone'],
  },
  'الإشراف الفني والمسابقات': {
    'create:supervision_record': ['إضافة سجل'],
    'delete:supervision_record': ['حذف سجل', 'gone'],
    supervision_import: ['استيراد'],
    mufassal_from_assessments: ['إضافة'],
    annual_competition_import: ['استيراد كشف المسابقة السنوية'],
  },
  'الإدارة': {
    term_reset: ['إغلاق الفصل', 'gone'],
    delete_term: ['حذف الفصل', 'gone'],
    holiday_add: ['إضافة عطلة'],
    holiday_delete: ['حذف عطلة'],
    'chat_delete:chat': ['حذف محادثة', 'gone'],
    'chat_delete:chat_message': ['حذف رسالة', 'gone'],
    ui_settings: ['تعديل إعدادات العرض والإشعارات'],
    audit_clear: ['تصفير سجل العمليات', 'gone'],
  },
};
const ACTIONS = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, list]) => Object.entries(list).map(([key, [label, gone]]) => [key, { label, group, gone: !!gone }])));
const OTHER = { label: 'عملية أخرى', group: 'أخرى', gone: false };

const isRequest = (log) => log.action === 'user_delete' && (log.details || '').includes('طلب تسجيل');
const infoOf = (log) => ACTIONS[isRequest(log) ? 'user_delete:pending' : `${log.action}:${log.target_type}`] || ACTIONS[log.action] || OTHER;
export const auditLabel = (log) => infoOf(log).label;

// ما بقي من التفاصيل بعد حذف ما يكرّر اسم العملية أو صاحبها
const rest = (text, said) => (said && text.startsWith(said) ? text.slice(said.length).replace(/^[\s:—]+/, '') : text);

// الأعداد محفوظة مع مفرد دائمًا («5 طالب»)، فتُعرض بصيغتها الصحيحة
const COUNTED = {
  'طالب': ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا'],
  'مشرف': ['مشرف واحد', 'مشرفين', 'مشرفين', 'مشرفًا'],
  'صلاحية': ['صلاحية واحدة', 'صلاحيتان', 'صلاحيات', 'صلاحية'],
  'رسم': ['رسم واحد', 'رسمين', 'رسوم', 'رسمًا'],
  'مهمة': ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'],
  'نقطة': ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'],
  'رسالة': ['رسالة واحدة', 'رسالتان', 'رسائل', 'رسالة'],
  'سجل': ['سجل واحد', 'سجلين', 'سجلات', 'سجلًا'],
};
const COUNT = new RegExp(`(\\d+) (${Object.keys(COUNTED).join('|')})(?=[\\s،()]|$)`, 'g');
const wellCounted = (text) => text.replace(COUNT, (_, n, word) => countAr(+n, COUNTED[word]));
const POINTS = ['points_bonus', 'points_deduction', 'points_freeze']; // تفاصيلها: العدد ثم السبب

// السطر كما يُعرض: العملية، ومن تخصّه، وتفاصيلها
export const describeAudit = (log) => {
  const info = infoOf(log);
  const name = /^\d{4}-\d{2}-\d{2}$/.test(log.target_name || '') ? formatDate(log.target_name) : log.target_name || '';
  let note = isRequest(log) ? '' : rest(rest(log.details || '', info.label), name).replace(/^\((.*)\)$/, '$1');
  if (POINTS.includes(log.action)) note = note.replace(/^(\d+)/, '$1 نقطة').replace(/ — بدون سبب$/, '');
  return { ...info, name, note: wellCounted(note) };
};

// مجموعات أسماء العمليات بترتيب عرضها في التصفية
export const AUDIT_GROUPS = [...Object.keys(GROUPS), OTHER.group];
