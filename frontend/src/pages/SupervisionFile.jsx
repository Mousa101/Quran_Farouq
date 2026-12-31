import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useTheme } from '../context/ThemeContext';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { toast } from 'sonner';
import { Plus, Trash2, Edit, Search, ArrowRight, Star, BookOpen, Link2, Loader2, UserPlus, CheckCircle, Upload, Download, FileSpreadsheet } from 'lucide-react';
import StudentLink from '../components/StudentLink';
import ParticipantOrigin, { originText } from '../components/ParticipantOrigin';
import { SCHOOL_GRADES } from '../lib/constants';
import { formatDate } from '../lib/utils';
import { MUFASSAL_LEVELS, TAJWEED_LEVELS } from '../lib/supervision';
import { useIsPhone } from '../hooks/useIsPhone';
import RecordsPhone from '../components/mobile/RecordsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const KINDS = {
  young_hafiz: { label: 'ملف الحافظ الصغير', icon: Star, tone: 'bg-cyan-500/20 text-cyan-400' },
  tajweed: { label: 'ملف التلاوة والتجويد', icon: BookOpen, tone: 'bg-emerald-500/20 text-emerald-400' },
  mufassal: { label: 'ملف المفصّل الإداري', icon: BookOpen, tone: 'bg-amber-500/20 text-amber-400' },
};

const emptyRecord = (kind, level = '') => ({
  kind, full_name: '', level, obtained_date: '', place: kind === 'mufassal' ? 'إدارة المركز' : '', birth_date: '', school_grade: '',
  phone: '', juz_count: '', student_id: null, notes: '', score: '', residence: '', national_id: '',
  teacher: '', theory_passed: null, practical_passed: null, memorization_passed: null, overall_passed: null,
  source: '', group_id: '',
});

// حالات ورقة التجويد: كل عمود ناجح/راسب
const TAJWEED_STATUS_FIELDS = [
  { key: 'theory_passed', label: 'نظري' },
  { key: 'practical_passed', label: 'عملي' },
  { key: 'memorization_passed', label: 'حفظ' },
  { key: 'overall_passed', label: 'الحالة العامة' },
];

const statusValue = (v) => (v === true ? 'passed' : v === false ? 'failed' : '');
const statusFromValue = (v) => (v === 'passed' ? true : v === 'failed' ? false : null);

