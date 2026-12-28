import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { onRetry } from '../../lib/retryLoad';
import { configurableItems, FEATURES, NOTIFICATION_TYPES } from '../../lib/displaySettings';
import { FormCard, SwitchRow } from './FormParts';
import { LoadFailed, Section } from './HomeParts';
import { Loading, Segments } from './ListParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// إعدادات العرض في الجوال: كل مفتاح يُحفظ فور تغييره
const DisplaySettingsPhone = () => {
  const { refreshUiSettings } = useAuth();
  const [settings, setSettings] = useState(null);
  const [failed, setFailed] = useState(false);
  const [role, setRole] = useState('sheikh');
  const queue = useRef(Promise.resolve()); // الحفظ بالترتيب عند تغيير أكثر من مفتاح بسرعة

  const load = () => axios.get(`${API}/ui-settings`).then((r) => { setSettings(r.data); setFailed(false); }).catch(() => setFailed(true));
  useEffect(() => { load(); return onRetry(load); }, []);

  if (!settings) return failed ? <LoadFailed /> : <Loading rows={[24, 240, 44, 400]} testId="display-loading" />;

  const save = (next) => {
    setSettings(next);
    queue.current = queue.current.then(async () => {
      try { await axios.put(`${API}/admin/ui-settings`, next); refreshUiSettings(); } catch (e) {
        toast.error('لم يُحفظ التغيير. تأكد من الاتصال بالإنترنت');
        await load();
      }
    });
  };
  const setFeature = (key, on) => save({ ...settings, features: { ...settings.features, [key]: on } });
  const setPage = (path, on) => {
    const others = settings.hidden_nav[role].filter((p) => p !== path);
    save({ ...settings, hidden_nav: { ...settings.hidden_nav, [role]: on ? others : [...others, path] } });
  };
  const notif = settings.notifications[role];
  const setNotif = (key, on) => save({ ...settings, notifications: { ...settings.notifications, [role]: { ...notif, [key]: on } } });

  return (
    <div className="space-y-5" data-testid="display-phone">
      <Section title="أقسام التطبيق">
        <FormCard>
          {FEATURES.map((f) => <SwitchRow key={f.key} id={`feature-${f.key}`} label={f.label} hint={f.hint} checked={settings.features[f.key]} onChange={(v) => setFeature(f.key, v)} />)}
        </FormCard>
        <p className="mt-2 px-1 text-xs leading-5 text-muted-foreground">القسم المطفأ يختفي عن المشرفين والطلاب، وتبقى صفحته وبياناته عندك.</p>
      </Section>

      <Segments value={role} onChange={setRole} label="لمن" testId="display-role" items={[['sheikh', 'المشرفون'], ['student', 'الطلاب']]} />

      <Section title="الصفحات الظاهرة">
        <FormCard>
          {configurableItems(role, settings).map((i) => <SwitchRow key={i.to} id={`page${i.to.replace('/', '-')}`} label={i.label} checked={!settings.hidden_nav[role].includes(i.to)} onChange={(v) => setPage(i.to, v)} />)}
        </FormCard>
      </Section>

      <Section title="الإشعارات">
        <FormCard>
          <SwitchRow id="notif-enabled" label="إظهار الإشعارات" checked={notif.enabled} onChange={(v) => setNotif('enabled', v)} />
          {notif.enabled && NOTIFICATION_TYPES.map((t) => <SwitchRow key={t.key} id={`notif-${t.key}`} label={t.label} hint={t.hint} checked={notif[t.key]} onChange={(v) => setNotif(t.key, v)} />)}
        </FormCard>
      </Section>
    </div>
  );
};

export default DisplaySettingsPhone;
