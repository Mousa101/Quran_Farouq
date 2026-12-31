// لكل نوع حساب رابط دخول وتسجيل مستقل (بلا أزرار اختيار في الصفحات):
// /login/student · /login/teacher · /login/admin  و  /register/student · /register/teacher · /register/admin
export const ROLE_SLUGS = { admin: 'admin', sheikh: 'teacher', student: 'student' };

const LAST_ROLE_KEY = 'last_login_role';

export const loginPathFor = (role) => `/login/${ROLE_SLUGS[role] || 'student'}`;
export const registerPathFor = (role) => `/register/${ROLE_SLUGS[role] || 'student'}`;

// نتذكّر دور آخر دخول لنعيد المستخدم إلى صفحة دخوله هو عند الخروج أو انتهاء الجلسة
export const rememberLoginRole = (role) => {
  try { localStorage.setItem(LAST_ROLE_KEY, role); } catch (e) { /* التخزين غير متاح */ }
};

// دور آخر من دخل من هذا الجهاز، أو null إن لم يدخل منه أحد بعد
export const lastLoginRole = () => {
  try {
    const role = localStorage.getItem(LAST_ROLE_KEY);
    return ROLE_SLUGS[role] ? role : null;
  } catch (e) { return null; /* التخزين غير متاح */ }
};

export const lastLoginPath = () => loginPathFor(lastLoginRole());
