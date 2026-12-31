import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { usePageData, useSave } from '../../hooks/usePhonePage';
import { PRAYERS_MAX, SITTING_DAYS_MAX } from '../../lib/trackingWeek';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, Stepper } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Loading, secondary } from './ListParts';
import { MainButton } from './PhoneSheet';
import { pointsText } from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// يوم الجلوس كما يفهمه المدير، والخادم يحفظ مجموع الأسبوع
const fromServer = (c) => ({ attendance: c.attendance_points, recitation: c.recitation_pass_points, prayers: c.tracking_prayers_max, sitting: Math.round(c.tracking_sitting_max / SITTING_DAYS_MAX) });
const toServer = (f) => ({ attendance_points: f.attendance, recitation_pass_points: f.recitation, tracking_prayers_max: f.prayers, tracking_sitting_max: f.sitting * SITTING_DAYS_MAX });

// كم نقطة لكل عمل. بنود الورقة الإضافية ونقاط التميز في «إعدادات ورق المتابعة»
const PointsRulesPhone = () => {
  const { user, refreshUiSettings } = useAuth();
  const { data, failed, load } = usePageData(`${user.id}:points-rules`, async () => fromServer((await axios.get(`${API}/config/points`)).data));
  const [draft, setDraft] = useState({});
  const [asking, setAsking] = useState(null); // 'save' حين تتغيّر نقاط الحضور، أو 'recompute'
  const [busy, save] = useSave();
  const typing = useKeyboardOpen();
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 130, 24, 130]} testId="points-loading" />;
  const form = { ...data, ...draft };
  const changed = Object.keys(data).some((k) => form[k] !== data[k]);
  const field = (key, label, hint, max) => (
    <FormRow label={label} hint={hint} htmlFor={`rule-${key}`}><Stepper id={`rule-${key}`} label={label} value={form[key]} min={0} max={max} onChange={(v) => setDraft((now) => ({ ...now, [key]: v }))} /></FormRow>
  );
  const store = () => save(async () => {
    await axios.put(`${API}/admin/config/points`, toServer(form));
    if (form.attendance !== data.attendance) await axios.post(`${API}/admin/recompute-points`);
    await Promise.all([load(), refreshUiSettings()]);
    setDraft({});
    setAsking(null);
    toast.success('حُفظ نظام النقاط');
  }, 'لم يُحفظ نظام النقاط');
  const recompute = () => save(async () => {
    await axios.post(`${API}/admin/recompute-points`);
    setAsking(null);
    toast.success('أُعيد احتساب نقاط كل الطلاب');
  }, 'لم يُعَد الاحتساب');

  return (
    <div className="space-y-5" data-testid="points-phone">
      {failed && <LoadFailed />}
      <Section title="الحضور والتسميع">
        <FormCard>
          {field('attendance', 'يوم حضور', 'لأيام الفصل كلها', 1000)}
          {field('recitation', 'تسميع ناجح', 'للتسميعات القادمة', 1000)}
        </FormCard>
      </Section>
      <Section title="ورقة المتابعة">
        <FormCard>
          {field('sitting', 'يوم جلوس مع القرآن', `في الأسبوع حتى ${form.sitting * SITTING_DAYS_MAX}`, 100)}
          {field('prayers', 'أعلى نقاط الصلوات', 'في الأسبوع، ولكل صلاة نقطة', PRAYERS_MAX)}
        </FormCard>
        <p className="mt-2 px-1 text-sm leading-6 text-muted-foreground" data-testid="points-sheet-max">الورقة كلها حتى {pointsText(form.prayers + form.sitting * SITTING_DAYS_MAX)}، غير البنود الإضافية. التغيير للأوراق القادمة.</p>
        <Link to="/tracking-settings" className={`${card} mt-2 min-h-[56px] px-4 py-2 flex items-center gap-3 active:bg-muted`}>
          <span className="flex-1 font-medium text-foreground">البنود الإضافية ونقاط التميز</span><ChevronLeft className="w-5 h-5 text-muted-foreground" />
        </Link>
      </Section>
      <Section title="تصحيح الأرصدة">
        <p className="mb-2 px-1 text-sm leading-6 text-muted-foreground">إن بدا رصيد طالب غير مطابق لسجله، تُحسب نقاط الجميع من جديد من الحضور والتسميع والأوراق.</p>
        <button type="button" onClick={() => setAsking('recompute')} disabled={changed} data-testid="points-recompute" className={`${secondary} w-full`}><RefreshCw className="w-5 h-5 text-brand" />إعادة احتساب النقاط</button>
      </Section>
      {changed && (
        <div className={`flex z-30 ${typing ? '' : 'sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))]'}`}>
          <MainButton onClick={() => (form.attendance !== data.attendance ? setAsking('save') : store())} busy={busy} data-testid="points-save" className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]">حفظ نظام النقاط</MainButton>
        </div>
      )}
      <ConfirmSheet open={asking === 'save'} calm busy={busy} title="تتغيّر نقاط كل الطلاب" action="حفظ" onConfirm={store} onClose={() => setAsking(null)}
        description={`كل يوم حضور في هذا الفصل يُحسب ${pointsText(form.attendance)} بدل ${pointsText(data.attendance)}، حتى الأيام المسجّلة سابقًا.`} />
      <ConfirmSheet open={asking === 'recompute'} calm busy={busy} title="إعادة احتساب نقاط كل الطلاب؟" action="إعادة الاحتساب" onConfirm={recompute} onClose={() => setAsking(null)}
        description="تُحسب من سجلات الفصل الحالي. النقاط الإضافية والخصومات والتميز تبقى كما هي." />
    </div>
  );
};

export default PointsRulesPhone;
