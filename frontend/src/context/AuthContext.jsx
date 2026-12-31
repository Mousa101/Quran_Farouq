import { createContext, useCallback, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import { ROLE_SLUGS, rememberLoginRole } from '../lib/authRoutes';
import { DRAFT_PREFIX } from '../lib/constants';
import { isNativeApp } from '../lib/nativeApp';
import { setSheetPoints } from '../lib/trackingWeek';

const AuthContext = createContext(null);

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const TOKEN_KEY = 'hafiz_token';

// جلسة لكل تبويب (sessionStorage) مع "تذكّر الدخول" عبر localStorage للتبويبات الجديدة.
const getInitialToken = () => {
  const sessionToken = sessionStorage.getItem(TOKEN_KEY);
  if (sessionToken) return sessionToken;
  const remembered = localStorage.getItem(TOKEN_KEY);
  if (remembered) {
    sessionStorage.setItem(TOKEN_KEY, remembered); // ثبّتها لهذا التبويب
    return remembered;
  }
  return null;
};

const storeToken = (t) => {
  sessionStorage.setItem(TOKEN_KEY, t); // هذا التبويب
  localStorage.setItem(TOKEN_KEY, t);   // تذكّر للتبويبات الجديدة
};

// داخل التطبيق: جلسة 30 يومًا تتجدد مع كل فتح (الخادم يفحص الحساب في كل طلب بهذه الجلسة)
const extendAppSession = async () => {
  if (!isNativeApp()) return;
  const before = sessionStorage.getItem(TOKEN_KEY);
  try {
    const { data } = await axios.post(`${API}/auth/app-session`);
    if (sessionStorage.getItem(TOKEN_KEY) !== before) return; // خرج أو بدّل الحساب أثناء الطلب
    storeToken(data.token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
  } catch (e) { /* تبقى الجلسة الحالية، ونحاول عند الفتح القادم */ }
};

const clearToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getInitialToken());
  const [loading, setLoading] = useState(true);
  const [uiSettings, setUiSettings] = useState(null); // إعدادات العرض التي يضبطها المدير
  const [connectionLost, setConnectionLost] = useState(false); // الجلسة محفوظة لكن الخادم لا يرد

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setConnectionLost(false);
      setUser(response.data);
      extendAppSession();
      await refreshUiSettings();
    } catch (error) {
      console.error('Failed to fetch user:', error);
      // الخروج فقط حين يرفض الخادم الجلسة (منتهية، أو الحساب محذوف/موقوف).
      // انقطاع الإنترنت أو إعادة تشغيل الخادم لا يُخرج المستخدم.
      if ([401, 403, 404].includes(error.response?.status)) {
        setConnectionLost(false);
        logout();
      } else {
        setConnectionLost(true);
      }
    } finally {
      setLoading(false);
    }
  };

  // العودة إلى التطبيق: ما شغّله المدير أو أطفأه يظهر دون إعادة فتحه
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return undefined;
    const onVisible = () => { if (!document.hidden) refreshUiSettings(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [userId]);

  const retryConnection = useCallback(() => fetchUser(), []); // eslint-disable-line

  const startSession = ({ token: newToken, user: userData }) => {
    rememberLoginRole(userData.role);
    storeToken(newToken);
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    setToken(newToken);
    setUser(userData);
    refreshUiSettings();
    return userData;
  };

  // role: الدور الذي تخصّه صفحة الدخول — الخادم يرفض حسابات الأدوار الأخرى.
  // التطبيق بلا روابط يفتح بها كل دور صفحته، فيدخل منه أي حساب، ثم يتذكّر الجهاز دوره (startSession)
  const login = async (email, password, role = 'student') => {
    const response = await axios.post(`${API}/auth/${isNativeApp() ? '' : `${ROLE_SLUGS[role] || 'student'}/`}login`, { email, password });
    return startSession(response.data);
  };

  // تفعيل حساب جديد برمزه، ويدخل به مباشرة
  const activate = async (email, code) => {
    const response = await axios.post(`${API}/auth/activate`, { email, activation_code: code });
    return startSession(response.data);
  };

  const refreshUiSettings = async () => {
    try {
      const res = await axios.get(`${API}/ui-settings`);
      if (res.data.sheet_points) setSheetPoints(res.data.sheet_points);
      setUiSettings(res.data);
    } catch (e) { /* تبقى آخر إعدادات معروفة */ }
  };

  const register = async (name, email, password, role, registrationCode = '', mosqueName = '', schoolName = '', schoolGrade = '', birthDate = '', profileImage = '', studentPhone = '', fatherPhone = '', motherPhone = '') => {
    const response = await axios.post(`${API}/auth/register`, {
      name,
      email,
      password,
      role,
      registration_code: registrationCode || null,
      mosque_name: mosqueName || null,
      school_name: schoolName || null,
      school_grade: schoolGrade || null,
      birth_date: birthDate || null,
      profile_image: profileImage || null,
      student_phone: studentPhone || null,
      father_phone: fatherPhone || null,
      mother_phone: motherPhone || null
    });
    const { token: newToken, user: userData } = response.data;

    rememberLoginRole(userData.role);
    storeToken(newToken);
    axios.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
    setToken(newToken);
    setUser(userData);

    return userData;
  };

  const logout = () => {
    if (axios.defaults.headers.common['Authorization']) {
      axios.post(`${API}/presence/offline`).catch(() => {});
    }
    clearToken();
    Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX)).forEach((k) => localStorage.removeItem(k));
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, connectionLost, retryConnection, login, activate, register, logout, updateUser: setUser, uiSettings, refreshUiSettings }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
