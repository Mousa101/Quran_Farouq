import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useDraft, useSave } from '../../hooks/usePhonePage';
import { jordanToday } from '../../lib/day';
import { DateField, FilePicker, FormCard, FormRow, TextArea, TextField } from './FormParts';
import { secondary } from './ListParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const PLAN = ['title', 'date', 'topic', 'goal', 'references', 'results'];

export const uploadPdf = (id, file) => {
  const body = new FormData();
  body.append('file', file);
  return axios.post(`${API}/curriculum/${id}/upload-pdf`, body);
};

// منهج جديد، أو تعديل اسم منهج ووصفه
export const CurriculumForm = ({ open, item, onClose, onSaved }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setName(item?.name || ''); setDescription(item?.description || ''); setFile(null); } }, [open]);
  const submit = () => save(async () => {
    const body = { name: name.trim(), description: description.trim() };
    if (item) await axios.put(`${API}/curriculum/${item.id}`, body);
    const id = item?.id || (await axios.post(`${API}/curriculum`, body)).data.curriculum_id;
    let uploaded = true;
    if (file) await uploadPdf(id, file).catch(() => { uploaded = false; });
    if (uploaded) toast.success(item ? 'حُفظ المنهج' : 'أُضيف المنهج');
    else toast.error('أُضيف المنهج، ولم يُرفع ملفه. أرفقه من صفحة المنهج');
    await onSaved(id);
  }, 'لم يُحفظ المنهج');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={item ? 'تعديل المنهج' : 'منهج جديد'} testId="curriculum-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={!name.trim()} data-testid="curriculum-save">{item ? 'حفظ التعديلات' : 'إضافة المنهج'}</MainButton>}>
      <TextField label="اسم المنهج" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="مثال: منهج التجويد" className="font-bold" data-testid="curriculum-name" />
      <TextArea label="الوصف (اختياري)" value={description} onChange={(e) => setDescription(e.target.value)} data-testid="curriculum-about" />
      {!item && (
        <FormCard>
          <FormRow label="ملف PDF" hint={file ? <bdi className="break-all">{file.name}</bdi> : 'اختياري، وخطط الدروس تُضاف بعده'}>
            <FilePicker type="pdf" onPick={setFile} testId="curriculum-new-file">{(pick) => <button type="button" onClick={pick} className={`${secondary} h-11 px-4 shrink-0`}>{file ? 'تغيير' : 'اختيار'}</button>}</FilePicker>
          </FormRow>
        </FormCard>
      )}
    </PhoneSheet>
  );
};

// خطة درس جديدة أو تعديلها. ما يُكتب يبقى في الجهاز إن أُغلقت النافذة قبل الحفظ
export const PlanForm = ({ open, plan, curriculum, onClose, onSaved }) => {
  const { user } = useAuth();
  const saved = JSON.stringify(PLAN.map((k) => plan?.[k] || ''));
  const [text, write, old, drop] = useDraft(`${user.id}:plan:${plan?.id || `new:${curriculum.id}`}`, saved, open);
  const values = JSON.parse(text);
  const form = Object.fromEntries(PLAN.map((k, i) => [k, values[i]]));
  const set = (key) => (value) => write(JSON.stringify(PLAN.map((k) => (k === key ? value : form[k]))));
  const [busy, save] = useSave();
  const missing = ['title', 'date', 'topic', 'goal'].some((k) => !form[k].trim());
  const submit = () => save(async () => {
    const body = Object.fromEntries(PLAN.map((k) => [k, form[k].trim()]));
    if (plan) await axios.put(`${API}/curriculum/entries/${plan.id}`, body);
    else await axios.post(`${API}/curriculum/${curriculum.id}/entries`, body);
    drop();
    toast.success(plan ? 'حُفظت الخطة' : form.date < jordanToday() ? 'أُضيفت الخطة مع الخطط السابقة' : 'أُضيفت الخطة');
    await onSaved();
  }, 'لم تُحفظ الخطة');
  const field = (key) => ({ value: form[key], onChange: (e) => set(key)(e.target.value), 'data-testid': `plan-${key}` });
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={plan ? 'تعديل الخطة' : 'خطة جديدة'} subtitle={curriculum.name} testId="plan-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={missing || (!!plan && text === saved)} data-testid="plan-save">{plan ? 'حفظ التعديلات' : 'إضافة الخطة'}</MainButton>}>
      {old && (
        <div className="flex items-center justify-between gap-3 px-1" data-testid="plan-draft">
          <p className={`text-sm ${AMBER}`}>هذا ما كتبته سابقًا ولم تحفظه</p>
          <button type="button" onClick={drop} data-testid="plan-draft-drop" className="h-11 px-3 rounded-xl border border-border text-sm font-bold text-foreground shrink-0 active:bg-muted">تجاهله</button>
        </div>
      )}
      <TextField label="عنوان الدرس" maxLength={150} className="font-bold" {...field('title')} />
      <FormCard><FormRow label="التاريخ" htmlFor="plan-date"><DateField id="plan-date" label="تاريخ الدرس" value={form.date} onChange={set('date')} /></FormRow></FormCard>
      <TextArea label="الموضوع" {...field('topic')} />
      <TextArea label="الهدف" {...field('goal')} />
      <TextField label="المراجع (اختياري)" {...field('references')} />
      <TextArea label="النتائج (اختياري)" rows={2} {...field('results')} />
    </PhoneSheet>
  );
};
