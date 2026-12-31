import { useState } from 'react';
import axios from 'axios';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, Stepper, SwitchRow, TextField, TimeField } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Loading, Pick, secondary } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';
import { pointsText } from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const ICONS = ['⭐', '🕌', '📖', '🤲', '🌙', '☀️', '📿', '🕋', '💧', '📚', '🌱', '❤️', '✅', '🔥'];
const DAYS = [['saturday', 'السبت'], ['sunday', 'الأحد'], ['monday', 'الاثنين'], ['tuesday', 'الثلاثاء'], ['wednesday', 'الأربعاء'], ['thursday', 'الخميس'], ['friday', 'الجمعة']];
const NEW_ITEM = { name: '', max_points: 5, icon: ICONS[0], sheikh_id: '' };
const BONUS = ['points', 'period_days'];

const windowOf = (s) => ({
  submission_enabled: s.submission_enabled ?? true,
  submission_start_day: s.submission_start_day || 'friday', submission_start_time: s.submission_start_time || '21:00',
  submission_end_day: s.submission_end_day || 'saturday', submission_end_time: s.submission_end_time || '08:50',
  allow_late_submission: s.allow_late_submission ?? true,
});

const WINDOW = Object.keys(windowOf({}));
const pick = (from, keys) => Object.fromEntries(keys.map((k) => [k, from[k]]));
const periodText = (days) => (days === 0 ? 'بلا حد لعدد المرات' : days === 7 ? 'مرة كل أسبوع' : `مرة كل ${countAr(days, ['يوم', 'يومين', 'أيام', 'يومًا'])}`);
// لمن البند، كما يراه المدير
const ownerText = (it) => (it.is_global ? 'كل المجموعات' : it.sheikh_name ? `طلاب ${it.sheikh_name}` : 'مشرف حُذف حسابه');

const When = ({ label, id, day, time, onDay, onTime }) => (
  <div className="px-4 py-3 space-y-2">
    <p className="font-medium text-foreground">{label}</p>
    <div className="grid grid-cols-2 gap-2">
      <Pick value={day} onChange={onDay} options={DAYS} label={`${label}: اليوم`} testId={`${id}-day`} />
      <TimeField id={`${id}-time`} label={`${label}: الساعة`} value={time} onChange={(v) => { if (v) onTime(v); }} className="" />
    </div>
  </div>
);

// sheikhs: للمدير فقط، فيختار لمن البند
const AddItem = ({ open, onClose, onAdded, sheikhs }) => {
  const [item, setItem] = useState(NEW_ITEM);
  const [busy, save] = useSave();
  const set = (patch) => setItem((now) => ({ ...now, ...patch }));
  const add = () => save(async () => {
    await axios.post(`${API}/tracking-items`, { ...item, name: item.name.trim(), sheikh_id: item.sheikh_id || null });
    toast.success(!sheikhs ? 'أُضيف البند إلى ورقة طلابك' : `أُضيف البند إلى ورقة ${item.sheikh_id ? `طلاب ${sheikhs.find((s) => s.id === item.sheikh_id).name}` : 'كل المجموعات'}`);
    await onAdded();
    setItem(NEW_ITEM);
    onClose();
  }, 'لم يُضف البند');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="بند جديد" subtitle={`يظهر ${sheikhs ? 'للطلاب' : 'لطلابك'} في ورقة كل أسبوع`} testId="item-sheet"
      footer={<MainButton onClick={add} busy={busy} disabled={!item.name.trim()} data-testid="item-save">إضافة البند</MainButton>}>
      <TextField label="اسم البند" value={item.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="مثل: صلاة الضحى" data-testid="item-name" />
      <FormCard>
        <FormRow label="أعلى نقاطه" hint="في الأسبوع" htmlFor="item-points"><Stepper id="item-points" label="أعلى نقاط البند" value={item.max_points} min={1} max={100} onChange={(max_points) => set({ max_points })} /></FormRow>
        {sheikhs && <FormRow label="لمن"><Pick value={item.sheikh_id} onChange={(sheikh_id) => set({ sheikh_id })} label="لمن البند" testId="item-owner" className="flex-1 max-w-[220px]" options={[['', 'كل المجموعات'], ...sheikhs.map((s) => [s.id, `طلاب ${s.name}`])]} /></FormRow>}
      </FormCard>
      <div>
        <p className="px-1 mb-1 text-sm text-muted-foreground">رمزه</p>
        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="رمز البند">
          {ICONS.map((icon) => (
            <button key={icon} type="button" aria-pressed={item.icon === icon} onClick={() => set({ icon })}
              className={`h-11 rounded-xl border text-xl ${item.icon === icon ? 'border-foreground/60 bg-muted' : 'border-border'}`}>{icon}</button>
          ))}
        </div>
      </div>
    </PhoneSheet>
  );
};

