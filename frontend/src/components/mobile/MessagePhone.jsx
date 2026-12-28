import { useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { MessageSquare, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { TextArea, TextField } from './FormParts';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, Pick } from './ListParts';
import { AMBER, MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY = { to: '', title: '', message: '' }; // to: '' كل طلابي، أو معرّف مجموعة
const drafts = new Map(); // ما كُتب ولم يُرسل يبقى إن خرج المشرف من الصفحة ورجع
const toStudents = (n) => countAr(n, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);

// رسالة جماعية من المشرف لطلابه، تظهر في إشعاراتهم. مراسلة طالب واحد في «المحادثات»
const MessagePhone = () => {
  const { user, uiSettings } = useAuth();
  const [form, setForm] = useState(() => drafts.get(user.id) || EMPTY);
  const [busy, save] = useSave();
  const sending = useRef(false);
  const { data: groups, failed } = usePageData(`${user.id}:group-names`, () => axios.get(`${API}/groups`).then((r) => r.data));
  if (!groups) return failed ? <LoadFailed /> : <Loading rows={[44, 72, 170, 52]} testId="message-loading" />;
  if (groups.length === 0) return <Empty icon={MessageSquare}>لا توجد لك مجموعات بعد</Empty>;

  const set = (patch) => { const next = { ...form, ...patch }; drafts.set(user.id, next); setForm(next); };
  const to = groups.some((g) => g.id === form.to) ? form.to : ''; // مجموعة حُذفت
  const all = groups.reduce((sum, g) => sum + g.student_count, 0);
  const count = to ? groups.find((g) => g.id === to).student_count : all;
  const ready = form.title.trim() && form.message.trim();
  const shown = uiSettings?.notifications?.student;
  const muted = shown && (shown.enabled === false || shown.announcement === false);

  const send = async () => {
    if (sending.current) return; // نقرتان متلاحقتان: الرسالة لا تُسحب، فلا تُرسل مرتين
    sending.current = true;
    await save(async () => {
      const { data } = await axios.post(`${API}/sheikh/message`, { title: form.title, message: form.message, group_id: to || undefined });
      set({ title: '', message: '' });
      toast.success(`أُرسلت الرسالة إلى ${toStudents(data.count)}`);
    }, 'لم تُرسل الرسالة');
    sending.current = false;
  };

  return (
    <div className="space-y-4" data-testid="message-phone">
      {muted && <p className={`px-1 text-sm ${AMBER}`} data-testid="message-muted">أوقفت الإدارة هذه الإشعارات عند الطلاب، فلن تظهر لهم رسالتك حتى تشغّلها.</p>}
      {groups.length > 1 ? (
        <div>
          <span className="block px-1 mb-1 text-sm text-muted-foreground">إلى</span>
          <Pick value={to} onChange={(v) => set({ to: v })} label="إلى" testId="message-to" className="block" options={[['', `كل طلابي (${all})`], ...groups.map((g) => [g.id, `${g.name} (${g.student_count})`])]} />
        </div>
      ) : <p className="px-1 text-sm text-muted-foreground">إلى طلاب <b className="text-foreground">{groups[0].name}</b></p>}
      <TextField label="العنوان" value={form.title} onChange={(e) => set({ title: e.target.value })} data-testid="message-title" />
      <TextArea label="الرسالة" rows={6} value={form.message} onChange={(e) => set({ message: e.target.value })} data-testid="message-text" />
      <div className="flex">
        <MainButton onClick={send} busy={busy} disabled={!ready || count === 0} data-testid="message-send"><Send className="w-5 h-5" />{count === 0 ? 'لا يوجد طلاب' : `إرسال إلى ${toStudents(count)}`}</MainButton>
      </div>
      <p className="px-1 text-sm text-muted-foreground">تصل في إشعارات الطلاب، ولا يمكن سحبها. لمراسلة طالب وحده افتح «المحادثات».</p>
    </div>
  );
};

export default MessagePhone;
