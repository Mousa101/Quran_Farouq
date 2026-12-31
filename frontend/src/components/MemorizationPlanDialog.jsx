import { useState, useEffect } from 'react';
import axios from 'axios';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { toast } from 'sonner';
import { ClipboardList, Loader2 } from 'lucide-react';
import PlanForm from './mobile/PlanForm';
import { juzCount } from './mobile/PlanParts';
import { useIsPhone } from '../hooks/useIsPhone';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const EMPTY = {
  include_new: true, include_review: true,
  direction: 'desc', juz_order: [], pages_per_session: 1, review_pages: 0,
  target_pages: '', target_date: '', start_date: '', notes: '',
};

const PLAN_KINDS = [
  { v: 'both', t: 'حفظ جديد + مراجعة', n: true, r: true },
  { v: 'review', t: 'مراجعة فقط', n: false, r: true },
  { v: 'new', t: 'حفظ جديد فقط', n: true, r: false },
];

// اختيار أجزاء بترتيب: النقر يضيف الجزء لآخر القائمة أو يزيله، والأسهم تغيّر الترتيب
const JuzOrderPicker = ({ order, onChange, hint }) => {
  const toggle = (j) => {
    if (order.includes(j)) onChange(order.filter((x) => x !== j));
    else onChange([...order, j]);
  };
  const move = (i, d) => {
    const to = i + d;
    if (to < 0 || to >= order.length) return;
    const arr = [...order];
    [arr[i], arr[to]] = [arr[to], arr[i]];
    onChange(arr);
  };
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => {
          const pos = order.indexOf(j);
          return (
            <button key={j} type="button" onClick={() => toggle(j)} title={pos >= 0 ? `الترتيب ${pos + 1} — اضغط للإزالة` : 'إضافة'}
              className={`relative h-8 rounded text-sm ${pos >= 0 ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
              {j}
              {pos >= 0 && <span className="absolute -top-1.5 -left-1 text-[10px] bg-amber-400 text-slate-900 rounded-full w-4 h-4 leading-4">{pos + 1}</span>}
            </button>
          );
        })}
      </div>
      {order.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-xs text-slate-400">الترتيب:</span>
          {order.map((j, i) => (
            <span key={j} className="flex items-center gap-0.5 text-xs bg-emerald-500/20 text-emerald-200 rounded-full px-1">
              <button type="button" aria-label="تقديم" onClick={() => move(i, -1)} disabled={i === 0} className="px-1 disabled:opacity-30">‹</button>
              {i + 1}. الجزء {j}
              <button type="button" aria-label="تأخير" onClick={() => move(i, 1)} disabled={i === order.length - 1} className="px-1 disabled:opacity-30">›</button>
            </span>
          ))}
        </div>
      ) : <p className="text-xs text-amber-300">لم تُختر أجزاء بعد</p>}
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
};

// خطة الطالب: نوعها (حفظ جديد / مراجعة / الاثنان)، مقدار كل تسميع، ترتيب الأجزاء، الهدف وتاريخه.
// تحضير المفصّل يحسبه الخادم من المحفوظ، فيُعرض هنا ولا يُختار.
const MemorizationPlanDialog = ({ student, open, onOpenChange, onSaved }) => {
  const isPhone = useIsPhone();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exists, setExists] = useState(false);
  const [prep, setPrep] = useState(null);

  useEffect(() => {
    if (!open || !student) return undefined;
    let current = true; // خطة طالب أُغلقت نافذته لا تُكتب في نافذة طالب آخر
    setLoading(true);
    axios.get(`${API}/students/${student.id}/hifz-status`)
      .then((r) => {
        if (!current) return;
        const p = r.data.plan || {};
        setPrep(r.data.mufassal);
        setExists(!!p.student_id);
        setForm({
          include_new: p.include_new !== false,
          include_review: p.include_review !== false,
          direction: p.direction || 'desc',
          juz_order: p.juz_order || [],
          pages_per_session: p.pages_per_session || 1,
          // خطة جديدة لطالب عنده محفوظ: مراجعة جزء في كل تسميع
          review_pages: p.student_id ? p.review_pages || 0 : (r.data.memorized_juz.length ? 20 : 0),
          target_pages: p.target_pages || '',
          target_date: p.target_date || '',
          start_date: p.start_date || '',
          notes: p.notes || '',
        });
      })
      // نموذج فارغ عند فشل التحميل يعني أن الحفظ يمسح خطة الطالب الموجودة، فنغلق بدل ذلك
      .catch(() => { if (current) { toast.error('تعذّر تحميل الخطة، حاول مرة أخرى'); onOpenChange(false); } })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [open, student]);

  const num = (v) => (v === '' || v === null ? null : parseInt(v, 10));
  const kind = form.include_new && form.include_review ? 'both' : form.include_new ? 'new' : 'review';

  const save = async () => {
    if (form.include_new && form.direction === 'custom' && form.juz_order.length === 0) { toast.error('اختر الأجزاء التي سيحفظها الطالب'); return; }
    setSaving(true);
    try {
      await axios.put(`${API}/students/${student.id}/memorization-plan`, {
        include_new: form.include_new,
        include_review: form.include_review,
        direction: form.direction,
        juz_order: form.direction === 'custom' ? form.juz_order : [],
        pages_per_session: num(form.pages_per_session) || 1,
        review_pages: num(form.review_pages) || 0,
        target_pages: form.include_new ? num(form.target_pages) : null,
        target_date: form.target_date || null,
        start_date: form.start_date || null,
        notes: form.notes,
      });
      toast.success('تم حفظ الخطة');
      onOpenChange(false);
      onSaved?.();
    } catch (e) { toast.error(e.response?.data?.detail || 'فشل في حفظ الخطة'); } finally { setSaving(false); }
  };

  const field = 'bg-slate-800 border-slate-700 text-white';
  const reviewHint = (() => {
    const n = num(form.review_pages) || 0;
    if (!n) return 'بلا مراجعة مقترحة';
    const juz = Math.floor(n / 20);
    const rest = n % 20;
    return [juz ? `${juz} جزء كامل` : '', rest ? `${rest} صفحة` : ''].filter(Boolean).join(' + ') + ' في كل تسميع';
  })();

  if (isPhone) {
    return (
      <PlanForm
        open={open}
        onClose={() => onOpenChange(false)}
        student={student}
        loading={loading}
        saving={saving}
        exists={exists}
        form={form}
        setForm={setForm}
        prep={prep}
        onSave={save}
      />
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-900 border-slate-700 max-w-lg max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-emerald-400" />
            خطة {student?.name}
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-emerald-400" /></div>
        ) : (
          <div className="space-y-4">
            {/* نوع الخطة: إزالة الحفظ الجديد أو المراجعة */}
            <div className="space-y-1">
              <Label className="text-slate-300">نوع الخطة</Label>
              <div className="grid grid-cols-3 gap-1" data-testid="plan-kind">
                {PLAN_KINDS.map((k) => (
                  <button key={k.v} type="button" onClick={() => setForm({ ...form, include_new: k.n, include_review: k.r })}
                    className={`h-9 rounded-md text-sm border ${kind === k.v ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
                    data-testid={`plan-kind-${k.v}`}>
                    {k.t}
                  </button>
                ))}
              </div>
            </div>

            {form.include_new && (
              <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700 space-y-3">
                <p className="text-sm text-slate-200 font-bold">الحفظ الجديد</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-slate-300 text-xs">الحفظ في كل تسميع (صفحات)</Label>
                    <Input type="number" min="1" max="20" value={form.pages_per_session}
                      onChange={(e) => setForm({ ...form, pages_per_session: e.target.value })} className={field} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-slate-300 text-xs">ترتيب سير الطالب في الأجزاء</Label>
                    <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}
                      className="w-full h-10 rounded-md px-2 bg-slate-800 border border-slate-700 text-white text-sm">
                      <option value="desc">تنازلي: من جزء عمّ (30 ← 29 ← 28)</option>
                      <option value="asc">تصاعدي: من البقرة (1 → 2 → 3)</option>
                      <option value="custom">أجزاء مختارة بترتيب مخصص</option>
                    </select>
                  </div>
                </div>
                {form.direction === 'custom' && (
                  <JuzOrderPicker order={form.juz_order} onChange={(o) => setForm({ ...form, juz_order: o })}
                    hint="اضغط الأجزاء بالترتيب الذي سيحفظها به الطالب. عند إتمام جزء ينتقل الاقتراح لأول جزء غير محفوظ في القائمة." />
                )}
              </div>
            )}

            {form.include_review && (
              <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700 space-y-2">
                <p className="text-sm text-slate-200 font-bold">المراجعة</p>
                <Label className="text-slate-300 text-xs">المراجعة في كل تسميع (صفحات — 20 = جزء)</Label>
                <Input type="number" min="0" max="200" value={form.review_pages}
                  onChange={(e) => setForm({ ...form, review_pages: e.target.value })} className={field} data-testid="plan-review-pages" />
                <p className="text-xs text-slate-500">
                  {reviewHint} — يقترح النظام ما أتمّه حديثًا، ثم أقدم الأجزاء المحفوظة مراجعةً.
                </p>
              </div>
            )}

            {/* تحضير المفصّل: تلقائي */}
            <p className="p-3 rounded-lg bg-slate-800/40 border border-slate-700 text-xs text-slate-400" data-testid="plan-prep">
              <b className="text-sm text-slate-200">تحضير المفصّل: {prep ? juzCount(prep.target) : 'لا يوجد الآن'}</b><br />
              يبدأ تلقائيًا مع كل خمسة أجزاء يتمّها الطالب، من الأجزاء المحفوظة فقط.
            </p>

            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700 space-y-3">
              <p className="text-sm text-slate-300 font-bold">الهدف (اختياري)</p>
              <div className={`grid gap-2 ${form.include_new ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {form.include_new && (
                  <div className="space-y-1">
                    <Label className="text-slate-400 text-xs">صفحات حفظ جديد</Label>
                    <Input type="number" min="1" placeholder="مثال: 60" value={form.target_pages}
                      onChange={(e) => setForm({ ...form, target_pages: e.target.value })} className={field} />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-slate-400 text-xs">من تاريخ</Label>
                  <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className={field} />
                </div>
                <div className="space-y-1">
                  <Label className="text-slate-400 text-xs">حتى تاريخ</Label>
                  <Input type="date" value={form.target_date} onChange={(e) => setForm({ ...form, target_date: e.target.value })} className={field} />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                {form.include_new
                  ? 'مع الهدف والتاريخ يُظهر النظام إن كان الطالب متقدمًا أو متأخرًا عن خطته. بدون «من تاريخ» تبدأ الخطة من اليوم.'
                  : 'خطة المراجعة: التاريخ للتنظيم فقط (مثل موعد اختبار المفصّل).'}
              </p>
            </div>

            <div className="space-y-1">
              <Label className="text-slate-300">ملاحظات الخطة</Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={field}
                placeholder="مثال: التركيز على التثبيت قبل الانتقال" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-slate-400">إلغاء</Button>
          <Button onClick={save} disabled={saving || loading} className="bg-emerald-500 hover:bg-emerald-600" data-testid="plan-save">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : (exists ? 'حفظ التعديلات' : 'إنشاء الخطة')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default MemorizationPlanDialog;
