import { isValidPhone, normalizePhone, phoneError, PHONE_PLACEHOLDER, SCHOOL_GRADES } from '../../lib/constants';
import { DateField, decimal, digits, FormCard, FormRow, TextField } from './FormParts';
import { Pick } from './ListParts';

// حقول البيانات الشخصية بعد الاسم: نفسها في «ملفي» وفي إنشاء الحساب.
// أسماء القيم كما في الخادم. checked: بعد أول محاولة حفظ تُعلَّم الحقول غير الصحيحة

const MAX_YEARS = 50;

export const phonesOf = (own) => [['student_phone', own ? 'هاتفي' : 'هاتف الطالب'], ['father_phone', 'هاتف الأب'], ['mother_phone', 'هاتف الأم']];

const PhoneField = ({ name, label, form, set, checked }) => (
  <TextField label={label} value={form[name] || ''} onChange={(e) => set({ [name]: normalizePhone(e.target.value) })} bad={checked && !isValidPhone(form[name])}
    dir="ltr" type="tel" inputMode="tel" placeholder={PHONE_PLACEHOLDER} data-testid={`profile-${name}`} />
);

const DateRow = ({ id, name, label, form, set }) => (
  <FormRow label={label} htmlFor={id}><DateField id={id} label={label} value={form[name] || ''} onChange={(value) => set({ [name]: value })} /></FormRow>
);
const Birth = (props) => <DateRow {...props} id="profile-birth" name="birth_date" label="تاريخ الميلاد" />;
const Joined = (props) => <DateRow {...props} id="profile-join" name="join_date" label="تاريخ الالتحاق بالمركز" />;

const Mosque = ({ form, set }) => (
  <TextField label="المسجد" value={form.mosque_name || ''} onChange={(e) => set({ mosque_name: e.target.value })} placeholder="اكتب اسم المسجد" data-testid="profile-mosque" />
);

// ترجع رسالة أول خطأ، أو null
export const studentProblem = (form, own) => phoneError(phonesOf(own).map(([k, label]) => [label, form[k]]));
const badYears = (form) => Number(form.experience_years) > MAX_YEARS;
export const teacherProblem = (form, own) => phoneError([[own ? 'هاتفي' : 'رقم الهاتف', form.student_phone]]) || (badYears(form) ? `سنوات الخبرة ${MAX_YEARS} على الأكثر` : null);

// joined: مع تاريخ الالتحاق (عند إنشاء الحساب)
export const StudentFields = ({ own, joined, ...props }) => {
  const { form, set } = props;
  return (
    <>
      {phonesOf(own).map(([key, label]) => <PhoneField key={key} name={key} label={label} {...props} />)}
      <FormCard>
        <Birth {...props} />
        {joined && <Joined {...props} />}
      </FormCard>
      <TextField label="المدرسة" value={form.school_name || ''} onChange={(e) => set({ school_name: e.target.value })} data-testid="profile-school" />
      <Pick value={form.school_grade || ''} onChange={(school_grade) => set({ school_grade })} label="الصف الدراسي" testId="profile-grade" className="block"
        options={[['', 'اختر الصف'], ...[...new Set([...SCHOOL_GRADES, form.school_grade].filter(Boolean))].map((g) => [g, g])]} />
      <TextField label="المعدل الدراسي (%)" inputMode="decimal" value={form.school_average || ''} onChange={(e) => set({ school_average: decimal(e.target.value) })} data-testid="profile-average" />
      <Mosque {...props} />
    </>
  );
};

export const TeacherFields = (props) => {
  const { form, set, checked, own, joined = true } = props;
  return (
    <>
      <PhoneField name="student_phone" label={own ? 'هاتفي' : 'رقم الهاتف'} form={form} set={set} checked={checked} />
      <TextField label="التخصص" value={form.specialization || ''} onChange={(e) => set({ specialization: e.target.value })} placeholder="مثال: تجويد، حفظ" data-testid="profile-specialization" />
      <TextField label="سنوات الخبرة" value={form.experience_years || ''} onChange={(e) => set({ experience_years: digits(e.target.value, MAX_YEARS) })} bad={checked && badYears(form)} inputMode="numeric" data-testid="profile-years" />
      <Mosque {...props} />
      <FormCard>
        <Birth {...props} />
        {joined && <Joined {...props} />}
      </FormCard>
    </>
  );
};

export const yearsValue = (years) => (years === '' || years == null ? null : Number(years));
