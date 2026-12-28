import { useState } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import { Check, ChevronLeft, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import {
  dailyTotals, dateOfWeekDay, formatMinutes, getCurrentWeekStart, normalizeDaily, PRAYERS, QURAN_SITTING_MIN_MINUTES, WEEK_DAYS,
} from '../../lib/trackingWeek';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, NoteField } from './FormParts';
import { card, HeroSkeleton, LoadFailed, Section } from './HomeParts';
import { Loading, Segments } from './ListParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';
import {
  countsText, customPoints, DaysEditor, fromSheet, fullWeekText, hasCountsOnly, isCounted, ItemsCard, maxPoints, PointsGuide, pointsText, SheetHero, todayIndex, weekText,
} from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const drafts = new Map(); // ما لم يُحفظ بعد يبقى إن خرج الطالب من الصفحة ورجع

// وقت التسليم يمتد من الجمعة إلى السبت غالبًا: يوم السبت تُسلَّم ورقة الأسبوع الذي انتهى، لا الأسبوع الذي بدأ اليوم
const WINDOW_DAYS = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const lastWeekDue = (check, week) => {
  if (!check?.can_submit) return false;
  const today = todayIndex(week);
  return today === 0 || WINDOW_DAYS.indexOf(check.settings?.start_day) > today;
};

// ورقة أسبوع: يوم واحد على الشاشة، والأيام السبعة فوقه بأعداد صلواتها
const WeekEditor = ({ week, isPast, sheet, items, open, draftKey, onSaved }) => {
  const saved = fromSheet(sheet, items);
  const [draft, setDraft] = useState(() => drafts.get(draftKey) || null);
  const [day, setDay] = useState(() => (isPast ? 0 : todayIndex(week)));
  const [asking, setAsking] = useState(false);
  const [busy, save] = useSave();
  const typing = useKeyboardOpen();

  const form = draft || saved;
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  // نقرتان متتاليتان قبل إعادة الرسم: الثانية تبني على الأولى
  const set = (change) => { const now = drafts.get(draftKey) || saved; const next = { ...now, ...change(now) }; drafts.set(draftKey, next); setDraft(next); };

  const totals = dailyTotals(form.daily);
  const points = totals.points + customPoints(items, form.custom);
  const counted = isCounted(sheet);
  // الخادم يصفّر نقاط الورقة إن عُدّلت بعد إغلاق التسليم: ننبّه قبل الحفظ
  const losesPoints = open === false && counted && !sheet.sheikh_id && sheet.points_earned > 0;

  const submit = () => save(async () => {
    const { data } = await axios.post(`${API}/tracking-sheets/student`, {
      week_start: week, daily: form.daily, prayers_count: totals.prayers, quran_sitting_days: totals.sittingDays, custom_values: form.custom, notes: form.notes,
    });
    await onSaved();
    drafts.delete(draftKey);
    setDraft(null);
    setAsking(false);
    if (data.points_earned > 0) toast.success(`حُفظت الورقة، وحُسبت لها ${pointsText(data.points_earned)}`);
    else if (data.submitted_outside_window) toast.warning('حُفظت الورقة بلا نقاط، لأن وقت التسليم مغلق');
    else toast.success('حُفظت الورقة');
  }, 'لم تُحفظ الورقة');

  // حال الورقة عند الإدارة، بكلمة واحدة واضحة
  const state = dirty ? ['عليها تعديل لم يُحفظ', AMBER]
    : !sheet ? ['لم تُسلَّم بعد', 'text-muted-foreground']
      : counted ? ['محفوظة ونقاطها محسوبة', 'text-brand'] : ['محفوظة بلا نقاط: وقت التسليم كان مغلقًا', AMBER];

  return (
    <>
      <SheetHero title={`${isPast ? 'الأسبوع الماضي' : 'هذا الأسبوع'}، ${weekText(week)}`} points={points} max={maxPoints(items)} prayers={totals.prayers} sittingDays={totals.sittingDays} />

      <div className={`${card} px-4 py-3 text-sm space-y-1`} data-testid="tracking-state">
        <p className={`font-bold ${state[1]}`}>{state[0]}</p>
        {!counted && open === false && <p className="text-muted-foreground">التسليم مغلق الآن. النقاط تُحسب لما تحفظه وقت التسليم.</p>}
        {!counted && open && <p className="text-muted-foreground">التسليم مفتوح الآن.</p>}
        {hasCountsOnly(sheet) && <p className={AMBER}>سُجّلت سابقًا بالأعداد ({countsText(sheet)}). عبّئ الأيام لتُحدَّث.</p>}
      </div>

      <DaysEditor week={week} daily={form.daily} setDaily={(change) => set((now) => ({ daily: change(now.daily) }))} day={day} onDay={setDay} allText="صلّيتها كلها" />
      <ItemsCard title="بنود المشرف (عن الأسبوع كله)" items={items} values={form.custom} onChange={(id, v) => set((now) => ({ custom: { ...now.custom, [id]: v } }))} />

      <NoteField value={form.notes} onChange={(notes) => set(() => ({ notes }))} placeholder="ملاحظة للمشرف" testId="tracking" />

      {(dirty || (sheet && !counted && open)) && (
        <div className={`flex z-30 ${typing ? '' : 'sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))]'}`}>
          <MainButton onClick={losesPoints ? () => setAsking(true) : submit} busy={busy} data-testid="tracking-save" className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]">{sheet ? 'حفظ التعديل' : 'حفظ الورقة'}{(open !== false || sheet?.sheikh_id) && ` · ${pointsText(points)}`}</MainButton>
        </div>
      )}

      <PointsGuide items={items} />
      <ConfirmSheet open={asking} busy={busy} title="التعديل الآن يلغي نقاط الورقة" action="حفظ بلا نقاط" onConfirm={submit} onClose={() => setAsking(false)}
        description={`سُلّمت هذه الورقة وحُسبت لها ${pointsText(sheet?.points_earned || 0)}. وقت التسليم مغلق، فحفظ أي تعديل عليها الآن يجعل نقاطها صفرًا.`} />
    </>
  );
};