// سجلات الإشراف الفني لنوع واحد: الحافظ الصغير (مع قائمة المؤهَّلين) أو التلاوة والتجويد (حسب المستوى)
const SupervisionFileDesktop = ({ kind }) => {
  const { isDark } = useTheme();
  const meta = KINDS[kind];
  const [level, setLevel] = useState(null);          // التجويد: المستوى المفتوح
  const [tab, setTab] = useState('records');          // الحافظ الصغير: records | eligible
  const [rows, setRows] = useState([]);
  const [levelCounts, setLevelCounts] = useState({});
  const [levels, setLevels] = useState(TAJWEED_LEVELS);
  const [eligible, setEligible] = useState({ rows: [], min_juz: 3, max_grade: 'الصف الخامس' });
  const [fromAssess, setFromAssess] = useState({ rows: [], pending: 0 }); // المفصّل الإداري من تقييم الطلاب
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importReplace, setImportReplace] = useState(false);
  const fileRef = useRef(null);

  const card = isDark ? 'glass-card border border-white/10' : 'bg-white border border-slate-200 shadow-sm';
  const title = isDark ? 'text-white' : 'text-slate-900';
  const muted = isDark ? 'text-slate-400' : 'text-slate-600';
  const field = isDark ? 'bg-slate-800 border-slate-700 text-white' : '';
  const outline = isDark ? 'border-slate-700' : '';
  const isTajweed = kind === 'tajweed';
  const isMufassal = kind === 'mufassal';
  const isYoung = kind === 'young_hafiz';
  const showList = !isTajweed || level;

  const load = async () => {
    try {
      if (isTajweed) {
        const sum = await axios.get(`${API}/supervision/summary`);
        setLevelCounts(Object.fromEntries(sum.data.tajweed_levels.map((l) => [l.level, l.count])));
        setLevels(sum.data.tajweed_levels.map((l) => l.level));
      }
      if (showList) {
        const res = await axios.get(`${API}/supervision/records`, { params: { kind, level: level || undefined } });
        setRows(res.data);
      }
      if (isYoung) {
        const el = await axios.get(`${API}/supervision/young-hafiz/eligible`);
        setEligible(el.data);
      }
      if (isMufassal) {
        const fa = await axios.get(`${API}/supervision/mufassal/from-assessments`);
        setFromAssess(fa.data);
      }
    } catch (e) {
      toast.error('تعذّر تحميل السجلات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [kind, level]);

  const importAssessments = async (ids) => {
    setBusy(true);
    try {
      const r = await axios.post(`${API}/supervision/mufassal/from-assessments`, { student_ids: ids });
      toast.success(r.data.message);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'تعذّرت الإضافة');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const d = dialog;
    if (!d.full_name.trim()) { toast.error('الاسم مطلوب'); return; }
    const body = {
      ...d,
      juz_count: d.juz_count === '' ? null : Number(d.juz_count),
      score: d.score === '' ? null : Number(d.score),
      obtained_date: d.obtained_date || null,
      birth_date: d.birth_date || null,
      source: d.source || null,
      group_id: d.source === 'center' ? (d.group_id || null) : null,
    };
    delete body.id;
    delete body.linked;
    delete body.group_name;
    setBusy(true);
    try {
      if (d.id) await axios.put(`${API}/supervision/records/${d.id}`, body);
      else await axios.post(`${API}/supervision/records`, body);
      toast.success(d.id ? 'تم تعديل السجل' : 'تمت إضافة السجل');
      setDialog(null);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'تعذّر الحفظ');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (r) => {
    if (!window.confirm(`حذف سجل «${r.full_name}»؟ لا يمكن التراجع عن الحذف.`)) return;
    try {
      await axios.delete(`${API}/supervision/records/${r.id}`);
      toast.success('تم حذف السجل');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'تعذّر الحذف');
    }
  };

  const editRow = (r) => setDialog({
    ...emptyRecord(kind), ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ?? ''])),
    student_id: r.student_id || null,
    ...Object.fromEntries(TAJWEED_STATUS_FIELDS.map(({ key }) => [key, r[key] ?? null])),
  });

  const downloadTemplate = async () => {
    try {
      const res = await axios.get(`${API}/supervision/template`, { params: { kind }, responseType: 'blob' });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(new Blob([res.data]));
      link.download = `${kind}_template.xlsx`;
      link.click();
    } catch (e) {
      toast.error('تعذّر تنزيل الملف');
    }
  };

  const runImport = async () => {
    if (!importFile) { toast.error('اختر ملف Excel أولًا'); return; }
    const form = new FormData();
    form.append('file', importFile);
    setBusy(true);
    try {
      const res = await axios.post(`${API}/supervision/import`, form, {
        params: { kind, level: level || undefined, replace: importReplace },
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      setImportOpen(false);
      setImportFile(null);
      setImportReplace(false);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'تعذّر الاستيراد');
    } finally {
      setBusy(false);
    }
  };

  const statusBadge = (v) => {
    if (v === true) return <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30">ناجح</Badge>;
    if (v === false) return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">راسب</Badge>;
    return <span className={muted}>—</span>;
  };

  const addFromEligible = (s) => {
    setDialog({
      ...emptyRecord(kind), full_name: s.name, student_id: s.student_id, school_grade: s.school_grade || '',
      birth_date: s.birth_date || '', phone: s.phone || '', juz_count: s.memorized_juz,
    });
  };

  const needle = search.trim();
  const shown = needle ? rows.filter((r) => r.full_name.includes(needle) || (r.place || '').includes(needle)) : rows;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn" data-testid={`supervision-${kind}-page`}>
      {/* الرأس */}
      <div className={`p-5 rounded-xl ${card}`}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${meta.tone}`}>
              <meta.icon className="w-6 h-6" />
            </div>
            <div>
              <h1 className={`text-lg md:text-xl font-bold ${title}`}>{meta.label}{level ? ` — ${level}` : ''}</h1>
              <p className={`text-sm ${muted}`}>
                {isTajweed
                  ? (level ? 'من حصل على هذا المستوى: الاسم الرباعي، تاريخ الحصول عليه ومكانه' : 'اختر المستوى لعرض من حصل عليه أو لإضافة سجل')
                  : isMufassal ? 'الاختبار الإداري من إدارة المركز بأحد المستويات 5–30 جزءًا (والاختبار الإشرافي يكون من مشرف المجموعة ولا يُسجَّل هنا)'
                  : `الشرط: حفظ ${eligible.min_juz} أجزاء على الأقل و${eligible.max_grade} فما دون`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isTajweed && level ? (
              <Button variant="outline" onClick={() => { setSearch(''); setLevel(null); }} className={outline}>
                <ArrowRight className="w-4 h-4 ml-1" />كل المستويات
              </Button>
            ) : (
              <Link to="/technical-supervision">
                <Button variant="outline" className={outline}><ArrowRight className="w-4 h-4 ml-1" />ملف الإشراف الفني</Button>
              </Link>
            )}
            <Button variant="outline" onClick={() => setImportOpen(true)} className={outline} data-testid="supervision-import-btn">
              <Upload className="w-4 h-4 ml-1" />استيراد من Excel
            </Button>
            {showList && (
              <Button onClick={() => setDialog(emptyRecord(kind, level || ''))} className="bg-emerald-500 hover:bg-emerald-600" data-testid="add-record-btn">
                <Plus className="w-4 h-4 ml-1" />إضافة سجل
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* التجويد: بطاقات المستويات */}
      {isTajweed && !level && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {levels.map((lvl) => (
            <button key={lvl} type="button" onClick={() => setLevel(lvl)}
              className={`p-5 rounded-xl text-right transition-all hover:border-emerald-500/50 ${card}`}
              data-testid={`level-card-${lvl}`}>
              <BookOpen className="w-7 h-7 text-emerald-400" />
              <p className={`mt-3 font-bold ${title}`}>{lvl}</p>
              <p className={`text-sm ${muted}`}>{levelCounts[lvl] || 0} مسجَّل</p>
            </button>
          ))}
        </div>
      )}

      {/* الحافظ الصغير: تبويب السجل / المؤهَّلون */}
      {isYoung && (
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'records' ? 'default' : 'outline'} onClick={() => setTab('records')}
            className={tab === 'records' ? 'bg-cyan-600 hover:bg-cyan-700' : outline}>
            السجل ({rows.length})
          </Button>
          <Button size="sm" variant={tab === 'eligible' ? 'default' : 'outline'} onClick={() => setTab('eligible')}
            className={tab === 'eligible' ? 'bg-cyan-600 hover:bg-cyan-700' : outline}>
            المؤهَّلون من طلاب المركز ({eligible.rows.length})
          </Button>
        </div>
      )}

      {/* المفصّل الإداري: السجل / من تقييم الطلاب */}
      {isMufassal && (
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'records' ? 'default' : 'outline'} onClick={() => setTab('records')}
            className={tab === 'records' ? 'bg-amber-600 hover:bg-amber-700' : outline}>
            السجل ({rows.length})
          </Button>
          <Button size="sm" variant={tab === 'assessments' ? 'default' : 'outline'} onClick={() => setTab('assessments')}
            className={tab === 'assessments' ? 'bg-amber-600 hover:bg-amber-700' : outline} data-testid="mufassal-assess-tab">
            من تقييم الطلاب{fromAssess.pending ? ` (${fromAssess.pending} غير مضاف)` : ''}
          </Button>
        </div>
      )}

      {isMufassal && tab === 'assessments' && (
        <Card className={card}>
          <CardContent className="p-4 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-sm ${muted}`}>طلاب سُجّل في تقييمهم (أو إعادة تقييمهم) أجزاء «مختبَرة إداريًا» — عددها هو مستوى الاختبار الإداري.</p>
              {fromAssess.pending > 0 && (
                <Button size="sm" onClick={() => importAssessments([])} disabled={busy} className="bg-amber-600 hover:bg-amber-700" data-testid="mufassal-import-all">
                  <UserPlus className="w-4 h-4 ml-1" />إضافة الكل ({fromAssess.pending})
                </Button>
              )}
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className={`${muted} border-b ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <th className="p-2 text-right">#</th>
                  <th className="p-2 text-right">الطالب</th>
                  <th className="p-2 text-right">المجموعة</th>
                  <th className="p-2 text-right">المستوى</th>
                  <th className="p-2 text-right">الأجزاء المختبَرة</th>
                  <th className="p-2 text-right">تاريخ التقييم</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {fromAssess.rows.length === 0 && (
                  <tr><td colSpan={7} className={`text-center py-8 ${muted}`}>لا يوجد طلاب سُجّل لهم اختبار إداري في التقييم</td></tr>
                )}
                {fromAssess.rows.map((s, i) => (
                  <tr key={s.student_id} className={`border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`} data-testid={`assess-row-${s.student_id}`}>
                    <td className={`p-2 ${muted}`}>{i + 1}</td>
                    <td className={`p-2 font-medium ${title}`}><StudentLink studentId={s.student_id} name={s.name} className={title} /></td>
                    <td className={`p-2 ${muted}`}>{s.group_name || '—'}</td>
                    <td className={`p-2 font-bold ${title}`}>{s.level}</td>
                    <td className={`p-2 text-xs ${muted}`}>{s.juz.join('، ')}</td>
                    <td className={`p-2 ${muted}`}>{s.assessment_date ? formatDate(s.assessment_date) : '—'}</td>
                    <td className="p-2 text-left">
                      {s.recorded ? (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"><CheckCircle className="w-3 h-3 ml-1" />في السجل</Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => importAssessments([s.student_id])} disabled={busy} className={outline}>
                          <UserPlus className="w-4 h-4 ml-1" />إضافة إلى السجل
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* المؤهَّلون */}
      {isYoung && tab === 'eligible' && (
        <Card className={card}>
          <CardContent className="p-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={`${muted} border-b ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <th className="p-2 text-right">#</th>
                  <th className="p-2 text-right">الطالب</th>
                  <th className="p-2 text-right">المجموعة</th>
                  <th className="p-2 text-right">الصف</th>
                  <th className="p-2 text-center">المحفوظ (جزء)</th>
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {eligible.rows.length === 0 && (
                  <tr><td colSpan={6} className={`text-center py-8 ${muted}`}>لا يوجد طلاب يحقّقون الشرط حاليًا</td></tr>
                )}
                {eligible.rows.map((s, i) => (
                  <tr key={s.student_id} className={`border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
                    <td className={`p-2 ${muted}`}>{i + 1}</td>
                    <td className={`p-2 font-medium ${title}`}><StudentLink studentId={s.student_id} name={s.name} className={title} /></td>
                    <td className={`p-2 ${muted}`}>{s.group_name || '—'}</td>
                    <td className={`p-2 ${muted}`}>{s.school_grade}</td>
                    <td className={`p-2 text-center font-bold ${title}`}>{s.memorized_juz}</td>
                    <td className="p-2 text-left">
                      {s.recorded ? (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"><CheckCircle className="w-3 h-3 ml-1" />في السجل</Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => addFromEligible(s)} className={outline}>
                          <UserPlus className="w-4 h-4 ml-1" />إضافة إلى السجل
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* السجلات */}
      {showList && (isTajweed || tab === 'records') && (
        <Card className={card}>
          <CardContent className="p-4 space-y-4">
            <div className="relative w-full sm:w-64">
              <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث بالاسم أو المكان" className={`pr-8 ${field}`} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`${muted} border-b ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                    <th className="p-2 text-right">#</th>
                    <th className="p-2 text-right">الاسم الرباعي</th>
                    {!isTajweed && <th className="p-2 text-right">المستوى</th>}
                    {!isTajweed && <th className="p-2 text-center">العلامة</th>}
                    {isMufassal && <th className="p-2 text-center">النتيجة</th>}
                    {!isTajweed && <th className="p-2 text-right">رقم التلفون</th>}
                    {!isTajweed && <th className="p-2 text-right">السكن</th>}
                    {!isTajweed && <th className="p-2 text-right">الرقم الوطني أو المرجعي</th>}
                    {isYoung && <th className="p-2 text-center">الأجزاء</th>}
                    {isTajweed && <th className="p-2 text-right">مدرس الدورة</th>}
                    {isTajweed && TAJWEED_STATUS_FIELDS.map((s) => <th key={s.key} className="p-2 text-center">{s.label}</th>)}
                    <th className="p-2 text-right">تاريخ الحصول</th>
                    <th className="p-2 text-right">المكان</th>
                    <th className="p-2 text-right">الصف</th>
                    <th className="p-2 text-right">المشارك</th>
                    <th className="p-2 text-right">ملاحظات</th>
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {shown.length === 0 && (
                    <tr><td colSpan={13} className={`text-center py-8 ${muted}`}>لا توجد سجلات</td></tr>
                  )}
                  {shown.map((r, i) => (
                    <tr key={r.id} className={`border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
                      <td className={`p-2 ${muted}`}>{i + 1}</td>
                      <td className={`p-2 font-medium ${title}`}>
                        {r.linked ? <StudentLink studentId={r.student_id} name={r.full_name} className={title} /> : r.full_name}
                      </td>
                      {!isTajweed && <td className={`p-2 ${title}`}>{r.level || '—'}</td>}
                      {!isTajweed && <td className={`p-2 text-center font-bold ${title}`}>{r.score ?? '—'}</td>}
                      {isMufassal && <td className="p-2 text-center">{statusBadge(r.overall_passed)}</td>}
                      {!isTajweed && <td className={`p-2 ${muted}`} dir="ltr">{r.phone || '—'}</td>}
                      {!isTajweed && <td className={`p-2 ${muted}`}>{r.residence || '—'}</td>}
                      {!isTajweed && <td className={`p-2 ${muted}`} dir="ltr">{r.national_id || '—'}</td>}
                      {isYoung && <td className={`p-2 text-center font-bold ${title}`}>{r.juz_count ?? '—'}</td>}
                      {isTajweed && <td className={`p-2 ${title}`}>{r.teacher || '—'}</td>}
                      {isTajweed && TAJWEED_STATUS_FIELDS.map((s) => <td key={s.key} className="p-2 text-center">{statusBadge(r[s.key])}</td>)}
                      <td className={`p-2 ${muted}`}>{r.obtained_date ? formatDate(r.obtained_date) : '—'}</td>
                      <td className={`p-2 ${muted}`}>{r.place || '—'}</td>
                      <td className={`p-2 ${muted}`}>{r.school_grade || '—'}</td>
                      <td className="p-2">
                        <span className={`flex items-center gap-1 text-xs whitespace-nowrap ${r.source === 'community' ? 'text-amber-500' : r.source || r.linked ? 'text-sky-400' : muted}`} data-testid="participant-origin">
                          {r.linked && <Link2 className="w-3 h-3" />}
                          {r.source || r.group_name ? originText(r) : (r.linked ? 'طالب في المركز' : 'غير محدد')}
                        </span>
                      </td>
                      <td className={`p-2 text-xs ${muted}`}>{r.notes || ''}</td>
                      <td className="p-2">
                        <div className="flex gap-1 justify-end">
                          <Button size="sm" variant="ghost" className="text-blue-400" title="تعديل" onClick={() => editRow(r)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-red-400" title="حذف" onClick={() => remove(r)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* إضافة/تعديل سجل */}
      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className={`max-w-lg max-h-[90vh] overflow-y-auto ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white'}`}>
          <DialogHeader>
            <DialogTitle className={title}>{dialog?.id ? 'تعديل سجل' : `إضافة سجل — ${meta.label.replace('ملف ', '')}`}</DialogTitle>
          </DialogHeader>
          {dialog && (
            <div className="grid grid-cols-2 gap-3 mt-2">
              <div className="col-span-2">
                <Label className={muted}>الاسم الرباعي *</Label>
                <Input value={dialog.full_name} onChange={(e) => setDialog({ ...dialog, full_name: e.target.value, student_id: null })} className={field} />
                <p className="text-xs text-slate-500 mt-1">يُربط تلقائيًا بحساب الطالب إذا تطابق الاسم، ويمكن تسجيل أشخاص من خارج المركز.</p>
              </div>
              {isTajweed ? (
                <div className="col-span-2">
                  <Label className={muted}>المستوى</Label>
                  <select value={dialog.level} onChange={(e) => setDialog({ ...dialog, level: e.target.value })}
                    className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`}>
                    <option value="">— اختر —</option>
                    {levels.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              ) : (
                <>
                  {isMufassal ? (
                    <>
                      <div>
                        <Label className={muted}>المستوى</Label>
                        <select value={dialog.level} onChange={(e) => setDialog({ ...dialog, level: e.target.value })} data-testid="mufassal-level"
                          className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`}>
                          <option value="">— اختر —</option>
                          {MUFASSAL_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                      </div>
                      <div>
                        <Label className={muted}>النتيجة</Label>
                        <select value={statusValue(dialog.overall_passed)} onChange={(e) => setDialog({ ...dialog, overall_passed: statusFromValue(e.target.value) })}
                          className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`}>
                          <option value="">—</option>
                          <option value="passed">ناجح</option>
                          <option value="failed">راسب</option>
                        </select>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <Label className={muted}>عدد الأجزاء المحفوظة</Label>
                        <Input type="number" min="0" max="30" step="0.5" value={dialog.juz_count} dir="ltr"
                          onChange={(e) => setDialog({ ...dialog, juz_count: e.target.value })} className={field} />
                      </div>
                      <div>
                        <Label className={muted}>المستوى / الفئة</Label>
                        <Input value={dialog.level} onChange={(e) => setDialog({ ...dialog, level: e.target.value })} className={field} placeholder="مثال: 3 أجزاء" />
                      </div>
                    </>
                  )}
                  <div>
                    <Label className={muted}>العلامة (من 100)</Label>
                    <Input type="number" min="0" max="100" value={dialog.score} dir="ltr"
                      onChange={(e) => setDialog({ ...dialog, score: e.target.value })} className={field} />
                  </div>
                  <div>
                    <Label className={muted}>السكن</Label>
                    <Input value={dialog.residence} onChange={(e) => setDialog({ ...dialog, residence: e.target.value })} className={field} />
                  </div>
                  <div className="col-span-2">
                    <Label className={muted}>الرقم الوطني أو المرجعي</Label>
                    <Input value={dialog.national_id} dir="ltr" onChange={(e) => setDialog({ ...dialog, national_id: e.target.value })} className={field} />
                  </div>
                </>
              )}
              {isTajweed && (
                <>
                  <div className="col-span-2">
                    <Label className={muted}>مدرس الدورة</Label>
                    <Input value={dialog.teacher} onChange={(e) => setDialog({ ...dialog, teacher: e.target.value })} className={field} />
                  </div>
                  {TAJWEED_STATUS_FIELDS.map((s) => (
                    <div key={s.key}>
                      <Label className={muted}>{s.label}</Label>
                      <select value={statusValue(dialog[s.key])} onChange={(e) => setDialog({ ...dialog, [s.key]: statusFromValue(e.target.value) })}
                        className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`}>
                        <option value="">—</option>
                        <option value="passed">ناجح</option>
                        <option value="failed">راسب</option>
                      </select>
                    </div>
                  ))}
                </>
              )}
              <ParticipantOrigin value={dialog} onChange={setDialog} isDark={isDark} muted={muted} />
              <div>
                <Label className={muted}>{isMufassal ? 'تاريخ الاختبار' : 'تاريخ الحصول عليها'}</Label>
                <Input type="date" value={dialog.obtained_date} onChange={(e) => setDialog({ ...dialog, obtained_date: e.target.value })} className={field} dir="ltr" />
              </div>
              <div>
                <Label className={muted}>{isMufassal ? 'الجهة المختبِرة' : 'مكان الحصول عليها'}</Label>
                <Input value={dialog.place} onChange={(e) => setDialog({ ...dialog, place: e.target.value })} className={field} placeholder="مدرسة، دورة، مركز..." />
              </div>
              <div>
                <Label className={muted}>تاريخ الميلاد</Label>
                <Input type="date" value={dialog.birth_date} onChange={(e) => setDialog({ ...dialog, birth_date: e.target.value })} className={field} dir="ltr" />
              </div>
              <div>
                <Label className={muted}>الصف</Label>
                <select value={dialog.school_grade} onChange={(e) => setDialog({ ...dialog, school_grade: e.target.value })}
                  className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`}>
                  <option value="">—</option>
                  {SCHOOL_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <Label className={muted}>الهاتف</Label>
                <Input value={dialog.phone} onChange={(e) => setDialog({ ...dialog, phone: e.target.value })} className={field} dir="ltr" />
              </div>
              <div className="col-span-2">
                <Label className={muted}>ملاحظات</Label>
                <Input value={dialog.notes} onChange={(e) => setDialog({ ...dialog, notes: e.target.value })} className={field} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={() => setDialog(null)} className={outline}>إلغاء</Button>
            <Button onClick={save} disabled={busy} className="bg-emerald-500 hover:bg-emerald-600">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* استيراد من Excel */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className={`max-w-lg ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white'}`}>
          <DialogHeader>
            <DialogTitle className={`flex items-center gap-2 ${title}`}>
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />استيراد {meta.label.replace('ملف ', '')}{level ? ` — ${level}` : ''}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2 text-sm">
            <p className={muted}>
              {isTajweed
                ? <>ملف Excel (xlsx) بالأعمدة بالترتيب: <b>اسم المشارك</b>، المستوى، مدرس الدورة، نظري، عملي، حفظ، الحالة العامة، التاريخ، المصدر (طالب في المركز / من المجتمع المحلي)، المجموعة. تُكتب الحالات: ناجح أو راسب.</>
                : isMufassal
                  ? <>ملف Excel (xlsx) بالأعمدة: <b>اسم المشارك</b>، المستوى (5–30 جزءًا)، العلامة، النتيجة (ناجح/راسب)، رقم التلفون، السكن، الرقم الوطني، التاريخ، المصدر، المجموعة.</>
                  : <>ملف Excel (xlsx) بالأعمدة بالترتيب: <b>اسم المشارك</b>، المستوى، العلامة، رقم التلفون، السكن، الرقم الوطني أو المرجعي، التاريخ، المصدر، المجموعة.</>}
              {level && ' كل صفوف الملف ستُسجَّل على هذا المستوى.'}
            </p>
            <Button variant="outline" size="sm" onClick={downloadTemplate} className={outline}>
              <Download className="w-4 h-4 ml-1" />تنزيل نموذج فارغ
            </Button>
            <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => setImportFile(e.target.files?.[0] || null)} />
            <Button variant="outline" onClick={() => fileRef.current?.click()} className={`w-full ${outline}`}>
              <Upload className="w-4 h-4 ml-1" />{importFile ? importFile.name : 'اختيار الملف'}
            </Button>
            <label className={`flex items-center gap-2 ${muted}`}>
              <input type="checkbox" checked={importReplace} onChange={(e) => setImportReplace(e.target.checked)} />
              استبدال السجلات الحالية{level ? ' لهذا المستوى' : ''} بالكامل (وإلا يُحدَّث الموجود ويُضاف الجديد)
            </label>
          </div>
          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={() => setImportOpen(false)} className={outline}>إلغاء</Button>
            <Button onClick={runImport} disabled={busy || !importFile} className="bg-emerald-500 hover:bg-emerald-600">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'استيراد'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const SupervisionFile = ({ kind }) => (useIsPhone() ? <RecordsPhone key={kind} kind={kind} /> : <SupervisionFileDesktop kind={kind} />);

export default SupervisionFile;
