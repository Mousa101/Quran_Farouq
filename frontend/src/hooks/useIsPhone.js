import { useSyncExternalStore } from 'react';

// شاشة جوال (أو جوال بالعرض). ما فوقها يبقى على تصميم الكمبيوتر.
const query = window.matchMedia('(max-width: 767px), (max-height: 500px) and (pointer: coarse)');

const subscribe = (notify) => {
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

export const useIsPhone = () => useSyncExternalStore(subscribe, () => query.matches);
