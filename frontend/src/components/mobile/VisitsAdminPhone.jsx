import { useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Eye, EyeOff, FileText, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { formatDate } from '../../lib/utils';
import { followUpDue, visitBody, visitForm } from '../../lib/visits';
import ConfirmSheet from './ConfirmSheet';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, secondary, Segments, Tiles } from './ListParts';
import { AMBER, MainButton } from './PhoneSheet';
import RowMenu from './RowMenu';
import { RankRow } from './StatsParts';
import VisitForm from './VisitForm';
import VisitReport from './VisitReport';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);
const VISITS = ['زيارة واحدة', 'زيارتان', 'زيارات', 'زيارة'];
const FILTERS = {
  '': () => true,
  draft: (v) => v.status !== 'final',
  waiting: (v) => v.status === 'final' && !v.acknowledged_at,
  due: followUpDue,
};
const NONE = { '': 'لا توجد زيارات بعد', draft: 'لا توجد مسودات', waiting: 'اطّلع المعلمون على كل التقارير', due: 'لا زيارات حان موعد متابعتها' };

const stateText = (v) => {
  if (v.status !== 'final') return 'مسودة لم تُرسل';
  if (!v.acknowledged_at) return 'لم يطّلع المعلم بعد';
  return v.teacher_comment ? 'اطّلع المعلم وعلّق' : 'اطّلع المعلم';
};
const followText = (v) => {
  if (!v.follow_up_date) return null;
  if (v.follow_up_done) return 'تمت المتابعة';
  return `${followUpDue(v) ? 'حان موعد متابعتها' : 'المتابعة'} ${formatDate(v.follow_up_date)}`;
};

const VisitRow = ({ visit: v, onOpen, actions, onRemove }) => {
  const follow = followText(v);
  return (
    <li className="flex items-center" data-testid="visit-row">
      <button type="button" onClick={onOpen} data-testid="visit-open" className="flex-1 min-w-0 min-h-[72px] pr-4 py-2.5 flex items-center gap-2 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <b className="block truncate text-foreground">{v.sheikh_name || 'معلم محذوف'}</b>
          <span className="block truncate text-sm text-muted-foreground">{[formatDate(v.date), v.group_name].filter(Boolean).join(' · ')}</span>
          <span className={`block text-xs leading-5 ${v.status === 'final' ? 'text-muted-foreground' : `font-bold ${AMBER}`}`}>{stateText(v)}</span>
          {follow && <span className={`block text-xs leading-5 ${followUpDue(v) ? `font-bold ${AMBER}` : 'text-muted-foreground'}`}>{follow}</span>}
        </span>
        {v.score && (
          <span className="shrink-0 text-center max-w-[72px]">
            <span className="block text-lg font-bold leading-6 text-foreground">{v.score.percent}%</span>
            <span className="block text-xs text-muted-foreground">{v.score.grade}</span>
          </span>
        )}
      </button>
      <RowMenu label={`خيارات زيارة ${v.sheikh_name || ''}`} testId="visit-menu" actions={actions} danger={['حذف الزيارة', Trash2, onRemove]} />
    </li>
  );
};

