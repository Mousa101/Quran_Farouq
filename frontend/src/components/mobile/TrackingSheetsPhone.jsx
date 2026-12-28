import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { format, parseISO } from 'date-fns';
import { CalendarDays, Camera, ChevronLeft, ChevronRight, FileText, ImageIcon, Loader2, Settings, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { useKept, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { readImageFile } from '../../lib/avatar';
import { hiddenPathsFor } from '../../lib/navItems';
import { dailyTotals, dateOfWeekDay, getCurrentWeekStart, PRAYERS_MAX, SITTING_DAYS_MAX, SITTING_POINTS_PER_DAY, weekEndOf } from '../../lib/trackingWeek';
import { FormCard, FormRow, NoteField, Stepper } from './FormParts';
import { card, HeroSkeleton, LoadFailed, Section } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, Tiles } from './ListParts';
import { AMBER, MainButton, SideButton } from './PhoneSheet';
import {
  countsText, customPoints, DaysEditor, fromSheet, fullWeekText, hasCountsOnly, isCounted, ItemsCard, maxPoints, PointsGuide, pointsText, SheetHero, todayIndex, weekText,
} from './TrackingParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data || []);
const IMAGE_SIZE = 1600; // تكفي لقراءة علامات الورقة، ولا تُثقل الرفع من الهاتف
const drafts = new Map(); // ما لم يُحفظ بعد يبقى إن خرج المشرف من الورقة ورجع

const shiftWeek = (week, n) => format(dateOfWeekDay(week, n * 7), 'yyyy-MM-dd');
const saturdayOf = (ymd) => { const d = parseISO(ymd); return format(dateOfWeekDay(ymd, -((d.getDay() + 1) % 7)), 'yyyy-MM-dd'); };
const weekName = (week) => ({ [getCurrentWeekStart()]: 'هذا الأسبوع', [shiftWeek(getCurrentWeekStart(), -1)]: 'الأسبوع الماضي' })[week];
// يوم السبت تُجمع أوراق الأسبوع الذي انتهى أمس
const firstWeek = () => { const now = getCurrentWeekStart(); return todayIndex(now) === 0 ? shiftWeek(now, -1) : now; };

const squareButton = 'w-12 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center shrink-0 active:bg-muted disabled:opacity-30';

// الأسبوع: سهمان، والنقر على التاريخ يفتح تقويم الهاتف لأسبوع بعيد
const WeekBar = ({ week, onWeek }) => {
  const now = getCurrentWeekStart();
  const name = weekName(week);
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={squareButton} onClick={() => onWeek(shiftWeek(week, -1))} aria-label="الأسبوع السابق" data-testid="week-prev"><ChevronRight className="w-5 h-5" /></button>
      <span className="relative flex-1 min-w-0 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center gap-2" data-testid="week-text">
        <CalendarDays className="w-5 h-5 text-brand shrink-0" />
        <span className="min-w-0 leading-5 text-center">
          <b className="block text-sm truncate">{name || fullWeekText(week)}</b>
          {name && <span className="block text-xs text-muted-foreground">{weekText(week)}</span>}
        </span>
        <input type="date" aria-label="اختر يومًا من الأسبوع" value={week} max={weekEndOf(now)} data-testid="week-date"
          onChange={(e) => { if (e.target.value && saturdayOf(e.target.value) <= now) onWeek(saturdayOf(e.target.value)); }}
          onClick={(e) => { if (window.matchMedia('(pointer: fine)').matches) e.currentTarget.showPicker?.(); }}
          className="absolute inset-0 w-full h-full opacity-0" />
      </span>
      <button type="button" className={squareButton} onClick={() => onWeek(shiftWeek(week, 1))} disabled={week >= now} aria-label="الأسبوع التالي" data-testid="week-next"><ChevronLeft className="w-5 h-5" /></button>
    </div>
  );
};

