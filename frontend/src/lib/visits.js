import { jordanToday } from './day';

// زيارات الدروس: ما يشترك فيه نموذج الزيارة وتقريرها وقائمتها في الجوال

export const VISIT_NOTES = [['strengths', 'نقاط القوة'], ['improvements', 'فرص التحسين'], ['recommendations', 'التوصيات'], ['general_notes', 'ملاحظات عامة']];

const NUMBERS = ['students_total', 'students_present', 'students_recited'];
const EMPTY = {
  sheikh_id: '', group_id: '', date: '', time_from: '', time_to: '', visit_type: 'مجدولة', lesson_type: 'حفظ ومراجعة',
  students_total: '', students_present: '', students_recited: '', ratings: {}, item_notes: {},
  strengths: '', improvements: '', recommendations: '', general_notes: '', follow_up_date: '',
};

// بلا زيارة: نموذج جديد بتاريخ اليوم
export const visitForm = (visit) => (visit
  ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, visit[k] ?? EMPTY[k]]))
  : { ...EMPTY, date: jordanToday() });

// ما يُرسل إلى الخادم. status: draft أو final
export const visitBody = (form, status) => ({
  ...form,
  ...Object.fromEntries(NUMBERS.map((k) => [k, form[k] === '' || form[k] == null ? null : Number(form[k])])),
  group_id: form.group_id || null,
  follow_up_date: form.follow_up_date || null,
  status,
});

export const followUpDue = (v) => v.status === 'final' && !!v.follow_up_date && !v.follow_up_done && v.follow_up_date <= jordanToday();

// نسبة التقدير كما يحسبها الخادم (بايثون يقرّب النصف إلى أقرب عدد زوجي)
export const ratingsPercent = (ratings) => {
  const values = Object.values(ratings);
  if (!values.length) return null;
  const exact = (values.reduce((a, b) => a + b, 0) / (4 * values.length)) * 100;
  const near = Math.round(exact);
  return exact % 1 === 0.5 && near % 2 ? near - 1 : near;
};
