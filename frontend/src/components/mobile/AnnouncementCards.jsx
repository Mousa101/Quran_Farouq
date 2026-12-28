import { useState } from 'react';
import { Megaphone, X } from 'lucide-react';
import { TONES } from '../../lib/phoneNav';
import { useAnnouncements } from '../AnnouncementBanner';
import { card } from './HomeParts';

const isLong = (text) => text.length > 80 || text.includes('\n');

// إعلانات الإدارة أعلى الرئيسية عند الطالب والمشرف: سطران، والضغط يعرض النص كله، فلا يدفع الإعلان الطويل الصفحة
const AnnouncementCards = () => {
  const { visible, dismiss } = useAnnouncements();
  const [openId, setOpenId] = useState(null);
  if (visible.length === 0) return null;
  return (
    <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid="announcement-cards">
      {visible.map((a) => {
        const open = a.id === openId;
        return (
          <li key={a.id} className="flex items-start" data-testid="announcement-card">
            <button type="button" onClick={() => setOpenId(open ? null : a.id)} aria-expanded={open} className="flex-1 min-w-0 pr-3 py-3 flex items-start gap-3 text-right">
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${TONES.amber}`}><Megaphone className="w-5 h-5" /></span>
              <span className="flex-1 min-w-0">
                <span className="block font-bold text-foreground break-words">{a.title}</span>
                <span className={`text-sm leading-6 text-muted-foreground break-words ${open ? 'block whitespace-pre-line' : 'line-clamp-2'}`}>{a.message}</span>
                {open && a.created_by_name && <span className="block mt-1 text-xs text-muted-foreground">{a.created_by_name}</span>}
                {!open && isLong(a.message) && <span className="block text-sm leading-6 font-medium text-brand">قراءة الكل</span>}
              </span>
            </button>
            <button type="button" onClick={() => dismiss(a.id)} aria-label={`إخفاء الإعلان: ${a.title}`} data-testid="announcement-hide" className="w-12 h-12 flex items-center justify-center text-muted-foreground shrink-0"><X className="w-4 h-4" /></button>
          </li>
        );
      })}
    </ul>
  );
};

export default AnnouncementCards;
