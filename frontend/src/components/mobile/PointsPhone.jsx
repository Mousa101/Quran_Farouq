import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Award, BookOpen, ChevronLeft, FileText, Lock, Minus, Plus, RotateCcw, Sparkles, Star, Trash2, Unlock, User, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { can } from '../../lib/permissions';
import { formatDate } from '../../lib/utils';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, Stepper, TextArea } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, Segments, studentsText } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);

const KINDS = {
  bonus: { label: 'إضافة', done: 'إضافة النقاط', icon: Plus, hint: 'نقاط خارجية: مسابقة، مبادرة، إنجاز خارج النظام.' },
  deduction: { label: 'خصم', done: 'خصم النقاط', icon: Minus, hint: 'تُخصم من رصيد الطالب.' },
  freeze: { label: 'تجميد', done: 'تجميد النقاط', icon: Lock, hint: 'حجز مؤقت من المتاح، ويعود عند فكّ التجميد.' },
};
const SOURCE_ICONS = { attendance: UserCheck, recitation: BookOpen, tracking: FileText, admin_bonus: Award, bonus: Plus, deduction: Minus, freeze: Lock };
const QUICK = [5, 10, 20, 50];
const MAX = 10000; // حد الخادم للعملية الواحدة

const AdjustSheet = ({ open, row, totals, startKind, onClose, onSaved }) => {
  const [kind, setKind] = useState('bonus');
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [busy, save] = useSave();
  useEffect(() => { if (open) { setKind(startKind); setPoints(''); setReason(''); } }, [open, startKind]);
  const limit = kind === 'bonus' ? MAX : Math.min(MAX, kind === 'deduction' ? totals.total_points : totals.available_points);
  const n = Number(points) || 0;
  const submit = () => save(async () => {
    const { data } = await axios.post(`${API}/points/adjust`, { student_id: row.student_id, type: kind, points: n, reason: reason.trim() || null });
    toast.success(data.message);
    await onSaved();
  }, 'لم تُحفظ العملية');
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={row.student_name} subtitle={`الرصيد ${totals.total_points}، والمتاح ${totals.available_points}`} testId="adjust-sheet"
      footer={<MainButton onClick={submit} busy={busy} disabled={n < 1 || n > limit} data-testid="adjust-save">{n < 1 ? 'اختر عدد النقاط' : n > limit ? `الحد ${limit}` : `${KINDS[kind].done} (${n})`}</MainButton>}>
      <Segments items={Object.entries(KINDS).map(([k, v]) => [k, v.label])} value={kind} onChange={setKind} label="نوع العملية" testId="adjust" />
      <p className="px-1 text-sm text-muted-foreground">{KINDS[kind].hint}</p>
      {limit < 1 ? <p className={`px-1 text-sm font-bold ${AMBER}`} data-testid="adjust-none">لا يوجد رصيد متاح لهذه العملية.</p> : (
        <>
          <FormCard><FormRow label="عدد النقاط" htmlFor="adjust-points"><Stepper id="adjust-points" label="عدد النقاط" value={points} onChange={setPoints} min={1} max={limit} by={5} empty="0" /></FormRow></FormCard>
          <div className="grid grid-cols-4 gap-2">
            {QUICK.map((q) => <button key={q} type="button" disabled={q > limit} onClick={() => setPoints(q)} data-testid={`adjust-quick-${q}`} className={`h-11 rounded-xl border font-bold disabled:opacity-30 ${n === q ? 'border-foreground/40 bg-muted text-foreground' : 'border-border text-foreground active:bg-muted'}`}>{q}</button>)}
          </div>
        </>
      )}
      <TextArea label="السبب (يظهر للطالب)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: الفوز بمسابقة، مساعدة زملائه" data-testid="adjust-reason" />
    </PhoneSheet>
  );
};

const Balance = ({ label, value, tone = 'text-foreground' }) => (
  <div className="py-2 text-center"><p className={`text-xl font-bold leading-7 ${tone}`}>{value}</p><p className="text-[11px] text-muted-foreground">{label}</p></div>
);

