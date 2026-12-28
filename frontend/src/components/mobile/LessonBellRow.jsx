import { useEffect, useState } from 'react';
import { Bell, BellOff, ChevronLeft, Volume2 } from 'lucide-react';
import { useSave } from '../../hooks/usePhonePage';
import { BELL_ANSWERED, CLOSED_NOTE, bellOn, bellState, openAutoStart, openBellSettings, setBellOn, tryBell } from '../../lib/lessonBell';
import { FormCard, SwitchRow } from './FormParts';
import { card } from './HomeParts';
import { secondary } from './ListParts';
import PhoneSheet, { AMBER } from './PhoneSheet';

// سطر «جرس الحصص» أعلى الجدول: حالته، ونافذة فيها تشغيله وتجربة صوته
const LessonBellRow = () => {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(bellOn);
  const [{ allowed, whenClosed }, setState] = useState({ allowed: true, whenClosed: true });
  const [busy, save] = useSave();

  useEffect(() => {
    const check = () => { if (!document.hidden) bellState().then(setState); };
    check();
    document.addEventListener('visibilitychange', check); // العودة من إعدادات الهاتف
    window.addEventListener(BELL_ANSWERED, check);
    return () => { document.removeEventListener('visibilitychange', check); window.removeEventListener(BELL_ANSWERED, check); };
  }, []);

  const allow = async () => {
    const state = await bellState(true);
    if (!state.allowed) openBellSettings(); // رُفض من قبل: لا يسأل أندرويد مرة ثانية
  };
  const toggle = (value) => save(async () => {
    setOn(value);
    try { await setBellOn(value); } finally { setOn(bellOn()); }
    if (value) await bellState(true);
  }, 'لم تصل مواعيد الحصص إلى الهاتف');

  const Icon = on ? Bell : BellOff;
  const ready = allowed && whenClosed;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="bell-row" className={`${card} w-full h-12 px-4 flex items-center gap-3 text-right active:bg-muted`}>
        <Icon className="w-5 h-5 text-brand shrink-0" />
        <b className="flex-1 text-foreground">جرس الحصص</b>
        <span className={`text-sm ${on && !ready ? AMBER : 'text-muted-foreground'}`} data-testid="bell-state">{!on ? 'متوقف' : ready ? 'يعمل' : 'يحتاج إذنك'}</span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
      <PhoneSheet open={open} onClose={() => setOpen(false)} title="جرس الحصص" subtitle="صوت هادئ وإشعار عند انتهاء كل حصة وبداية التالية، ولو كان التطبيق مغلقًا." testId="bell-sheet">
        <FormCard><SwitchRow id="bell-on" label="تشغيل الجرس" checked={on} onChange={(v) => { if (!busy) toggle(v); }} /></FormCard>
        {on && !allowed && (
          <div className="space-y-2" data-testid="bell-blocked">
            <p className={`px-1 text-sm ${AMBER}`}>إشعارات التطبيق غير مسموحة في هذا الهاتف، فلن يرنّ الجرس.</p>
            <button type="button" onClick={allow} data-testid="bell-allow" className={`${secondary} w-full`}>السماح بالإشعارات</button>
          </div>
        )}
        {on && allowed && !whenClosed && (
          <div className="space-y-2" data-testid="bell-closed">
            <p className={`px-1 text-sm leading-6 ${AMBER}`}>{CLOSED_NOTE}</p>
            <button type="button" onClick={openAutoStart} data-testid="bell-autostart" className={`${secondary} w-full`}>فتح الإعداد</button>
          </div>
        )}
        {on && allowed && (
          <div className="space-y-2">
            <button type="button" onClick={tryBell} data-testid="bell-try" className={`${secondary} w-full`}><Volume2 className="w-5 h-5 text-brand" />جرّب الصوت</button>
            <p className="px-1 text-sm text-muted-foreground">إن كان الهاتف على الصامت يظهر الإشعار بلا صوت. وإن غيّرت الإدارة الجدول فافتح التطبيق مرة ليصل التغيير.</p>
          </div>
        )}
      </PhoneSheet>
    </>
  );
};

export default LessonBellRow;
