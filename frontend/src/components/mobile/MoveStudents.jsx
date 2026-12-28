import { useEffect, useState } from 'react';
import axios from 'axios';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { countAr } from '../../lib/arabicCount';
import ConfirmSheet from './ConfirmSheet';
import { NotAssessed, Pick } from './ListParts';
import PhoneSheet, { MainButton } from './PhoneSheet';
import { Box, isGrouped, isWaiting, NO_FILTER, PickerBar, PickerList } from './StudentPicker';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const count = (n) => countAr(n, ['طالب واحد', 'طالبين', 'طلاب', 'طالبًا']);
const OUT = { id: 'none', name: 'بلا مجموعة' };

// تطابق TRANSFER_MODES في الخادم
const MODES = [
  ['with_data', 'نقل مع بياناته', 'التسميع وورق المتابعة ينتقلان إلى مشرف المجموعة الجديدة، والنقاط تبقى كما هي.'],
  ['keep_old', 'نقل بدون بياناته', 'سجلاته السابقة تبقى عند مشرفه القديم، ويكمل عند الجديد.'],
  ['fresh_start', 'بداية جديدة', 'تُؤرشف سجلاته وتُصفّر نقاطه ويبدأ من الصفر.'],
];

// اختيار طلاب ثم نقلهم. target: المجموعة التي نضيف إليها، وبدونها تُختار في الخطوة الثانية.
// only: طالب واحد معروف، فنبدأ من اختيار المجموعة ويمكن إخراجه من مجموعته.
// canMove=false (مدير مساعد بلا صلاحية «الطلاب»): من ليس في مجموعة فقط، كما يسمح الخادم
const MoveStudents = ({ open, target, only, groups, students, canMove, startFrom = '', onClose, onDone }) => {
  const [filter, setFilter] = useState(NO_FILTER);
  const [picked, setPicked] = useState([]);
  const [step, setStep] = useState(1);
  const [to, setTo] = useState('');
  const [mode, setMode] = useState('with_data');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const onlyId = only?.id;
  useEffect(() => {
    if (!open) return;
    setFilter({ search: '', from: startFrom }); setPicked(onlyId ? [onlyId] : []); setStep(onlyId ? 2 : 1); setTo(''); setMode('with_data');
  }, [open, startFrom, onlyId]);

  const grouped = (s) => isGrouped(s, groups);
  // من ليس في مجموعة أولًا، فهو الأكثر طلبًا
  const rank = (s) => (isWaiting(s) ? 2 : grouped(s) ? 1 : 0);
  const pool = students.filter((s) => (target ? s.group_id !== target.id : true) && (canMove || !grouped(s))).sort((a, b) => rank(a) - rank(b));

  const goal = target || (to === OUT.id ? OUT : groups.find((g) => g.id === to));
  const leaving = goal === OUT;
  const chosen = pool.filter((s) => picked.includes(s.id));
  const moving = chosen.filter((s) => (leaving ? grouped(s) : s.group_id !== goal?.id));
  // إضافة من ليس في مجموعة لا تحتاج سؤالًا عن بياناته
  const fresh = target ? moving.filter((s) => !grouped(s)) : [];
  const transfers = moving.filter((s) => !fresh.includes(s));
  const needsMode = !target || transfers.length > 0;

  const run = async () => {
    setSaving(true);
    let archived = null;
    let error = null;
    const added = await Promise.allSettled(fresh.map((s) => axios.post(`${API}/groups/${goal.id}/add-student`, { student_id: s.id })));
    error = added.find((r) => r.status === 'rejected')?.reason || null;
    if (transfers.length && !error) {
      const change = leaving ? { group_id: '', mode: 'with_data' } : { group_id: goal.id, mode };
      try {
        const res = transfers.length === 1
          ? await axios.post(`${API}/students/${transfers[0].id}/change-group`, null, { params: change })
          : await axios.post(`${API}/admin/bulk/change-group`, { student_ids: transfers.map((s) => s.id), ...change });
        archived = res.data?.archived;
      } catch (e) { error = e; }
    }
    // عند الفشل تبقى النافذة مفتوحة بمن لم يُنقل بعد
    if (error) toast.error(error.response?.data?.detail || 'لم يكتمل النقل. تأكد من الاتصال بالإنترنت');
    else if (leaving) toast.success(`أُخرج ${only.name} من مجموعته`);
    else {
      toast.success(`${transfers.length ? 'تم نقل' : 'تمت إضافة'} ${only ? only.name : count(moving.length)} إلى «${goal.name}»`, archived ? {
        description: `أُرشف: ${archived.recitations} تسميع، ${archived.attendance} حضور، ${archived.tracking_sheets} ورقة متابعة`,
      } : undefined);
    }
    await onDone(!error);
    setSaving(false);
    setConfirming(false);
  };

  const next = () => { if (step === 1 && needsMode) setStep(2); else if (needsMode && !leaving && mode === 'fresh_start') setConfirming(true); else run(); };
  const ready = step === 1 ? chosen.length > 0 : !!goal && moving.length > 0;
  const already = chosen.length - moving.length;
  const picker = { pool, groups, filter, onFilter: setFilter, picked, onPicked: setPicked, canFilter: canMove, testId: 'move' };
  const current = only && groups.find((g) => g.id === only.group_id);
  const options = [['', 'اختر المجموعة'], ...(current ? [[OUT.id, 'إخراج من مجموعته']] : []), ...groups.filter((g) => g !== current).map((g) => [g.id, g.name])];

  return (
    <PhoneSheet open={open} onClose={onClose} busy={saving} tall={!only} testId="move-students"
      onEscapeKeyDown={(e) => { if (step === 2 && !only && !confirming) { e.preventDefault(); if (!saving) setStep(1); } }}
      title={only ? <span className="flex flex-wrap items-center gap-x-2">نقل {only.name}<NotAssessed student={only} /></span> : target ? `إضافة طلاب إلى «${target.name}»` : 'نقل طلاب إلى مجموعة'}
      subtitle={only ? (current ? `الآن في «${current.name}»` : 'ليس في مجموعة الآن') : step === 1 ? 'اختر الطلاب' : target ? `${count(transfers.length)} من مجموعة أخرى` : `اخترت ${count(chosen.length)}`}
      header={step === 1 && <PickerBar {...picker} />}
      footer={(
        <MainButton onClick={next} disabled={!ready} busy={saving} data-testid="move-next">
          {chosen.length === 0 ? 'اختر الطلاب'
            : step === 1 && needsMode ? `متابعة (${chosen.length})`
              : !goal || moving.length === 0 ? 'اختر المجموعة'
                : leaving ? 'إخراج من المجموعة'
                  : `${transfers.length ? 'نقل' : 'إضافة'} ${only ? '' : count(moving.length)}`}
        </MainButton>
      )}>
      {step === 1 ? <PickerList {...picker} showAssessed /> : (
        <div className="space-y-4">
          {!only && <button type="button" onClick={() => setStep(1)} disabled={saving} data-testid="move-back" className="h-11 flex items-center gap-2 text-sm font-bold text-brand"><ArrowRight className="w-4 h-4" />تغيير الطلاب</button>}
          {!target && (
            <div>
              <p className="px-1 mb-2 font-bold text-foreground">إلى أي مجموعة؟</p>
              <Pick value={to} onChange={setTo} options={options} label="إلى أي مجموعة؟" testId="move-to" className="block" />
              {goal && already > 0 && <p className="px-1 mt-2 text-sm text-muted-foreground" data-testid="move-already">{moving.length ? `منهم ${count(already)} في هذه المجموعة أصلًا` : 'كل من اخترتهم في هذه المجموعة أصلًا'}</p>}
            </div>
          )}
          {leaving ? <p className="px-1 text-sm text-muted-foreground">يبقى حسابه وكل سجلاته، لكن بلا مجموعة.</p> : (
            <div role="radiogroup" aria-label="بيانات الطالب">
              <p className="px-1 mb-2 font-bold text-foreground">ماذا يحدث لبيانات الطالب؟</p>
              <div className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
                {MODES.map(([key, title, hint]) => (
                  <button key={key} type="button" role="radio" aria-checked={mode === key} onClick={() => setMode(key)} data-testid={`move-mode-${key}`}
                    className={`w-full px-3 py-3 flex items-start gap-3 text-right ${mode === key ? 'bg-muted' : 'active:bg-muted'}`}>
                    <Box on={mode === key} round />
                    <span>
                      <span className="block font-bold text-foreground">{title}</span>
                      <span className="block text-sm text-muted-foreground">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmSheet open={confirming} busy={saving} title={`بداية جديدة لـ ${only ? only.name : count(transfers.length)}؟`} action="أرشفة ونقل" onConfirm={run} onClose={() => setConfirming(false)}
        description="تُؤرشف سجلات التسميع والحضور وورق المتابعة وتُصفّر النقاط. السجلات تبقى محفوظة في الأرشيف." />
    </PhoneSheet>
  );
};

export default MoveStudents;