// قراءة الورقة من صورة: تُملأ الأعداد ليراجعها المشرف، ولا يُحفظ شيء قبل مراجعته
const PhotoReader = ({ studentId, week, onRead }) => {
  const [reading, setReading] = useState(false);
  const camera = useRef(null);
  const gallery = useRef(null);
  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // يسمح باختيار الصورة نفسها مرة أخرى
    if (!file) return;
    setReading(true);
    try {
      const image = await readImageFile(file, IMAGE_SIZE);
      const { data } = await axios.post(`${API}/tracking-sheets`, { student_id: studentId, week_start: week, image_base64: image.split(',')[1], preview: true });
      onRead(data.analysis);
      toast.success('قُرئت الورقة. راجع الأعداد ثم احفظ');
    } catch (err) {
      const detail = err.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : err.response || err.request ? 'لم تُقرأ الورقة. تأكد من الاتصال بالإنترنت' : 'اختر صورة واضحة للورقة');
    } finally { setReading(false); }
  };
  return (
    <div className={`${card} min-h-[60px] pr-4 pl-2 py-2 flex items-center gap-2`} data-testid="tracking-photo">
      <span className="flex-1 min-w-0">
        <span className="block font-medium text-foreground">قراءة الورقة من صورة</span>
        <span className="block text-xs text-muted-foreground" role="status">{reading ? 'تُقرأ الورقة الآن...' : 'تُملأ الأعداد لتراجعها قبل الحفظ'}</span>
      </span>
      {reading ? <Loader2 className="w-6 h-6 mx-3 animate-spin text-brand" /> : (
        <>
          <button type="button" onClick={() => camera.current.click()} aria-label="تصوير الورقة" className={squareButton}><Camera className="w-5 h-5 text-brand" /></button>
          <button type="button" onClick={() => gallery.current.click()} aria-label="اختيار صورة الورقة من الهاتف" className={squareButton}><ImageIcon className="w-5 h-5 text-brand" /></button>
        </>
      )}
      <input ref={camera} type="file" accept="image/*" capture="environment" onChange={choose} className="hidden" />
      <input ref={gallery} type="file" accept="image/*" onChange={choose} className="hidden" data-testid="tracking-photo-input" />
    </div>
  );
};

// ورقة طالب لأسبوع: يومًا بيوم، أو بالأعداد وحدها لما قُرئ من صورة أو سُجّل قديمًا
const formOf = (sheet, items) => ({
  ...fromSheet(sheet, items),
  counts: hasCountsOnly(sheet) ? { prayers: sheet.data.prayers_count || 0, sitting: sheet.data.quran_sitting_days || 0 } : null,
});

