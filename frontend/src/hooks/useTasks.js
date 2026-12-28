import { useCallback, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { usePolling } from './usePolling';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// آخر قائمة لكل مستخدم: العودة إلى الصفحة تعرضها فورًا ثم تحدّثها
const cache = new Map();

// مهام المستخدم كلها (المدير: الكل، المشرف: المسندة إليه)، والتصفية والأعداد في الشاشة
export const useTasks = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(() => cache.get(user.id));
  const [failed, setFailed] = useState(false);
  const keep = useCallback((list) => { cache.set(user.id, list); setTasks(list); }, [user.id]);

  const reload = useCallback(async () => {
    try {
      keep((await axios.get(`${API}/tasks`)).data || []);
      setFailed(false);
    } catch (e) { setFailed(true); }
  }, [keep]);
  usePolling(reload, 60000);

  // تظهر الحالة الجديدة فورًا، وتعود كما كانت إن فشل الحفظ. note: ملاحظة المشرف عند الإنجاز
  const setStatus = useCallback(async (task, status, note) => {
    const before = cache.get(user.id) || [];
    keep(before.map((t) => (t.id === task.id ? { ...t, status, is_overdue: status !== 'done' && t.is_overdue } : t)));
    try {
      await axios.patch(`${API}/tasks/${task.id}/status`, note === undefined ? { status } : { status, note });
      await reload();
      return true;
    } catch (e) {
      keep(before);
      toast.error(e.response?.data?.detail || 'لم تتغيّر حالة المهمة. تأكد من الاتصال بالإنترنت');
      return false;
    }
  }, [keep, reload, user.id]);

  return { tasks, failed, reload, setStatus };
};