// ورقة سابقة كما سُلّمت. نقاطها في سجل «نقاطي»
const SheetDetails = ({ sheet, items, open, onClose }) => {
  const rows = sheet.data?.daily && normalizeDaily(sheet.data.daily);
  const named = items.filter((it) => sheet.data?.custom_values?.[it.id] > 0);
  const cell = 'py-2 text-center text-sm';
  return (
    <PhoneSheet open={open} onClose={onClose} title={`أسبوع ${weekText(sheet.week_start)}`} testId="tracking-details"
      subtitle={countsText(sheet)}>
      {rows ? (
        <div className="rounded-2xl border border-border overflow-hidden"><table className="w-full">
          <thead><tr className="text-xs text-muted-foreground"><th className="py-2 pr-3 text-right font-medium">اليوم</th>{PRAYERS.map((p) => <th key={p.key} className="font-medium">{p.label}</th>)}<th className="font-medium">الجلوس</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={WEEK_DAYS[i]} className="border-t border-border">
                <td className="py-2 pr-3 text-sm font-bold text-foreground">{WEEK_DAYS[i]}</td>
                {PRAYERS.map((p) => <td key={p.key} className={cell}>{r[p.key] ? <Check className="w-4 h-4 mx-auto text-brand" strokeWidth={3} aria-label="صلّاها" /> : <span className="text-muted-foreground" aria-label="لم تُسجّل">·</span>}</td>)}
                <td className={`${cell} ${r.quran_minutes >= QURAN_SITTING_MIN_MINUTES ? 'font-bold text-brand' : 'text-muted-foreground'}`} dir="ltr">{r.quran_minutes ? formatMinutes(r.quran_minutes) : '·'}</td>
              </tr>
            ))}
            <tr className="border-t border-border text-foreground">
              <td className="py-2 pr-3 text-sm font-bold">المجموع</td>
              {PRAYERS.map((p) => <td key={p.key} className={`${cell} font-bold`}>{rows.filter((r) => r[p.key]).length}</td>)}
              <td className={`${cell} font-bold`} dir="ltr">{formatMinutes(dailyTotals(rows).quranMinutes)}</td>
            </tr>
          </tbody>
        </table></div>
      ) : <p className="px-1 text-sm text-muted-foreground">سُجّلت هذه الورقة بالأعداد فقط، بلا تفصيل للأيام.</p>}
      {named.length > 0 && <FormCard>{named.map((it) => <FormRow key={it.id} label={`${it.icon || '⭐'} ${it.name}`}><b className="text-foreground">{sheet.data.custom_values[it.id]} من {it.max_points}</b></FormRow>)}</FormCard>}
      {sheet.data?.notes && <p className="rounded-2xl border border-border bg-background/40 p-3 text-sm text-foreground whitespace-pre-line">{sheet.data.notes}</p>}
    </PhoneSheet>
  );
};

// ورق المتابعة في الجوال (الطالب): ورقة هذا الأسبوع للتعبئة يومًا بيوم، وتحتها الأوراق السابقة
const TrackingPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('sheet');
  const { data, failed, load } = usePageData(`${user.id}:my-sheets`, async () => {
    const [sheets, items, check] = await Promise.all([get('/tracking-sheets'), get('/tracking-items').catch(() => []), get('/settings/tracking-submission/check').catch(() => null)]);
    return { sheets, items, check };
  });
  const [picked, setPicked] = useState(null);
  const week = getCurrentWeekStart();
  const before = format(dateOfWeekDay(week, -7), 'yyyy-MM-dd');
  const sheetOf = (start) => data?.sheets.find((s) => s.week_start === start);
  const pastDue = lastWeekDue(data?.check, week);
  const editing = pastDue ? picked || (isCounted(sheetOf(before)) ? week : before) : week;
  const older = data?.sheets.filter((s) => s.week_start !== week && !(pastDue && s.week_start === before)) || [];
  const shown = older.find((s) => s.id === openId);
  const last = useLast(shown);

  return (
    <div className="space-y-3" data-testid="tracking-phone">
      {failed && <LoadFailed />}
      {!data ? !failed && <><HeroSkeleton /><Loading rows={[52, 68, 230]} testId="tracking-loading" /></> : (
        <>
          {pastDue && <Segments items={[[before, 'الأسبوع الماضي'], [week, 'هذا الأسبوع']]} value={editing} onChange={setPicked} label="أسبوع الورقة" testId="tracking-week" />}
          <WeekEditor key={editing} week={editing} isPast={editing !== week} sheet={sheetOf(editing)} items={data.items} open={data.check?.can_submit} draftKey={`${user.id}:${editing}`} onSaved={() => { setPicked(editing); return load(); }} />
          {older.length > 0 && (
            <Section title={`أوراقي السابقة (${older.length})`}>
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {older.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => show(s.id)} data-testid="tracking-row" className="w-full min-h-[64px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                      <FileText className="w-5 h-5 text-muted-foreground shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-foreground">{fullWeekText(s.week_start)}</span>
                        <span className="block text-xs leading-5 text-muted-foreground">{countsText(s)}</span>
                      </span>
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {last && <SheetDetails sheet={last} items={data.items} open={!!shown} onClose={close} />}
        </>
      )}
    </div>
  );
};

export default TrackingPhone;