const Editor = ({ student, week, sheet, items, onSaved }) => {
  const key = `${student.student_id}:${week}`;
  const saved = formOf(sheet, items);
  const [draft, setDraft] = useState(() => drafts.get(key) || null);
  const [day, setDay] = useState(0); // المشرف يعبّئ الأسبوع كله من أوله
  const [busy, save] = useSave();
  const typing = useKeyboardOpen();
  const form = draft || saved;
  const dirty = !!draft;

  // نقرتان متتاليتان قبل إعادة الرسم: الثانية تبني على الأولى. والرجوع إلى المحفوظ يلغي التعديل
  const set = (change) => {
    const now = drafts.get(key) || saved;
    const next = { ...now, ...change(now) };
    if (JSON.stringify(next) === JSON.stringify(saved)) { drafts.delete(key); setDraft(null); return; }
    drafts.set(key, next);
    setDraft(next);
  };
  const days = dailyTotals(form.daily);
  const totals = form.counts
    ? { prayers: form.counts.prayers, sittingDays: form.counts.sitting, points: form.counts.prayers + form.counts.sitting * SITTING_POINTS_PER_DAY }
    : days;
  const points = totals.points + customPoints(items, form.custom);
  const counted = isCounted(sheet);

  const submit = () => save(async () => {
    const body = { ...(form.counts ? {} : { daily: form.daily }), prayers_count: totals.prayers, quran_sitting_days: totals.sittingDays, custom_values: form.custom, notes: form.notes };
    const total = sheet
      ? (await axios.put(`${API}/tracking-sheets/${sheet.id}`, body)).data.new_points
      : (await axios.post(`${API}/tracking-sheets/manual`, { ...body, student_id: student.student_id, week_start: week })).data.points_breakdown.total_points;
    drafts.delete(key);
    toast.success(`حُفظت ورقة ${student.student_name}: ${pointsText(total)}`);
    await onSaved();
  }, 'لم تُحفظ الورقة');

  const state = dirty ? 'عليها تعديل لم يُحفظ'
    : !sheet ? 'لم تُسجّل ورقة لهذا الأسبوع'
      : !counted ? 'سلّمها الطالب بعد إغلاق التسليم، فلم تُحسب نقاطها'
        : sheet.sheikh_id ? 'سجّلها المشرف، ونقاطها محسوبة' : 'سلّمها الطالب، ونقاطها محسوبة';

  return (
    <>
      <SheetHero title={<span data-testid="tracking-state">{state}</span>} points={points} max={maxPoints(items)} prayers={totals.prayers} sittingDays={totals.sittingDays} />
      <PhotoReader studentId={student.student_id} week={week}
        onRead={(read) => set(() => ({ counts: { prayers: read.prayers_count || 0, sitting: read.quran_sitting_days || 0 } }))} />

      {form.counts ? (
        <>
          <FormCard title="أعداد الأسبوع كله" data-testid="tracking-counts">
            <FormRow label="الصلوات" hint={`حتى ${PRAYERS_MAX}`} htmlFor="count-prayers">
              <Stepper id="count-prayers" label="الصلوات" value={form.counts.prayers} max={PRAYERS_MAX} onChange={(prayers) => set((now) => ({ counts: { ...now.counts, prayers } }))} />
            </FormRow>
            <FormRow label="أيام الجلوس مع القرآن" hint="ساعتان فأكثر في اليوم" htmlFor="count-sitting">
              <Stepper id="count-sitting" label="أيام الجلوس" value={form.counts.sitting} max={SITTING_DAYS_MAX} onChange={(sitting) => set((now) => ({ counts: { ...now.counts, sitting } }))} />
            </FormRow>
          </FormCard>
          <button type="button" onClick={() => set(() => ({ counts: null }))} data-testid="tracking-by-day" className={`${secondary} w-full`}><CalendarDays className="w-5 h-5 text-brand" />تعبئة يومًا بيوم بدل الأعداد</button>
        </>
      ) : <DaysEditor week={week} daily={form.daily} setDaily={(change) => set((now) => ({ daily: change(now.daily) }))} day={day} onDay={setDay} allText="صلّاها كلها" />}

      <ItemsCard title="بنود إضافية (عن الأسبوع كله)" items={items} values={form.custom} onChange={(id, v) => set((now) => ({ custom: { ...now.custom, [id]: v } }))} />
      <NoteField value={form.notes} onChange={(notes) => set(() => ({ notes }))} placeholder="ملاحظة على الورقة" testId="tracking" />

      {(dirty || (sheet && !counted)) && (
        <div className={`flex gap-2 z-30 ${typing ? '' : 'sticky bottom-[calc(6.75rem+env(safe-area-inset-bottom))]'}`}>
          <MainButton onClick={submit} busy={busy} data-testid="tracking-save" className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]">{!sheet ? 'حفظ الورقة' : dirty ? 'حفظ التعديل' : 'اعتماد الورقة'} · {pointsText(points)}</MainButton>
          {dirty && <SideButton onClick={() => { drafts.delete(key); setDraft(null); }} disabled={busy} data-testid="tracking-undo" className="bg-card text-foreground shadow-[0_8px_24px_rgba(0,0,0,0.35)]">تراجع</SideButton>}
        </div>
      )}
    </>
  );
};