// زيارات الدروس في الجوال (الإدارة): الضغط على زيارة يفتح تقريرها، وعلى مسودة يكملها. متوسط كل معلم في تبويبه وحده
const VisitsAdminPhone = () => {
  const { user } = useAuth();
  const [openId, open] = useOpenItem('visit');
  const [view, setView] = useKept('visits-view', 'visits');
  const [filter, setFilter] = useKept('visits-filter', '');
  const [sheikh, setSheikh] = useKept('visits-sheikh', '');
  const [form, setForm] = useState(null); // { visit } أو {} لزيارة جديدة
  const [asking, setAsking] = useState(null); // { visit, remove } أو { visit } لإرجاعها مسودة
  const [busy, save] = useSave();
  const editing = useLast(form);
  const asked = useLast(asking);
  const { data, failed, load } = usePageData(`${user.id}:visits`, async () => {
    const [list, criteria, sheikhs, groups] = await Promise.all([get('/lesson-observations'), get('/lesson-observations/criteria'), get('/admin/sheikhs'), get('/groups')]);
    return { visits: list.observations, teachers: list.teachers, criteria, sheikhs, groups };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[48, 44, 56, 84, 84, 84]} testId="visits-loading" />;

  const { visits, teachers, criteria, sheikhs, groups } = data;
  const opened = visits.find((v) => v.id === openId);
  const mine = visits.filter((v) => !sheikh || v.sheikh_id === sheikh);
  const shown = mine.filter(FILTERS[filter]);
  const count = (key) => mine.filter(FILTERS[key]).length;
  const people = [...new Map([...sheikhs.map((s) => [s.id, s.name]), ...visits.filter((v) => v.sheikh_name).map((v) => [v.sheikh_id, v.sheikh_name])])];

  const followed = (v) => save(async () => {
    await axios.patch(`${API}/lesson-observations/${v.id}/follow-up`);
    toast.success('تمت المتابعة');
    await load();
  }, 'لم تُحفظ المتابعة');
  const confirm = () => save(async () => {
    const { visit, remove } = asking;
    if (remove) await axios.delete(`${API}/lesson-observations/${visit.id}`);
    else await axios.put(`${API}/lesson-observations/${visit.id}`, visitBody(visitForm(visit), 'draft'));
    toast.success(remove ? 'حُذفت الزيارة' : 'رجعت الزيارة مسودة');
    setAsking(null);
    await load();
  }, 'لم يتم ذلك');
  const actionsOf = (v) => (v.status !== 'final' ? [['عرض التقرير', FileText, () => open(v.id)]] : [
    ['تعديل الزيارة', Pencil, () => setForm({ visit: v })],
    ...(followUpDue(v) ? [['تمت المتابعة', CheckCircle2, () => followed(v)]] : []),
    ['إرجاعها مسودة', EyeOff, () => setAsking({ visit: v })],
  ]);

  return (
    <div className="space-y-3" data-testid="visits-admin-phone">
      {failed && <LoadFailed />}
      {opened ? (
        <VisitReport key={opened.id} forAdmin visit={opened} criteria={criteria}>
          {followUpDue(opened) && <div className="flex"><MainButton onClick={() => followed(opened)} busy={busy} data-testid="visit-followed"><CheckCircle2 className="w-5 h-5" />تمت المتابعة</MainButton></div>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setForm({ visit: opened })} data-testid="visit-edit" className={secondary}><Pencil className="w-5 h-5" />{opened.status === 'final' ? 'تعديل' : 'إكمالها'}</button>
            <button type="button" onClick={() => window.print()} data-testid="visit-print" className={secondary}><Printer className="w-5 h-5" />طباعة</button>
          </div>
        </VisitReport>
      ) : (
        <>
          <button type="button" onClick={() => setForm({})} data-testid="visit-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />زيارة جديدة</button>
          <Segments items={[['visits', 'الزيارات'], ['teachers', 'متوسط المعلمين']]} value={view} onChange={setView} label="العرض" testId="visits-view" />
          {view === 'teachers' ? (teachers.length === 0 ? <Empty icon={Eye}>يظهر متوسط المعلم بعد اعتماد أول زيارة له</Empty> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`} data-testid="visits-teachers">
              {teachers.map((t) => (
                <RankRow key={t.sheikh_id} testId="visits-teacher" onClick={() => { setSheikh(t.sheikh_id); setFilter(''); setView('visits'); }} name={t.sheikh_name || 'معلم محذوف'}
                  notes={[`${countAr(t.visits, VISITS)} · آخرها ${formatDate(t.last_date)} (${t.last_percent}%)`]} value={t.average} kind="%" />
              ))}
            </ul>
          )) : (
            <>
              {people.length > 1 && <Pick value={sheikh} onChange={setSheikh} label="المعلم" testId="visits-sheikh" className="block" options={[['', 'كل المعلمين'], ...people]} />}
              <Tiles tiles={[['', 'الكل', count('')], ['draft', 'مسودات', count('draft'), AMBER], ['waiting', 'لم يطّلع', count('waiting')], ['due', 'للمتابعة', count('due'), AMBER]]} value={filter} onChange={setFilter} label="تصفية الزيارات" testId="visits-filter" />
              {shown.length === 0 ? <Empty icon={Eye}>{NONE[filter]}</Empty> : (
                <ul className={`${card} divide-y divide-border`}>
                  {shown.map((v) => <VisitRow key={v.id} visit={v} onOpen={() => (v.status === 'final' ? open(v.id) : setForm({ visit: v }))} actions={actionsOf(v)} onRemove={() => setAsking({ visit: v, remove: true })} />)}
                </ul>
              )}
            </>
          )}
        </>
      )}
      <VisitForm open={!!form} visit={editing?.visit} criteria={criteria} sheikhs={sheikhs} groups={groups} onClose={() => setForm(null)} onSaved={async () => { await load(); setForm(null); }} />
      <ConfirmSheet open={!!asking} busy={busy} calm={!asked?.remove} onConfirm={confirm} onClose={() => setAsking(null)}
        title={asked?.remove ? `حذف زيارة ${asked.visit.sheikh_name || ''}؟` : 'إرجاع الزيارة مسودة؟'} action={asked?.remove ? 'حذف الزيارة' : 'إرجاعها مسودة'}
        description={asked?.remove ? `زيارة ${formatDate(asked.visit.date)}. تُحذف نهائيًا${asked.visit.status === 'final' ? '، ولا يبقى تقريرها عند المعلم' : ''}.` : 'يختفي التقرير من عند المعلم حتى تعتمده من جديد، وعندها يصله إشعار.'} />
    </div>
  );
};

export default VisitsAdminPhone;
