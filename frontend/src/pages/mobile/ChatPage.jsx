import { useCallback, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { useIsPhone } from '../../hooks/useIsPhone';
import { usePolling } from '../../hooks/usePolling';
import { convoFromParams, convoQuery } from '../../lib/chat';
import ChatList from '../../components/mobile/ChatList';
import ChatRoom from '../../components/mobile/ChatRoom';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// آخر قائمة لكل مستخدم: العودة للتبويب تعرضها فورًا ثم تحدّثها
const cache = new Map();

// المحادثات في الجوال: تبويب كباقي الصفحات، والمحادثة المفتوحة في الرابط (?student_id= أو ?sheikh_id=)
const Chats = () => {
  const { user } = useAuth();
  const { refreshChatUnread } = useShell();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { state } = useLocation(); // name: اسم الطالب من الصفحة التي فتحت محادثته، فقد تكون جديدة
  const [conversations, setConversations] = useState(() => cache.get(user.id));
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await axios.get(`${API}/chat/conversations`);
      cache.set(user.id, r.data.conversations || []);
      setConversations(cache.get(user.id));
      setFailed(false);
    } catch (e) { setFailed(true); }
  }, [user.id]);

  const target = convoFromParams(params);
  // القائمة تتحدّث وهي ظاهرة، ومرة واحدة لمعرفة الاسم إن فُتحت المحادثة من رابط
  usePolling(load, 5000, !target || !conversations);

  const known = target && conversations?.find((c) => convoQuery(c) === convoQuery(target));
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/chat', { replace: true }));

  return (
    <>
      <div inert={!!target}>
        <ChatList conversations={conversations} failed={failed} role={user.role} onRetry={load} onOpen={(c) => navigate(`/chat?${convoQuery(c)}`)} />
      </div>
      {target && <ChatRoom key={convoQuery(target)} convo={{ student_name: state?.name, ...known, ...target }} onBack={back} onDeleted={() => { refreshChatUnread(); back(); }} />}
    </>
  );
};

// في الكمبيوتر: نافذة المحادثة العائمة
const ChatPage = () => (useIsPhone() ? <Chats /> : <Navigate to="/dashboard" replace />);

export default ChatPage;
