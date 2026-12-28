import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';

const iconButton = 'relative w-11 h-11 rounded-full flex items-center justify-center text-foreground active:bg-muted';

// شريط الجوال العلوي: عنوان الصفحة، والرجوع في الصفحات الداخلية، والبحث والإشعارات
const MobileHeader = ({ title, isHome, isTab }) => {
  const { user } = useAuth();
  const { notificationsOn, unread, refreshUnread } = useShell();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/dashboard', { replace: true }));

  return (
    <header className="fixed top-0 inset-x-0 z-40 bg-card border-b border-border pt-[env(safe-area-inset-top)] print:hidden" data-testid="mobile-header">
      <div className="h-14 px-2 flex items-center gap-1">
        {isHome ? (
          <span className="w-9 h-9 mx-1.5 rounded-full bg-white flex items-center justify-center p-0.5 shrink-0 border border-border">
            <img src="/logo.png" alt="" className="w-full h-full object-contain" />
          </span>
        ) : !isTab ? (
          <button type="button" onClick={goBack} className={iconButton} aria-label="رجوع" data-testid="mobile-back">
            <ArrowRight className="w-5 h-5" />
          </button>
        ) : <span className="w-2" />}
        <p className="flex-1 min-w-0 truncate text-[17px] font-bold font-cairo text-foreground" data-testid="mobile-title">{title}</p>
        {user?.role === 'admin' && pathname !== '/more' && (
          <Link to="/more" state={{ search: true }} className={iconButton} aria-label="بحث"><Search className="w-5 h-5" /></Link>
        )}
        {notificationsOn && (
          <Link to="/notifications" className={iconButton} aria-label="الإشعارات" onClick={() => setTimeout(refreshUnread, 800)}>
            <Bell className="w-5 h-5" />
            {unread > 0 && (
              <span className="absolute top-1 left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[hsl(355_45%_42%)] text-white text-[10px] font-bold flex items-center justify-center">
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Link>
        )}
      </div>
    </header>
  );
};

export default MobileHeader;
