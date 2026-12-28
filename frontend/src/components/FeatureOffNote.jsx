import { Link, useLocation } from 'react-router-dom';
import { EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FEATURE_PATHS, featureOn } from '../lib/navItems';
import { canOpenRoute } from '../lib/permissions';

// للمدير فوق صفحة قسم مطفأ: ما يضيفه فيها لن يراه أحد حتى يشغّل القسم
const FeatureOffNote = () => {
  const { user, uiSettings } = useAuth();
  const { pathname } = useLocation();
  const feature = Object.keys(FEATURE_PATHS).find((f) => FEATURE_PATHS[f].includes(pathname));
  if (user?.role !== 'admin' || !uiSettings || !feature || featureOn(uiSettings, feature)) return null;
  return (
    <div className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 ps-4 pe-2 py-2 flex items-center gap-3 text-sm text-foreground" data-testid="feature-off">
      <EyeOff className="w-5 h-5 shrink-0 text-amber-700 dark:text-amber-200/80" />
      <span className="flex-1 leading-6">هذا القسم مطفأ، فلا يظهر {feature === 'fees' ? 'للطلاب' : 'للمشرفين ولا للطلاب'}.</span>
      {canOpenRoute(user, '/display-settings') && <Link to="/display-settings" className="h-11 px-3 rounded-xl font-bold flex items-center active:bg-muted">تشغيله</Link>}
    </div>
  );
};

export default FeatureOffNote;
