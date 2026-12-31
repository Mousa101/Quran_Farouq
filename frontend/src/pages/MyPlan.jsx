import axios from 'axios';
import { Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePageData } from '../hooks/usePhonePage';
import { formatDate } from '../lib/utils';
import { FormCard } from '../components/mobile/FormParts';
import { card, Hero, HeroFigures, HeroSkeleton, LoadFailed, Ring, Section } from '../components/mobile/HomeParts';
import { Loading } from '../components/mobile/ListParts';
import { RED } from '../components/mobile/PhoneSheet';
import { juzRanges, Mufassal, ofPages, orderText, pagesText } from '../components/mobile/PlanParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const statusOf = (s) => ({
  achieved: ['حققت هدف الخطة، بارك الله فيك', 'text-brand'], ahead: ['أنت متقدم على الخطة', 'text-brand'], on_track: ['أنت على المسار', 'text-brand'],
  behind: [`أنت متأخر عن الخطة، تحتاج ${ofPages(Math.ceil(s.behind_by))} لتلحق بها`, RED],
}[s.status]);

const Line = ({ label, children }) => (
  <div className="min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-4"><span className="text-muted-foreground shrink-0">{label}</span><span className="font-bold text-left text-foreground">{children}</span></div>
);

// هدف الخطة وما أُنجز منه منذ بدايتها
const Goal = ({ plan, status }) => (
  <Hero data-testid="plan-goal">
    <div className="flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm opacity-85">هدف الخطة</p>
        <p className="mt-1 text-4xl font-bold leading-tight">
          {status ? status.done : pagesText(plan.target_pages)}<span className="text-lg font-medium opacity-85">{status ? ` من ${ofPages(plan.target_pages)}` : ' حفظ جديد'}</span>
        </p>
      </div>
      {status && <Ring value={(status.done / plan.target_pages) * 100} />}
    </div>
    {status && <HeroFigures items={[{ label: 'المطلوب حتى اليوم', value: Math.round(status.expected) }, { label: 'موعد الهدف', value: formatDate(plan.target_date) }]} />}
  </Hero>
);

// خطتي: خطة الحفظ التي كتبها المشرف للطالب. (التسميع القادم في الرئيسية، والأجزاء في «تقدّمي»)
const MyPlan = () => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:plan`, () => axios.get(`${API}/students/${user.id}/hifz-status`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <div className="space-y-5"><HeroSkeleton /><Loading rows={[52, 160]} testId="plan-loading" /></div>;

  const { plan, plan_status: status, mufassal, review_pool: pool } = data;
  if (!plan) {
    return (
      <div className="space-y-5 max-w-xl mx-auto">
        {failed && <LoadFailed />}
        <div className="text-center py-14 px-6" data-testid="plan-none">
          <Target className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="font-bold text-foreground">لم يكتب مشرفك خطة لك بعد</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">حين يكتبها تجد هنا هدفك، وما عليك في كل تسميع.</p>
        </div>
        {mufassal && <Mufassal own mufassal={mufassal} />}
      </div>
    );
  }
  const isNew = plan.include_new !== false;
  const isReview = plan.include_review !== false;
  const [statusText, tone] = status ? statusOf(status) : [];

  return (
    <div className="space-y-5 max-w-xl mx-auto" data-testid="my-plan">
      {failed && <LoadFailed />}
      {isNew && plan.target_pages > 0 && <Goal plan={plan} status={status} />}
      {status && <p className={`${card} px-4 py-3 font-bold ${tone}`} data-testid="plan-status">{statusText}</p>}
      <Section title="في كل تسميع">
        <FormCard data-testid="plan-each">
          {isNew && <Line label="حفظ جديد">{pagesText(plan.pages_per_session || 1)}</Line>}
          {isReview && <Line label="مراجعة">{plan.review_pages > 0 ? pagesText(plan.review_pages) : 'يحددها مشرفك'}</Line>}
          {pool?.length > 0 && <Line label="أجزاء المراجعة"><span data-testid="plan-pool">{juzRanges(pool)}</span></Line>}
        </FormCard>
      </Section>
      <Section title="سير الخطة">
        <FormCard data-testid="plan-course">
          {!(isNew && isReview) && <Line label="نوع الخطة">{isNew ? 'حفظ جديد فقط' : 'مراجعة فقط'}</Line>}
          {isNew && <Line label="ترتيب الحفظ">{orderText(plan)}</Line>}
          {plan.start_date && <Line label="بدأت">{formatDate(plan.start_date)}</Line>}
          {!status && plan.target_date && <Line label="تنتهي">{formatDate(plan.target_date)}</Line>}
        </FormCard>
      </Section>
      {mufassal && <Mufassal own mufassal={mufassal} />}
      {plan.notes && <Section title="ملاحظة مشرفك"><p className={`${card} px-4 py-3 leading-7 text-foreground whitespace-pre-line`} data-testid="plan-notes">{plan.notes}</p></Section>}
    </div>
  );
};

export default MyPlan;
