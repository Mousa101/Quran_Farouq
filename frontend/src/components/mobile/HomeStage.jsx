import { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { pageShown } from '../../lib/nativeApp';

// حركة افتتاح الرئيسية: الأقسام ترتفع بالتتابع والأرقام تعدّ والحلقة تمتلئ (‎.home-opening في index.css‎).
// مرة واحدة لكل دخول: لا تتكرر عند الرجوع إلى الرئيسية ولا مع تحديث الأرقام، ولا لمن عطّل الحركة في هاتفه
const Opening = createContext(false);
let openedFor = null;

const COUNT_MS = 900;

export const HomeStage = ({ children, ...props }) => {
  const { user } = useAuth();
  const [opening] = useState(() => openedFor !== user?.id && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { openedFor = user?.id; }, [user?.id]);
  return (
    <Opening.Provider value={opening}>
      <div className={`space-y-5 ${opening ? 'home-opening' : ''}`} {...props}>{children}</div>
    </Opening.Provider>
  );
};

// رقم يعدّ من الصفر عند افتتاح الرئيسية، ويظهر كما هو في غيرها. يقبل نصًا فيه أرقام مثل ‎85%‎ و‎3/4‎
export const Num = ({ value }) => {
  const opening = useContext(Opening);
  const [part, setPart] = useState(opening ? 0 : 1);

  useEffect(() => {
    if (!opening) return undefined;
    let frame;
    let last;
    let finish;
    let left = false;
    let t = 0;
    const step = (now) => {
      t = Math.min(1, t + Math.min(now - (last ?? now), 50) / COUNT_MS); // إطار متأخر لا يقفز بالعدّ
      last = now;
      setPart(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    pageShown().then(() => {
      if (left) return;
      frame = requestAnimationFrame(step);
      // الإطارات تتوقف والتطبيق في الخلفية: الرقم الصحيح يظهر في كل حال
      finish = setTimeout(() => { cancelAnimationFrame(frame); setPart(1); }, COUNT_MS + 1500);
    });
    return () => { left = true; cancelAnimationFrame(frame); clearTimeout(finish); };
  }, [opening]);

  return part === 1 ? value : String(value).replace(/\d+/g, (n) => Math.round(n * part));
};
