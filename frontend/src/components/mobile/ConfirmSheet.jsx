import { Loader2 } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';

// تأكيد في الجوال: يوضّح ما سيحدث قبل تنفيذه. calm: لما ليس حذفًا
const ConfirmSheet = ({ open, title, description, action, busy, calm, onConfirm, onClose, children }) => (
  <Sheet open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
    <SheetContent side="bottom" dir="rtl" data-testid="confirm-sheet"
      className="rounded-t-3xl border-border bg-card px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] data-[state=open]:duration-300 data-[state=closed]:duration-200">
      <SheetTitle className="text-right text-lg font-bold pl-8">{title}</SheetTitle>
      <SheetDescription className="text-right text-sm text-muted-foreground mt-1">{description}</SheetDescription>
      {children}
      <div className="grid grid-cols-2 gap-2 mt-5">
        <button type="button" onClick={onConfirm} disabled={busy} data-testid="confirm-yes"
          className={`h-12 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-60 ${calm ? 'btn-brand' : 'bg-red-600 text-white'}`}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}{action}
        </button>
        <button type="button" onClick={onClose} disabled={busy} data-testid="confirm-no"
          className="h-12 rounded-xl border border-border text-foreground font-bold active:bg-muted">إلغاء</button>
      </div>
    </SheetContent>
  </Sheet>
);

export default ConfirmSheet;
