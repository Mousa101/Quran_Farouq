import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import axios from 'axios';
import { ArrowDown, ArrowRight, Loader2, MoreVertical, SendHorizontal, Trash2, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { usePolling } from '../../hooks/usePolling';
import { countAr } from '../../lib/arabicCount';
import { ROLE_LABEL, convoAudience, convoPeer, convoQuery, dayLabel, timeOf } from '../../lib/chat';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { ChatAvatar } from './ChatList';
import ConfirmSheet from './ConfirmSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const NAME_COLOR = { student: 'text-brand', sheikh: 'text-blue-700 dark:text-blue-300/80', admin: 'text-purple-700 dark:text-purple-300/80' };
const senderLine = (m) => [m.sender_name, ROLE_LABEL[m.sender_role]].filter(Boolean).join(' · ');

const Bubble = ({ message: m, mine, start, first, onPress }) => (
  <div className={`flex ${start ? 'justify-start' : 'justify-end'} ${first ? 'mt-3' : 'mt-1'}`} data-testid="chat-message">
    <div {...(onPress && { role: 'button', tabIndex: 0, onClick: onPress, 'aria-label': `حذف الرسالة: ${m.text}` })}
      className={`max-w-[82%] rounded-2xl px-3 pt-2 pb-1.5 ${start ? 'rounded-tr-md' : 'rounded-tl-md'} ${mine ? 'btn-brand' : 'bg-card border border-border text-foreground'}`}>
      {first && !mine && <p className={`text-xs font-bold mb-0.5 ${NAME_COLOR[m.sender_role] || ''}`}>{senderLine(m)}</p>}
      <p dir="auto" className="text-[15px] leading-6 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.text}</p>
      <p className={`text-[10px] leading-4 text-left ${mine ? 'opacity-75' : 'text-muted-foreground'}`}>{timeOf(m.created_at)}</p>
    </div>
  </div>
);

// محادثة واحدة بملء الشاشة. تُنشأ من جديد لكل محادثة (key)
const ChatRoom = ({ convo, onBack, onDeleted }) => {
  const { user } = useAuth();
  const { refreshChatUnread } = useShell();
  const [messages, setMessages] = useState(null); // null: لم تصل بعد
  const [failed, setFailed] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [hasNew, setHasNew] = useState(false);
  const [removing, setRemoving] = useState(null); // رسالة، أو 'all' للمحادثة كاملة (يبقى أثناء إغلاق نافذة التأكيد)
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const box = useRef(null);
  const input = useRef(null);
  const atBottom = useRef(true);
  const lastId = useRef(null);
  const version = useRef(0); // يزيد مع كل إرسال أو حذف، فيُهمل تحديث بدأ قبله

  const role = user?.role;
  const isAdmin = role === 'admin';
  const query = convoQuery(convo);
  const peer = convoPeer(convo, role);
  const isMine = (m) => m.sender_id === user?.user_id || m.sender_id === user?.id;
  // المدير يرى الطالب في جهة، ومشرفه والإدارة في الجهة الأخرى
  const atStart = (m) => isMine(m) || (isAdmin && (convo.type === 'admin_sheikh' ? m.sender_role === 'admin' : m.sender_role !== 'student'));

  const load = useCallback(async () => {
    const started = version.current;
    try {
      const r = await axios.get(`${API}/chat/messages?${query}`);
      if (started !== version.current) return;
      setFailed(false);
      setMessages(r.data.messages || []);
    } catch (e) { setFailed(true); }
  }, [query]);
  usePolling(load, 3000);

  const toBottom = () => { if (box.current) box.current.scrollTop = box.current.scrollHeight; atBottom.current = true; setHasNew(false); };

  // رسالة جديدة: ننزل إليها إن كان القارئ في الأسفل أو كانت له، وإلا نعرض زرًا ولا نقطع قراءته
  const newest = messages?.[messages.length - 1];
  useLayoutEffect(() => {
    if (!newest || newest.id === lastId.current) return;
    const isFirstLoad = lastId.current === null;
    lastId.current = newest.id;
    if (isFirstLoad || atBottom.current || isMine(newest)) toBottom(); else setHasNew(true);
    refreshChatUnread();
  }, [newest?.id]);

  // فتح لوحة المفاتيح يصغّر المساحة: تبقى آخر رسالة ظاهرة
  useEffect(() => {
    const observer = new ResizeObserver(() => { if (atBottom.current) toBottom(); });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const onScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = box.current;
    atBottom.current = scrollHeight - scrollTop - clientHeight < 60;
    if (atBottom.current && hasNew) setHasNew(false);
  };

  useLayoutEffect(() => {
    const el = input.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [text]);

  const send = async () => {
    const body = { text: text.trim() };
    if (!body.text || sending) return;
    if (convo.type === 'admin_sheikh') body.sheikh_id = convo.sheikh_id;
    else {
      body.student_id = convo.student_id;
      if (convo.type === 'student_admin') body.channel = 'admin';
    }
    setSending(true);
    try {
      const r = await axios.post(`${API}/chat/send`, body);
      version.current += 1;
      setMessages((list) => [...(list || []).filter((m) => m.id !== r.data.chat.id), r.data.chat]);
      setText('');
    } catch (e) {
      toast.error(e.response?.data?.detail || 'لم تُرسل الرسالة. تأكد من الاتصال وحاول مرة أخرى'); // النص يبقى في الحقل
    } finally { setSending(false); }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      if (removing === 'all') {
        const r = await axios.delete(`${API}/chat/conversation?${query}`);
        toast.success(r.data.message);
        onDeleted();
        return;
      }
      await axios.delete(`${API}/chat/messages/${removing.id}`);
      version.current += 1;
      setMessages((list) => list.filter((m) => m.id !== removing.id));
      toast.success('تم حذف الرسالة');
      setConfirming(false);
    } catch (e) {
      toast.error(e.response?.data?.detail || (removing === 'all' ? 'فشل في حذف المحادثة' : 'فشل في حذف الرسالة'));
    } finally { setDeleting(false); }
  };

  const askRemove = (what) => { setRemoving(what); setConfirming(true); };
  const audience = convoAudience(convo);

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" data-testid="chat-room">
      <header className="bg-card border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="h-14 px-2 flex items-center gap-1">
          <button type="button" onClick={onBack} aria-label="رجوع" data-testid="chat-back" className="w-11 h-11 rounded-full flex items-center justify-center text-foreground active:bg-muted">
            <ArrowRight className="w-5 h-5" />
          </button>
          <ChatAvatar peer={peer} className="w-10 h-10 text-base" />
          <div className="flex-1 min-w-0 pr-2">
            <p className="font-bold font-cairo text-foreground truncate leading-6" data-testid="chat-title">{peer.name || 'محادثة'}</p>
            <p className="text-xs text-muted-foreground truncate">{peer.about}</p>
          </div>
          {isAdmin && messages?.length > 0 && (
            <DropdownMenu dir="rtl">
              <DropdownMenuTrigger aria-label="خيارات المحادثة" data-testid="chat-menu" className="w-11 h-11 rounded-full flex items-center justify-center text-foreground active:bg-muted">
                <MoreVertical className="w-5 h-5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[210px] [&>[role=menuitem]]:h-12 [&>[role=menuitem]]:gap-3 [&>[role=menuitem]]:text-base">
                <DropdownMenuItem onSelect={() => toast.info('اضغط على الرسالة التي تريد حذفها')}><Trash2 className="w-5 h-5" />حذف رسالة</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => askRemove('all')} data-testid="chat-delete-all" className="text-red-700 dark:text-red-300/90"><Trash2 className="w-5 h-5" />حذف المحادثة كاملة</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <div className="relative flex-1 min-h-0">
        <div ref={box} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3 py-3" data-testid="chat-messages">
          {audience && <p className="mx-auto w-fit max-w-full text-xs text-center text-muted-foreground bg-muted rounded-full px-3 py-1.5">{audience}</p>}
          {!messages && !failed && <Loader2 className="w-7 h-7 mx-auto mt-16 animate-spin text-brand" aria-label="جارٍ التحميل" />}
          {messages?.length === 0 && <p className="text-center text-sm text-muted-foreground mt-16">لا توجد رسائل بعد. اكتب أول رسالة</p>}
          {messages?.map((m, i) => {
            const before = messages[i - 1];
            const newDay = !before || dayLabel(before.created_at) !== dayLabel(m.created_at);
            return (
              <Fragment key={m.id}>
                {newDay && <p className="text-center text-xs text-muted-foreground mt-4 mb-1" data-testid="chat-day">{dayLabel(m.created_at)}</p>}
                <Bubble message={m} mine={isMine(m)} start={atStart(m)} first={newDay || before.sender_id !== m.sender_id}
                  onPress={isAdmin ? () => askRemove(m) : undefined} />
              </Fragment>
            );
          })}
        </div>
        {hasNew && (
          <button type="button" onClick={toBottom} data-testid="chat-new" className="absolute bottom-3 inset-x-0 mx-auto w-fit h-10 px-4 rounded-full btn-brand shadow-lg text-sm font-bold flex items-center gap-2">
            <ArrowDown className="w-4 h-4" />رسالة جديدة
          </button>
        )}
      </div>

      {failed && (
        <p className="px-4 py-2 text-xs text-muted-foreground bg-muted flex items-center gap-2" role="status" data-testid="chat-offline">
          <WifiOff className="w-4 h-4 shrink-0" />{messages ? 'لا يوجد اتصال. تظهر الرسائل الجديدة عند عودته' : 'تعذّر فتح المحادثة. نحاول مرة أخرى…'}
        </p>
      )}

      <div className="bg-card border-t border-border px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex items-end gap-2">
        <textarea ref={input} rows={1} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" data-testid="chat-input"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          placeholder={isAdmin && convo.type === 'student_room' ? 'اكتب للطالب ومشرفه' : 'اكتب رسالة'} aria-label="الرسالة"
          className="flex-1 min-w-0 min-h-[48px] resize-none rounded-3xl border border-border bg-background px-4 py-[11px] text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground/40" />
        {/* منع فقدان التركيز يبقي لوحة المفاتيح مفتوحة بعد الإرسال */}
        <button type="button" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={send} disabled={sending || !text.trim()} aria-label="إرسال" data-testid="chat-send"
          className="w-12 h-12 rounded-full btn-brand flex items-center justify-center shrink-0 disabled:opacity-50">
          {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <SendHorizontal className="w-5 h-5 -scale-x-100" />}
        </button>
      </div>

      <ConfirmSheet open={confirming} busy={deleting} onClose={() => setConfirming(false)} onConfirm={remove}
        title={removing === 'all' ? 'حذف المحادثة كاملة؟' : 'حذف هذه الرسالة؟'}
        description={removing === 'all'
          ? `تُحذف كل الرسائل عند الجميع (${countAr(messages?.length || 0, ['رسالة واحدة', 'رسالتان', 'رسائل', 'رسالة'])})، ولا يمكن التراجع`
          : 'تُحذف عند الجميع، ولا يمكن التراجع'}
        action={removing === 'all' ? 'حذف المحادثة' : 'حذف الرسالة'}>
        {removing && removing !== 'all' && (
          <div className="mt-3 rounded-xl bg-muted px-3 py-2">
            <p className="text-xs text-muted-foreground">{senderLine(removing)} · {dayLabel(removing.created_at)} {timeOf(removing.created_at)}</p>
            <p dir="auto" className="text-sm text-foreground mt-0.5 line-clamp-3 break-words">{removing.text}</p>
          </div>
        )}
      </ConfirmSheet>
    </div>
  );
};

export default ChatRoom;
