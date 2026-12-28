import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { DRAFT_PREFIX } from '../lib/constants';
import { usePolling } from './usePolling';

// أدوات صفحات الجوال: بيانات تُعرض فورًا عند الرجوع، وتصفية محفوظة، ونافذة مفتوحة في الرابط

const cache = new Map();
const kept = new Map();

// key يميّز المستخدم والتصفية. data: آخر ما حُمّل لهذا المفتاح، أو undefined أثناء أول تحميل. failed: فشل آخر طلب
export const usePageData = (key, fetcher) => {
  const [state, setState] = useState({ key, failed: false });
  const run = useRef(fetcher);
  run.current = fetcher;
  const latest = useRef(0);
  const load = useCallback(async () => {
    latest.current += 1;
    const mine = latest.current;
    let failed = false;
    try {
      const data = await run.current();
      if (mine === latest.current) cache.set(key, data);
    } catch (e) { failed = true; }
    if (mine === latest.current) setState({ key, failed }); // وإلا فقد بدأ بعده تحميل أحدث
  }, [key]);
  usePolling(load, 60000);
  return { data: cache.get(key), failed: state.key === key && state.failed, load };
};

// حالة صفحة (بحث، تصفية) تبقى عند الرجوع إليها، وتبدأ من جديد عند فتحها من القائمة
export const useKept = (name, initial) => {
  const back = useNavigationType() === 'POP';
  const [value, setValue] = useState(() => (back && kept.has(name) ? kept.get(name) : initial));
  useEffect(() => { kept.set(name, value); }, [name, value]);
  return [value, setValue];
};

// العنصر المفتوح في الرابط (?param=id): زر الرجوع يغلقه، والرجوع من صفحة أخرى يعيد إليه.
// within: عنصر مفتوح يحتويه، فيبقى في الرابط معه
export const useOpenItem = (param, within) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const base = within ? `${pathname}?${within}=${params.get(within)}` : pathname;
  const open = (id) => navigate(`${base}${within ? '&' : '?'}${param}=${id}`);
  const close = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(base, { replace: true }));
  return [params.get(param), open, close];
};

// تنفيذ حفظ: busy أثناءه، ورسالة الخادم عند الفشل (أو fallback). يرجع true عند النجاح. النقرة الثانية قبل انتهائه لا تحفظ مرتين.
// many: لقائمة يُحفظ فيها أكثر من صف في وقت واحد
export const useSave = ({ many = false } = {}) => {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const save = async (action, fallback) => {
    if (running.current && !many) return false;
    running.current = true;
    setBusy(true);
    try { await action(); return true; } catch (e) {
      const detail = e.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : `${fallback}. تأكد من الاتصال بالإنترنت`);
      return false;
    } finally { running.current = false; setBusy(false); }
  };
  return [busy, save];
};

// نص طويل يُكتب في نافذة: يبقى في الجهاز إن أُغلقت أو أُغلق التطبيق، حتى يُحفظ أو يُترك أو يُسجَّل الخروج.
// يرجع [النص، تغييره، هل هو مسودة قديمة، تركها]
export const useDraft = (name, saved, open) => {
  const key = DRAFT_PREFIX + name;
  const [text, setText] = useState(saved);
  const [old, setOld] = useState(false);
  useEffect(() => {
    if (!open) return;
    const kept = localStorage.getItem(key);
    setText(kept ?? saved);
    setOld(kept !== null && kept !== saved);
  }, [open, key]);
  const write = (value) => {
    setText(value);
    try { if (value === saved) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) { /* الذاكرة ممتلئة: يبقى النص في النافذة */ }
  };
  const drop = () => { localStorage.removeItem(key); setText(saved); setOld(false); };
  return [text, write, old, drop];
};

// يبقى آخر عنصر ظاهرًا أثناء حركة إغلاق نافذته
export const useLast = (item) => {
  const last = useRef(item);
  if (item) last.current = item;
  return item || last.current;
};
