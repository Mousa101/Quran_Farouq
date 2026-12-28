import { formatDate, weekdayName } from './utils';

// ثلاثة أنواع: admin_sheikh (الإدارة ومشرف)، student_admin (الطالب والإدارة)، student_room (الطالب ومشرفه، وتطّلع الإدارة).
// معاملات المحادثة نفسها في رابط الصفحة وفي طلبات الخادم.
export const convoQuery = (c) => (c.type === 'admin_sheikh'
  ? `sheikh_id=${c.sheikh_id}`
  : `student_id=${c.student_id}${c.type === 'student_admin' ? '&channel=admin' : ''}`);

export const convoFromParams = (params) => {
  if (params.get('sheikh_id')) return { type: 'admin_sheikh', sheikh_id: params.get('sheikh_id') };
  if (params.get('student_id')) return { type: params.get('channel') === 'admin' ? 'student_admin' : 'student_room', student_id: params.get('student_id') };
  return null;
};

export const ROLE_LABEL = { student: 'الطالب', sheikh: 'المشرف', admin: 'الإدارة' };

// مع من هذه المحادثة، حسب من ينظر إليها
export const convoPeer = (c, role) => {
  if (c.type === 'admin_sheikh') {
    return role === 'admin' ? { kind: 'sheikh', name: c.sheikh_name, about: 'مشرف' } : { kind: 'admin', name: 'الإدارة', about: 'محادثة خاصة مع الإدارة' };
  }
  if (role === 'student') {
    return c.type === 'student_admin' ? { kind: 'admin', name: 'الإدارة', about: 'محادثة خاصة' } : { kind: 'sheikh', name: c.sheikh_name, about: 'مشرفك' };
  }
  if (role === 'admin' && c.type === 'student_room') return { kind: 'student', name: c.student_name, about: 'محادثة الطالب مع مشرفه', tag: 'مع مشرفه' };
  return { kind: 'student', name: c.student_name, about: 'طالب' };
};

// سطر أعلى المحادثة، لمحادثة الطالب مع الإدارة وحدها
export const convoAudience = (c) => (c.type === 'student_admin' ? 'محادثة خاصة بين الطالب والإدارة، ولا يراها المشرف' : null);

export const timeOf = (value) => formatDate(value, { withTime: true }).split(' ').slice(1).join(' ').replace(/^0/, '');

const DAY_MS = 86400000;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const dayLabel = (value) => {
  const date = new Date(value);
  const ago = Math.round((midnight(new Date()) - midnight(date)) / DAY_MS);
  if (ago <= 0) return 'اليوم';
  if (ago === 1) return 'أمس';
  return ago < 7 ? weekdayName(date) : formatDate(date);
};
// في القائمة: الساعة لرسائل اليوم، واليوم لما قبله
export const listTime = (value) => (dayLabel(value) === 'اليوم' ? timeOf(value) : dayLabel(value));
