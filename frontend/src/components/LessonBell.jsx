import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { bellAvailable, syncBell } from '../lib/lessonBell';
import { hiddenPathsFor } from '../lib/navItems';

// يُبقي مواعيد جرس الحصص على الهاتف مطابقة للجدول، ويوقفه عند الخروج أو دخول غير المشرف
const LessonBell = () => {
  const { user, loading, connectionLost, uiSettings } = useAuth();
  const ready = bellAvailable() && !loading && !connectionLost && (!user || !!uiSettings);
  const teacher = user?.role === 'sheikh' && !hiddenPathsFor('sheikh', uiSettings).includes('/schedule');
  const userId = user?.id;

  useEffect(() => {
    if (!ready) return undefined;
    let current = true;
    const sync = () => { if (!document.hidden) syncBell(teacher, () => current).catch(() => {}); }; // بلا اتصال تبقى المواعيد المحفوظة
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => { current = false; document.removeEventListener('visibilitychange', sync); };
  }, [ready, teacher, userId]);
  return null;
};

export default LessonBell;
