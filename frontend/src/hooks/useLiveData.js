import { useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { onRetry } from '../lib/retryLoad';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// آخر قيمة لكل مستخدم تبقى في الذاكرة: الرجوع للرئيسية يعرض الأرقام فورًا ثم يحدّثها
const cache = new Map();

// data: undefined أثناء أول تحميل. failed: فشل آخر طلب (وقد تبقى قيمة سابقة).
export const useLiveData = (path, enabled = true) => {
  const { user } = useAuth();
  const key = `${user?.id}:${path}`;
  const [state, setState] = useState({ data: cache.get(key), failed: false });

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const load = () => axios.get(`${API}${path}`)
      .then((res) => {
        cache.set(key, res.data);
        if (alive) setState({ data: res.data, failed: false });
      })
      .catch(() => { if (alive) setState((s) => ({ ...s, failed: true })); });
    load();
    // العودة إلى التطبيق من الخلفية تحدّث الأرقام
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    const offRetry = onRetry(load);
    return () => { alive = false; document.removeEventListener('visibilitychange', onVisible); offRetry(); };
  }, [key, path, enabled]);

  return state;
};
