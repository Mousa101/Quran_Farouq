import { useEffect, useRef, useState } from 'react';

// لوحة المفاتيح في أندرويد تصغّر الصفحة فترتفع معها العناصر الثابتة أسفلها: نخفيها أو نثبّتها أثناء الكتابة
export const useKeyboardOpen = () => {
  const [open, setOpen] = useState(false);
  const full = useRef({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const onResize = () => {
      const { innerWidth: width, innerHeight: height } = window;
      if (width !== full.current.width || height > full.current.height) full.current = { width, height };
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
      setOpen(typing && height < full.current.height - 120);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return open;
};
