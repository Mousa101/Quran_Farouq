import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, Settings2, User, UsersRound, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { can } from '../../lib/permissions';
import ConfirmSheet from './ConfirmSheet';
import FeesSettings from './FeesSettings';
import { card, Hero, HeroFigures, HeroSkeleton, LoadFailed, Ring } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, Tiles } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED, SideButton } from './PhoneSheet';
import { ExcelButton, RankRow } from './StatsParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);
const THIS_YEAR = new Date().getFullYear();
const YEARS = [THIS_YEAR - 1, THIS_YEAR, THIS_YEAR + 1].map((y) => [String(y), String(y)]);
const monthsText = (n) => countAr(n, ['شهر واحد', 'شهران', 'أشهر', 'شهرًا']);
export const money = (v) => String(Math.round((v || 0) * 100) / 100); // بلا كسور زائدة

// الأسماء نفسها التي يراها الطالب: مستحق = حان وقته، قائم = لم يحن بعد
const STATUS = {
  paid: { label: 'مدفوع', cell: 'border-emerald-500/40 bg-emerald-500/10', text: 'text-brand' },
  due: { label: 'مستحق', cell: 'border-red-500/40 bg-red-500/10', text: RED },
  pending: { label: 'قائم', cell: 'border-border bg-background/40', text: 'text-muted-foreground' },
};
const dueMonths = (r) => Object.values(r.months).filter((c) => c.status === 'due').length;

// وضع الطالب في سطر واحد
const rowText = (r) => {
  if (r.months_generated === 0) return ['لا رسوم لهذه السنة', 'text-muted-foreground'];
  if (r.outstanding === 0) return ['دفع كل السنة', 'text-brand'];
  const n = dueMonths(r);
  return n ? [`مستحق ${monthsText(n)}`, RED] : ['لا شيء مستحق الآن', 'text-muted-foreground'];
};

