import { useEffect, useState } from 'react';
import axios from 'axios';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import { cleanCriteria, COMPETITION_TYPES, CRITERIA, criteriaProblem, PRESETS, targetText } from '../../lib/competitions';
import { Switch } from '../ui/switch';
import { decimal, digits, FormRow, keepVisible, Stepper, SwitchRow, TextField } from './FormParts';
import { Segments } from './ListParts';
import PhoneSheet, { MainButton, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const FRACTIONS = ['min_juz', 'max_avg_errors']; // تقبل كسرًا: نصف جزء مثلًا

const same = (a, b) => JSON.stringify(cleanCriteria(a)) === JSON.stringify(cleanCriteria(b));
const bodyOf = ({ name, type, category, criteria }) => ({ name: name.trim(), type, category: (type === 'annual' && category?.trim()) || null, criteria: cleanCriteria(criteria) });

const Criterion = ({ meta, value, open, bad, onOpen, onChange }) => {
  const { key, label, fields } = meta;
  const on = !!value.enabled;
  const set = (patch) => onChange({ ...value, ...patch });
  const turn = (enabled) => {
    const empty = fields.filter((f) => value[f.name] == null || value[f.name] === '');
    set({ enabled, weight: value.weight || 1, ...(enabled && empty.length === fields.length && Object.fromEntries(fields.map((f) => [f.name, f.start]))) });
    onOpen(enabled ? key : null);
  };
  return (
    <section className={`rounded-2xl border bg-background/40 ${bad ? 'border-red-500/60' : 'border-border'}`} data-testid={`criterion-${key}`}>
      <div className="min-h-[60px] flex items-center gap-3 pl-4">
        <button type="button" onClick={() => (on ? onOpen(open ? null : key) : turn(true))} aria-expanded={on && open} data-testid={`criterion-${key}-open`} className="flex-1 min-w-0 min-h-[60px] pr-4 py-2 flex items-center gap-2 text-right">
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-foreground">{label.replace(' %', '')}</span>
            <span className="block text-sm text-muted-foreground" data-testid={`criterion-${key}-text`}>{on ? `${targetText(key, value)}${value.required ? ' · إلزامي' : ''}` : 'لا يُحسب'}</span>
          </span>
          {on && <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />}
        </button>
        <Switch checked={on} onCheckedChange={turn} aria-label={label} data-testid={`criterion-${key}-on`} className="scale-125 ml-1" />
      </div>
      {on && open && (
        <div className="border-t border-border divide-y divide-border">
          {fields.map((f) => (
            <FormRow key={f.name} label={f.ask} htmlFor={`criterion-${f.name}`}>
              <input id={`criterion-${f.name}`} data-testid={`criterion-${f.name}`} inputMode={FRACTIONS.includes(f.name) ? 'decimal' : 'numeric'} autoComplete="off" value={value[f.name] ?? ''} onFocus={keepVisible}
                onChange={(e) => set({ [f.name]: FRACTIONS.includes(f.name) ? decimal(e.target.value).slice(0, 5) : digits(e.target.value, f.max) })} placeholder={f.name.startsWith('max') && key !== 'age' ? '0' : 'بلا حد'}
                className="w-24 h-11 rounded-xl border border-border bg-transparent text-center text-lg font-bold text-foreground outline-none shrink-0 placeholder:text-sm placeholder:text-muted-foreground placeholder:font-normal" />
            </FormRow>
          ))}
          <SwitchRow id={`criterion-${key}-required`} label="إلزامي" hint="من لا يحققه لا يكون مؤهلًا" checked={value.required} onChange={(required) => set({ required })} />
          <FormRow label="الوزن" hint="الأكبر أثره أكبر في نسبة التطابق"><Stepper id={`criterion-${key}-weight`} label={`وزن ${label}`} value={value.weight ?? 1} onChange={(weight) => set({ weight })} min={1} max={10} /></FormRow>
        </div>
      )}
    </section>
  );
};

// مسابقة جديدة (بلا competition) أو تعديلها. onSaved(id) بعد الحفظ
const CompetitionForm = ({ open, competition, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: '', type: 'young_hafiz', category: '', criteria: PRESETS.young_hafiz });
  const [openKey, setOpenKey] = useState(null);
  const [checked, setChecked] = useState(false);
  const [busy, save] = useSave();
  const id = competition?.id;
  useEffect(() => {
    if (!open) return;
    setForm(competition ? { name: competition.name, type: competition.type, category: competition.category || '', criteria: competition.criteria || {} }
      : { name: '', type: 'young_hafiz', category: '', criteria: PRESETS.young_hafiz });
    setOpenKey(null);
    setChecked(false);
  }, [open, id]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const { type, criteria } = form;
  const typeName = COMPETITION_TYPES.find(([key]) => key === type)?.[1];
  const suggested = PRESETS[type] || {};
  // المعايير المقترحة للنوع تحلّ وحدها إن لم يغيّرها أحد، وإلا تبقى كما اختارها
  const setType = (next) => { set({ type: next, ...(same(criteria, suggested) && { criteria: PRESETS[next] }) }); setOpenKey(null); };
  const body = bodyOf(form);
  const changed = !competition || JSON.stringify(body) !== JSON.stringify(bodyOf(competition));
  const problem = !body.name ? ['name', 'اكتب اسم المسابقة'] : criteriaProblem(criteria);

  const submit = async () => {
    setChecked(true);
    if (problem) {
      toast.error(problem[1]);
      if (criteria[problem[0]]) setOpenKey(problem[0]);
      return;
    }
    await save(async () => {
      const res = competition ? await axios.put(`${API}/competitions/${id}`, body) : await axios.post(`${API}/competitions`, body);
      toast.success(competition ? 'حُفظ تعديل المسابقة' : 'أُضيفت المسابقة');
      await onSaved(id || res.data.id);
    }, 'لم تُحفظ المسابقة');
  };

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title={competition ? 'تعديل المسابقة' : 'مسابقة جديدة'} subtitle="يُرتَّب الطلاب حسب ما يحققونه من المعايير" testId="competition-form"
      footer={<MainButton onClick={submit} busy={busy} disabled={!changed} data-testid="competition-save">{competition ? 'حفظ التعديل' : 'إضافة المسابقة'}</MainButton>}>
      <TextField label="اسم المسابقة" value={form.name} onChange={(e) => set({ name: e.target.value })} bad={checked && !body.name} placeholder="مثال: الحافظ الصغير 2027" className="font-bold" data-testid="competition-name" />
      <Segments items={COMPETITION_TYPES} value={type} onChange={setType} label="نوع المسابقة" testId="competition-type" />
      {type === 'annual' && <TextField label="الفئة (اختياري)" value={form.category} onChange={(e) => set({ category: e.target.value })} placeholder="مثال: 5 أجزاء" data-testid="competition-category" />}
      <div className="px-1 pt-2 min-h-[44px] flex items-center justify-between gap-3">
        <h3 className="font-bold text-foreground">المعايير</h3>
        {type !== 'custom' && !same(criteria, suggested) && <button type="button" onClick={() => { set({ criteria: suggested }); setOpenKey(null); }} data-testid="competition-suggested" className="h-11 px-2 text-sm font-bold text-brand">استعمل معايير «{typeName}»</button>}
      </div>
      {checked && problem && problem[0] !== 'name' && <p className={`px-1 text-sm font-bold ${RED}`} data-testid="competition-problem">{problem[1]}</p>}
      {CRITERIA.map((meta) => (
        <Criterion key={meta.key} meta={meta} value={criteria[meta.key] || {}} open={openKey === meta.key} bad={checked && problem?.[0] === meta.key} onOpen={setOpenKey}
          onChange={(value) => set({ criteria: { ...criteria, [meta.key]: value } })} />
      ))}
    </PhoneSheet>
  );
};

export default CompetitionForm;