// صفحة الطالب: ورقة الأسبوع المختار، وتحتها أوراقه كلها
const StudentSheets = ({ student, week, onWeek, onSaved }) => {
  const { user, uiSettings } = useAuth();
  const { data, failed, load } = usePageData(`${user.id}:sheets-of:${student.student_id}`, async () => {
    const [sheets, items] = await Promise.all([get(`/tracking-sheets?student_id=${student.student_id}`), get(`/tracking-items?student_id=${student.student_id}`)]);
    return { sheets, items };
  });
  useEffect(() => { window.scrollTo(0, 0); }, [week]);
  const others = data?.sheets.filter((s) => s.week_start !== week) || [];
  const canSet = !hiddenPathsFor(user.role, uiSettings).includes('/tracking-settings');

  return (
    <div className="space-y-3" data-testid="tracking-student">
      <div className="px-1 flex items-center justify-between gap-2">
        <span className="min-w-0"><h2 className="font-bold text-foreground truncate">{student.student_name}</h2><span className="block text-xs text-muted-foreground truncate">{student.group_name}</span></span>
        <Link to={`/student/${student.student_id}`} data-testid="tracking-profile" className="h-11 px-2 text-sm font-bold text-brand flex items-center gap-1.5 shrink-0"><User className="w-4 h-4" />صفحة الطالب</Link>
      </div>
      <WeekBar week={week} onWeek={onWeek} />
      {failed && <LoadFailed />}
      {!data ? !failed && <><HeroSkeleton /><Loading rows={[52, 68, 230]} testId="tracking-loading" /></> : (
        <>
          <Editor key={week} student={student} week={week} sheet={data.sheets.find((s) => s.week_start === week)} items={data.items}
            onSaved={async () => { await load(); await onSaved(); }} />
          {others.length > 0 && (
            <Section title={`أوراقه الأخرى (${others.length})`}>
              <ul className={`${card} divide-y divide-border overflow-hidden`}>
                {others.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => onWeek(s.week_start)} data-testid="tracking-other" className="w-full min-h-[64px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-foreground">{fullWeekText(s.week_start)}</span>
                        <span className="block text-xs leading-5 text-muted-foreground">{countsText(s)}</span>
                      </span>
                      <b className="text-sm text-foreground shrink-0">{pointsText(s.points_earned)}</b>
                      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <PointsGuide items={data.items} />
          {canSet && <Link to="/tracking-settings" data-testid="tracking-settings-link" className={`${secondary} w-full`}><Settings className="w-5 h-5 text-brand" />بنود الورقة ووقت التسليم</Link>}
        </>
      )}
    </div>
  );
};

const StudentRow = ({ student: s, sheet, week, showGroup, onOpen }) => {
  const late = sheet && !isCounted(sheet);
  const draft = drafts.has(`${s.student_id}:${week}`);
  const line = sheet ? countsText(sheet) : s.last_sheet ? `آخر ورقة له: ${fullWeekText(s.last_sheet.week_start)}` : 'لم يسلّم أي ورقة بعد';
  return (
    <li>
      <button type="button" onClick={onOpen} data-testid="tracking-student-row" className="w-full min-h-[72px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <span className="block truncate font-bold text-foreground">{s.student_name}</span>
          {showGroup && <span className="block truncate text-xs leading-5 text-muted-foreground">{s.group_name}</span>}
          <span className="block text-xs leading-5 text-muted-foreground">{line}</span>
          {(draft || late) && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>{draft ? 'تعديل لم يُحفظ' : 'بعد وقت التسليم: تنتظر اعتمادك'}</span>}
        </span>
        <span className={`text-sm font-bold shrink-0 ${sheet && !late ? 'text-brand' : 'text-muted-foreground'}`}>{!sheet ? 'لم تُسجّل' : late ? 'بلا نقاط' : pointsText(sheet.points_earned)}</span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    </li>
  );
};

const List = ({ data, week, onWeek, onOpen }) => {
  const [group, setGroup] = useKept('tracking-group', '');
  const [show, setShow] = useKept('tracking-show', '');
  const [search, setSearch] = useKept('tracking-search', '');
  const sheets = new Map(data?.sheets.map((s) => [s.student_id, s]));
  const groups = [...new Map((data?.students || []).map((s) => [s.group_id, s.group_name]))];
  const chosen = groups.some(([id]) => id === group) ? group : '';
  const all = (data?.students || []).filter((s) => !chosen || s.group_id === chosen).sort((a, b) => a.student_name.localeCompare(b.student_name, 'ar'));
  const done = all.filter((s) => sheets.has(s.student_id));
  const list = all.filter((s) => (!show || (show === 'done') === sheets.has(s.student_id)) && s.student_name.includes(search.trim()));

  return (
    <>
      <WeekBar week={week} onWeek={onWeek} />
      {groups.length > 1 && <Pick value={chosen} onChange={setGroup} label="المجموعة" testId="tracking-group" className="block" options={[['', 'كل مجموعاتي'], ...groups]} />}
      <Tiles value={show} onChange={setShow} label="عرض الطلاب" testId="tracking-show" cols="grid-cols-3"
        tiles={[['', 'الكل', data && all.length], ['done', 'لهم ورقة', data && done.length, 'text-brand'], ['none', 'بلا ورقة', data && all.length - done.length, AMBER]]} />
      {all.length > 8 && <SearchBox value={search} onChange={setSearch} testId="tracking-search" />}
      {!data ? <Loading rows={[72, 72, 72, 72]} testId="tracking-loading" />
        : all.length === 0 ? <Empty icon={FileText}>لا يوجد طلاب في مجموعاتك بعد</Empty>
          : list.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">{search ? `لا يوجد طالب بهذا الاسم${show ? ' في هذه القائمة' : ''}` : show === 'done' ? 'لم تُسجّل أي ورقة لهذا الأسبوع' : 'كل الطلاب لهم ورقة هذا الأسبوع'}</p> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((s) => <StudentRow key={s.student_id} student={s} sheet={sheets.get(s.student_id)} week={week} showGroup={groups.length > 1 && !chosen} onOpen={() => onOpen(s.student_id)} />)}
            </ul>
          )}
    </>
  );
};

// ورق المتابعة في الجوال (المشرف): طلابه في أسبوع واحد، من له ورقة ومن ليس له، والنقر على الطالب يفتح ورقته
const TrackingSheetsPhone = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [openId, , close] = useOpenItem('student');
  const [week, setWeek] = useKept('tracking-week', firstWeek());
  const { data, failed, load } = usePageData(`${user.id}:tracking:${week}`, async () => {
    const [students, sheets] = await Promise.all([get('/tracking-sheets/last-per-student'), get(`/tracking-sheets?week_start=${week}`)]);
    return { students, sheets };
  });
  const student = data?.students.find((s) => s.student_id === openId);
  const inUrl = params.get('week') || '';
  const openWeek = /^\d{4}-\d{2}-\d{2}$/.test(inUrl) ? saturdayOf(inUrl) : week;

  if (openId && !data) return failed ? <LoadFailed /> : <><HeroSkeleton /><Loading rows={[52, 68, 230]} testId="tracking-loading" /></>;
  if (student) {
    return <StudentSheets key={openId} student={student} week={openWeek} onWeek={(w) => setParams({ student: openId, week: w }, { replace: true })}
      onSaved={async () => { await load(); close(); }} />;
  }
  return (
    <div className="space-y-3" data-testid="tracking-sheets-phone">
      {failed && <LoadFailed />}
      {(data || !failed) && <List data={data} week={week} onWeek={setWeek} onOpen={(id) => navigate(`/tracking?student=${id}&week=${week}`)} />}
    </div>
  );
};

export default TrackingSheetsPhone;
