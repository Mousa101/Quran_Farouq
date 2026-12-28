import { useState } from 'react';
import axios from 'axios';
import { Clock, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, Stepper, SwitchRow, TextField } from './FormParts';
import { card, LoadFailed, Section } from './HomeParts';
import { Loading, Pick, secondary } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';
import { pointsText } from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const ICONS = ['⭐', '🕌', '📖', '🤲', '🌙', '☀️', '📿', '🕋', '💧', '📚', '🌱', '❤️', '✅', '🔥'];
const DAYS = [['saturday', 'السبت'], ['sunday', 'الأحد'], ['monday', 'الاثنين'], ['tuesday', 'الثلاثاء'], ['wednesday', 'الأربعاء'], ['thursday', 'الخميس'], ['friday', 'الجمعة']];
const NEW_ITEM = { name: '', max_points: 5, icon: ICONS[0] };

const windowOf = (s) => ({
  submission_enabled: s.submission_enabled ?? true,
  submission_start_day: s.submission_start_day || 'friday', submission_start_time: s.submission_start_time || '21:00',
  submission_end_day: s.submission_end_day || 'saturday', submission_end_time: s.submission_end_time || '08:50',
  allow_late_submission: s.allow_late_submission ?? true,
});
// 21:00 ← 9:00 مساءً
const clock = (time) => { const [h, m] = time.split(':'); return `${h % 12 || 12}:${m} ${h < 12 ? 'صباحًا' : 'مساءً'}`; };

const When = ({ label, id, day, time, onDay, onTime }) => (
  <div className="px-4 py-3 space-y-2">
    <p className="font-medium text-foreground">{label}</p>
    <div className="grid grid-cols-2 gap-2">
      <Pick value={day} onChange={onDay} options={DAYS} label={`${label}: اليوم`} testId={`${id}-day`} />
      <span className="relative h-11 px-3 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-between gap-2">
        {clock(time)}<Clock className="w-4 h-4 text-muted-foreground" />
        <input type="time" value={time} onChange={(e) => { if (e.target.value) onTime(e.target.value); }} aria-label={`${label}: الساعة`} data-testid={`${id}-time`}
          onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) e.currentTarget.showPicker?.(); }}
          className="absolute inset-0 w-full h-full opacity-0" />
      </span>
    </div>
  </div>
);

const AddItem = ({ open, onClose, onAdded }) => {
  const [item, setItem] = useState(NEW_ITEM);
  const [busy, save] = useSave();
  const set = (patch) => setItem((now) => ({ ...now, ...patch }));
  const add = () => save(async () => {
    await axios.post(`${API}/tracking-items`, { ...item, name: item.name.trim() });
    toast.success('أُضيف البند إلى ورقة طلابك');
    await onAdded();
    setItem(NEW_ITEM);
    onClose();
  }, 'لم يُضف البند');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="بند جديد" subtitle="يظهر لطلابك في ورقة كل أسبوع" testId="item-sheet"
      footer={<MainButton onClick={add} busy={busy} disabled={!item.name.trim()} data-testid="item-save">إضافة البند</MainButton>}>
      <TextField label="اسم البند" value={item.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="مثل: صلاة الضحى" data-testid="item-name" />
      <FormCard>
        <FormRow label="أعلى نقاطه" hint="في الأسبوع" htmlFor="item-points"><Stepper id="item-points" label="أعلى نقاط البند" value={item.max_points} min={1} max={100} onChange={(max_points) => set({ max_points })} /></FormRow>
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

// إعدادات ورق المتابعة في الجوال (المشرف): بنوده الإضافية، ووقت تسليم الطلاب
const TrackingSettingsPhone = () => {
  const { user } = useAuth();
  const { data, failed, load } = usePageData(`${user.id}:tracking-settings`, async () => {
    const [items, settings, check] = await Promise.all([get('/tracking-items'), get('/settings/tracking-submission'), get('/settings/tracking-submission/check')]);
    return { items, window: windowOf(settings), open: check.can_submit };
  });
  const [draft, setDraft] = useState(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, save] = useSave();
  const typing = useKeyboardOpen();
  const last = useLast(removing);
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[24, 130, 24, 300]} testId="tracking-settings-loading" />;

  const form = draft || data.window;
  const dirty = JSON.stringify(form) !== JSON.stringify(data.window);
  const set = (patch) => setDraft((now) => ({ ...(now || data.window), ...patch }));
  const saveWindow = () => save(async () => {
    await axios.put(`${API}/settings/tracking-submission`, form);
    await load();
    setDraft(null);
    toast.success('حُفظ وقت التسليم');
  }, 'لم يُحفظ وقت التسليم');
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
                    <span className="block text-xs text-muted-foreground">حتى {pointsText(it.max_points)}{it.is_global && ' · من الإدارة لكل المجموعات'}</span>
                  </span>
                  {!it.is_global && <button type="button" onClick={() => setRemoving(it)} aria-label={`حذف ${it.name}`} data-testid="item-delete" className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 active:bg-muted ${RED}`}><Trash2 className="w-5 h-5" /></button>}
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
          {!dirty && data.window.submission_enabled && <b className={data.open ? 'text-brand' : AMBER}>التسليم {data.open ? 'مفتوح' : 'مغلق'} الآن. </b>}هذا الوقت واحد لكل المجموعات، وتغييره يشملها كلها.
        </p>
      </Section>

      {dirty && (
        <div className={`flex z-30 ${typing ? '' : 'sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))]'}`}>
          <MainButton onClick={saveWindow} busy={busy} data-testid="window-save" className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]">حفظ وقت التسليم</MainButton>
        </div>
      )}

      <AddItem open={adding} onClose={() => setAdding(false)} onAdded={load} />
      <ConfirmSheet open={!!removing} busy={busy} title={`حذف «${last?.name}»؟`} action="حذف" onConfirm={remove} onClose={() => setRemoving(null)}
        description="يختفي من ورقة طلابك. الأوراق المحفوظة تبقى نقاطها كما هي ما لم تُعدَّل." />
    </div>
  );
};

export default TrackingSettingsPhone;
