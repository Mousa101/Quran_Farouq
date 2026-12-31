import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  AlertTriangle, ShieldCheck, Calendar, User, FileText
} from 'lucide-react';
import { formatDate as fmtDate } from '../lib/utils';
import { useIsPhone } from '../hooks/useIsPhone';
import WarningsPhone from '../components/mobile/WarningsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const MyWarningsDesktop = () => {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    fetchWarnings();
  }, [user?.id]); // eslint-disable-line

  const fetchWarnings = async () => {
    try {
      const res = await axios.get(`${API}/students/${user.id}/warnings`);
      setWarnings(res.data || []);
    } catch (error) {
      console.error('Error fetching warnings:', error);
      setWarnings([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6 animate-fadeIn">
      {/* Header */}
      <div className={`p-4 md:p-6 rounded-xl ${isDark ? 'glass-card border border-white/10' : 'bg-white border border-slate-200 shadow-sm'}`}>
        <h1 className={`text-lg md:text-2xl font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
          <AlertTriangle className="w-6 h-6 text-orange-400" />
          الإنذارات
        </h1>
        <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          سجل كامل بكل الإنذارات الصادرة بحقك وتفاصيلها
        </p>
      </div>

      {/* سجل الإنذارات */}
      <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
        <CardHeader>
          <CardTitle className={`flex items-center gap-2 text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <FileText className="w-5 h-5 text-orange-400" />
            سجل الإنذارات ({warnings.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {warnings.length === 0 ? (
            <div className="text-center py-10">
              <ShieldCheck className="w-14 h-14 mx-auto text-emerald-400 mb-3" />
              <p className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>لا توجد لديك أي إنذارات — أحسنت!</p>
              <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>حافظ على الحضور والتسميع المنتظم.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {warnings.map((w, index) => (
                <div key={w.id || index} className="p-4 rounded-xl border border-orange-500/30 bg-orange-500/10">
                  <p className={`text-sm whitespace-pre-line ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{w.message || w.type_label}</p>
                  <div className="flex items-center gap-4 flex-wrap mt-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fmtDate(w.display_date)}</span>
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />صادر عن: {w.issued_by || 'الإدارة'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// للجوال شاشته، والوظائف نفسها
const MyWarnings = () => (useIsPhone() ? <WarningsPhone /> : <MyWarningsDesktop />);

export default MyWarnings;
