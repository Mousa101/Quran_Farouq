import { useState } from 'react';
import axios from 'axios';
import { Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { listTime } from '../../lib/chat';
import { formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { TextArea, TextField } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Segments } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const AUDIENCES = [['sheikhs', 'المشرفون'], ['students', 'الطلاب'], ['all', 'الجميع']];
const TO = { sheikhs: 'للمشرفين', students: 'للطلاب', all: 'للمشرفين والطلاب' };
const ROLES = { sheikhs: [['sheikh', 'المشرفين']], students: [['student', 'الطلاب']] };
ROLES.all = [...ROLES.sheikhs, ...ROLES.students];
const EMPTY = { title: '', message: '', audience: 'sheikhs' };
const drafts = new Map(); // ما كُتب ولم يُنشر يبقى إن أُغلقت النافذة أو الصفحة

const NewSheet = ({ open, onClose, onSent }) => {
  const { user, uiSettings } = useAuth();
  const [form, setForm] = useState(() => drafts.get(user.id) || EMPTY);
  const [busy, save] = useSave();
  const set = (patch) => { const next = { ...form, ...patch }; drafts.set(user.id, next); setForm(next); };
  const ready = form.title.trim() && form.message.trim();
  const muted = ROLES[form.audience].filter(([role]) => {
    const shown = uiSettings?.notifications?.[role];
    return shown && (shown.enabled === false || shown.announcement === false);
  }).map(([, name]) => name);

  const send = () => save(async () => {
    const { data } = await axios.post(`${API}/announcements`, form);
    set(EMPTY);
    toast.success(data.recipients ? `نُشر الإعلان، ووصل إلى ${countAr(data.recipients, ['شخص واحد', 'شخصين', 'أشخاص', 'شخصًا'])}` : 'نُشر الإعلان، ولا يوجد من يصله بعد');
    await onSent();
  }, 'لم يُنشر الإعلان');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title="إعلان جديد" subtitle="يظهر أعلى صفحتهم الرئيسية وفي إشعاراتهم" testId="announcement-form"
      footer={<MainButton onClick={send} busy={busy} disabled={!ready} data-testid="announcement-send">{ready ? <><Send className="w-5 h-5" />نشر {TO[form.audience]}</> : 'اكتب العنوان والنص'}</MainButton>}>
      <Segments items={AUDIENCES} value={form.audience} onChange={(audience) => set({ audience })} label="لمن الإعلان" testId="announcement-to" />
      {muted.length > 0 && <p className={`px-1 text-sm ${AMBER}`} data-testid="announcement-muted">إشعارات الإعلانات مطفأة عند {muted.join(' و')} من «إعدادات العرض»، فيظهر لهم في صفحتهم الرئيسية وحدها.</p>}
      <TextField label="العنوان" value={form.title} onChange={(e) => set({ title: e.target.value })} className="font-bold" data-testid="announcement-title" />
      <TextArea label="النص" rows={6} value={form.message} onChange={(e) => set({ message: e.target.value })} data-testid="announcement-text" />
    </PhoneSheet>
  );
};

// الإعلانات في الجوال (الإدارة): المنشور منها، ونشر جديد. الضغط على إعلان يعرض نصه كاملًا وحذفه
const AnnouncementsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('announcement');
  const [writing, setWriting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:announcements`, () => axios.get(`${API}/announcements`).then((r) => r.data || []));
  const opened = data?.find((a) => a.id === openId);
  const last = useLast(opened);

  const remove = () => save(async () => {
    await axios.delete(`${API}/announcements/${last.id}`);
    toast.success('حُذف الإعلان');
    setConfirming(false);
    close();
    await load();
  }, 'لم يُحذف الإعلان');

  return (
    <div className="space-y-3" data-testid="announcements-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading rows={[48, 96, 96]} testId="announcements-loading" />) : (
        <>
          <button type="button" onClick={() => setWriting(true)} data-testid="announcement-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />إعلان جديد</button>
          {data.length === 0 ? <Empty icon={Megaphone}>لا توجد إعلانات بعد</Empty> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {data.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => show(a.id)} data-testid="announcement-row" className="w-full px-4 py-3 text-right active:bg-muted">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-bold text-foreground">{a.title}</span>
                      <span className="text-xs text-muted-foreground shrink-0">{listTime(a.created_at)}</span>
                    </span>
                    <span className="block text-xs leading-5 text-brand">{TO[a.audience]}</span>
                    <span className="mt-0.5 text-sm leading-6 text-muted-foreground break-words line-clamp-2">{a.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <NewSheet open={writing} onClose={() => setWriting(false)} onSent={async () => { await load(); setWriting(false); }} />
      {last && (
        <PhoneSheet open={!!opened} onClose={close} title={last.title} subtitle={`${TO[last.audience]} · ${formatDate(last.created_at, { withTime: true })}`} testId="announcement-sheet"
          footer={<SideButton onClick={() => setConfirming(true)} className={`flex-1 ${RED}`} data-testid="announcement-delete"><Trash2 className="w-5 h-5" />حذف الإعلان</SideButton>}>
          <p className="px-1 leading-7 text-foreground whitespace-pre-line break-words">{last.message}</p>
          {last.created_by_name && <p className="px-1 text-sm text-muted-foreground">كتبه: {last.created_by_name}</p>}
        </PhoneSheet>
      )}
      <ConfirmSheet open={confirming} busy={busy} title="حذف الإعلان؟" action="حذف" onConfirm={remove} onClose={() => setConfirming(false)}
        description="يختفي من الصفحة الرئيسية عند الجميع. ومن وصله إشعاره يبقى عنده." />
    </div>
  );
};

export default AnnouncementsPhone;
