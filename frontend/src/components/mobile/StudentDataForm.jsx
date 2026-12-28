import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { StudentFields, studentProblem } from './DataFields';
import { TextField } from './FormParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { PhotoField } from './ProfileParts';

const FIELDS = ['name', 'student_phone', 'father_phone', 'mother_phone', 'birth_date', 'school_name', 'school_grade', 'school_average', 'mosque_name'];

// بيانات الطالب الشخصية: يعدّلها الطالب لنفسه (own، ومعها صورته)، أو المشرف والمدير له.
// المجموعة ومستوى التجويد والبريد ليست هنا. onSubmit(body) يحفظ ويحدّث الصفحة
const StudentDataForm = ({ data, open, onClose, onSubmit, own }) => {
  const [form, setForm] = useState({});
  const [reading, setReading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  const start = useRef(data);
  start.current = data;
  useEffect(() => {
    if (!open) return;
    const p = start.current;
    setForm(Object.fromEntries([...FIELDS, ...(own ? ['profile_image'] : [])].map((k) => [k, p[k] || ''])));
    setChecked(false);
  }, [open, own]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    setChecked(true);
    const problem = !form.name.trim() ? (own ? 'اكتب اسمك' : 'اكتب اسم الطالب') : studentProblem(form, own);
    if (problem) { toast.error(problem); return; }
    await save(async () => {
      await onSubmit({ ...form, name: form.name.trim() });
      toast.success(own ? 'حُفظت بياناتك' : 'حُفظت بيانات الطالب');
      onClose();
    }, 'لم تُحفظ البيانات');
  };

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={own ? 'تعديل بياناتي' : 'تعديل بيانات الطالب'} subtitle={own ? undefined : data.name} testId="profile-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={reading} data-testid="profile-save">حفظ</MainButton>}>
      {own && <PhotoField role="student" value={form.profile_image} onChange={(profile_image) => set({ profile_image })} reading={reading} setReading={setReading} />}
      <TextField label="الاسم" value={form.name || ''} onChange={(e) => set({ name: e.target.value })} bad={checked && !form.name?.trim()} className="font-bold" data-testid="profile-name" />
      <StudentFields own={own} form={form} set={set} checked={checked} />
    </PhoneSheet>
  );
};

export default StudentDataForm;
