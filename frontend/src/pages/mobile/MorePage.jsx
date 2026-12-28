import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useShell } from '../../context/ShellContext';
import { useTheme } from '../../context/ThemeContext';
import { useIsPhone } from '../../hooks/useIsPhone';
import { loginPathFor } from '../../lib/authRoutes';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { moreSections, PROFILE_PATHS } from '../../lib/phoneNav';
import GlobalSearch from '../../components/GlobalSearch';

const ROLE_LABEL = { admin: 'مدير', sheikh: 'مشرف', student: 'طالب' };

// «المزيد» في الجوال: كل الأقسام مجمّعة بدل القائمة الجانبية الطويلة
const MorePage = () => {
  const isPhone = useIsPhone();
  const { user, logout } = useAuth();
  const { navItems, openTasks } = useShell();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { state } = useLocation();

  if (!isPhone) return <Navigate to="/dashboard" replace />;

  const handleLogout = () => {
    const { role } = user;
    logout();
    navigate(loginPathFor(role));
  };

  // بطاقة الطالب والمشرف تفتح ملفه
  const profile = navItems.find((i) => PROFILE_PATHS.includes(i.to))?.to;
  const Who = profile ? Link : 'div';

  return (
    <div className="space-y-5" data-testid="more-page">
      {user.role === 'admin' && <GlobalSearch autoFocus={!!state?.search} />}

      <div className="rounded-2xl border border-border bg-card p-3 flex items-center gap-3">
        <Who {...(profile ? { to: profile, 'data-testid': 'more-profile' } : {})} className="flex-1 min-w-0 flex items-center gap-3">
          <img src={avatarSrc(user.profile_image, user.role)} onError={onAvatarError(user.role)} alt="" className="w-12 h-12 rounded-full object-cover" />
          <span className="flex-1 min-w-0">
            <span className="block font-bold text-foreground truncate">{user.name}</span>
            <span className="text-xs text-muted-foreground flex items-center">{profile ? <>ملفي وبياناتي<ChevronLeft className="w-3.5 h-3.5" /></> : user.is_assistant ? 'مدير مساعد' : ROLE_LABEL[user.role]}</span>
          </span>
        </Who>
        <button type="button" onClick={toggleTheme} aria-label={isDark ? 'الوضع الفاتح' : 'الوضع الداكن'} data-testid="theme-toggle-btn"
          className="w-11 h-11 rounded-full bg-muted text-foreground flex items-center justify-center">
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      {moreSections(user, navItems).map((section) => (
        <section key={section.title}>
          <h2 className="text-sm font-bold text-muted-foreground mb-2 px-1">{section.title}</h2>
          <div className="grid grid-cols-3 gap-2">
            {section.items.map((item) => (
              <Link key={item.to} to={item.to}
                className="relative rounded-2xl border border-border bg-card min-h-[92px] px-2 py-3 flex flex-col items-center justify-start gap-2 text-center active:bg-muted">
                <item.icon className="w-6 h-6 text-brand shrink-0" />
                <span className="text-xs leading-4 font-medium text-foreground">{item.label}</span>
                {item.to === '/my-tasks' && openTasks > 0 && (
                  <span className="absolute top-2 left-2 min-w-[20px] h-5 px-1 rounded-full bg-[hsl(355_45%_42%)] text-white text-[11px] font-bold flex items-center justify-center" data-testid="my-tasks-count">{openTasks}</span>
                )}
              </Link>
            ))}
          </div>
        </section>
      ))}

      <button type="button" onClick={handleLogout} data-testid="logout-btn"
        className="w-full h-12 rounded-2xl border border-red-500/30 text-red-700 dark:text-red-300/90 font-bold flex items-center justify-center gap-2 active:bg-red-500/10">
        <LogOut className="w-5 h-5" />تسجيل الخروج
      </button>
    </div>
  );
};

export default MorePage;
