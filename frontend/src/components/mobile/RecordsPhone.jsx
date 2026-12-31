import { useState } from 'react';
import axios from 'axios';
import { CalendarPlus, CheckCircle, Download, FolderOpen, Percent, Plus, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, usePageData, useSave } from '../../hooks/usePhonePage';
import { normAr } from '../../lib/arabicText';
import { downloadExcel } from '../../lib/downloadExcel';
import { fromAnnual, RECORD_FILES } from '../../lib/supervision';
import { formatDate } from '../../lib/utils';
import { SOURCE_LABELS } from '../ParticipantOrigin';
import ConfirmSheet from './ConfirmSheet';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, Segments, Tiles } from './ListParts';
import { RED } from './PhoneSheet';
import { juzRanges } from './PlanParts';
import { ImportSheet, RecordForm, RecordSheet, Result, YearForm } from './RecordSheets';
import RowMenu from './RowMenu';
import { LogList } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path, params) => axios.get(`${API}${path}`, { params }).then((r) => r.data);

const fetchFile = async (kind, year) => {
  if (kind !== 'annual') {
    const [rows, groups, more] = await Promise.all([get('/supervision/records', { kind }), get('/groups'),
      kind === 'young_hafiz' ? get('/supervision/young-hafiz/eligible') : kind === 'mufassal' ? get('/supervision/mufassal/from-assessments') : null]);
    return { rows, groups, more };
  }
  const [years, groups] = await Promise.all([get('/annual-competition/years'), get('/groups')]);
  const current = years.find((y) => y.year === Number(year)) || years[0];
  const list = current ? (await get('/annual-competition', { year: current.year })).rows.map(fromAnnual) : [];
  return { rows: list, groups, years, current };
};

const RecordRow = ({ kind, record: r, onOpen }) => {
  const passed = RECORD_FILES[kind].results.length > 0 ? r.overall_passed : null;
  const from = r.source === 'community' ? SOURCE_LABELS.community : r.group_name;
  return (
    <li>
      <button type="button" onClick={onOpen} data-testid="record-row" className="w-full min-h-[68px] px-4 py-2.5 flex items-center gap-3 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <b className="block text-foreground break-words">{r.full_name}</b>
          <span className="block text-sm text-muted-foreground">{[r.level, r.obtained_date && formatDate(r.obtained_date)].filter(Boolean).join(' · ')}</span>
          {from && <span className="block text-xs leading-5 text-muted-foreground">{from}</span>}
        </span>
        <span className="shrink-0 text-center min-w-[44px]">
          {r.score != null && <span className="block text-lg font-bold leading-6 text-foreground">{r.score}</span>}
          {passed != null && <span className="block text-sm font-bold"><Result passed={passed} /></span>}
        </span>
      </button>
    </li>
  );
};

// طلاب من المركز يمكن إضافتهم: المؤهلون للحافظ الصغير، أو من سُجّل في تقييمهم اختبار المفصّل الإداري
const Candidates = ({ rows, about, note, empty, busy, onAdd, children }) => (
  <div className="space-y-3">
    <p className="px-1 text-sm leading-6 text-muted-foreground">{note}</p>
    {children}
    {rows.length === 0 ? <p className={`${card} px-4 py-6 text-center text-muted-foreground`}>{empty}</p> : (
      <ul className={`${card} divide-y divide-border`} data-testid="candidates">
        {rows.map((s) => (
          <li key={s.student_id} className="min-h-[68px] px-4 py-2.5 flex items-center gap-3" data-testid="candidate">
            <span className="flex-1 min-w-0">
              <b className="block text-foreground break-words">{s.name}</b>
              {about(s).filter(Boolean).map((t) => <span key={t} className="block text-sm leading-6 text-muted-foreground">{t}</span>)}
            </span>
            {s.recorded ? <span className="shrink-0 flex items-center gap-1 text-sm text-muted-foreground"><CheckCircle className="w-4 h-4 text-brand" />في السجل</span>
              : <button type="button" disabled={busy} onClick={() => onAdd(s)} data-testid="candidate-add" className={`${secondary} h-11 px-4 shrink-0`}>إضافة</button>}
          </li>
        ))}
      </ul>
    )}
  </div>
);