// إعدادات ورق المتابعة في الجوال: البنود الإضافية، ووقت تسليم الطلاب.
// المشرف يرى بنوده وبنود الإدارة. المدير يرى بنود الجميع، ويضبط نقاط التميز أيضًا
const TrackingSettingsPhone = () => {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const { data, failed, load } = usePageData(`${user.id}:tracking-settings`, async () => {
    const [items, settings, check, sheikhs, bonus] = await Promise.all([
      get(`/tracking-items${isAdmin ? '?everyone=true' : ''}`), get('/settings/tracking-submission'), get('/settings/tracking-submission/check'),
      ...(isAdmin ? [get('/admin/sheikhs'), get('/settings/excellence-points')] : []),
    ]);
    return { items, sheikhs, settings: { ...windowOf(settings), ...(isAdmin && pick(bonus, BONUS)) }, open: check.can_submit };
  });
  const [draft, setDraft] = useState({}); // ما تغيّر من الإعدادات ولم يُحفظ
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, save] = useSave();
  const typing = useKeyboardOpen();
  const last = useLast(removing);
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 130, 24, 300]} testId="tracking-settings-loading" />;

  const form = { ...data.settings, ...draft };
  const changed = (keys) => keys.some((k) => form[k] !== data.settings[k]);
  const newWindow = changed(WINDOW);
  const newBonus = isAdmin && changed(BONUS);
  const set = (patch) => setDraft((now) => ({ ...now, ...patch }));
  const what = newWindow && newBonus ? 'التغييرات' : newBonus ? 'نقاط التميز' : 'وقت التسليم';
  const saveSettings = () => save(async () => {
    if (newWindow) await axios.put(`${API}/settings/tracking-submission`, pick(form, WINDOW));
    if (newBonus) await axios.put(`${API}/settings/excellence-points`, pick(form, BONUS));
    await load();
    setDraft({});
    toast.success(newWindow && !newBonus ? 'حُفظ وقت التسليم' : `حُفظت ${what}`);
  }, `لم ${newWindow && !newBonus ? 'يُحفظ' : 'تُحفظ'} ${what}`);
  const remove = () => save(async () => {
    await axios.delete(`${API}/tracking-items/${removing.id}`);
    await load();
    setRemoving(null);
    toast.success('حُذف البند');
  }, 'لم يُحذف البند');

  return (
    <div className="space-y-5" data-testid="tracking-settings-phone">
      {failed && <LoadFailed />}
      <Section title="بنود إضافية على الورقة">
        <div className="space-y-2">
          {data.items.length === 0 ? <p className={`${card} px-4 py-4 text-sm leading-6 text-muted-foreground`}>الورقة فيها الصلوات والجلوس مع القرآن. أضف ما تريد متابعته معها، مثل صلاة الضحى أو الأذكار.</p> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {data.items.map((it) => (
                <li key={it.id} className="min-h-[60px] pr-4 pl-1 flex items-center gap-3" data-testid="tracking-item">
                  <span className="text-xl" aria-hidden="true">{it.icon || '⭐'}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-medium text-foreground break-words">{it.name}</span>
                    <span className="block text-xs leading-5 text-muted-foreground">حتى {pointsText(it.max_points)}{isAdmin ? ` · ${ownerText(it)}` : it.is_global && ' · من الإدارة لكل المجموعات'}</span>
                  </span>
                  {(isAdmin || !it.is_global) && <button type="button" onClick={() => setRemoving(it)} aria-label={`حذف ${it.name}`} data-testid="item-delete" className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 active:bg-muted ${RED}`}><Trash2 className="w-5 h-5" /></button>}
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => setAdding(true)} data-testid="item-add" className={`${secondary} w-full`}><Plus className="w-5 h-5 text-brand" />إضافة بند</button>
        </div>
      </Section>

      <Section title="وقت تسليم الطلاب">
        <FormCard>
          <SwitchRow id="window-enabled" label="وقت محدد للتسليم" hint={form.submission_enabled ? 'نقاط الورقة تُحسب إن سُلّمت خلاله' : 'التسليم مفتوح طوال الأسبوع'} checked={form.submission_enabled} onChange={(v) => set({ submission_enabled: v })} />
          {form.submission_enabled && (
            <>
              <When label="يبدأ" id="window-start" day={form.submission_start_day} time={form.submission_start_time} onDay={(v) => set({ submission_start_day: v })} onTime={(v) => set({ submission_start_time: v })} />
              <When label="ينتهي" id="window-end" day={form.submission_end_day} time={form.submission_end_time} onDay={(v) => set({ submission_end_day: v })} onTime={(v) => set({ submission_end_time: v })} />
              <SwitchRow id="window-late" label="قبول الورقة المتأخرة" hint={form.allow_late_submission ? 'تُحفظ بلا نقاط حتى تعتمدها' : 'تُرفض بعد انتهاء الوقت'} checked={form.allow_late_submission} onChange={(v) => set({ allow_late_submission: v })} />
            </>
          )}
        </FormCard>
        <p className="mt-2 px-1 text-xs leading-5 text-muted-foreground" data-testid="window-state">
          {!newWindow && data.settings.submission_enabled && <b className={data.open ? 'text-brand' : AMBER}>التسليم {data.open ? 'مفتوح' : 'مغلق'} الآن. </b>}هذا الوقت واحد لكل المجموعات، وتغييره يشملها كلها.
        </p>
      </Section>

      {isAdmin && (
        <Section title="نقاط التميز">
          <FormCard>
            <FormRow label="كم نقطة" htmlFor="bonus-points"><Stepper id="bonus-points" label="مقدار نقاط التميز" value={form.points} min={1} max={1000} by={5} onChange={(points) => set({ points })} /></FormRow>
            <FormRow label="كل كم يوم" hint={periodText(form.period_days)} htmlFor="bonus-days"><Stepper id="bonus-days" label="المدة بالأيام" value={form.period_days} min={0} max={365} onChange={(period_days) => set({ period_days })} /></FormRow>
          </FormCard>
          <p className="mt-2 px-1 text-xs leading-5 text-muted-foreground">تمنحها الإدارة للطالب المتميز من صفحة الطلاب. المدة تُحسب لكل طالب وحده، والصفر يعني بلا حد.</p>
        </Section>
      )}

      {(newWindow || newBonus) && (
        <div className={`flex z-30 ${typing ? '' : 'sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))]'}`}>
          <MainButton onClick={saveSettings} busy={busy} data-testid="window-save" className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]">حفظ {what}</MainButton>
        </div>
      )}

      <AddItem open={adding} onClose={() => setAdding(false)} onAdded={load} sheikhs={data.sheikhs} />
      <ConfirmSheet open={!!removing} busy={busy} title={`حذف «${last?.name}»؟`} action="حذف" onConfirm={remove} onClose={() => setRemoving(null)}
        description={`${!isAdmin ? 'يختفي من ورقة طلابك' : last?.is_global || last?.sheikh_name ? `يختفي من ورقة ${ownerText(last)}` : 'لا يظهر الآن في أي ورقة'}. الأوراق المحفوظة تبقى نقاطها كما هي ما لم تُعدَّل.`} />
    </div>
  );
};

export default TrackingSettingsPhone;
