import { useEffect, useState } from 'react';
import axios from 'axios';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSave } from '../../hooks/usePhonePage';
import ConfirmSheet from './ConfirmSheet';
import { decimal, FormCard, FormRow, SwitchRow } from './FormParts';
import { Pick, secondary } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const amountBox = 'w-28 h-11 rounded-xl border border-border bg-card text-center text-lg font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground';
const Amount = ({ value, onChange, ...props }) => <input {...props} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(decimal(e.target.value))} className={amountBox} />;
const valid = (v) => String(v).trim() !== '' && !Number.isNaN(Number(v));

// إعدادات الرسوم: المبلغ الشهري، وإنشاء رسوم السنة، وتغيير مبلغ شهر واحد. الأشهر المدفوعة لا تتغيّر
const FeesSettings = ({ open, year, months, config, onClose, onChanged }) => {
  const [amount, setAmount] = useState('');
  const [auto, setAuto] = useState(true);
  const [month, setMonth] = useState('');
  const [monthAmount, setMonthAmount] = useState('');
  const [asking, setAsking] = useState('');
  const [busy, save] = useSave();
  useEffect(() => {
    if (open) { setAmount(String(config.monthly_amount)); setAuto(config.auto_generate); setMonth(''); setMonthAmount(''); }
  }, [open]);

  const changed = Number(amount) !== config.monthly_amount || auto !== config.auto_generate;
  const saveConfig = () => save(async () => {
    await axios.put(`${API}/settings/fees`, { monthly_amount: Number(amount), auto_generate: auto });
    toast.success('حُفظت إعدادات الرسوم');
    await onChanged();
  }, 'لم تُحفظ الإعدادات');
  const run = (action, fallback) => save(async () => {
    const { data } = await action();
    toast.success(data.message);
    setAsking(''); setMonth(''); setMonthAmount('');
    await onChanged();
  }, fallback);
  const generate = () => run(() => axios.post(`${API}/admin/fees/generate-year`, { year: Number(year) }), 'لم تُنشأ الرسوم');
  const changeMonth = () => run(() => axios.put(`${API}/admin/fees/month-amount`, { year: Number(year), month: Number(month), amount: Number(monthAmount) }), 'لم يتغيّر المبلغ');
  const monthReady = month && valid(monthAmount);

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="إعدادات الرسوم" testId="fees-settings-sheet"
      footer={<MainButton onClick={saveConfig} busy={busy && !asking} disabled={!changed || !valid(amount)} data-testid="fees-config-save">{!valid(amount) ? 'اكتب المبلغ الشهري' : changed ? 'حفظ الإعدادات' : 'الإعدادات محفوظة'}</MainButton>}>
      <FormCard>
        <FormRow label="المبلغ الشهري" hint="للرسوم التي تُنشأ من الآن" htmlFor="fees-amount"><Amount id="fees-amount" data-testid="fees-amount" value={amount} onChange={setAmount} /></FormRow>
        <SwitchRow id="fees-auto" label="إضافة تلقائية" hint="رسوم السنة لكل طالب جديد" checked={auto} onChange={setAuto} />
      </FormCard>

      <section className="rounded-2xl border border-border bg-background/40 p-4 space-y-3">
        <div><h3 className="font-bold text-foreground">رسوم سنة {year}</h3><p className="text-sm text-muted-foreground">تُنشأ رسوم 12 شهرًا لكل الطلاب، والأشهر الموجودة لا تتكرر.</p></div>
        <button type="button" onClick={() => setAsking('year')} disabled={busy || changed} data-testid="fees-generate" className={`${secondary} w-full`}>إنشاء رسوم {year}</button>
        {changed && <p className="text-xs text-muted-foreground">احفظ الإعدادات أولًا.</p>}
      </section>

      <section className="rounded-2xl border border-border bg-background/40 p-4 space-y-3">
        <div><h3 className="font-bold text-foreground">تغيير مبلغ شهر</h3><p className="text-sm text-muted-foreground">لكل الطلاب في سنة {year}، ومن دفع لا يتغيّر مبلغه.</p></div>
        <div className="flex gap-2">
          <Pick value={month} onChange={setMonth} label="الشهر" testId="fees-edit-month" className="flex-1" options={[['', 'اختر الشهر'], ...months.map((m, i) => [String(i + 1), m])]} />
          <Amount aria-label="المبلغ الجديد" placeholder="المبلغ" data-testid="fees-edit-amount" value={monthAmount} onChange={setMonthAmount} />
        </div>
        <button type="button" onClick={() => setAsking('month')} disabled={busy || !monthReady} data-testid="fees-edit-save" className={`${secondary} w-full`}>{busy && asking === 'month' ? <Loader2 className="w-5 h-5 animate-spin" /> : 'تغيير المبلغ'}</button>
      </section>

      <ConfirmSheet calm open={asking === 'year'} busy={busy} title={`إنشاء رسوم سنة ${year}؟`} action="إنشاء" onConfirm={generate} onClose={() => setAsking('')}
        description={`لكل طالب 12 شهرًا بمبلغ ${config.monthly_amount} للشهر. الأشهر الموجودة لا تتكرر.`} />
      <ConfirmSheet calm open={asking === 'month'} busy={busy} title={`مبلغ ${months[month - 1] || ''} ${year} يصبح ${monthAmount}؟`} action="تغيير" onConfirm={changeMonth} onClose={() => setAsking('')}
        description="يتغيّر لكل الطلاب الذين لم يدفعوا هذا الشهر." />
    </PhoneSheet>
  );
};

export default FeesSettings;
