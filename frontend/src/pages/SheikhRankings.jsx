import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Link, Navigate } from 'react-router-dom';
import { Trophy, Medal, Users, Eye, TrendingUp, Target, BookOpen, UserCheck, FileText, Sparkles, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useIsPhone } from '../hooks/useIsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const SheikhRankingsDesktop = () => {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [data, setData] = useState({ students: [], groups: [] });
  const [loading, setLoading] = useState(true);
  const [grantingBonus, setGrantingBonus] = useState(null);

  useEffect(() => {
    fetchRankings();
  }, []);

  const fetchRankings = async () => {
    try {
      const res = await axios.get(`${API}/rankings/sheikh-students`);
      setData(res.data);
    } catch (error) {
      console.error('Error fetching rankings:', error);
    } finally {
      setLoading(false);
    }
  };

  const grantActiveBonus = async (studentId, studentName) => {
    setGrantingBonus(studentId);
    try {
      await axios.post(`${API}/students/active-bonus`, {
        student_id: studentId,
        reason: "طالب متفاعل"
      });
      toast.success(`تم منح ${studentName} 10 نقاط كطالب متفاعل 🌟`);
      fetchRankings(); // Refresh data
    } catch (error) {
      toast.error(error.response?.data?.detail || 'فشل في منح النقاط');
    } finally {
      setGrantingBonus(null);
    }
  };

  const getRankBadge = (rank) => {
    if (rank === 1) return { bg: 'bg-amber-500/20', text: 'text-amber-400', icon: '🥇' };
    if (rank === 2) return { bg: 'bg-slate-400/20', text: 'text-slate-300', icon: '🥈' };
    if (rank === 3) return { bg: 'bg-orange-500/20', text: 'text-orange-400', icon: '🥉' };
    return { bg: 'bg-slate-700/50', text: 'text-slate-400', icon: rank };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const topThree = data.students.slice(0, 3);
  const rest = data.students.slice(3);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className={`p-6 rounded-xl ${isDark ? 'glass-card border border-white/10' : 'bg-white border border-slate-200 shadow-sm'}`}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
            <Trophy className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>ترتيب طلابي</h1>
            <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>ترتيب الطلاب في مجموعاتك حسب النقاط والإنجاز</p>
          </div>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{data.students.length}</p>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>إجمالي الطلاب</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                <Target className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{data.groups.length}</p>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>المجموعات</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {data.students.reduce((sum, s) => sum + s.total_points, 0)}
                </p>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>إجمالي النقاط</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {data.students.reduce((sum, s) => sum + s.total_pages, 0)}
                </p>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>صفحات محفوظة</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
          <CardHeader>
            <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Medal className="w-5 h-5 text-amber-400" />
              المتصدرون
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              {/* Silver - 2nd */}
              <div className="flex flex-col items-center pt-8">
                {topThree[1] && (
                  <Link to={`/student/${topThree[1].student_id}`} className="w-full">
                    <div className={`p-4 rounded-xl text-center transition-all hover:scale-105 ${
                      isDark ? 'bg-slate-400/10 border border-slate-400/30' : 'bg-slate-100 border border-slate-300'
                    }`}>
                      <div className="w-16 h-16 mx-auto rounded-full bg-slate-400/20 flex items-center justify-center mb-2">
                        <span className="text-2xl">🥈</span>
                      </div>
                      <h3 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{topThree[1].student_name}</h3>
                      <p className="text-slate-400 text-sm">{topThree[1].group_name}</p>
                      <p className="text-lg font-bold text-slate-300 mt-2">{topThree[1].total_points} نقطة</p>
                    </div>
                  </Link>
                )}
              </div>

              {/* Gold - 1st */}
              <div className="flex flex-col items-center">
                {topThree[0] && (
                  <Link to={`/student/${topThree[0].student_id}`} className="w-full">
                    <div className={`p-4 rounded-xl text-center transition-all hover:scale-105 ${
                      isDark ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-amber-50 border border-amber-300'
                    }`}>
                      <div className="w-20 h-20 mx-auto rounded-full bg-amber-500/20 flex items-center justify-center mb-2">
                        <Trophy className="w-10 h-10 text-amber-400" />
                      </div>
                      <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{topThree[0].student_name}</h3>
                      <p className="text-slate-400 text-sm">{topThree[0].group_name}</p>
                      <p className="text-xl font-bold text-amber-400 mt-2">{topThree[0].total_points} نقطة</p>
                    </div>
                  </Link>
                )}
              </div>

              {/* Bronze - 3rd */}
              <div className="flex flex-col items-center pt-12">
                {topThree[2] && (
                  <Link to={`/student/${topThree[2].student_id}`} className="w-full">
                    <div className={`p-4 rounded-xl text-center transition-all hover:scale-105 ${
                      isDark ? 'bg-orange-500/10 border border-orange-500/30' : 'bg-orange-50 border border-orange-300'
                    }`}>
                      <div className="w-14 h-14 mx-auto rounded-full bg-orange-500/20 flex items-center justify-center mb-2">
                        <span className="text-xl">🥉</span>
                      </div>
                      <h3 className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{topThree[2].student_name}</h3>
                      <p className="text-slate-400 text-sm">{topThree[2].group_name}</p>
                      <p className="text-lg font-bold text-orange-400 mt-2">{topThree[2].total_points} نقطة</p>
                    </div>
                  </Link>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Full Rankings Table */}
      <Card className={isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200'}>
        <CardHeader>
          <CardTitle className={isDark ? 'text-white' : 'text-slate-900'}>جدول الترتيب الكامل</CardTitle>
        </CardHeader>
        <CardContent>
          {data.students.length === 0 ? (
            <p className={`text-center py-8 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>لا يوجد طلاب في مجموعاتك</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>الترتيب</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>الطالب</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>المجموعة</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>النقاط</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>ورق المتابعة</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>الحضور</th>
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>التسميعات</th>
                    {/* <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>الصفحات</th> */}
                    <th className={`px-4 py-3 text-right text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}></th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((student) => {
                    const badge = getRankBadge(student.rank);
                    return (
                      <tr key={student.student_id} className={`border-b ${isDark ? 'border-white/5 hover:bg-white/5' : 'border-slate-100 hover:bg-slate-50'}`}>
                        <td className="px-4 py-3">
                          <span className={`w-8 h-8 inline-flex items-center justify-center rounded-full text-sm font-bold ${badge.bg} ${badge.text}`}>
                            {badge.icon}
                          </span>
                        </td>
                        <td className={`px-4 py-3 font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>{student.student_name}</td>
                        <td className={`px-4 py-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{student.group_name}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-emerald-400 font-bold">{student.points_percentage || 0}%</span>
                            <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                              ({student.total_points} / 1000)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-blue-400 font-bold">{student.tracking_percentage || 0}%</span>
                            <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                              ({student.tracking_points || 0} نقطة / {student.tracking_sheets_count || 0} ورقة)
                            </span>
                          </div>
                        </td>
                        <td className={`px-4 py-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          <span className="font-bold">{student.attendance_rate}%</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col">
                            <span className={`font-bold ${student.recitation_rate >= 80 ? 'text-emerald-400' : student.recitation_rate >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                              {student.recitation_rate || 0}%
                            </span>
                            <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                              ({student.total_recitations} سمّع / {student.did_not_recite_count || 0} لم يسمّع)
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => grantActiveBonus(student.student_id, student.student_name)}
                              disabled={grantingBonus === student.student_id}
                              className="text-amber-400 hover:text-amber-300 disabled:opacity-50"
                              title="منح نقاط الطالب المتفاعل"
                            >
                              {grantingBonus === student.student_id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Sparkles className="w-4 h-4" />
                              )}
                            </button>
                            <Link to={`/student/${student.student_id}`}>
                              <button className="text-emerald-400 hover:text-emerald-300" title="عرض الملف">
                                <Eye className="w-4 h-4" />
                              </button>
                            </Link>
                            <Link to={`/student-record/${student.student_id}`}>
                              <button className="text-blue-400 hover:text-blue-300" title="السجل العام">
                                <FileText className="w-4 h-4" />
                              </button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// في الجوال دخلت في «إحصائيات الطلاب»
const SheikhRankings = () => (useIsPhone() ? <Navigate to="/student-stats" replace /> : <SheikhRankingsDesktop />);

export default SheikhRankings;