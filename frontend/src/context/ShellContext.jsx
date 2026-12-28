import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { UserCog } from 'lucide-react';
import { useAuth } from './AuthContext';
import { navItemsFor } from '../lib/navItems';
import { can, canOpenRoute } from '../lib/permissions';
import { useIsPhone } from '../hooks/useIsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ShellContext = createContext(null);

// بيانات إطار الصفحة المشتركة بين تصميم الكمبيوتر (Sidebar/TopBar) وتصميم الجوال:
// الروابط المسموحة، وشارات المهام والإشعارات والمحادثات، ونبضة «متصل الآن».
export const useShell = () => useContext(ShellContext);

export const ShellProvider = ({ children }) => {
  const { user, uiSettings } = useAuth();
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  // الطالب «مساعد المشرف» يظهر له رابط صفحة التسجيل
  const [isGroupAssistant, setIsGroupAssistant] = useState(false);
  // عدد مهام المشرف المفتوحة — يتحدّث مع التنقل وكل دقيقتين
  const [openTasks, setOpenTasks] = useState(0);
  const [unread, setUnread] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);

  // المدير قد يوقف الإشعارات للمشرفين أو الطلاب من «إعدادات العرض»
  const notificationsOn = user?.role === 'admin' || uiSettings?.notifications?.[user?.role]?.enabled !== false;

  useEffect(() => {
    if (user?.role !== 'sheikh') { setOpenTasks(0); return undefined; }
    const load = () => axios.get(`${API}/tasks/summary`)
      .then((r) => setOpenTasks(r.data?.open || 0)).catch(() => {});
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, [user?.id, user?.role, pathname]);

  useEffect(() => {
    if (user?.role !== 'student') { setIsGroupAssistant(false); return; }
    axios.get(`${API}/assistant/me`)
      .then((r) => setIsGroupAssistant(!!r.data?.enabled)).catch(() => setIsGroupAssistant(false));
  }, [user?.id, user?.role]);

  const refreshUnread = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/notifications`);
      setUnread((res.data || []).filter((n) => !n.is_read).length);
    } catch (e) { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user || !notificationsOn) return undefined;
    refreshUnread();
    const t = setInterval(refreshUnread, 30000); // تحديث كل 30 ثانية
    return () => clearInterval(t);
  }, [user, notificationsOn, refreshUnread]);

  // نبضة «متصل الآن» كل دقيقة ما دامت الصفحة مفتوحة
  useEffect(() => {
    if (!user) return undefined;
    const ping = () => axios.post(`${API}/presence/ping`).catch(() => {});
    ping();
    const t = setInterval(ping, 60000);
    return () => clearInterval(t);
  }, [user]);

  const navItems = useMemo(() => {
    const items = navItemsFor(user?.role, uiSettings)
      .filter((item) => canOpenRoute(user, item.to)); // المدير المساعد يرى أقسامه فقط
    return isGroupAssistant
      ? [items[0], { to: '/assistant', icon: UserCog, label: 'مساعد المشرف' }, ...items.slice(1)]
      : items;
  }, [user, uiSettings, isGroupAssistant]);

  // شارة «المحادثات» في الشريط السفلي؛ في الكمبيوتر تعدّها نافذة المحادثة نفسها
  const refreshChatUnread = useCallback(() => axios.get(`${API}/chat/unread-count`)
    .then((r) => setChatUnread(r.data.unread || 0)).catch(() => {}), []);
  const countChat = isPhone && !!user && can(user, 'chat');
  useEffect(() => {
    if (!countChat) return undefined;
    refreshChatUnread();
    const t = setInterval(refreshChatUnread, 20000);
    return () => clearInterval(t);
  }, [countChat, user?.id, refreshChatUnread]);

  const value = useMemo(
    () => ({ navItems, openTasks, isGroupAssistant, notificationsOn, unread, refreshUnread, chatUnread, refreshChatUnread }),
    [navItems, openTasks, isGroupAssistant, notificationsOn, unread, refreshUnread, chatUnread, refreshChatUnread]);

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
};
