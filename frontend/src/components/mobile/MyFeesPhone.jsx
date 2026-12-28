import axios from 'axios';
import { Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { card, Hero, HeroFigures, HeroSkeleton, LoadFailed, Ring } from './HomeParts';
import { Empty, Loading, Pick } from './ListParts';
import { RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const TYPES = { subscription: 'رسوم اشتراك', umrah: 'عمرة', activity: 'نشاط' };
const STATUS = { paid: ['مدفوع', 'text-brand'], due: ['مستحق', RED], pending: ['لم يحن وقته', 'text-muted-foreground'] };
const THIS_YEAR = String(new Date().getFullYear());
const money = (v) => String(Math.round((v || 0) * 100) / 100);
const dateOf = (fee) => new Date(fee.due_date || fee.created_at);
const yearOf = (fee) => String(fee.year || dateOf(fee).getFullYear());
const monthOf = (fee) => fee.month || dateOf(fee).getMonth() + 1;

// الوصف التلقائي («اشتراك شهر يناير 2027») يكرر الشهر والسنة: يكفي نوع الرسم. ووصف كتبته الإدارة يظهر كما هو
const feeText = (fee) => {
  const auto = new RegExp(`^(رسوم|اشتراك شهر) ${MONTHS[monthOf(fee) - 1]}( \\d{4})?$`);
  return fee.description && !auto.test(fee.description) ? fee.description : TYPES[fee.fee_type] || 'رسوم';
};

// المستحقات المالية للطالب: المطلوب الآن، ثم أشهر السنة
const MyFeesPhone = () => {
  const { user } = useAuth();
  const [picked, setYear] = useKept('my-fees-year', THIS_YEAR);
  const { data, failed } = usePageData(`${user.id}:my-fees`, () => axios.get(`${API}/fees`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <div className="space-y-3"><HeroSkeleton /><Loading rows={[60, 60, 60]} testId="fees-loading" /></div>;

  const years = [...new Set([THIS_YEAR, ...data.map(yearOf)])].sort().reverse();
  const list = data.filter((f) => yearOf(f) === picked).sort((a, b) => monthOf(a) - monthOf(b));
  const sum = (status) => list.reduce((t, f) => t + (!status || f.status === status ? f.amount : 0), 0);

  return (
    <div className="space-y-3" data-testid="my-fees-phone">
      {failed && <LoadFailed />}
      {years.length > 1 && <Pick value={picked} onChange={setYear} label="السنة" testId="my-fees-year" className="block" options={years.map((y) => [y, `سنة ${y}`])} />}
      {list.length === 0 ? <Empty icon={Wallet}>لا رسوم عليك في سنة {picked}</Empty> : (
        <>
          <Hero data-testid="my-fees-hero">
            <div className="flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-sm opacity-85">{sum('due') ? 'المطلوب الآن' : 'سنة ' + picked}</p>
                <p className="mt-1 text-4xl font-bold leading-tight">{sum('due') ? money(sum('due')) : <span className="text-2xl">لا شيء مستحق عليك</span>}</p>
              </div>
              <Ring value={(sum('paid') / sum()) * 100} label="مدفوع" />
            </div>
            <HeroFigures items={[{ label: 'رسوم السنة', value: money(sum()) }, { label: 'دفعت', value: money(sum('paid')) }, { label: 'لم يحن وقته', value: money(sum('pending')) }]} />
          </Hero>
          <ul className={`${card} divide-y divide-border`}>
            {list.map((f) => {
              const [label, tone] = STATUS[f.status] || STATUS.pending;
              return (
                <li key={f.id} className="min-h-[60px] px-4 py-2 flex items-center gap-3" data-testid="my-fees-row" data-status={f.status}>
                  <span className="flex-1 min-w-0"><span className="block font-bold text-foreground">{MONTHS[monthOf(f) - 1]}</span><span className="block text-xs leading-5 text-muted-foreground">{feeText(f)}</span></span>
                  <span className="text-left shrink-0"><b className="block text-foreground leading-6">{money(f.amount)}</b><span className={`block text-xs font-bold ${tone}`}>{label}</span></span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
};

export default MyFeesPhone;
