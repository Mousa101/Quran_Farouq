import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useShell } from '../context/ShellContext';
import { useTheme } from '../context/ThemeContext';
import { LogOut, Sun, Moon } from 'lucide-react';
import { loginPathFor } from '../lib/authRoutes';
import { Button } from './ui/button';
import { isAssistant } from '../lib/permissions';

// القائمة الجانبية للكمبيوتر. الجوال له شريط سفلي وصفحة «المزيد» (components/mobile).
const Sidebar = () => {
  const { user, logout } = useAuth();
  const { navItems, openTasks } = useShell();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    const role = user?.role;
    logout();
    navigate(loginPathFor(role));
  };

  return (
    <aside className={`fixed right-0 top-0 h-screen w-64 backdrop-blur-xl flex flex-col z-50 transition-colors duration-300 ${
      isDark ? 'bg-slate-900/95 border-l border-white/10' : 'bg-white/95 border-l border-slate-200'
    }`}>
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`p-4 md:p-6 border-b flex-shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-white flex items-center justify-center overflow-hidden p-1">
            <img src="/logo.png" alt="شعار المركز" className="w-8 h-8 md:w-10 md:h-10 object-contain" />
          </div>
          <div>
            <h1 className={`text-base md:text-lg font-bold font-cairo ${isDark ? 'text-white' : 'text-slate-900'}`}>مركز الفاروق</h1>
            <p className="text-xs text-emerald-500">القرآني</p>
          </div>
        </div>
      </div>

      {/* User Info */}
      <div className={`p-3 md:p-4 border-b flex-shrink-0 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
        <div className={`p-2 md:p-3 rounded-xl ${isDark ? 'bg-slate-800/50' : 'bg-slate-100'}`}>
          <p className={`font-medium text-sm md:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>{user?.name}</p>
          <p className="text-xs text-emerald-500">
            {user?.role === 'admin' && (isAssistant(user) ? 'مدير مساعد' : 'مدير')}
            {user?.role === 'sheikh' && 'مشرف'}
            {user?.role === 'student' && 'طالب'}
          </p>
        </div>
      </div>

      {/* Navigation - Scrollable */}
      <nav className="flex-1 p-2 md:p-4 space-y-1 md:space-y-2 overflow-y-auto min-h-0">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 md:px-4 py-2.5 md:py-3 rounded-xl transition-all duration-300 text-sm md:text-base ${
                isActive
                  ? 'bg-emerald-500/20 text-emerald-500 glow-green'
                  : isDark 
                    ? 'text-slate-400 hover:bg-white/5 hover:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <item.icon className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium truncate">{item.label}</span>
            {item.to === '/my-tasks' && openTasks > 0 && (
              <span className="mr-auto min-w-[1.25rem] h-5 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center" data-testid="my-tasks-count">
                {openTasks}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Theme Toggle & Logout - Fixed at bottom */}
      <div className={`flex-shrink-0 p-3 md:p-4 border-t ${isDark ? 'border-white/10 bg-slate-900' : 'border-slate-200 bg-white'} space-y-2`}>
        {/* Theme Toggle */}
        <Button
          onClick={toggleTheme}
          variant="ghost"
          className={`w-full justify-start gap-3 text-sm md:text-base ${
            isDark 
              ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-500/10' 
              : 'text-indigo-600 hover:text-indigo-700 hover:bg-indigo-500/10'
          }`}
          data-testid="theme-toggle-btn"
        >
          {isDark ? (
            <>
              <Sun className="w-5 h-5" />
              <span>الوضع الفاتح</span>
            </>
          ) : (
            <>
              <Moon className="w-5 h-5" />
              <span>الوضع الداكن</span>
            </>
          )}
        </Button>

        {/* Logout */}
        <Button
          onClick={handleLogout}
          variant="ghost"
          className="w-full justify-start gap-3 text-red-400 hover:text-red-300 hover:bg-red-500/10 text-sm md:text-base"
          data-testid="logout-btn"
        >
          <LogOut className="w-5 h-5" />
          <span>تسجيل الخروج</span>
        </Button>
      </div>
    </div>
    </aside>
  );
};

export default Sidebar;
