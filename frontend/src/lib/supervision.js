import { normAr } from './arabicText';

// ملفات الإشراف الفني: الحافظ الصغير، والتلاوة والتجويد، والمفصّل الإداري، والمسابقة السنوية (annual، كشف لكل سنة)

export const TAJWEED_LEVELS = ['تلاوة عامة', 'تمهيدية', 'متوسطة', 'متقدمة', 'إجازة', 'اتقان', 'سند غيبي', 'روايات أخرى'];
export const MUFASSAL_LEVELS = ['5 أجزاء', '10 أجزاء', '15 جزءًا', '20 جزءًا', '25 جزءًا', '30 جزءًا'];
export const ANNUAL_LEVELS = ['جزء واحد', '3 أجزاء', '5 أجزاء', '10 أجزاء', '15 جزءًا', '20 جزءًا', '25 جزءًا', 'القرآن كاملًا'];
// نتائج دورة التجويد، وغيرها له نتيجة واحدة
export const TAJWEED_RESULTS = [['theory_passed', 'نظري'], ['practical_passed', 'عملي'], ['memorization_passed', 'حفظ'], ['overall_passed', 'الحالة العامة']];

// levels: قائمة ثابتة، أو suggest: اقتراحات لمستوى يُكتب. fields: ما فيه غير الاسم والمستوى والتاريخ والمشارك والهاتف والملاحظات
export const RECORD_FILES = {
  young_hafiz: { title: 'الحافظ الصغير', date: 'تاريخ الحصول عليها', place: 'مكان الحصول عليها', results: [], suggest: ['3 أجزاء', '4 أجزاء', '5 أجزاء'],
    fields: ['juz_count', 'score', 'place', 'residence', 'national_id', 'birth_date', 'school_grade'] },
  tajweed: { title: 'التلاوة والتجويد', date: 'تاريخ الحصول عليها', place: 'مكان الحصول عليها', results: TAJWEED_RESULTS, levels: TAJWEED_LEVELS,
    fields: ['teacher', 'place', 'birth_date', 'school_grade'] },
  mufassal: { title: 'المفصّل الإداري', date: 'تاريخ الاختبار', place: 'الجهة المختبِرة', results: [['overall_passed', 'النتيجة']], levels: MUFASSAL_LEVELS,
    fields: ['score', 'place', 'residence', 'national_id', 'birth_date', 'school_grade'] },
  annual: { title: 'المسابقة السنوية', date: 'تاريخ المسابقة', results: [['overall_passed', 'النتيجة']], suggest: ANNUAL_LEVELS,
    fields: ['score', 'residence', 'national_id'] },
};

const TEXTS = ['full_name', 'level', 'teacher', 'obtained_date', 'place', 'source', 'group_id', 'phone', 'residence', 'national_id', 'birth_date', 'school_grade', 'notes'];
const RESULT_KEYS = TAJWEED_RESULTS.map(([key]) => key);

// سجل المسابقة السنوية بأسماء حقول الملفات الأخرى
export const fromAnnual = (r) => ({ ...r, full_name: r.student_name, obtained_date: r.competition_date, overall_passed: r.passed });

// النتيجة التي تطابق العلامة تبقى «حسب العلامة»، فتتغير معها إن عُدّلت العلامة
export const annualChoice = (passed, score, passMark) => (passed == null || (score != null && passed === (score >= passMark)) ? '' : passed ? 'passed' : 'failed');

export const recordForm = (kind, from, passMark) => {
  const r = from || {}; // سجل جديد
  return {
    ...Object.fromEntries(TEXTS.map((k) => [k, r[k] || ''])),
    student_id: r.student_id || null,
    score: String(r.score ?? ''),
    juz_count: String(r.juz_count ?? ''),
    ...Object.fromEntries(RESULT_KEYS.map((k) => [k, r[k] == null ? '' : r[k] ? 'passed' : 'failed'])),
    ...(kind === 'annual' && { overall_passed: annualChoice(r.overall_passed, r.score, passMark) }),
  };
};

export const recordBody = (kind, form, year) => {
  const number = (v) => (v === '' ? null : Number(v));
  const body = {
    ...Object.fromEntries(TEXTS.map((k) => [k, form[k].trim() || null])),
    student_id: form.student_id, score: number(form.score), juz_count: number(form.juz_count),
    ...Object.fromEntries(RESULT_KEYS.map((k) => [k, form[k] === '' ? null : form[k] === 'passed'])),
    group_id: form.source === 'center' ? form.group_id || null : null,
  };
  if (kind !== 'annual') return { ...body, kind };
  return { ...body, year, student_name: body.full_name, competition_date: body.obtained_date, passed: body.overall_passed };
};

// الاسم نفسه (وبالمستوى نفسه حيث للملف مستويات) مسجَّل من قبل
export const sameRecord = (kind, form, rows, id) => !!form.full_name.trim() && rows.some((r) => r.id !== id && normAr(r.full_name) === normAr(form.full_name)
  && (!RECORD_FILES[kind].levels || (r.level || '') === form.level));
