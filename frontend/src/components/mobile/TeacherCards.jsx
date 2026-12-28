import { countAr } from '../../lib/arabicCount';
import { formatDate } from '../../lib/utils';
import { FormCard } from './FormParts';
import { birthText } from './ProfileParts';
import { Line } from './StudentParts';

const yearsText = (years) => {
  if (years == null || years === '') return null;
  return Number(years) === 0 ? 'أقل من سنة' : countAr(Number(years), ['سنة واحدة', 'سنتان', 'سنوات', 'سنة']);
};

// بيانات المشرف الشخصية كلها. own: يراها المشرف لنفسه. وعند الإدارة رقمه في أزرار التواصل لا هنا
const TeacherCards = ({ data, own }) => (
  <>
    <FormCard title="في المركز" data-testid="profile-center">
      <Line label="التخصص">{data.specialization}</Line>
      <Line label="سنوات الخبرة">{yearsText(data.experience_years)}</Line>
      <Line label="تاريخ الالتحاق">{data.join_date && formatDate(data.join_date)}</Line>
      <Line label="البريد للدخول" ltr>{data.email}</Line>
    </FormCard>
    <FormCard title={own ? 'عنّي' : 'بيانات شخصية'} data-testid="profile-me">
      {own && <Line label="هاتفي" ltr={!!data.student_phone}>{data.student_phone}</Line>}
      <Line label="تاريخ الميلاد">{birthText(data.birth_date)}</Line>
      <Line label="المسجد">{data.mosque_name}</Line>
    </FormCard>
  </>
);

export default TeacherCards;
