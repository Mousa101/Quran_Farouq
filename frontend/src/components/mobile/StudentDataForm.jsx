import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError, readImageFile } from '../../lib/avatar';
import { isValidPhone, MOSQUE_OTHER, MOSQUES, normalizePhone, phoneError, PHONE_PLACEHOLDER, SCHOOL_GRADES } from '../../lib/constants';
import { DateField, decimal, FormCard, FormRow, TextField } from './FormParts';
import { Pick, secondary } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { phonesOf } from './StudentParts';

const MAX_MB = 5;
const FIELDS = ['name', 'student_phone', 'father_phone', 'mother_phone', 'birth_date', 'school_name', 'school_grade', 'school_average', 'mosque_name'];

// بيانات الطالب الشخصية: يعدّلها الطالب لنفسه (own، ومعها صورته)، أو المشرف والمدير له.
// المجموعة ومستوى التجويد والبريد ليست هنا. onSubmit(body) يحفظ ويحدّث الصفحة
const StudentDataForm = ({ data, open, onClose, onSubmit, own }) => {
  const [form, setForm] = useState({});
  const [otherMosque, setOtherMosque] = useState(false);
  const [reading, setReading] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  const picker = useRef(null);
  const start = useRef(data);
  start.current = data;
  useEffect(() => {
    if (!open) return;
    const p = start.current;
    setForm(Object.fromEntries([...FIELDS, ...(own ? ['profile_image'] : [])].map((k) => [k, p[k] || ''])));
    setOtherMosque(!!p.mosque_name && !MOSQUES.slice(0, -1).includes(p.mosque_name));
    setChecked(false);
  }, [open, own]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('اختر صورة'); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast.error(`الصورة أكبر من ${MAX_MB} ميجابايت`); return; }
    setReading(true);
    try { set({ profile_image: await readImageFile(file) }); } catch { toast.error('لم نستطع قراءة الصورة. جرّب صورة أخرى'); } finally { setReading(false); }
  };
  const submit = async () => {
    setChecked(true);
    const problem = !form.name.trim() ? (own ? 'اكتب اسمك' : 'اكتب اسم الطالب') : phoneError(phonesOf(own).map(([k, label]) => [label, form[k]]));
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
      {own && (
        <div className="flex items-center gap-3">
          <img src={avatarSrc(form.profile_image, 'student')} onError={onAvatarError('student')} alt="صورتي" className="w-20 h-20 rounded-full object-cover border border-border shrink-0" />
          <button type="button" onClick={() => picker.current.click()} disabled={reading} data-testid="profile-photo" className={`${secondary} flex-1`}>{reading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}{form.profile_image ? 'تغيير الصورة' : 'إضافة صورة'}</button>
          {form.profile_image && <button type="button" onClick={() => set({ profile_image: '' })} aria-label="إزالة الصورة" data-testid="profile-photo-remove" className={`${secondary} w-12 shrink-0`}><Trash2 className="w-5 h-5" /></button>}
          <input ref={picker} type="file" accept="image/*" onChange={choose} className="hidden" data-testid="profile-photo-input" />
        </div>
      )}
      <TextField label="الاسم" value={form.name || ''} onChange={(e) => set({ name: e.target.value })} bad={checked && !form.name?.trim()} className="font-bold" data-testid="profile-name" />
      {phonesOf(own).map(([key, label]) => (
        <TextField key={key} label={label} value={form[key] || ''} onChange={(e) => set({ [key]: normalizePhone(e.target.value) })} bad={checked && !isValidPhone(form[key])}
          dir="ltr" type="tel" inputMode="tel" placeholder={PHONE_PLACEHOLDER} data-testid={`profile-${key}`} />
      ))}
      <FormCard><FormRow label="تاريخ الميلاد" htmlFor="profile-birth"><DateField id="profile-birth" label="تاريخ الميلاد" value={form.birth_date || ''} onChange={(birth_date) => set({ birth_date })} /></FormRow></FormCard>
      <TextField label="المدرسة" value={form.school_name || ''} onChange={(e) => set({ school_name: e.target.value })} data-testid="profile-school" />
      <Pick value={form.school_grade || ''} onChange={(school_grade) => set({ school_grade })} label="الصف الدراسي" testId="profile-grade" className="block"
        options={[['', 'اختر الصف'], ...[...new Set([...SCHOOL_GRADES, form.school_grade].filter(Boolean))].map((g) => [g, g])]} />
      <TextField label="المعدل الدراسي (%)" inputMode="decimal" value={form.school_average || ''} onChange={(e) => set({ school_average: decimal(e.target.value) })} data-testid="profile-average" />
      <Pick value={otherMosque ? MOSQUE_OTHER : form.mosque_name || ''} label="المسجد" testId="profile-mosque" className="block"
        onChange={(v) => { setOtherMosque(v === MOSQUE_OTHER); set({ mosque_name: v === MOSQUE_OTHER ? '' : v }); }} options={[['', 'اختر المسجد'], ...MOSQUES.map((m) => [m, m])]} />
      {otherMosque && <TextField label="اسم المسجد" value={form.mosque_name || ''} onChange={(e) => set({ mosque_name: e.target.value })} data-testid="profile-mosque-name" />}
    </PhoneSheet>
  );
};

export default StudentDataForm;
