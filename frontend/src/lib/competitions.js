import { countAr } from './arabicCount';

export const COMPETITION_TYPES = [['young_hafiz', 'الحافظ الصغير'], ['annual', 'السنوية'], ['custom', 'مخصّصة']];

// معايير المسابقة كما يحسبها الخادم (score_student). للجوال: short في القوائم، وask عنوان الحقل، وstart قيمته عند تشغيل المعيار
export const CRITERIA = [
  { key: 'age', label: 'الفئة العمرية', short: 'العمر', fields: [{ name: 'min_age', label: 'أدنى عمر', ask: 'من عمر', start: 8, max: 99 }, { name: 'max_age', label: 'أقصى عمر', ask: 'إلى عمر', start: 12, max: 99 }] },
  { key: 'memorized', label: 'الأجزاء المحفوظة', short: 'الحفظ', fields: [{ name: 'min_juz', label: 'أدنى أجزاء', ask: 'يحفظ على الأقل (جزء)', start: 3, max: 30 }] },
  { key: 'weak', label: 'الأجزاء الضعيفة', short: 'الأجزاء الضعيفة', fields: [{ name: 'max_weak', label: 'أقصى ضعيف', ask: 'أجزاؤه الضعيفة لا تزيد على', start: 0, max: 30 }] },
  { key: 'accuracy', label: 'دقة التسميع', short: 'دقة التسميع', fields: [{ name: 'max_avg_errors', label: 'أقصى متوسط أخطاء', ask: 'متوسط الأخطاء لا يزيد على', start: 2, max: 99 }] },
  { key: 'attendance', label: 'نسبة الحضور %', short: 'الحضور', fields: [{ name: 'min_rate', label: 'أدنى نسبة %', ask: 'حضوره على الأقل (%)', start: 70, max: 100 }] },
  { key: 'points', label: 'مجموع النقاط', short: 'النقاط', fields: [{ name: 'min_points', label: 'أدنى نقاط', ask: 'نقاطه على الأقل', start: 100, max: 99999 }] },
  { key: 'tests', label: 'اجتياز الاختبارات', short: 'اختبار المفصّل', fields: [] },
];

export const PRESETS = {
  young_hafiz: {
    age: { enabled: true, required: true, weight: 2, min_age: 8, max_age: 12 },
    memorized: { enabled: true, required: true, weight: 2, min_juz: 3 },
    weak: { enabled: true, required: false, weight: 1, max_weak: 0 },
    accuracy: { enabled: true, required: false, weight: 1, max_avg_errors: 2 },
    attendance: { enabled: true, required: false, weight: 1, min_rate: 70 },
    tests: { enabled: true, required: false, weight: 1 },
  },
  annual: {
    memorized: { enabled: true, required: true, weight: 3, min_juz: 5 },
    weak: { enabled: true, required: false, weight: 1, max_weak: 0 },
    accuracy: { enabled: true, required: false, weight: 2, max_avg_errors: 1 },
    attendance: { enabled: true, required: false, weight: 1, min_rate: 70 },
    points: { enabled: true, required: false, weight: 1, min_points: 100 },
    tests: { enabled: true, required: false, weight: 1 },
  },
  custom: {},
};

const JUZ = ['جزء واحد', 'جزءان', 'أجزاء', 'جزءًا'];
const YEARS = ['سنة واحدة', 'سنتان', 'سنوات', 'سنة'];
const POINTS = ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'];
// 2.9 لا جمع لها: «2.9 جزء»
const many = (n, forms, one) => (Number.isInteger(n) ? countAr(n, forms) : `${n} ${one}`);
const juz = (n) => many(n, JUZ, 'جزء');
const num = (v) => (v === '' || v == null ? null : Number(v));

// المعايير المشغّلة وحدها، بأرقام وترتيب ثابت: للحفظ وللمقارنة
export const cleanCriteria = (criteria) => Object.fromEntries(CRITERIA.filter(({ key }) => criteria?.[key]?.enabled).map(({ key, fields }) => {
  const c = criteria[key];
  return [key, { enabled: true, required: !!c.required, weight: Number(c.weight) || 1, ...Object.fromEntries(fields.map(({ name }) => [name, num(c[name])])) }];
}));

// المطلوب في معيار، بالكلام
export const targetText = (key, c) => {
  const [min, max] = [num(c.min_age), num(c.max_age)];
  if (key === 'age') return min && max != null ? (min === max ? many(min, YEARS) : `من ${min} إلى ${many(max, YEARS)}`) : max != null ? `${many(max, YEARS)} فأقل` : min ? `${many(min, YEARS)} فأكثر` : 'أي عمر';
  if (key === 'memorized') return num(c.min_juz) ? `${juz(num(c.min_juz))} فأكثر` : 'أي مقدار';
  if (key === 'weak') return num(c.max_weak) ? `لا تزيد على ${num(c.max_weak)}` : 'لا أجزاء ضعيفة';
  if (key === 'accuracy') return num(c.max_avg_errors) ? `لا يزيد متوسط الأخطاء على ${num(c.max_avg_errors)}` : 'بلا أخطاء';
  if (key === 'attendance') return num(c.min_rate) ? `${num(c.min_rate)}% فأكثر` : 'أي نسبة';
  if (key === 'points') return num(c.min_points) ? `${many(num(c.min_points), POINTS)} فأكثر` : 'أي عدد';
  return 'اجتياز اختبار المفصّل';
};

// ما عند الطالب في المعيار نفسه. metrics من الخادم
export const valueText = (key, m) => {
  if (key === 'age') return m.age == null ? 'تاريخ ميلاده غير مسجّل' : `عمره ${many(m.age, YEARS)}`;
  if (key === 'memorized') return m.memorized_juz ? `يحفظ ${juz(m.memorized_juz)}` : 'لا حفظ مسجّل';
  if (key === 'weak') return m.weak_count ? `عنده ${m.weak_count === 1 ? 'جزء ضعيف' : `${m.weak_count} من الأجزاء الضعيفة`}` : 'لا أجزاء ضعيفة';
  if (key === 'accuracy') return m.avg_errors == null ? 'لا تسميع مسجّل' : m.avg_errors ? `متوسط الأخطاء ${m.avg_errors} في التسميع` : 'تسميعه بلا أخطاء';
  if (key === 'attendance') return `حضوره ${m.attendance_rate}%`;
  if (key === 'points') return m.points ? many(m.points, POINTS, 'نقطة') : 'بلا نقاط';
  if (!m.tests_passed) return 'لم يجتزه';
  return m.admin_mufassal_juz ? `اجتازه في ${juz(m.admin_mufassal_juz)}` : 'اجتازه';
};

// أول خطأ في المعايير: [المعيار، الرسالة]، أو undefined
export const criteriaProblem = (criteria) => {
  const on = cleanCriteria(criteria);
  if (Object.keys(on).length === 0) return [null, 'شغّل معيارًا واحدًا على الأقل'];
  const over = CRITERIA.filter(({ key }) => on[key]).flatMap(({ key, fields }) => fields.filter((f) => on[key][f.name] > f.max).map((f) => [key, `${f.ask}: أكبر رقم ${f.max}`]))[0];
  if (over) return over;
  const { min_age: min, max_age: max } = on.age || {};
  return min != null && max != null && min > max ? ['age', 'العمر الأول أكبر من الثاني'] : undefined;
};