// ملف من ملفات الإشراف الفني: من سُجّلوا فيه، والنقر على الاسم يفتح سجله. kind: مفتاح في RECORD_FILES
const RecordsPhone = ({ kind }) => {
  const { user } = useAuth();
  const file = RECORD_FILES[kind];
  const annual = kind === 'annual';
  const [year, setYear] = useKept('records-year', '');
  const [tab, setTab] = useKept(`records-tab:${kind}`, 'records');
  const [level, setLevel] = useKept(`records-level:${kind}`, '');
  const [status, setStatus] = useKept('records-status', '');
  const [search, setSearch] = useKept(`records-search:${kind}`, '');
  const [sheet, setSheet] = useState(null); // view | form | delete | import | year | mark
  const [record, setRecord] = useState(null);
  const shownRecord = useLast(record);
  const [start, setStart] = useState(null);
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:records:${kind}:${annual ? year : ''}`, () => fetchFile(kind, year));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[48, 44, 48, 72, 72, 72]} testId="records-loading" />;

  const { rows, groups, more, years, current } = data;
  const hide = () => setSheet(null);
  const view = (r) => { setRecord(r); setSheet('view'); };
  const add = (from = null) => { setRecord(null); setStart(from || { level }); setSheet('form'); };
  const levels = file.levels && [...new Set([...file.levels, ...rows.map((r) => r.level).filter(Boolean)])];
  const countIn = (l) => rows.filter((r) => !l || r.level === l).length;
  const states = { '': () => true, passed: (r) => r.overall_passed === true, failed: (r) => r.overall_passed === false, pending: (r) => r.overall_passed == null };
  const needle = normAr(search);
  const shown = rows.filter((r) => (!level || r.level === level) && (!annual || states[status](r)) && (!needle || normAr(r.full_name).includes(needle) || (!annual && normAr(r.place).includes(needle))));
  const tile = (key, label, tone) => [key, label, rows.filter(states[key]).length, tone];
  const candidates = more?.rows.filter((r) => !r.recorded).length;

  // ما أُضيف أو عُدّل يظهر في القائمة وإن كانت مصفّاة على غيره
  const saved = async (form) => {
    if (level && form.level !== level) setLevel('');
    setStatus('');
    setSearch('');
    await load();
    setTab('records');
    hide();
  };
  const remove = () => save(async () => {
    await axios.delete(`${API}${annual ? '/annual-competition' : '/supervision/records'}/${record.id}`);
    toast.success('حُذف السجل');
    await load();
    hide();
  }, 'لم يُحذف السجل');
  const addAssessed = (ids) => save(async () => {
    const { data: done } = await axios.post(`${API}/supervision/mufassal/from-assessments`, { student_ids: ids });
    toast.success(done.message);
    await load();
  }, 'لم تتم الإضافة');
  const exportYear = () => save(() => downloadExcel('/annual-competition/export', { year: current.year, status: status || undefined }, `المسابقة السنوية ${current.year}`), 'لم يُنزَّل الكشف');

  const importAction = ['استيراد من Excel', Upload, () => setSheet('import')];
  const actions = !annual ? [importAction] : [importAction, ['تنزيل الكشف Excel', Download, exportYear], ['علامة النجاح', Percent, () => setSheet('mark')], ['سنة جديدة', CalendarPlus, () => setSheet('year')]];

  return (
    <div className="space-y-3" data-testid="records-phone">
      {failed && <LoadFailed />}
      {more && <Segments items={[['records', `السجل (${rows.length})`], ['add', `${kind === 'mufassal' ? 'من التقييم' : 'المؤهَّلون'} (${candidates})`]]} value={tab} onChange={setTab} label="السجل أو طلاب للإضافة" testId="records-tab" />}

      {annual && !current && (
        <>
          <button type="button" onClick={() => setSheet('year')} data-testid="year-new" className={`${secondary} w-full`}><Plus className="w-5 h-5 text-brand" />سنة جديدة</button>
          <Empty icon={FolderOpen}>لا سنوات بعد. أضف سنة، ثم المشاركين فيها</Empty>
        </>
      )}

      {tab === 'add' && kind === 'young_hafiz' && (
        <Candidates rows={more.rows} onAdd={(s) => add({ full_name: s.name, student_id: s.student_id, school_grade: s.school_grade, birth_date: s.birth_date, phone: s.phone, juz_count: s.memorized_juz })}
          note={`طلاب المركز في ${more.max_grade} فما دون، ويحفظون ${more.min_juz} أجزاء على الأقل.`} empty="لا طالب يحقق الشرط الآن"
          about={(s) => [[s.group_name, s.school_grade].filter(Boolean).join(' · '), `يحفظ ${s.memorized_juz} جزءًا`]} />
      )}
      {tab === 'add' && kind === 'mufassal' && (
        <Candidates rows={more.rows} busy={busy} onAdd={(s) => addAssessed([s.student_id])}
          note="طلاب سُجّل في تقييمهم أجزاء «مختبَرة إداريًا». عددها هو مستوى الاختبار." empty="لا طالب سُجّل له اختبار إداري في التقييم"
          about={(s) => [[s.group_name, s.level].filter(Boolean).join(' · '), `الأجزاء: ${juzRanges(s.juz)}`, s.assessment_date && `التقييم ${formatDate(s.assessment_date)}`]}>
          {candidates > 1 && <button type="button" disabled={busy} onClick={() => addAssessed([])} data-testid="candidates-all" className={`${secondary} w-full`}><Plus className="w-5 h-5 text-brand" />إضافة الكل ({candidates})</button>}
        </Candidates>
      )}

      {(!more || tab === 'records') && (!annual || current) && (
        <>
          {annual && years.length > 1 && <Pick value={String(current.year)} onChange={(y) => { setYear(y); setStatus(''); setSearch(''); }} label="السنة" testId="records-year" className="block" options={years.map((y) => [String(y.year), `سنة ${y.year}`])} />}
          {annual && years.length === 1 && <h2 className="px-1 text-lg font-bold text-foreground">سنة {current.year}</h2>}
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => add()} data-testid="record-new" className={`${secondary} flex-1`}><Plus className="w-5 h-5 text-brand" />سجل جديد</button>
            <span className="-my-2 -me-2 shrink-0"><RowMenu label="خيارات الملف" testId="records-menu" actions={actions} /></span>
          </div>
          {annual && rows.length > 0 && <Tiles tiles={[tile('', 'الكل'), tile('passed', 'ناجح', 'text-brand'), tile('failed', 'راسب', RED), tile('pending', 'بلا نتيجة')]} value={status} onChange={setStatus} label="النتيجة" testId="records-status" />}
          {levels && rows.length > 0 && <Pick value={level} onChange={setLevel} label="المستوى" testId="records-level" className="block" options={[['', `كل المستويات (${rows.length})`], ...levels.map((l) => [l, `${l} (${countIn(l)})`])]} />}
          {(rows.length > 5 || search) && <SearchBox value={search} onChange={setSearch} placeholder={annual ? 'ابحث بالاسم' : 'ابحث بالاسم أو المكان'} testId="records-search" />}
          {shown.length === 0 ? <Empty icon={FolderOpen}>{needle ? 'لا يوجد سجل بهذا الاسم' : rows.length === 0 ? 'لا سجلات بعد. أضف سجلًا، أو استورد ملف Excel من القائمة' : 'لا سجلات هنا'}</Empty>
            : <LogList items={shown} first={30} testId="records-list" moreText="عرض الكل" lessText="أول 30 فقط" render={(r) => <RecordRow key={r.id} kind={kind} record={r} onOpen={() => view(r)} />} />}
        </>
      )}

      <RecordSheet kind={kind} record={shownRecord} open={sheet === 'view'} onClose={hide} onEdit={() => setSheet('form')} onDelete={() => setSheet('delete')} />
      <RecordForm kind={kind} open={sheet === 'form'} record={record} start={start} rows={rows} levels={levels} groups={groups} year={current?.year} passMark={current?.pass_mark} onClose={hide} onSaved={saved} />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف سجل «${shownRecord?.full_name}»؟`} action="حذف" onConfirm={remove} onClose={hide}
        description={`من «${file.title}${annual && current ? ` ${current.year}` : ''}» فقط${shownRecord?.linked ? '، ويبقى حساب الطالب كما هو' : ''}. لا يمكن التراجع عن الحذف.`} />
      <ImportSheet kind={kind} open={sheet === 'import'} level={kind === 'tajweed' ? level : ''} levels={kind === 'tajweed' && levels} year={current?.year} countIn={countIn} onClose={hide} onDone={async () => { await load(); hide(); }} />
      {annual && <YearForm open={sheet === 'year' || sheet === 'mark'} item={sheet === 'mark' ? current : null} years={years} onClose={hide} onSaved={async (y) => { if (y === current?.year) await load(); setYear(String(y)); setStatus(''); setSearch(''); hide(); }} />}
    </div>
  );
};

export default RecordsPhone;