// رصيد الطالب وسجل نقاطه، ومنه الإضافة والخصم والتجميد والتراجع
const PointsSheet = ({ row, open, onClose, onChanged }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const { data: ledger, failed, load } = usePageData(`${user.id}:ledger:${row.student_id}`, () => get(`/points/ledger/${row.student_id}`));
  const [source, setSource] = useState('');
  const [adjust, setAdjust] = useState({ open: false, kind: 'bonus' });
  const [asking, setAsking] = useState(null); // { reset: true }، أو { reward: true }، أو حركة يُراد حذفها
  const [busy, save] = useSave();
  useEffect(() => { setSource(''); }, [row.student_id]);
  const refresh = () => Promise.all([load(), onChanged()]);
  const run = (action, fallback) => save(async () => {
    const { data } = await action();
    toast.success(data.message);
    setAsking(null);
    await refresh();
  }, fallback);
  const release = (id) => run(() => axios.post(`${API}/points/freeze/${id}/release`), 'لم يُفك التجميد');
  const reward = () => run(() => axios.post(`${API}/students/active-bonus`, { student_id: row.student_id }), 'لم تُمنح النقاط');
  const confirm = () => (asking.reward ? reward() : asking.reset
    ? run(() => axios.post(`${API}/points/reset`, { scope: 'student', student_id: row.student_id }), 'لم تُصفّر النقاط')
    : run(() => axios.delete(`${API}/points/adjustments/${asking.adjustment_id}`), 'لم تُحذف الحركة'));

  const question = asking?.reward ? { action: 'منح 10 نقاط', title: 'طالب متفاعل؟', text: `يحصل ${row.student_name} على 10 نقاط ويصله إشعار بها. مرة واحدة في اليوم.` }
    : asking?.reset ? { action: 'تصفير', title: `تصفير نقاط ${row.student_name}؟`, text: 'يصبح رصيده صفرًا وتُفك تجميداته. سجلات الحضور والتسميع تبقى، ويمكن التراجع بحذف التصفير من السجل.' }
      : { action: 'حذف', title: 'حذف هذه الحركة؟', text: `${asking?.description || ''}. يُعاد حساب نقاط الطالب بدونها.` };

  const totals = ledger?.totals || row;
  const entries = (ledger?.entries || []).filter((e) => !source || e.source === source);
  const sources = ledger ? Object.keys(ledger.source_labels).filter((k) => ledger.entries.some((e) => e.source === k)) : [];
  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} title={row.student_name} subtitle={row.group_name} testId="points-sheet">
      <div className="rounded-2xl border border-border bg-background/40">
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-border" data-testid="points-balance">
          <Balance label="الإجمالي" value={totals.total_points} /><Balance label="المجمّد" value={totals.frozen_points} tone={totals.frozen_points ? AMBER : 'text-muted-foreground'} /><Balance label="المتاح" value={totals.available_points} tone="text-brand" />
        </div>
        <p className="px-3 py-2 border-t border-border text-center text-xs text-muted-foreground">حضور {row.attendance_points} · تسميع {row.recitation_points} · متابعة {row.tracking_points} · يدوي {row.manual_points}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Object.entries(KINDS).map(([kind, { label, icon: Icon }]) => (
          <button key={kind} type="button" onClick={() => setAdjust({ open: true, kind })} data-testid={`points-${kind}`} className={`h-12 rounded-xl font-bold flex items-center justify-center gap-1.5 ${kind === 'bonus' ? 'btn-brand' : 'border border-border text-foreground active:bg-muted'}`}><Icon className="w-4 h-4" />{label}</button>
        ))}
      </div>
      {user.role === 'sheikh' && <button type="button" onClick={() => setAsking({ reward: true })} data-testid="points-reward" className={`${secondary} w-full`}><Sparkles className="w-5 h-5 text-brand" />طالب متفاعل: 10 نقاط</button>}

      {ledger?.active_freezes?.length > 0 && (
        <ul className="rounded-2xl border border-amber-500/30 bg-amber-500/10 divide-y divide-amber-500/20" data-testid="points-freezes">
          {ledger.active_freezes.map((f) => (
            <li key={f.id} className="min-h-[52px] pr-4 pl-1 py-1 flex items-center justify-between gap-2">
              <span className="min-w-0 text-sm text-foreground"><b>{f.points} مجمّدة</b>{f.reason && ` · ${f.reason}`}</span>
              <button type="button" disabled={busy} onClick={() => release(f.id)} data-testid="points-release" className="h-11 px-3 text-sm font-bold text-brand flex items-center gap-1.5 shrink-0 disabled:opacity-40"><Unlock className="w-4 h-4" />فكّ التجميد</button>
            </li>
          ))}
        </ul>
      )}

      {failed && !ledger && <LoadFailed />}
      {!ledger ? !failed && <Loading rows={[44, 60, 60]} /> : (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="px-1 font-bold text-foreground">السجل</h3>
            {sources.length > 1 && <Pick value={source} onChange={setSource} label="نوع الحركة" testId="points-source" className="w-[62%]" options={[['', 'كل الحركات'], ...sources.map((k) => [k, `${ledger.source_labels[k]}${k in ledger.by_source ? ` (${ledger.by_source[k]})` : ''}`])]} />}
          </div>
          {entries.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">لا توجد حركات</p> : (
            <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border" data-testid="points-ledger">
              {entries.map((e, i) => {
                const Icon = SOURCE_ICONS[e.source] || Star;
                const frozen = e.source === 'freeze';
                return (
                  <li key={e.adjustment_id || `${e.source}-${i}`} className="min-h-[60px] px-3 py-2 flex items-center gap-3" data-testid="points-entry">
                    <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground leading-5 break-words">{e.description}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(e.date)}{e.by && ` · ${e.by}`}{frozen && (e.active ? ' · سارٍ' : ' · مفكوك')}</p>
                    </div>
                    <span className={`font-bold shrink-0 ${frozen ? AMBER : e.points > 0 ? 'text-brand' : RED}`} dir="ltr">{!frozen && e.points > 0 ? '+' : ''}{e.points}</span>
                    {e.adjustment_id && (isAdmin || !e.is_reset) && <button type="button" onClick={() => setAsking(e)} aria-label="حذف هذه الحركة" data-testid="points-remove" className={`w-10 h-11 -ml-1 rounded-xl flex items-center justify-center shrink-0 active:bg-muted ${RED}`}><Trash2 className="w-4 h-4" /></button>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <div className="flex gap-2">
        {can(user, 'students') && <button type="button" onClick={() => navigate(`/student/${row.student_id}`)} data-testid="points-student" className="flex-1 h-12 rounded-xl border border-border font-bold text-foreground flex items-center justify-center gap-2 active:bg-muted"><User className="w-5 h-5" />صفحة الطالب</button>}
        {isAdmin && <button type="button" onClick={() => setAsking({ reset: true })} disabled={!totals.total_points} data-testid="points-reset" className={`flex-1 h-12 rounded-xl border border-border font-bold flex items-center justify-center gap-2 active:bg-muted disabled:opacity-40 ${RED}`}><RotateCcw className="w-5 h-5" />تصفير نقاطه</button>}
      </div>

      <AdjustSheet open={adjust.open} startKind={adjust.kind} row={row} totals={totals} onClose={() => setAdjust((a) => ({ ...a, open: false }))} onSaved={async () => { await refresh(); setAdjust((a) => ({ ...a, open: false })); }} />
      <ConfirmSheet open={!!asking} busy={busy} onConfirm={confirm} onClose={() => setAsking(null)} calm={!!asking?.reward} action={question.action} title={question.title} description={question.text} />
    </PhoneSheet>
  );
};

// إدارة النقاط في الجوال: رصيد كل طالب، والضغط يفتح سجله وعملياته
const PointsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('student');
  const [search, setSearch] = useKept('points-search', '');
  const [picked, setGroup] = useKept('points-group', '');
  const [resetting, setResetting] = useState(false);
  const [busy, save] = useSave();
  const { data: groups = [] } = usePageData(`${user.id}:group-names`, () => get('/groups'));
  const group = groups.length > 0 && !groups.some((g) => g.id === picked) ? '' : picked; // مجموعة حُذفت
  const { data, failed, load } = usePageData(`${user.id}:points:${group}`, () => get(`/points/overview${group ? `?group_id=${group}` : ''}`));
  const rows = data?.students || [];
  const q = search.trim();
  const list = rows.filter((r) => r.student_name.includes(q) || r.group_name.includes(q));
  const current = rows.find((r) => r.student_id === openId);
  const last = useLast(current);
  const groupName = groups.find((g) => g.id === group)?.name;
  const reset = () => save(async () => {
    const res = await axios.post(`${API}/points/reset`, group ? { scope: 'group', group_id: group } : { scope: 'all' });
    toast.success(res.data.message);
    setResetting(false);
    await load();
  }, 'لم تُصفّر النقاط');

  const place = (r) => 1 + rows.findIndex((o) => o.total_points === r.total_points); // المتساوون في المرتبة نفسها

  return (
    <div className="space-y-3" data-testid="points-phone">
      <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم الطالب أو المجموعة" testId="points-search" />
      <div className="flex items-center justify-between gap-3">
        <Pick value={group} onChange={setGroup} label="المجموعة" testId="points-group" className="flex-1 max-w-[65%]" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name])]} />
        <span className="text-sm text-muted-foreground shrink-0">{data && list.length ? studentsText(list.length) : ''}</span>
      </div>
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading rows={[68, 68, 68]} testId="points-loading" />) : list.length === 0 ? <Empty icon={Star}>{q ? 'لا يوجد طالب بهذا الاسم' : 'لا يوجد طلاب'}</Empty> : (
        <ul className={`${card} divide-y divide-border overflow-hidden`}>
          {list.map((r) => (
            <li key={r.student_id}>
              <button type="button" onClick={() => show(r.student_id)} data-testid="points-row" className="w-full min-h-[68px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                <span className="w-7 text-center text-sm font-bold text-muted-foreground shrink-0" data-testid="points-place">{r.total_points > 0 ? place(r) : '-'}</span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-bold text-foreground">{r.student_name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.group_name}</span>
                </span>
                <span className="text-left shrink-0">
                  <span className="block text-lg font-bold leading-6 text-foreground">{r.total_points}</span>
                  <span className={`block text-[11px] leading-4 ${r.frozen_points ? AMBER : 'text-muted-foreground'}`}>{r.frozen_points ? `${r.frozen_points} مجمّدة` : 'نقطة'}</span>
                </span>
                <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {user.role === 'admin' && rows.length > 0 && (
        <button type="button" onClick={() => setResetting(true)} data-testid="points-reset-all" className={`w-full h-12 rounded-xl border border-border bg-card font-bold flex items-center justify-center gap-2 active:bg-muted ${RED}`}><RotateCcw className="w-5 h-5" />{groupName ? `تصفير نقاط «${groupName}»` : 'تصفير نقاط الجميع'}</button>
      )}
      {last && <PointsSheet row={last} open={!!current} onClose={close} onChanged={load} />}
      <ConfirmSheet open={resetting} busy={busy} title={groupName ? `تصفير نقاط «${groupName}»؟` : 'تصفير نقاط جميع الطلاب؟'} action="تصفير" onConfirm={reset} onClose={() => setResetting(false)}
        description={`يصبح رصيد ${studentsText(rows.length)} صفرًا وتُفك تجميداتهم. سجلات الحضور والتسميع تبقى، ويمكن التراجع لكل طالب من سجل نقاطه.`} />
    </div>
  );
};

export default PointsPhone;
