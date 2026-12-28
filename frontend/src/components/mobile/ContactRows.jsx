import { MessageCircle, Phone } from 'lucide-react';
import { whatsappNumber } from '../../lib/constants';
import WhatsAppIcon from './WhatsAppIcon';

// طرق التواصل في نافذة الطالب أو المشرف: رسالة في التطبيق، ثم اتصال بكل رقم

export const optionBox = 'rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden';
const optionRow = 'w-full min-h-[60px] px-4 py-2 flex items-center justify-between gap-3 text-right active:bg-muted';

export const MessageRow = ({ onClick, hint }) => (
  <button type="button" onClick={onClick} data-testid="contact-message" className={optionRow}>
    <span className="font-bold text-foreground flex items-center gap-3"><MessageCircle className="w-5 h-5 text-brand shrink-0" />رسالة في التطبيق</span>
    {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
  </button>
);

// numbers: [[صاحب الرقم أو ''، الرقم]]. whatsapp: زر واتساب بجانب كل رقم جوال، في التطبيق وحده
export const CallRows = ({ numbers, onCall, whatsapp }) => (numbers.length ? numbers.map(([who, number]) => (
  <div key={number} className="flex items-stretch">
    <a href={`tel:${number}`} onClick={onCall} data-testid="contact-call" className={optionRow}>
      <span className="font-bold text-foreground flex items-center gap-3"><Phone className="w-5 h-5 text-brand shrink-0" />{who ? `اتصال: ${who}` : 'اتصال'}</span>
      <span dir="ltr" className="text-muted-foreground shrink-0">{number}</span>
    </a>
    {whatsapp && whatsappNumber(number) && (
      <a href={`https://wa.me/${whatsappNumber(number)}`} aria-label={who ? `واتساب: ${who}` : 'واتساب'} data-testid="contact-whatsapp" className="w-16 shrink-0 border-r border-border flex items-center justify-center text-brand active:bg-muted"><WhatsAppIcon className="w-6 h-6" /></a>
    )}
  </div>
)) : <p className="min-h-[60px] px-4 flex items-center gap-3 text-muted-foreground" data-testid="contact-no-phone"><Phone className="w-5 h-5 shrink-0" />لا يوجد رقم هاتف</p>);
