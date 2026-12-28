import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { TeacherFields, teacherProblem, yearsValue } from './DataFields';
import { TextField } from './FormParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { PhotoField } from './ProfileParts';

const FIELDS = ['name', 'student_phone', 'birth_date', 'mosque_name', 'specialization', 'experience_years', 'join_date'];

// بيانات المشرف: يعدّلها لنفسه (own، ومعها صورته)، أو الإدارة له. onSubmit(body) يحفظ ويحدّث الصفحة
const TeacherDataForm = ({ data, open, onClose, onSubmit, own }) => {
  const [form, setForm] = useState({});
  const [reading, setReading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  const start = useRef(data);
  start.current = data;
  useEffect(() => {
    if (!open) return;
    setForm(Object.fromEntries([...FIELDS, ...(own ? ['profile_image'] : [])].map((k) => [k, String(start.current[k] ?? '')])));
    setChecked(false);
  }, [open, own]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async () => {
    setChecked(true);
    const problem = !form.name.trim() ? (own ? 'اكتب اسمك' : 'اكتب اسم المشرف') : teacherProblem(form, own);
    if (problem) { toast.error(problem); return; }
    await save(async () => {
      await onSubmit({ ...form, name: form.name.trim(), experience_years: yearsValue(form.experience_years) });
      toast.success(own ? 'حُفظت بياناتك' : 'حُفظت بيانات المشرف');
      onClose();
    }, 'لم تُحفظ البيانات');
  };

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={own ? 'تعديل بياناتي' : 'تعديل بيانات المشرف'} subtitle={own ? undefined : data?.name} testId="profile-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={reading} data-testid="profile-save">حفظ</MainButton>}>
      {own && <PhotoField role="sheikh" value={form.profile_image} onChange={(profile_image) => set({ profile_image })} reading={reading} setReading={setReading} />}
      <TextField label="الاسم" value={form.name || ''} onChange={(e) => set({ name: e.target.value })} bad={checked && !form.name?.trim()} className="font-bold" data-testid="profile-name" />
      <TeacherFields own={own} form={form} set={set} checked={checked} />
    </PhoneSheet>
  );
};

export default TeacherDataForm;
