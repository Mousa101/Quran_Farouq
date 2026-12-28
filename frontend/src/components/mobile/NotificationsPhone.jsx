import { useState } from 'react';
import axios from 'axios';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';
import { AlertTriangle, Bell, CheckCheck, CheckCircle2, Info, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { usePageData, useSave } from '../../hooks/usePhonePage';
import { TONES } from '../../lib/phoneNav';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, secondary } from './ListParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const LOOK = { success: [CheckCircle2, 'emerald'], warning: [AlertTriangle, 'amber'], error: [AlertTriangle, 'pink'] };

// الإشعارات في الجوال (كل الأدوار): الضغط على الجديد يجعله مقروءًا
const NotificationsPhone = () => {
  const { user } = useAuth();
  const { refreshUnread } = useShell();
  const [seen, setSeen] = useState([]); // قُرئت الآن، قبل أن يردّ الخادم
  const [busy, save] = useSave({ many: true });
  const { data, failed, load } = usePageData(`${user.id}:notifications`, () => axios.get(`${API}/notifications`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[84, 84, 84, 84]} testId="notifications-loading" />;

  const isNew = (n) => !n.is_read && !seen.includes(n.id);
  const read = async (n) => {
    if (!isNew(n)) return;
    setSeen((ids) => [...ids, n.id]);
    const ok = await save(() => axios.put(`${API}/notifications/${n.id}/read`), 'لم يُحدَّث الإشعار');
    if (!ok) setSeen((ids) => ids.filter((id) => id !== n.id));
    refreshUnread();
  };
  const readAll = () => save(async () => {
    await axios.put(`${API}/notifications/read-all`);
    await Promise.all([load(), refreshUnread()]);
  }, 'لم تُحدَّث الإشعارات');

  return (
    <div className="space-y-3" data-testid="notifications-phone">
      {failed && <LoadFailed />}
      {data.length === 0 ? <Empty icon={Bell}>لا توجد إشعارات</Empty> : (
        <>
          {data.some(isNew) && <button type="button" onClick={readAll} disabled={busy} data-testid="notifications-all" className={`${secondary} w-full`}>{busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCheck className="w-5 h-5" />}قرأتها كلها</button>}
          <ul className={`${card} divide-y divide-border overflow-hidden`}>
            {data.map((n) => {
              const [Icon, tone] = LOOK[n.type] || [Info, 'blue'];
              const fresh = isNew(n);
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => read(n)} data-testid="notification-row" data-new={fresh} aria-label={fresh ? `جديد: ${n.title}` : undefined}
                    className={`w-full px-3 py-3 flex items-start gap-3 text-right ${fresh ? 'bg-muted/50 active:bg-muted' : ''}`}>
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONES[tone]}`}><Icon className="w-5 h-5" /></span>
                    <span className="flex-1 min-w-0">
                      <span className={`block text-foreground break-words ${fresh ? 'font-bold' : 'font-medium'}`}>{n.title}</span>
                      <span className="block text-sm leading-6 text-muted-foreground break-words whitespace-pre-line">{n.message}</span>
                      <span className="block mt-1 text-xs text-muted-foreground">{n.created_at && formatDistanceToNow(new Date(n.created_at), { addSuffix: true, locale: ar })}</span>
                    </span>
                    {fresh && <span className="mt-2 w-2.5 h-2.5 rounded-full bg-[hsl(355_45%_52%)] shrink-0" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
};

export default NotificationsPhone;
