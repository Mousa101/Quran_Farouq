import { useState } from 'react';
import { MessageCircle, Search, Shield, WifiOff } from 'lucide-react';
import { TONES } from '../../lib/phoneNav';
import { convoPeer, convoQuery, listTime } from '../../lib/chat';

const TONE = { student: TONES.emerald, sheikh: TONES.blue, admin: TONES.purple };

// صورة رمزية: الدرع للإدارة، وأول حرف من الاسم لغيرها
export const ChatAvatar = ({ peer, className = 'w-12 h-12 text-lg' }) => (
  <span aria-hidden="true" className={`rounded-full flex items-center justify-center font-bold shrink-0 ${TONE[peer.kind]} ${className}`}>
    {peer.kind === 'admin' ? <Shield className="w-1/2 h-1/2" /> : (peer.name || '؟').trim().replace(/^ال(?=\S)/, '').charAt(0)}
  </span>
);

const Row = ({ convo, role, onOpen }) => {
  const peer = convoPeer(convo, role);
  const fresh = convo.unread > 0;
  return (
    <li>
      <button type="button" onClick={() => onOpen(convo)} data-testid="chat-row" className="w-full min-h-[72px] px-3 py-2.5 flex items-center gap-3 text-right active:bg-muted">
        <ChatAvatar peer={peer} />
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2">
            <span className="font-bold text-foreground truncate">{peer.name || 'محادثة'}</span>
            {peer.tag && <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">{peer.tag}</span>}
            {role === 'student' && peer.kind === 'sheikh' && <span className="text-xs text-muted-foreground shrink-0">{peer.about}</span>}
          </span>
          <span className={`block text-sm truncate mt-0.5 ${fresh ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{convo.last_text || 'ابدأ المحادثة'}</span>
        </span>
        <span className="self-stretch flex flex-col items-end justify-center gap-1 shrink-0">
          {convo.last_at && <span className={`text-[11px] ${fresh ? 'text-brand font-bold' : 'text-muted-foreground'}`}>{listTime(convo.last_at)}</span>}
          {fresh && (
            <span data-testid="chat-row-unread" className="min-w-[20px] h-5 px-1.5 rounded-full btn-brand text-[11px] font-bold flex items-center justify-center">{convo.unread > 99 ? '99+' : convo.unread}</span>
          )}
        </span>
      </button>
    </li>
  );
};

const Rows = ({ list, ...props }) => (
  <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
    {list.map((c) => <Row key={convoQuery(c)} convo={c} {...props} />)}
  </ul>
);

// تصفية المدير، بديل العناوين الثلاثة في نافذة الموقع
const FILTERS = [['', 'الكل'], ['admin_sheikh', 'المشرفون'], ['student_admin', 'الطلاب'], ['student_room', 'مع مشرفيهم']];

// قائمة المحادثات: الأحدث أولًا، ثم من لم تبدأ محادثته
const ChatList = ({ conversations, failed, role, onOpen, onRetry }) => {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');

  if (!conversations) {
    return failed ? (
      <div className="rounded-2xl border border-border bg-card p-6 text-center text-muted-foreground" role="status">
        <WifiOff className="w-8 h-8 mx-auto mb-3" />
        <p className="text-sm">تعذّر تحميل المحادثات. تأكد من الاتصال بالإنترنت.</p>
        <button type="button" onClick={onRetry} className="mt-4 h-11 px-6 rounded-xl border border-border font-bold text-foreground active:bg-muted">إعادة المحاولة</button>
      </div>
    ) : (
      <div className="space-y-2" data-testid="chat-loading">{[0, 1, 2].map((i) => <div key={i} className="h-[72px] rounded-2xl bg-muted animate-pulse" />)}</div>
    );
  }

  const term = search.trim();
  const list = conversations.filter((c) => (!filter || c.type === filter) && (!term || (convoPeer(c, role).name || '').includes(term)));
  // محادثة المشرف مع الإدارة تبقى في الأعلى دائمًا
  const pinned = (c) => role === 'sheikh' && c.type === 'admin_sheikh';
  const started = [...list.filter(pinned), ...list.filter((c) => !pinned(c) && (c.last_at || role === 'student'))];
  const idle = list.filter((c) => !started.includes(c));
  const kinds = new Set(conversations.map((c) => c.type));

  return (
    <div className="space-y-3" data-testid="chat-list">
      {conversations.length > 5 && (
        <label className="h-12 rounded-xl border border-border bg-card px-3 flex items-center gap-2">
          <Search className="w-5 h-5 text-muted-foreground shrink-0" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم" data-testid="chat-search"
            className="flex-1 min-w-0 bg-transparent outline-none text-base text-foreground placeholder:text-muted-foreground" />
        </label>
      )}

      {role === 'admin' && kinds.size > 1 && (
        <div className="flex gap-1.5" role="group" aria-label="تصفية المحادثات">
          {FILTERS.filter(([key]) => !key || kinds.has(key)).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} data-testid={`chat-filter-${key || 'all'}`}
              className={`h-10 flex-auto px-2 rounded-full border text-sm font-bold whitespace-nowrap ${filter === key ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground active:bg-muted'}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {list.length === 0 && (
        <div className="text-center py-14 text-muted-foreground"><MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />{term ? 'لا يوجد هذا الاسم في المحادثات' : 'لا توجد محادثات'}</div>
      )}
      {started.length > 0 && <Rows list={started} role={role} onOpen={onOpen} />}
      {idle.length > 0 && (
        <section>
          <h2 className="text-sm font-bold text-muted-foreground mb-2 px-1">ابدأ محادثة مع</h2>
          <Rows list={idle} role={role} onOpen={onOpen} />
        </section>
      )}
    </div>
  );
};

export default ChatList;
