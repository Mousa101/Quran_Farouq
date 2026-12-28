import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, LayoutGrid, MessageCircle, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { can } from '../../lib/permissions';
import { notificationsTab, quickActionsFor, secondTab, TONES } from '../../lib/phoneNav';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';

const Badge = ({ count }) => (count > 0 ? (
  <span className="absolute -top-1.5 -left-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[hsl(355_45%_42%)] text-white text-[10px] font-bold flex items-center justify-center">
    {count > 99 ? '99+' : count}
  </span>
) : null);

const tabClass = (active) =>
  `h-16 w-full flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${active ? 'text-brand' : 'text-foreground/80'}`;

const TabBody = ({ icon: Icon, label, badge = 0 }) => (
  <>
    <span className="relative"><Icon className="w-6 h-6" /><Badge count={badge} /></span>
    <span>{label}</span>
  </>
);

// الشريط السفلي للجوال + زر «+» العائم للإجراءات السريعة
const MobileNav = () => {
  const { user, uiSettings } = useAuth();
  const { navItems, isGroupAssistant, openTasks, chatUnread } = useShell();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [actionsOpen, setActionsOpen] = useState(false);
  const keyboardOpen = useKeyboardOpen();

  const second = secondTab(user?.role, navItems);
  const canChat = can(user, 'chat');
  const alerts = !canChat && notificationsTab(navItems);
  const actions = quickActionsFor(user, uiSettings, isGroupAssistant);
  const actionCount = actions.main.length + actions.more.length;

  // بين التبويبات نستبدل السجل، فزر الرجوع يعود إلى الرئيسية بدل المرور على كل تبويب
  const tabPaths = [second?.to, alerts?.to, '/chat', '/more'];
  const link = (to) => ({ to, replace: tabPaths.includes(pathname) && to !== '/dashboard' });

  const run = (action) => {
    setActionsOpen(false);
    navigate(`${action.to}${action.search || ''}`);
  };

  if (keyboardOpen) return null;

  return (
    <>
      <nav className="glass-bar print:hidden fixed inset-x-3 bottom-[calc(0.625rem+env(safe-area-inset-bottom))] z-40 rounded-[28px]" data-testid="mobile-nav">
        <div className="grid grid-cols-5 items-end">
          <Link {...link('/dashboard')} className={tabClass(pathname === '/dashboard' && !search)} data-testid="tab-home">
            <TabBody icon={Home} label="الرئيسية" />
          </Link>
          {second ? (
            <Link {...link(second.to)} className={tabClass(pathname === second.to)} data-testid="tab-second">
              <TabBody icon={second.icon} label={second.label} />
            </Link>
          ) : <span />}
          <div className="h-16 flex justify-center">
            {actionCount > 0 && ( // إجراء واحد يُفتح مباشرة
              <button type="button" onClick={() => (actionCount === 1 ? run(actions.main[0] || actions.more[0]) : setActionsOpen(true))} aria-label={actionCount === 1 ? (actions.main[0] || actions.more[0]).label : 'إجراء سريع'} data-testid="quick-add"
                className="-mt-5 w-16 h-16 rounded-full btn-brand border border-white/15 shadow-[0_8px_20px_rgba(0,0,0,0.35)] flex items-center justify-center">
                <Plus className="w-8 h-8" strokeWidth={2.5} />
              </button>
            )}
          </div>
          {canChat ? (
            <Link {...link('/chat')} className={tabClass(pathname === '/chat')} data-testid="tab-chat">
              <TabBody icon={MessageCircle} label="المحادثات" badge={chatUnread} />
            </Link>
          ) : alerts ? (
            <Link {...link(alerts.to)} className={tabClass(pathname === alerts.to)}><TabBody icon={alerts.icon} label={alerts.label} /></Link>
          ) : <span />}
          <Link {...link('/more')} className={tabClass(pathname === '/more')} data-testid="tab-more">
            <TabBody icon={LayoutGrid} label="المزيد" badge={openTasks} />
          </Link>
        </div>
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
