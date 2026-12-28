// قوائم ثابتة مشتركة عبر التطبيق (لتوحيد صيغة الكتابة وضمان عمل الفلاتر)

// #1 — نطاق البريد الثابت (المستخدم يكتب الاسم فقط ويُضاف تلقائياً)
export const EMAIL_DOMAIN = '@faroq.com';
export const emailLocalPart = (email) => (email || '').split('@')[0];
export const buildEmail = (localPart) => {
  const local = (localPart || '').trim().split('@')[0];
  return local ? local + EMAIL_DOMAIN : '';
};

// المثال الافتراضي للبريد في كل الحقول
export const EMAIL_PLACEHOLDER = 'example@faroq.com';

// أرقام الهواتف الأردنية: 07 ثم 7 أو 8 أو 9 ثم سبعة أرقام (مثال: 0791234567)
export const PHONE_PLACEHOLDER = '079XXXXXXX';
// ٠-٩ من لوحة المفاتيح العربية إلى 0-9
export const latinDigits = (value) => value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
export const normalizePhone = (value) => {
  let digits = latinDigits(value || '').replace(/[^0-9+]/g, '');
  if (digits.startsWith('+962')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('00962')) digits = '0' + digits.slice(5);
  else if (digits.startsWith('962')) digits = '0' + digits.slice(3);
  return digits.replace(/\+/g, '').slice(0, 10);
};
// للعرض والاتصال: الرقم الأردني محليًا (07...) مهما كُتبت مقدمته (962+)، وغير الأردني كما هو
export const localPhone = (value) => {
  const number = latinDigits(String(value || '')).replace(/[^0-9+]/g, '');
  const jordanian = number.match(/^(?:\+|00)?962(\d+)$/);
  if (jordanian) return `0${jordanian[1].replace(/^0/, '')}`;
  return /^7[789]\d{7}$/.test(number) ? `0${number}` : number;
};
// الرقم كما يطلبه رابط واتساب (مقدمة الدولة بلا +)، أو '' لما ليس رقم جوال كالهاتف الأرضي
export const whatsappNumber = (value) => {
  const number = localPhone(value);
  if (/^07[789]\d{7}$/.test(number)) return `962${number.slice(1)}`;
  return number.match(/^(?:\+|00)([1-9]\d{7,14})$/)?.[1] || '';
};
export const isValidPhone = (value) => !value || /^07[789][0-9]{7}$/.test(value);
// يرجع رسالة خطأ لأول رقم غير صالح، أو null إذا كانت كل الأرقام صالحة
export const phoneError = (phones) => {
  for (const [label, value] of phones) {
    if (!isValidPhone(value)) return `${label} غير صحيح — يجب أن يكون رقمًا أردنيًا من 10 أرقام يبدأ بـ 077 أو 078 أو 079`;
  }
  return null;
};

// #4 — قائمة الصفوف الدراسية بصيغة كتابة موحّدة (لضمان دقة التصفية في التقارير)
export const SCHOOL_GRADES = [
  'الصف الأول',
  'الصف الثاني',
  'الصف الثالث',
  'الصف الرابع',
  'الصف الخامس',
  'الصف السادس',
  'الصف السابع',
  'الصف الثامن',
  'الصف التاسع',
  'الصف العاشر',
  'الصف الحادي عشر',
  'الصف الثاني عشر',
];

// مفاتيح مسودات النصوص الطويلة في الجهاز (useDraft)، تُمسح عند الخروج من الحساب
export const DRAFT_PREFIX = 'draft:';