// أشهر الطالب: الضغط على شهر يختاره، ثم تُختار حالته من الأسفل
const FeesSheet = ({ row, months, year, open, onClose, onChanged }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [month, setMonth] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, save] = useSave();
  const cell = row.months[month];
  const unpaid = Object.values(row.months).filter((c) => c.status !== 'paid');
  const close = () => { setMonth(''); onClose(); };
  const setStatus = (status) => save(async () => {
    await axios.put(`${API}/fees/${cell.fee_id}/status`, { status });
    await onChanged();
    setMonth('');
  }, 'لم تتغيّر الحالة');
  const payAll = () => save(async () => {
    await axios.put(`${API}/admin/fees/bulk-status`, { fee_ids: unpaid.map((c) => c.fee_id), status: 'paid' });
    toast.success(`سُجّل دفع ${monthsText(unpaid.length)} لـ ${row.student_name}`);
    setAsking(false);
    await onChanged();
  }, 'لم يُسجّل الدفع');

  return (
    <PhoneSheet open={open} onClose={close} busy={busy} title={row.student_name} subtitle={`${row.group_name} · سنة ${year}`} testId="fees-sheet"
      onEscapeKeyDown={(e) => { if (month && !asking) { e.preventDefault(); if (!busy) setMonth(''); } }}
      footer={cell ? (
        <div className="flex-1" data-testid="fees-month">
          <p className="mb-2 text-center font-bold text-foreground">{months[month - 1]} · {money(cell.amount)}</p>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(STATUS).map(([key, s]) => (
              <button key={key} type="button" disabled={busy} aria-pressed={cell.status === key} onClick={() => (cell.status === key ? setMonth('') : setStatus(key))} data-testid={`fees-set-${key}`}
                className={`h-12 rounded-xl border font-bold flex items-center justify-center disabled:opacity-60 ${cell.status === key ? 'border-foreground/40 bg-muted' : 'border-border active:bg-muted'} ${s.text}`}>{s.label}</button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <MainButton onClick={() => setAsking(true)} disabled={unpaid.length === 0} data-testid="fees-pay-all">{unpaid.length ? `دفع الكل (${monthsText(unpaid.length)})` : row.months_generated ? 'دفع كل السنة' : 'لا رسوم لهذه السنة'}</MainButton>
          {can(user, 'students') && <SideButton onClick={() => navigate(`/student/${row.student_id}`)} data-testid="fees-student"><User className="w-5 h-5" />صفحته</SideButton>}
        </>
      )}>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[['مدفوع', row.paid, 'text-brand'], ['مستحق', row.due, RED], ['قائم', row.pending, 'text-muted-foreground']].map(([label, v, tone]) => (
          <div key={label} className="rounded-xl border border-border py-2"><p className={`text-lg font-bold leading-6 ${v ? tone : 'text-muted-foreground'}`}>{money(v)}</p><p className="text-[11px] text-muted-foreground">{label}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2" data-testid="fees-months">
        {months.map((name, i) => {
          const key = String(i + 1);
          const c = row.months[key];
          if (!c) return <div key={key} className="h-[72px] rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-muted-foreground opacity-70"><span className="text-sm">{name}</span><span className="text-[11px]">بلا رسوم</span></div>;
          const s = STATUS[c.status];
          return (
            <button key={key} type="button" disabled={busy} aria-pressed={month === key} onClick={() => setMonth(month === key ? '' : key)} data-testid={`fees-month-${key}`} data-status={c.status}
              className={`h-[72px] rounded-xl border flex flex-col items-center justify-center ${s.cell} ${month === key ? 'ring-2 ring-foreground/60' : ''}`}>
              <span className="text-sm font-bold text-foreground">{name}</span>
              <span className={`text-xs ${s.text}`}>{s.label}</span>
              <span className="text-[11px] text-muted-foreground">{money(c.amount)}</span>
            </button>
          );
        })}
      </div>
      <p className="px-1 text-xs text-muted-foreground">اضغط على الشهر لتغيير حالته. «قائم» يعني لم يحن وقته بعد.</p>
      <ConfirmSheet calm open={asking} busy={busy} title={`تسجيل دفع ${monthsText(unpaid.length)}؟`} action="تسجيل الدفع" onConfirm={payAll} onClose={() => setAsking(false)}
        description={`يُسجّل ${money(unpaid.reduce((sum, c) => sum + c.amount, 0))} مدفوعًا عن ${row.student_name} لسنة ${year}.`} />
    </PhoneSheet>
  );
};

// تحصيل كل مجموعة من رسوم السنة، الأقل تحصيلًا أولًا
const GroupsFees = ({ open, rows, year, onClose }) => {
  const groups = {};
  rows.forEach((r) => {
    const g = groups[r.group_id] || (groups[r.group_id] = { id: r.group_id, name: r.group_name, total: 0, paid: 0 });
    g.total += r.total;
    g.paid += r.paid;
  });
  const list = Object.values(groups).filter((g) => g.total > 0).map((g) => ({ ...g, rate: Math.round((g.paid / g.total) * 1000) / 10 })).sort((a, b) => a.rate - b.rate);
  return (
    <PhoneSheet open={open} onClose={onClose} title="تحصيل كل مجموعة" subtitle={`رسوم سنة ${year}`} testId="fees-groups"
      footer={<ExcelButton path="/export/groups-financial" params={{ year }} name={`تحصيل_المجموعات_${year}`} testId="fees-groups-excel" />}>
      <ul className={`${card} divide-y divide-border overflow-hidden`}>
        {list.map((g) => <RankRow key={g.id} testId="fees-group-row" name={g.name} notes={[`دُفع ${money(g.paid)} من ${money(g.total)}`]} share={g.rate / 100} value={g.rate} kind="%" />)}
      </ul>
    </PhoneSheet>
  );
};

// الرسوم المالية في الجوال (المدير): ما حُصّل من السنة، ثم سطر لكل طالب، والضغط يفتح أشهره
const FeesPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('student');
  const [year, setYear] = useKept('fees-year', String(THIS_YEAR));
  const [picked, setGroup] = useKept('fees-group', '');
  const [search, setSearch] = useKept('fees-search', '');
  const [view, setView] = useKept('fees-view', '');
  const [settings, setSettings] = useState(false);
  const [byGroup, setByGroup] = useState(false);
  const { data: groups = [] } = usePageData(`${user.id}:group-names`, () => get('/groups'));
  const group = groups.length > 0 && !groups.some((g) => g.id === picked) ? '' : picked; // مجموعة حُذفت
  const { data, failed, load } = usePageData(`${user.id}:fees:${year}:${group}`, () => get('/admin/fees/overview', { year, ...(group && { group_id: group }) }));

  const rows = [...(data?.rows || [])].sort((a, b) => a.student_name.localeCompare(b.student_name, 'ar')); // ترتيب ثابت بعد كل دفعة
  const is = { late: (r) => r.due > 0, paid: (r) => r.months_generated > 0 && r.outstanding === 0 };
  const q = search.trim();
  const list = rows.filter((r) => (!view || is[view](r)) && (r.student_name.includes(q) || r.group_name.includes(q)));
  const current = rows.find((r) => r.student_id === openId);
  const last = useLast(current);
  const s = data?.summary || {};

  return (
    <div className="space-y-3" data-testid="fees-phone">
      <div className="flex gap-2">
        <Pick value={year} onChange={setYear} label="السنة" testId="fees-year" className="w-28 shrink-0" options={YEARS} />
        <Pick value={group} onChange={setGroup} label="المجموعة" testId="fees-group" className="flex-1" options={[['', 'كل المجموعات'], ...groups.map((g) => [g.id, g.name])]} />
      </div>
      {failed && <LoadFailed />}
      {!data ? (!failed && <><HeroSkeleton /><Loading rows={[48, 68, 68]} testId="fees-loading" /></>) : (
        <>
          <Hero data-testid="fees-summary">
            <div className="flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-sm opacity-85">المدفوع من رسوم {year}</p>
                <p className="mt-1 text-4xl font-bold leading-tight">{money(s.paid)}<span className="text-lg font-medium opacity-85"> من {money(s.total)}</span></p>
              </div>
              <Ring value={s.collection_rate} label="التحصيل" />
            </div>
            <HeroFigures items={[{ label: 'مستحق', value: money(s.due) }, { label: 'قائم', value: money(s.pending) }, { label: 'المتبقي كله', value: money(s.outstanding) }]} />
          </Hero>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setSettings(true)} data-testid="fees-settings" className={secondary}><Settings2 className="w-5 h-5" />إعدادات الرسوم</button>
            <ExcelButton path="/export/fees" params={{ year }} name={`الرسوم_المالية_${year}`} testId="fees-export" text="ملف Excel" />
          </div>
          {!group && groups.length > 1 && s.total > 0 && <button type="button" onClick={() => setByGroup(true)} data-testid="fees-by-group" className={`${secondary} w-full`}><UsersRound className="w-5 h-5" />تحصيل كل مجموعة</button>}
          <Tiles cols="grid-cols-3" label="تصفية حسب الدفع" testId="fees-view" value={view} onChange={setView} tiles={[
            ['', 'الكل', rows.length], ['late', 'عليهم مستحق', rows.filter(is.late).length, RED], ['paid', 'دفعوا السنة', rows.filter(is.paid).length, 'text-brand'],
          ]} />
          <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم الطالب أو المجموعة" testId="fees-search" />
          {list.length === 0 ? <Empty icon={Wallet}>{q ? 'لا يوجد طالب بهذا الاسم' : 'لا أحد هنا'}</Empty> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((r) => {
                const [text, tone] = rowText(r);
                return (
                  <li key={r.student_id}>
                    <button type="button" onClick={() => show(r.student_id)} data-testid="fees-row" className="w-full min-h-[72px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                      <span className="flex-1 min-w-0">
                        <span className="block truncate font-bold text-foreground">{r.student_name}</span>
                        <span className="block truncate text-xs leading-5 text-muted-foreground">{r.group_name}</span>
                        <span className={`block text-xs leading-5 ${tone}`}>{text}</span>
                      </span>
                      <span className="text-left shrink-0">
                        <span className={`block text-lg font-bold leading-6 ${r.due ? AMBER : 'text-foreground'}`}>{money(r.outstanding)}</span>
                        <span className="block text-[11px] leading-4 text-muted-foreground">متبقٍّ</span>
                      </span>
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {last && <FeesSheet key={last.student_id} row={last} months={data.months} year={year} open={!!current} onClose={close} onChanged={load} />}
          <GroupsFees open={byGroup} rows={rows} year={year} onClose={() => setByGroup(false)} />
          <FeesSettings open={settings} year={year} months={data.months} config={data.config} onClose={() => setSettings(false)} onChanged={load} />
        </>
      )}
    </div>
  );
};

export default FeesPhone;
