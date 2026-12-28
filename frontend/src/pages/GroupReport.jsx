import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useTheme } from '../context/ThemeContext';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import StudentLink from '../components/StudentLink';
import GroupReportPhone from '../components/mobile/GroupReportPhone';
import { useIsPhone } from '../hooks/useIsPhone';
import { formatDate as fmtDate } from '../lib/utils';
import { FileBarChart, Loader2, Download, Moon, BookOpen, UserCheck, FileText } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const iso = (d) => d.toISOString().slice(0, 10);
const jordanNow = () => new Date(Date.now() + 3 * 3600 * 1000);
const PRESETS = {
  week: () => { const t = jordanNow(); const s = new Date(t); s.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 1) % 7)); return [iso(s), iso(t)]; },
  month: () => { const t = jordanNow(); return [`${iso(t).slice(0, 8)}01`, iso(t)]; },
  last30: () => { const t = jordanNow(); const s = new Date(t); s.setUTCDate(t.getUTCDate() - 29); return [iso(s), iso(t)]; },
};
const pctCls = (p) => (p == null ? 'text-slate-400' : p >= 85 ? 'text-emerald-500' : p >= 65 ? 'text-amber-500' : 'text-red-500');

// تقرير الشعبة: الصلاة والجلوس مع القرآن (من ورق المتابعة) والدوام (من الحضور) لكل طالب في فترة
const GroupReportDesktop = () => {
  const { isDark } = useTheme();
  const [groups, setGroups] = useState([]);
  const [groupId, setGroupId] = useState('');
  const [[from, to], setRange] = useState(PRESETS.month());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    axios.get(`${API}/groups`).then((r) => {
      const gs = r.data || [];
      setGroups(gs);
      if (gs.length) setGroupId(gs[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!groupId || !from || !to) return;
    setLoading(true);
    axios.get(`${API}/reports/group-report`, { params: { group_id: groupId, date_from: from, date_to: to } })
      .then((r) => setData(r.data))
      .catch((e) => { setData(null); toast.error(e.response?.data?.detail || 'تعذّر إعداد التقرير'); })
      .finally(() => setLoading(false));
  }, [groupId, from, to]);

  const exportXlsx = async () => {
    setExporting(true);
    try {
      const r = await axios.get(`${API}/reports/group-report/export`, { params: { group_id: groupId, date_from: from, date_to: to }, responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(r.data);
      a.download = `تقرير_${data?.group?.name || 'الشعبة'}_${from}_${to}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { toast.error('تعذّر التصدير'); } finally { setExporting(false); }
  };

  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const strong = isDark ? 'text-white' : 'text-slate-900';
  const card = isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200';
  const sel = `h-10 px-3 rounded-md border text-sm ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`;
  const s = data?.summary;

  const Stat = ({ icon: Icon, label, value, sub, color }) => (
    <Card className={card}><CardContent className="p-3">
      <p className={`text-xs flex items-center gap-1 ${muted}`}><Icon className={`w-4 h-4 ${color}`} />{label}</p>
      <p className={`text-2xl font-bold ${typeof value === 'number' ? pctCls(value) : strong}`}>{value ?? '—'}{typeof value === 'number' ? '%' : ''}</p>
      {sub && <p className={`text-[11px] ${muted}`}>{sub}</p>}
    </CardContent></Card>
  );

  return (
    <div className="space-y-4" dir="rtl" data-testid="group-report-page">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`text-2xl font-bold flex items-center gap-2 ${strong}`}><FileBarChart className="w-6 h-6 text-emerald-500" />تقرير الشعبة</h1>
          <p className={`text-sm ${muted}`}>الصلاة والجلوس مع القرآن (من ورق المتابعة) والدوام (من الحضور) لكل طالب.</p>
        </div>
        <Button onClick={exportXlsx} disabled={!data || exporting} variant="outline" data-testid="group-report-export">
          {exporting ? <Loader2 className="w-4 h-4 ml-1 animate-spin" /> : <Download className="w-4 h-4 ml-1" />}تصدير Excel
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div>
          <Label className={muted}>الشعبة</Label>
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={`${sel} w-52 block`} data-testid="group-report-group">
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
        <div><Label className={muted}>من</Label><Input type="date" value={from} onChange={(e) => setRange([e.target.value, to])} className="w-40" /></div>
        <div><Label className={muted}>إلى</Label><Input type="date" value={to} onChange={(e) => setRange([from, e.target.value])} className="w-40" /></div>
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setRange(PRESETS.week())}>هذا الأسبوع</Button>
          <Button size="sm" variant="ghost" onClick={() => setRange(PRESETS.month())}>هذا الشهر</Button>
          <Button size="sm" variant="ghost" onClick={() => setRange(PRESETS.last30())}>آخر 30 يومًا</Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-emerald-500" /></div>
      ) : data && (
        <>
          <p className={`text-sm ${muted}`}>
            {data.group.name} · المشرف: {data.group.sheikhs} · {fmtDate(data.date_from)} — {fmtDate(data.date_to)} · {data.weeks} أسبوع · {data.lesson_days} يوم دوام مسجّل
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3" data-testid="group-report-summary">
            <Stat icon={Moon} label="الصلاة" value={s.prayers_pct} sub="متوسط الشعبة من الصلوات الخمس" color="text-emerald-500" />
            <Stat icon={BookOpen} label="الجلوس مع القرآن" value={s.sitting_pct} sub="متوسط أيام الجلوس" color="text-purple-500" />
            <Stat icon={UserCheck} label="الدوام" value={s.attendance_pct} sub="متوسط الحضور في أيام الدوام" color="text-blue-500" />
            <Stat icon={FileText} label="أوراق المتابعة" value={`${s.sheets_submitted}/${s.sheets_expected}`} sub="مُسلَّمة من المتوقع" color="text-amber-500" />
          </div>
          <Card className={card}>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-white/10' : 'border-slate-200'} ${muted}`}>
                    <th className="p-2 text-right">#</th>
                    <th className="p-2 text-right">الطالب</th>
                    <th className="p-2 text-center">أوراق المتابعة</th>
                    <th className="p-2 text-center">الصلاة</th>
                    <th className="p-2 text-center">الجلوس مع القرآن</th>
                    <th className="p-2 text-center">الدوام</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 && <tr><td colSpan={6} className={`text-center py-8 ${muted}`}>لا يوجد طلاب في الشعبة</td></tr>}
                  {data.rows.map((r, i) => (
                    <tr key={r.student_id} className={`border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
                      <td className={`p-2 ${muted}`}>{i + 1}</td>
                      <td className={`p-2 ${strong}`}><StudentLink studentId={r.student_id} name={r.name} /></td>
                      <td className={`p-2 text-center ${r.sheets < r.sheets_expected ? 'text-amber-500' : muted}`}>{r.sheets}/{r.sheets_expected}</td>
                      <td className="p-2 text-center">
                        <span className={`font-bold ${pctCls(r.prayers_pct)}`}>{r.prayers_pct ?? '—'}{r.prayers_pct != null && '%'}</span>
                        <span className={`block text-[11px] ${muted}`}>{r.prayers}/{r.prayers_max} صلاة</span>
                      </td>
                      <td className="p-2 text-center">
                        <span className={`font-bold ${pctCls(r.sitting_pct)}`}>{r.sitting_pct ?? '—'}{r.sitting_pct != null && '%'}</span>
                        <span className={`block text-[11px] ${muted}`}>{r.sitting_days}/{r.sitting_max} يوم</span>
                      </td>
                      <td className="p-2 text-center">
                        <span className={`font-bold ${pctCls(r.attendance_pct)}`}>{r.attendance_pct ?? '—'}{r.attendance_pct != null && '%'}</span>
                        <span className={`block text-[11px] ${muted}`}>حاضر {r.present} · غائب {r.absent} · معذور {r.excused}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

const GroupReport = () => (useIsPhone() ? <GroupReportPhone /> : <GroupReportDesktop />);

export default GroupReport;
