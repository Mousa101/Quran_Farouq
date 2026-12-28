import { useEffect, useState } from 'react';
import axios from 'axios';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { PasswordField, TextArea, TextField } from './FormParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { Box, NO_FILTER, PickerBar, PickerList } from './StudentPicker';

// نوافذ إدارة الطلاب في الجوال: إنذار، ونقاط تميز، وكلمة مرور، وإشعار جماعي
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const WARNINGS = [['absence', 'غياب متكرر'], ['no_recitation', 'عدم التسميع'], ['behavior', 'سلوك سلبي']];

export const WarnSheet = ({ open, student, onClose }) => {
  const [type, setType] = useState('absence');
  const [message, setMessage] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setType('absence'); setMessage(''); } }, [open]);
  const submit = () => save(async () => {
    await axios.post(`${API}/admin/warnings`, { student_id: student.id, type, message: message.trim() });
    toast.success(`وصل الإنذار إلى ${student.name}`);
    onClose();
  }, 'لم يُرسل الإنذار');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="إصدار إنذار" subtitle={student?.name} testId="warn-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={!message.trim()} data-testid="warn-send">{message.trim() ? 'إرسال الإنذار' : 'اكتب رسالة الإنذار'}</MainButton>}>
      <div role="radiogroup" aria-label="نوع الإنذار" className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
        {WARNINGS.map(([key, text]) => (
          <button key={key} type="button" role="radio" aria-checked={type === key} onClick={() => setType(key)} data-testid={`warn-${key}`} className="w-full min-h-[52px] px-3 flex items-center gap-3 font-bold text-foreground text-right active:bg-muted"><Box round on={type === key} />{text}</button>
        ))}
      </div>
      <TextArea label="رسالة الإنذار (يقرؤها الطالب)" value={message} onChange={(e) => setMessage(e.target.value)} data-testid="warn-message" />
    </PhoneSheet>
  );
};

export const BonusSheet = ({ open, student, excellence, onClose }) => {
  const [reason, setReason] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) setReason(''); }, [open]);
  const { points, period_days: days } = excellence;
  const submit = () => save(async () => {
    const { data } = await axios.post(`${API}/badges/admin-bonus`, { student_id: student.id, reason: reason.trim() });
    toast.success(`مُنح ${student.name} ${data?.points_added ?? points} نقطة تميز`);
    onClose();
  }, 'لم تُمنح النقاط');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={`منح ${points} نقطة تميز`} subtitle={`${student?.name}${days > 0 ? ` · مرة كل ${countAr(days, ['يوم', 'يومين', 'أيام', 'يومًا'])} لكل طالب` : ''}`} testId="bonus-sheet"
      footer={<MainButton onClick={submit} busy={busy} data-testid="bonus-save">منح النقاط</MainButton>}>
      <TextArea label="السبب (اختياري، يقرؤه الطالب)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: تميّز في الحفظ" data-testid="bonus-reason" />
    </PhoneSheet>
  );
};

// person: طالب أو مشرف
export const PasswordSheet = ({ open, person, onClose }) => {
  const [password, setPassword] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) setPassword(''); }, [open]);
  const short = password.length < 6;
  const submit = () => save(async () => {
    await axios.post(`${API}/admin/reset-password`, { email: person.email, new_password: password });
    toast.success(`تغيّرت كلمة مرور ${person.name}`);
    onClose();
  }, 'لم تتغيّر كلمة المرور');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="كلمة مرور جديدة" subtitle={<>{person?.name}<bdi dir="ltr" className="block">{person?.email}</bdi></>} testId="password-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={short} data-testid="password-save">{short ? '6 أحرف على الأقل' : 'تغيير كلمة المرور'}</MainButton>}>
      <PasswordField label="كلمة المرور الجديدة" value={password} onChange={(e) => setPassword(e.target.value)} testId="password-new" />
    </PhoneSheet>
  );
};

// إشعار جماعي: من يصلهم، ثم العنوان والنص
export const NotifySheet = ({ open, students, groups, startFrom, onClose }) => {
  const [filter, setFilter] = useState(NO_FILTER);
  const [picked, setPicked] = useState([]);
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setFilter({ search: '', from: startFrom }); setPicked([]); setStep(1); setTitle(''); setMessage(''); } }, [open, startFrom]);

  const count = countAr(picked.length, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);
  const written = title.trim() && message.trim();
  const picker = { pool: students, groups, filter, onFilter: setFilter, picked, onPicked: setPicked, testId: 'notify' };
  const submit = () => save(async () => {
    await axios.post(`${API}/admin/bulk/notify`, { user_ids: picked, title: title.trim(), message: message.trim() });
    toast.success(`أُرسل الإشعار إلى ${count}`);
    onClose();
  }, 'لم يُرسل الإشعار');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title="إشعار جماعي" subtitle={step === 1 ? 'اختر من يصلهم الإشعار' : `إلى ${count}`} testId="notify-sheet"
      onEscapeKeyDown={(e) => { if (step === 2) { e.preventDefault(); if (!busy) setStep(1); } }}
      header={step === 1 && <PickerBar {...picker} />}
      footer={step === 1
        ? <MainButton key="next" onClick={() => setStep(2)} disabled={picked.length === 0} data-testid="notify-next">{picked.length ? `متابعة (${picked.length})` : 'اختر الطلاب'}</MainButton>
        : <MainButton key="send" onClick={submit} busy={busy} disabled={!written} data-testid="notify-send">{written ? 'إرسال الإشعار' : 'اكتب العنوان والنص'}</MainButton>}>
      {step === 1 ? <PickerList {...picker} /> : (
        <>
          <button type="button" onClick={() => setStep(1)} disabled={busy} data-testid="notify-back" className="h-11 flex items-center gap-2 text-sm font-bold text-brand"><ArrowRight className="w-4 h-4" />تغيير الطلاب</button>
          <TextField label="عنوان الإشعار" value={title} onChange={(e) => setTitle(e.target.value)} className="font-bold" data-testid="notify-title" />
          <TextArea label="نص الإشعار" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} data-testid="notify-message" />
        </>
      )}
    </PhoneSheet>
  );
};
