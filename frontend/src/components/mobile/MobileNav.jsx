import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, LayoutGrid, MessageCircle, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { can } from '../../lib/permissions';
import { notificationsTab, quickActionsFor, roleTabs, TONES } from '../../lib/phoneNav';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';

const Badge = ({ count }) => (count > 0 ? (
  <span className="absolute -top-1.5 -left-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[hsl(355_45%_42%)] text-white text-[10px] font-bold flex items-center justify-center">
    {count > 99 ? '99+' : count}
  </span>
) : null);

const Tab = ({ to, replace, active, icon: Icon, label, badge = 0, testId }) => (
  <Link to={to} replace={replace} aria-current={active ? 'page' : undefined} data-testid={testId}
    className={`h-16 flex-auto min-[360px]:min-w-10 flex flex-col items-center justify-center gap-1 whitespace-nowrap ${active ? 'text-brand' : 'text-foreground/80'}`}>
    <span className="relative"><Icon className="w-6 h-6" /><Badge count={badge} /></span>
    <span>{label}</span>
  </Link>
);

// الشريط السفلي للجوال + زر «+» العائم للإجراءات السريعة
const MobileNav = () => {
  const { user, uiSettings } = useAuth();
  const { navItems, isGroupAssistant, openTasks, chatUnread } = useShell();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [actionsOpen, setActionsOpen] = useState(false);
  const keyboardOpen = useKeyboardOpen();

  const canChat = can(user, 'chat');
  const alerts = !canChat && notificationsTab(navItems);
  const actions = quickActionsFor(user, uiSettings, isGroupAssistant);
  const actionCount = actions.main.length + actions.more.length;

  const tabs = [
    { to: '/dashboard', icon: Home, label: 'الرئيسية', testId: 'tab-home' },
    ...roleTabs(user?.role, navItems),
    canChat ? { to: '/chat', icon: MessageCircle, label: 'المحادثات', badge: chatUnread } : alerts,
    { to: '/more', icon: LayoutGrid, label: 'المزيد', badge: openTasks },
  ].filter(Boolean);
  const half = Math.ceil(tabs.length / 2); // زر «+» في الوسط، ونصف التبويبات على كل جانب
  const crowded = tabs.length > 4; // تبويبات المدير: خط أصغر وزر أضيق ليتسع الشريط لها
  // بين التبويبات نستبدل السجل، فزر الرجوع يعود إلى الرئيسية بدل المرور على كل تبويب
  const onTab = tabs.some((t) => t.to === pathname && t.to !== '/dashboard');
  const side = (list) => (
    <div className="flex-1 min-w-0 flex">
      {list.map(({ to, icon, label, badge, testId }) => (
        <Tab key={to} to={to} icon={icon} label={label} badge={badge} testId={testId || `tab${to.replace('/', '-')}`}
          active={pathname === to && !(to === '/dashboard' && search)} replace={onTab && to !== '/dashboard'} />
      ))}
    </div>
  );

  const run = (action) => {
    setActionsOpen(false);
    navigate(`${action.to}${action.search || ''}`);
  };

  if (keyboardOpen) return null;

  return (
    <>
      <nav className={`glass-bar print:hidden fixed bottom-[calc(0.625rem+env(safe-area-inset-bottom))] z-40 rounded-[28px] flex items-end font-bold ${crowded ? 'inset-x-2 px-1 text-[10px] max-[359px]:text-[9px]' : 'inset-x-3 text-[11px]'}`} data-testid="mobile-nav">
        {side(tabs.slice(0, half))}
        <div className={`h-16 shrink-0 ${crowded ? 'w-14' : 'w-16'}`}>
          {actionCount > 0 && ( // إجراء واحد يُفتح مباشرة
            <button type="button" onClick={() => (actionCount === 1 ? run(actions.main[0] || actions.more[0]) : setActionsOpen(true))} aria-label={actionCount === 1 ? (actions.main[0] || actions.more[0]).label : 'إجراء سريع'} data-testid="quick-add"
              className="-mt-5 w-full aspect-square rounded-full btn-brand border border-white/15 shadow-[0_8px_20px_rgba(0,0,0,0.35)] flex items-center justify-center">
              <Plus className="w-8 h-8" strokeWidth={2.5} />
            </button>
          )}
        </div>
        {side(tabs.slice(half))}
      </nav>

      <Sheet open={actionsOpen} onOpenChange={setActionsOpen}>
        <SheetContent side="bottom" dir="rtl" data-testid="quick-sheet"
          className="rounded-t-3xl border-border bg-card px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] data-[state=open]:duration-300 data-[state=closed]:duration-200">
          <SheetTitle className="text-right text-lg font-bold">إجراء سريع</SheetTitle>
          <SheetDescription className="sr-only">اختر ما تريد فتحه</SheetDescription>
          <div className={`grid gap-3 mt-4 ${actions.main.length % 2 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {actions.main.map((a) => (
              <button key={a.to} type="button" onClick={() => run(a)} data-testid={`quick${a.to.replace('/', '-')}`}
                className="rounded-2xl border border-border bg-background py-4 flex flex-col items-center gap-2 active:bg-muted">
                <span className={`w-14 h-14 rounded-2xl flex items-center justify-center ${TONES[a.tone]}`}><a.icon className="w-7 h-7" /></span>
                <span className="text-sm font-bold text-foreground">{a.label}</span>
              </button>
            ))}
          </div>
          {actions.more.length > 0 && (
            <div className="grid grid-cols-2 gap-2 mt-3">
              {actions.more.map((a) => (
                <button key={a.to} type="button" onClick={() => run(a)}
                  className="min-h-[52px] rounded-xl border border-border bg-background px-3 flex items-center gap-2.5 active:bg-muted">
                  <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${TONES[a.tone]}`}><a.icon className="w-[18px] h-[18px]" /></span>
                  <span className="text-sm font-medium text-foreground text-right">{a.label}</span>
                </button>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
};

export default MobileNav;
