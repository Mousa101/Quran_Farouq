import { Loader2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';

export const RED = 'text-red-700 dark:text-red-300/90';
export const AMBER = 'text-amber-700 dark:text-amber-200/80';

// نافذة من أسفل الشاشة: عنوان، ومحتوى يُمرَّر، وزر ثابت أسفلها. tall: بطول الشاشة (للقوائم الطويلة)
const PhoneSheet = ({ open, onClose, busy, title, subtitle, header, footer, tall, testId, children, ...props }) => (
  <Sheet open={open} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
    <SheetContent side="bottom" dir="rtl" data-testid={testId} {...props}
      className={`p-0 rounded-t-3xl border-border bg-card flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200 ${tall ? 'h-[94dvh]' : 'max-h-[94dvh]'}`}>
      <header className="px-4 pt-4 pb-3 pl-14">
        <SheetTitle className="text-right text-lg font-bold text-foreground break-words">{title}</SheetTitle>
        <SheetDescription className={subtitle ? 'text-right text-sm text-muted-foreground' : 'sr-only'}>{subtitle || title}</SheetDescription>
      </header>
      {header}
      <div className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 space-y-3 ${footer ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom))]'}`}>{children}</div>
      {footer && <footer className="px-4 py-3 border-t border-border flex gap-2">{footer}</footer>}
    </SheetContent>
  </Sheet>
);

// الزر الرئيسي أسفل النافذة، ومعه زر ثانوي عند الحاجة
export const MainButton = ({ busy, children, className = '', ...props }) => (
  <button type="button" {...props} disabled={busy || props.disabled} className={`btn-brand flex-1 min-w-0 h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-40 ${className}`}>
    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : children}
  </button>
);

export const SideButton = ({ className = 'text-foreground', children, ...props }) => (
  <button type="button" {...props} className={`h-[52px] px-4 rounded-2xl border border-border font-bold flex items-center justify-center gap-2 shrink-0 active:bg-muted disabled:opacity-40 ${className}`}>{children}</button>
);

export default PhoneSheet;
