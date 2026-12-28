import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Check, ChevronLeft, Pencil, Plus, Trash2, Trophy, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { cleanCriteria, COMPETITION_TYPES, CRITERIA, targetText, valueText } from '../../lib/competitions';
import { canOpenRoute } from '../../lib/permissions';
import CompetitionForm from './CompetitionForm';
import ConfirmSheet from './ConfirmSheet';
import { FormCard } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, Segments, studentsText } from './ListParts';
import PhoneSheet, { AMBER, MainButton, RED } from './PhoneSheet';
import RowMenu from './RowMenu';
import { ExcelButton, placesOf, RankRow } from './StatsParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const aboutOf = (c) => [
  c.type === 'annual' ? 'المسابقة السنوية' : COMPETITION_TYPES.find(([key]) => key === c.type)?.[1], c.category,
  countAr(Object.keys(cleanCriteria(c.criteria)).length, ['معيار واحد', 'معياران', 'معايير', 'معيارًا']),
].filter(Boolean).join(' · ');
const isRequired = (criteria, key) => !!criteria?.[key]?.required;
const missedOf = (c, criteria) => c.breakdown.filter((b) => !b.met && isRequired(criteria, b.key)).map((b) => CRITERIA.find((x) => x.key === b.key).short);

// لماذا هذه نسبته: كل معيار، والمطلوب فيه، وما عند الطالب
const CandidateSheet = ({ open, candidate, criteria, onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <PhoneSheet open={open} onClose={onClose} title={candidate.name} subtitle={candidate.group_name || 'بلا مجموعة'} testId="candidate-sheet"
      footer={canOpenRoute(user, '/student/id') && <MainButton onClick={() => navigate(`/student/${candidate.student_id}`)} data-testid="candidate-student">فتح ملف الطالب</MainButton>}>
      <div className={`${card} px-4 py-3 flex items-center justify-between gap-3`}>
        <span className={`font-bold ${candidate.eligible ? 'text-brand' : RED}`} data-testid="candidate-state">{candidate.eligible ? 'مؤهل' : 'غير مؤهل'}</span>
        <span className="text-sm text-muted-foreground">نسبة التطابق <b className="text-xl text-foreground" dir="ltr">{candidate.match}%</b></span>
      </div>
      <FormCard>
        {candidate.breakdown.map(({ key, met, weight }) => {
          const { label } = CRITERIA.find((c) => c.key === key);
          const Icon = met ? Check : X;
          return (
            <div key={key} className="px-4 py-3 flex items-start gap-3" data-testid={`why-${key}`} data-met={met}>
              <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${met ? 'bg-emerald-400/10 text-brand' : `bg-red-400/10 ${RED}`}`}><Icon className="w-4 h-4" aria-label={met ? 'محقَّق' : 'غير محقَّق'} /></span>
              <span className="flex-1 min-w-0">
                <span className="flex items-baseline justify-between gap-2"><b className="text-foreground">{label.replace(' %', '')}</b>{isRequired(criteria, key) && <span className="text-xs font-bold text-muted-foreground shrink-0">إلزامي</span>}</span>
                <span className="block text-sm leading-6 text-foreground">{valueText(key, candidate.metrics)}</span>
                <span className="block text-sm leading-6 text-muted-foreground">المطلوب: {targetText(key, criteria[key])}{weight !== 1 && ` · الوزن ${weight}`}</span>
              </span>
            </div>
          );
        })}
      </FormCard>
    </PhoneSheet>
  );
};

// مرشّحو مسابقة: المؤهلون أولًا، ثم الأعلى تطابقًا
const Candidates = ({ competition, onEdit }) => {
  const { user } = useAuth();
  const { id, name, criteria } = competition;
  const [view, setView] = useKept(`candidates-view:${id}`, ''); // فارغ: المؤهلون إن وُجدوا
  const [group, setGroup] = useKept(`candidates-group:${id}`, '');
  const [search, setSearch] = useKept(`candidates-search:${id}`, '');
  const [openId, show, close] = useOpenItem('student', 'competition');
  const { data, failed } = usePageData(`${user.id}:candidates:${id}:${JSON.stringify(criteria)}`, () => axios.get(`${API}/competitions/${id}/candidates`).then((r) => r.data.candidates));
  const opened = data?.find((c) => c.student_id === openId);
  const last = useLast(opened);

  const groups = [...new Map((data || []).filter((c) => c.group_id).map((c) => [c.group_id, c.group_name]))];
  const pool = (data || []).filter((c) => !group || c.group_id === group);
  const eligible = pool.filter((c) => c.eligible);
  const only = view ? view === 'eligible' : eligible.length > 0;
  const shown = only ? eligible : pool;
  const places = placesOf(shown.map((c) => `${c.eligible}:${c.match}`));
  const list = shown.map((c, i) => ({ ...c, place: places[i] })).filter((c) => c.name.includes(search.trim()));
  const required = CRITERIA.filter(({ key }) => criteria?.[key]?.enabled && isRequired(criteria, key));
  const noAge = criteria?.age?.enabled ? pool.filter((c) => c.metrics.age == null).length : 0;

  return (
    <div className="space-y-3" data-testid="candidates">
      <section className={`${card} pr-4 pl-1 py-2 flex items-start gap-1`}>
        <div className="flex-1 min-w-0 py-1">
          <h2 className="text-lg font-bold text-foreground break-words">{name}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{aboutOf(competition)}</p>
          <p className="text-sm leading-6 text-foreground" data-testid="candidates-rules">{required.length ? `المؤهل: ${required.map(({ key, short }) => `${short} ${targetText(key, criteria[key])}`).join('، ')}` : 'لا معيار إلزاميًا، فكل الطلاب مؤهلون'}</p>
        </div>
        <button type="button" onClick={onEdit} aria-label="تعديل المسابقة" data-testid="candidates-edit" className="w-12 h-12 rounded-xl flex items-center justify-center text-muted-foreground active:bg-muted shrink-0"><Pencil className="w-5 h-5" /></button>
      </section>
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[44, 44, 64, 64, 64]} testId="candidates-loading" /> : data.length === 0 ? <Empty icon={Trophy}>لا يوجد طلاب بعد</Empty> : (
        <>
          <Segments items={[['eligible', `المؤهلون (${eligible.length})`], ['all', `كل الطلاب (${pool.length})`]]} value={only ? 'eligible' : 'all'} onChange={setView} label="من يظهر" testId="candidates-view" />
          {groups.length > 1 && <Pick value={group} onChange={setGroup} label="المجموعة" testId="candidates-group" className="block" options={[['', 'كل المجموعات'], ...groups]} />}
          {shown.length > 10 && <SearchBox value={search} onChange={setSearch} testId="candidates-search" />}
          {noAge > 0 && <p className={`px-1 text-sm leading-6 ${AMBER}`} data-testid="candidates-no-age">تاريخ الميلاد غير مسجّل عند {studentsText(noAge)}، فلا يُحسب {noAge === 1 ? 'عمره' : 'عمرهم'} ضمن المطلوب</p>}
          {list.length === 0 ? <Empty icon={Trophy}>{search.trim() ? 'لا أحد بهذا الاسم' : 'لا أحد يحقق المعايير الإلزامية'}</Empty> : (
            <ol className={`${card} divide-y divide-border overflow-hidden`} data-testid="candidates-list">
              {list.map((c) => {
                const missed = missedOf(c, criteria);
                return <RankRow key={c.student_id} testId="candidate-row" onClick={() => show(c.student_id)} place={c.place} name={c.name} notes={[!group && groups.length > 1 && (c.group_name || 'بلا مجموعة'), missed.length > 0 && `ينقصه: ${missed.join('، ')}`]} share={c.match / 100} value={c.match} kind="%" />;
              })}
            </ol>
          )}
          {shown.length > 0 && <ExcelButton path={`/competitions/${id}/export`} params={{ group_id: group || undefined, eligible_only: only }} name={`مرشّحو ${name}`} testId="candidates-excel" />}
        </>
      )}
      {last && <CandidateSheet open={!!opened} candidate={last} criteria={criteria} onClose={close} />}
    </div>
  );
};

// المسابقات في الجوال: الضغط على المسابقة يفتح مرشّحيها، وعلى المرشّح يوضّح سبب نسبته
const CompetitionsPhone = () => {
  const { user } = useAuth();
  const [openId, show] = useOpenItem('competition');
  const [form, setForm] = useState(null); // { competition } أو {} لمسابقة جديدة
  const [removing, setRemoving] = useState(null);
  const [busy, save] = useSave();
  const editing = useLast(form);
  const doomed = useLast(removing);
  const { data, failed, load } = usePageData(`${user.id}:competitions`, () => axios.get(`${API}/competitions`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[48, 72, 72]} testId="competitions-loading" />;

  const opened = data.find((c) => c.id === openId);
  const saved = async (id) => { await load(); setForm(null); if (!editing?.competition) show(id); };
  const remove = () => save(async () => {
    await axios.delete(`${API}/competitions/${removing.id}`);
    toast.success('حُذفت المسابقة');
    setRemoving(null);
    await load();
  }, 'لم تُحذف المسابقة');

  return (
    <div className="space-y-3" data-testid="competitions-phone">
      {failed && !opened && <LoadFailed />}
      {opened ? <Candidates key={opened.id} competition={opened} onEdit={() => setForm({ competition: opened })} /> : (
        <>
          <button type="button" onClick={() => setForm({})} data-testid="competition-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />مسابقة جديدة</button>
          {data.length === 0 ? <Empty icon={Trophy}>لا توجد مسابقات بعد<span className="block mt-1 text-sm">تحدّد معايير المسابقة، فيُرتَّب الطلاب حسب ما يحققونه منها</span></Empty> : (
            <ul className={`${card} divide-y divide-border`}>
              {data.map((c) => (
                <li key={c.id} className="flex items-center" data-testid="competition-row">
                  <button type="button" onClick={() => show(c.id)} data-testid="competition-open" className="flex-1 min-w-0 min-h-[72px] pr-4 py-2.5 flex items-center gap-2 text-right active:bg-muted">
                    <span className="flex-1 min-w-0">
                      <b className="block text-foreground break-words">{c.name}</b>
                      <span className="block text-sm leading-6 text-muted-foreground">{aboutOf(c)}</span>
                    </span>
                    <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
                  </button>
                  <RowMenu label={`خيارات ${c.name}`} testId="competition-menu" danger={['حذف المسابقة', Trash2, () => setRemoving(c)]} actions={[['تعديل المسابقة', Pencil, () => setForm({ competition: c })]]} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <CompetitionForm open={!!form} competition={editing?.competition} onClose={() => setForm(null)} onSaved={saved} />
      <ConfirmSheet open={!!removing} busy={busy} title={`حذف «${doomed?.name || ''}»؟`} action="حذف المسابقة" onConfirm={remove} onClose={() => setRemoving(null)}
        description="تُحذف المسابقة ومعاييرها نهائيًا. بيانات الطلاب لا تتأثر." />
    </div>
  );
};

export default CompetitionsPhone;
