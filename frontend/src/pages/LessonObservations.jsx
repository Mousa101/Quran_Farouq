import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { formatDate as fmtDate } from '../lib/utils';
import { useIsPhone } from '../hooks/useIsPhone';
import VisitsPhone from '../components/mobile/VisitsPhone';
import {
  Eye, Plus, Loader2, Pencil, Trash2, Printer, CheckCircle2, CalendarClock, ClipboardCheck, Wand2, MessageSquare,
} from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const today = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
const RATING_CLS = {
  4: 'bg-emerald-600 text-white', 3: 'bg-sky-600 text-white', 2: 'bg-amber-500 text-slate-900', 1: 'bg-red-600 text-white',
};
const gradeCls = (p) => (p >= 90 ? 'text-emerald-500' : p >= 80 ? 'text-sky-500' : p >= 65 ? 'text-amber-500' : 'text-red-500');
const EMPTY = {
  sheikh_id: '', group_id: '', date: today(), time_from: '', time_to: '', visit_type: 'مجدولة', lesson_type: 'حفظ ومراجعة',
  students_total: '', students_present: '', students_recited: '', ratings: {}, item_notes: {},
  strengths: '', improvements: '', recommendations: '', general_notes: '', follow_up_date: '',
};

// متابعة الدروس: بطاقة الزيارة الصفية التي يعبّئها المشرف التربوي، وتقريرها للمعلم.
const LessonObservationsDesktop = () => {
  const { isDark } = useTheme();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [criteria, setCriteria] = useState(null);
  const [data, setData] = useState(null);
  const [sheikhs, setSheikhs] = useState([]);
  const [groups, setGroups] = useState([]);
  const [filterSheikh, setFilterSheikh] = useState('');
  const [form, setForm] = useState(null);           // {id?, ...fields}
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState(null);           // observation shown as report
  const [ackText, setAckText] = useState('');

  const load = async () => {
    try {
      const r = await axios.get(`${API}/lesson-observations`, { params: filterSheikh ? { sheikh_id: filterSheikh } : {} });
      setData(r.data);
    } catch (e) { toast.error(e.response?.data?.detail || 'تعذّر التحميل'); }
  };

  useEffect(() => {
    axios.get(`${API}/lesson-observations/criteria`).then((r) => setCriteria(r.data)).catch(() => {});
    if (isAdmin) {
      axios.get(`${API}/admin/sheikhs`).then((r) => setSheikhs(Array.isArray(r.data) ? r.data : (r.data?.sheikhs || []))).catch(() => {});
      axios.get(`${API}/groups`).then((r) => setGroups(r.data || [])).catch(() => {});
    }
  }, [isAdmin]);
  useEffect(() => { load(); }, [filterSheikh]); // eslint-disable-line

  const muted = isDark ? 'text-slate-400' : 'text-slate-500';
  const strong = isDark ? 'text-white' : 'text-slate-900';
  const card = isDark ? 'glass-card border-white/10' : 'bg-white border-slate-200';
  const field = isDark ? 'bg-slate-800 border-slate-700 text-white' : '';
  const sel = `w-full h-10 px-3 rounded-md border text-sm ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`;

  const sheikhGroups = useMemo(() => groups.filter((g) => !form?.sheikh_id
    || g.sheikh_id === form.sheikh_id || (g.sheikh_ids || []).includes(form.sheikh_id)), [groups, form?.sheikh_id]);

  const ratedCount = form ? Object.keys(form.ratings).length : 0;
  const totalItems = criteria ? criteria.domains.reduce((n, d) => n + d.items.length, 0) : 0;
  const livePercent = form && ratedCount
    ? Math.round(Object.values(form.ratings).reduce((a, b) => a + b, 0) / (4 * ratedCount) * 100) : null;

  const autofill = async () => {
    if (!form.group_id) { toast.error('اختر المجموعة أولًا'); return; }
    try {
      const r = await axios.get(`${API}/lesson-observations/visit-context`, { params: { group_id: form.group_id, date: form.date } });
      setForm((f) => ({ ...f, students_total: r.data.students_total, students_present: r.data.students_present, students_recited: r.data.students_recited }));
      toast.success('تمت التعبئة من الحضور والتسميع المسجّل لذلك اليوم');
    } catch (e) { toast.error(e.response?.data?.detail || 'تعذّرت التعبئة'); }
  };

  const save = async (status) => {
    if (!form.sheikh_id) { toast.error('اختر المعلم'); return; }
    const num = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
    setSaving(true);
    try {
      const body = { ...form, status, students_total: num(form.students_total), students_present: num(form.students_present),
        students_recited: num(form.students_recited), group_id: form.group_id || null, follow_up_date: form.follow_up_date || null };
      delete body.id;
      if (form.id) await axios.put(`${API}/lesson-observations/${form.id}`, body);
      else await axios.post(`${API}/lesson-observations`, body);
      toast.success(status === 'final' ? 'تم اعتماد الزيارة وإرسالها للمعلم' : 'تم حفظ المسودة');
      setForm(null);
      load();
    } catch (e) { toast.error(e.response?.data?.detail || 'تعذّر الحفظ'); }
    finally { setSaving(false); }
  };

  const remove = async (o) => {
    if (!window.confirm(`حذف زيارة ${o.sheikh_name || ''} بتاريخ ${fmtDate(o.date)}؟`)) return;
    try { await axios.delete(`${API}/lesson-observations/${o.id}`); toast.success('تم الحذف'); load(); }
    catch (e) { toast.error(e.response?.data?.detail || 'تعذّر الحذف'); }
  };

  const acknowledge = async () => {
    try {
      await axios.patch(`${API}/lesson-observations/${view.id}/acknowledge`, { comment: ackText });
      toast.success('تم تسجيل اطّلاعك');
      setView(null); load();
    } catch (e) { toast.error(e.response?.data?.detail || 'تعذّر الحفظ'); }
  };

  const followUpDone = async (o) => {
    try { await axios.patch(`${API}/lesson-observations/${o.id}/follow-up`); toast.success('تمت المتابعة'); load(); }
    catch (e) { toast.error(e.response?.data?.detail || 'تعذّر الحفظ'); }
  };

  const editOf = (o) => setForm({
    ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, o[k] ?? EMPTY[k]])),
    ratings: o.ratings || {}, item_notes: o.item_notes || {}, id: o.id,
  });

  const ratingLabel = (v) => criteria?.ratings.find((r) => r.value === v)?.label || '—';

  return (
    <div className="space-y-4" dir="rtl" data-testid="lesson-observations-page">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div>
          <h1 className={`text-2xl font-bold flex items-center gap-2 ${strong}`}><Eye className="w-6 h-6 text-emerald-500" />متابعة الدروس</h1>
          <p className={`text-sm ${muted}`}>{isAdmin ? 'زيارات صفية للحلقات: تقييم الأداء، التوصيات، ومتابعة التحسّن.' : 'تقارير الزيارات الصفية لحلقاتك — اطّلع عليها وأضف تعليقك.'}</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <select value={filterSheikh} onChange={(e) => setFilterSheikh(e.target.value)} className={`${sel} w-48`}>
              <option value="">كل المعلمين</option>
              {sheikhs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <Button onClick={() => setForm({ ...EMPTY })} className="bg-emerald-600 hover:bg-emerald-700" data-testid="new-observation">
              <Plus className="w-4 h-4 ml-1" />زيارة جديدة
            </Button>
          </div>
        )}
      </div>

      {!data ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-emerald-500" /></div>
      ) : (
        <>
          {isAdmin && data.teachers.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:hidden" data-testid="teacher-summary">
              {data.teachers.map((t) => (
                <Card key={t.sheikh_id} className={card}><CardContent className="p-3">
                  <p className={`font-bold text-sm ${strong}`}>{t.sheikh_name}</p>
                  <p className={`text-2xl font-bold ${gradeCls(t.average)}`}>{t.average}%</p>
                  <p className={`text-[11px] ${muted}`}>{t.visits} زيارة · آخرها {fmtDate(t.last_date)} ({t.last_percent}%)</p>
                </CardContent></Card>
              ))}
            </div>
          )}
          {isAdmin && data.follow_ups_due > 0 && (
            <p className="text-sm text-amber-500 flex items-center gap-1 print:hidden"><CalendarClock className="w-4 h-4" />{data.follow_ups_due} زيارة حان موعد متابعتها</p>
          )}

          <Card className={`${card} print:hidden`}>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`border-b ${isDark ? 'border-white/10' : 'border-slate-200'} ${muted}`}>
                    <th className="p-2 text-right">التاريخ</th>
                    {isAdmin && <th className="p-2 text-right">المعلم</th>}
                    <th className="p-2 text-right">المجموعة</th>
                    <th className="p-2 text-right">نوع الدرس</th>
                    <th className="p-2 text-center">التقدير</th>
                    <th className="p-2 text-right">الحالة</th>
                    <th className="p-2 text-right">المتابعة</th>
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {data.observations.length === 0 && (
                    <tr><td colSpan={8} className={`text-center py-8 ${muted}`}>{isAdmin ? 'لا توجد زيارات بعد — ابدأ بزيارة جديدة' : 'لا توجد تقارير زيارات بعد'}</td></tr>
                  )}
                  {data.observations.map((o) => {
                    const due = o.follow_up_date && o.follow_up_date <= today() && !o.follow_up_done && o.status === 'final';
                    return (
                      <tr key={o.id} className={`border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`} data-testid={`obs-row-${o.id}`}>
                        <td className={`p-2 whitespace-nowrap ${strong}`}>{fmtDate(o.date)}{o.time_from ? <span className={`text-xs ${muted}`}> {o.time_from}</span> : null}</td>
                        {isAdmin && <td className={`p-2 ${strong}`}>{o.sheikh_name}</td>}
                        <td className={`p-2 ${muted}`}>{o.group_name || '—'}</td>
                        <td className={`p-2 ${muted}`}>{o.lesson_type} · {o.visit_type}</td>
                        <td className="p-2 text-center">
                          {o.score ? <span className={`font-bold ${gradeCls(o.score.percent)}`}>{o.score.percent}% <span className="text-xs font-normal">{o.score.grade}</span></span> : '—'}
                        </td>
                        <td className="p-2 text-xs whitespace-nowrap">
                          {o.status === 'final'
                            ? (o.acknowledged_at ? <span className="text-emerald-500">اطّلع المعلم{o.teacher_comment ? ' وعلّق' : ''}</span> : <span className="text-sky-500">معتمدة — بانتظار اطّلاع المعلم</span>)
                            : <span className="text-amber-500">مسودة</span>}
                        </td>
                        <td className={`p-2 text-xs whitespace-nowrap ${due ? 'text-red-500 font-bold' : muted}`}>
                          {o.follow_up_date ? (o.follow_up_done ? 'تمت المتابعة' : fmtDate(o.follow_up_date)) : '—'}
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          <Button size="sm" variant="ghost" onClick={() => { setView(o); setAckText(o.teacher_comment || ''); }} title="التقرير" data-testid={`obs-view-${o.id}`}><Eye className="w-4 h-4" /></Button>
                          {isAdmin && <Button size="sm" variant="ghost" className="text-blue-400" onClick={() => editOf(o)} title="تعديل"><Pencil className="w-4 h-4" /></Button>}
                          {isAdmin && due && <Button size="sm" variant="ghost" className="text-emerald-500" onClick={() => followUpDone(o)} title="تمت المتابعة"><CheckCircle2 className="w-4 h-4" /></Button>}
                          {isAdmin && <Button size="sm" variant="ghost" className="text-red-400" onClick={() => remove(o)} title="حذف"><Trash2 className="w-4 h-4" /></Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {/* بطاقة الزيارة */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className={`max-w-3xl max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white'}`} dir="rtl">
          <DialogHeader>
            <DialogTitle className={`flex items-center gap-2 ${strong}`}><ClipboardCheck className="w-5 h-5 text-emerald-500" />{form?.id ? 'تعديل زيارة' : 'بطاقة زيارة صفية'}</DialogTitle>
          </DialogHeader>
          {form && criteria && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div className="col-span-2">
                  <Label className={muted}>المعلم *</Label>
                  <select value={form.sheikh_id} onChange={(e) => setForm({ ...form, sheikh_id: e.target.value, group_id: '' })} className={sel} data-testid="obs-sheikh">
                    <option value="">اختر</option>
                    {sheikhs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <Label className={muted}>المجموعة</Label>
                  <select value={form.group_id} onChange={(e) => setForm({ ...form, group_id: e.target.value })} className={sel} data-testid="obs-group">
                    <option value="">—</option>
                    {sheikhGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>
                <div><Label className={muted}>التاريخ</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={field} /></div>
                <div><Label className={muted}>من الساعة</Label><Input type="time" value={form.time_from} onChange={(e) => setForm({ ...form, time_from: e.target.value })} className={field} /></div>
                <div><Label className={muted}>إلى الساعة</Label><Input type="time" value={form.time_to} onChange={(e) => setForm({ ...form, time_to: e.target.value })} className={field} /></div>
                <div>
                  <Label className={muted}>نوع الزيارة</Label>
                  <select value={form.visit_type} onChange={(e) => setForm({ ...form, visit_type: e.target.value })} className={sel}>
                    {criteria.visit_types.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <Label className={muted}>نوع الدرس</Label>
                  <select value={form.lesson_type} onChange={(e) => setForm({ ...form, lesson_type: e.target.value })} className={sel}>
                    {criteria.lesson_types.map((v) => <option key={v}>{v}</option>)}
                  </select>
                </div>
                <div><Label className={muted}>طلاب المجموعة</Label><Input type="number" min="0" value={form.students_total} onChange={(e) => setForm({ ...form, students_total: e.target.value })} className={field} /></div>
                <div><Label className={muted}>الحاضرون</Label><Input type="number" min="0" value={form.students_present} onChange={(e) => setForm({ ...form, students_present: e.target.value })} className={field} /></div>
                <div><Label className={muted}>سمّعوا أثناء الزيارة</Label><Input type="number" min="0" value={form.students_recited} onChange={(e) => setForm({ ...form, students_recited: e.target.value })} className={field} /></div>
                <div className="flex items-end">
                  <Button type="button" variant="outline" size="sm" onClick={autofill} className="w-full" data-testid="obs-autofill"><Wand2 className="w-4 h-4 ml-1" />تعبئة من النظام</Button>
                </div>
              </div>

              <div className={`flex items-center justify-between text-sm rounded-lg px-3 py-2 ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}>
                <span className={muted}>قيّمت {ratedCount} من {totalItems} معيارًا</span>
                {livePercent !== null && <span className={`font-bold ${gradeCls(livePercent)}`}>التقدير الحالي {livePercent}%</span>}
              </div>

              {criteria.domains.map((d) => (
                <div key={d.key} className={`rounded-lg border p-3 space-y-2 ${isDark ? 'border-white/10' : 'border-slate-200'}`}>
                  <p className={`font-bold text-sm ${strong}`}>{d.label}</p>
                  {d.items.map((it) => (
                    <div key={it.key} className="space-y-1" data-testid={`obs-item-${it.key}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`text-sm ${strong}`}>{it.label}</span>
                        <div className="flex gap-1">
                          {criteria.ratings.map((r) => (
                            <button key={r.value} type="button" title={r.label}
                              onClick={() => setForm((f) => {
                                const ratings = { ...f.ratings };
                                if (ratings[it.key] === r.value) delete ratings[it.key]; else ratings[it.key] = r.value;
                                return { ...f, ratings };
                              })}
                              className={`h-7 px-2 rounded text-xs border ${form.ratings[it.key] === r.value ? `${RATING_CLS[r.value]} border-transparent` : isDark ? 'border-slate-700 text-slate-300' : 'border-slate-300 text-slate-600'}`}>
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {form.ratings[it.key] && form.ratings[it.key] <= 2 && (
                        <Input value={form.item_notes[it.key] || ''} placeholder="ملاحظة على هذا المعيار (ما الذي لوحظ؟)"
                          onChange={(e) => setForm((f) => ({ ...f, item_notes: { ...f.item_notes, [it.key]: e.target.value } }))} className={`h-8 text-xs ${field}`} />
                      )}
                    </div>
                  ))}
                </div>
              ))}

              <div className="grid md:grid-cols-2 gap-3">
                <div><Label className={muted}>نقاط القوة</Label><Textarea rows={3} value={form.strengths} onChange={(e) => setForm({ ...form, strengths: e.target.value })} className={field} /></div>
                <div><Label className={muted}>فرص التحسين</Label><Textarea rows={3} value={form.improvements} onChange={(e) => setForm({ ...form, improvements: e.target.value })} className={field} /></div>
                <div><Label className={muted}>التوصيات للمعلم</Label><Textarea rows={3} value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} className={field} data-testid="obs-recommendations" /></div>
                <div><Label className={muted}>ملاحظات عامة (الطلاب، المكان، …)</Label><Textarea rows={3} value={form.general_notes} onChange={(e) => setForm({ ...form, general_notes: e.target.value })} className={field} /></div>
              </div>
              <div className="w-56"><Label className={muted}>موعد زيارة المتابعة (اختياري)</Label><Input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} className={field} /></div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setForm(null)}>إلغاء</Button>
            <Button variant="outline" onClick={() => save('draft')} disabled={saving} data-testid="obs-save-draft">حفظ مسودة</Button>
            <Button onClick={() => save('final')} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700" data-testid="obs-save-final">
              {saving && <Loader2 className="w-4 h-4 ml-1 animate-spin" />}اعتماد وإرسال للمعلم
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* تقرير الزيارة */}
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className={`max-w-2xl max-h-[92vh] overflow-y-auto ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white'}`} dir="rtl">
          {view && criteria && (
            <div className="space-y-3" data-testid="obs-report">
              <DialogHeader><DialogTitle className={strong}>تقرير زيارة صفية — {fmtDate(view.date)}</DialogTitle></DialogHeader>
              <div className={`grid grid-cols-2 gap-x-4 gap-y-1 text-sm ${muted}`}>
                <span>المعلم: <b className={strong}>{view.sheikh_name}</b></span>
                <span>المجموعة: <b className={strong}>{view.group_name || '—'}</b></span>
                <span>الزائر: {view.observer_name || '—'}</span>
                <span>الوقت: {view.time_from || '—'}{view.time_to ? ` – ${view.time_to}` : ''}</span>
                <span>نوع الزيارة: {view.visit_type}</span>
                <span>نوع الدرس: {view.lesson_type}</span>
                <span>الحضور: {view.students_present ?? '—'} من {view.students_total ?? '—'}</span>
                <span>سمّعوا: {view.students_recited ?? '—'}</span>
              </div>
              {view.score && (
                <div className={`rounded-lg p-3 flex flex-wrap gap-3 items-center ${isDark ? 'bg-white/5' : 'bg-slate-50'}`}>
                  <span className={`text-2xl font-bold ${gradeCls(view.score.percent)}`}>{view.score.percent}% — {view.score.grade}</span>
                  {criteria.domains.filter((d) => view.score.domains[d.key] !== undefined).map((d) => (
                    <span key={d.key} className={`text-xs ${muted}`}>{d.label}: <b className={gradeCls(view.score.domains[d.key])}>{view.score.domains[d.key]}%</b></span>
                  ))}
                </div>
              )}
              {criteria.domains.map((d) => (
                <div key={d.key}>
                  <p className={`font-bold text-sm mt-2 ${strong}`}>{d.label}</p>
                  {d.items.map((it) => (
                    <div key={it.key} className={`flex justify-between gap-2 text-sm border-b py-1 ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
                      <span className={muted}>{it.label}{view.item_notes?.[it.key] ? <span className="block text-xs text-amber-500">ملاحظة: {view.item_notes[it.key]}</span> : null}</span>
                      <span className={`text-xs px-2 py-0.5 rounded h-fit whitespace-nowrap ${view.ratings?.[it.key] ? RATING_CLS[view.ratings[it.key]] : muted}`}>{ratingLabel(view.ratings?.[it.key])}</span>
                    </div>
                  ))}
                </div>
              ))}
              {[['نقاط القوة', view.strengths], ['فرص التحسين', view.improvements], ['التوصيات', view.recommendations], ['ملاحظات عامة', view.general_notes]]
                .filter(([, v]) => v).map(([k, v]) => (
                  <div key={k}><p className={`font-bold text-sm ${strong}`}>{k}</p><p className={`text-sm whitespace-pre-wrap ${muted}`}>{v}</p></div>
                ))}
              {view.follow_up_date && <p className="text-sm text-amber-500">زيارة المتابعة: {fmtDate(view.follow_up_date)}</p>}
              {view.teacher_comment && (
                <div className={`rounded-lg p-3 ${isDark ? 'bg-sky-500/10' : 'bg-sky-50'}`}>
                  <p className="text-sm font-bold text-sky-500 flex items-center gap-1"><MessageSquare className="w-4 h-4" />تعليق المعلم</p>
                  <p className={`text-sm whitespace-pre-wrap ${strong}`}>{view.teacher_comment}</p>
                </div>
              )}
              {!isAdmin && (
                <div className="space-y-2 print:hidden">
                  <Label className={muted}>تعليقك على التقرير (اختياري)</Label>
                  <Textarea rows={3} value={ackText} onChange={(e) => setAckText(e.target.value)} className={field} data-testid="obs-ack-text" />
                </div>
              )}
              <DialogFooter className="gap-2 print:hidden">
                <Button variant="outline" onClick={() => window.print()}><Printer className="w-4 h-4 ml-1" />طباعة</Button>
                {!isAdmin && (
                  <Button onClick={acknowledge} className="bg-emerald-600 hover:bg-emerald-700" data-testid="obs-ack">
                    <CheckCircle2 className="w-4 h-4 ml-1" />{view.acknowledged_at ? 'تحديث التعليق' : 'اطّلعت على التقرير'}
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// تقارير المشرف لها شكل جوال؛ وبطاقة الزيارة التي يعبّئها المدير بشكلها الحالي
const LessonObservations = () => {
  const { user } = useAuth();
  const isPhone = useIsPhone();
  return isPhone && user?.role === 'sheikh' ? <VisitsPhone /> : <LessonObservationsDesktop />;
};

export default LessonObservations;
