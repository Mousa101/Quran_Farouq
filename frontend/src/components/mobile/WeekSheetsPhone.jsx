import axios from 'axios';
import { FileText, UsersRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { normAr } from '../../lib/arabicText';
import { canOpenRoute } from '../../lib/permissions';
import { PRAYERS_MAX, SITTING_DAYS_MAX } from '../../lib/trackingWeek';
import { card, LoadFailed, StatTiles } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, Segments, studentsText, Tiles } from './ListParts';
import { AMBER } from './PhoneSheet';
import { RankRow, together } from './StatsParts';
import WeekBar, { firstWeek } from './WeekBar';

// on: للمدير المساعد بلا صلاحية الإحصائيات لا يُطلب شيء
export const useWeekSheets = (week, on = true) => {
  const { user } = useAuth();
  return usePageData(`${user.id}:week-sheets:${on && week}`, async () => (
    on ? (await axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/admin/tracking-weekly`, { params: { week_start: week } })).data : null));
};

export const sheetsText = (s) => (!s.students_count ? 'لا طلاب' : !s.submitted_count ? 'لم تُسلَّم أي ورقة' : s.submitted_count === s.students_count ? 'سلّم كل الطلاب' : `سلّم ${s.submitted_count} من ${studentsText(s.students_count)}`);
const line = (...parts) => parts.filter(Boolean).map(together).join(' · ');

const Groups = ({ rows, onPick }) => {
  const list = rows.filter((g) => g.students_count).map((g) => ({ ...g, share: g.submitted_count / g.students_count }))
    .sort((a, b) => b.share - a.share || b.avg_points - a.avg_points || a.group_name.localeCompare(b.group_name, 'ar'));
  if (list.length === 0) return <Empty icon={UsersRound}>لا مجموعات فيها طلاب</Empty>;
  return (
    <ol className={`${card} divide-y divide-border overflow-hidden`} data-testid="sheets-groups">
      {list.map((g) => (
        <RankRow key={g.group_id} testId="sheets-group" onClick={() => onPick(g.group_id)} name={g.group_name} value={Math.round(g.share * 100)} kind="%" share={g.share}
          notes={[line(sheetsText(g), g.submitted_count > 0 && `متوسط النقاط ${g.avg_points}`), g.submitted_count > 0 && line(`الصلوات ${g.prayers_total}`, `أيام الجلوس ${g.sitting_total}`, `النقاط ${g.points_total} من ${g.max_total}`)]} />
      ))}
    </ol>
  );
};

const Students = ({ rows, showGroup }) => {
  const { user } = useAuth();
  const [show, setShow] = useKept('sheets-show', 'missing');
  const [search, setSearch] = useKept('sheets-search', '');
  const sent = rows.filter((r) => r.submitted).length;
  const q = normAr(search);
  const list = rows.filter((r) => (show === '' || r.submitted === (show === 'sent')) && normAr(r.student_name).includes(q));
  const opens = canOpenRoute(user, '/student/id');
  if (rows.length === 0) return <Empty icon={FileText}>لا طلاب</Empty>;
  return (
    <div className="space-y-3">
      <Tiles cols="grid-cols-3" value={show} onChange={setShow} label="من سلّم ومن لم يسلّم" testId="sheets-show"
        tiles={[['missing', 'لم يسلّموا', rows.length - sent, AMBER], ['sent', 'سلّموا', sent, 'text-brand'], ['', 'الكل', rows.length]]} />
      {rows.length > 10 && <SearchBox value={search} onChange={setSearch} testId="sheets-search" />}
      {list.length === 0 ? <Empty icon={FileText}>{q ? 'لا أحد بهذا الاسم' : show === 'missing' ? 'سلّم كل الطلاب' : 'لم يسلّم أحد بعد'}</Empty> : (
        <ol className={`${card} divide-y divide-border overflow-hidden`} data-testid="sheets-students">
          {list.map((r) => (
            <RankRow key={r.student_id} testId="sheets-student" to={opens ? `/student/${r.student_id}` : undefined} name={r.student_name}
              notes={[showGroup && r.group_name, r.submitted && line(`الصلوات ${r.prayers} من ${PRAYERS_MAX}`, `الجلوس ${r.sitting} من ${SITTING_DAYS_MAX}`, r.custom > 0 && `البنود ${r.custom}`)]}
              {...(r.submitted ? { value: `${r.points}/${r.max_points}`, kind: null, share: Math.min(1, r.points / (r.max_points || 1)) } : { value: show === '' && 'لم يسلّم', kind: 'text' })} />
          ))}
        </ol>
      )}
    </div>
  );
};

// أوراق المتابعة في المركز كله أسبوعًا بأسبوع: من سلّم، وبكم نقطة. الورقة نفسها في صفحة الطالب
const WeekSheetsPhone = () => {
  const [week, setWeek] = useKept('sheets-week', firstWeek());
  const [view, setView] = useKept('sheets-view', 'groups');
  const [group, setGroup] = useKept('sheets-group', '');
  const { data, failed } = useWeekSheets(week);
  const s = data?.summary;
  const picked = data?.groups.some((g) => g.group_id === group) ? group : '';
  return (
    <div className="space-y-3" data-testid="sheets-phone">
      <WeekBar week={week} onWeek={setWeek} />
      {failed && <LoadFailed />}
      {!data ? !failed && <Loading rows={[64, 44, 84, 84, 84]} testId="sheets-loading" /> : (
        <>
          <StatTiles items={[{ label: 'سلّموا', value: `${s.submitted_count}/${s.students_count}` }, { label: 'صلوات', value: s.prayers_total }, { label: 'أيام جلوس', value: s.sitting_total }]} />
          <Segments items={[['groups', 'المجموعات'], ['students', 'الطلاب']]} value={view} onChange={setView} label="عرض الأوراق حسب" testId="sheets-view" />
          {view === 'groups' ? <Groups rows={data.groups} onPick={(id) => { setGroup(id); setView('students'); window.scrollTo(0, 0); }} /> : (
            <>
              {data.groups.length > 1 && <Pick value={picked} onChange={setGroup} label="المجموعة" testId="sheets-pick" className="block" options={[['', 'كل المجموعات'], ...data.groups.map((g) => [g.group_id, g.group_name])]} />}
              <Students rows={data.students.filter((r) => !picked || r.group_id === picked)} showGroup={!picked} />
            </>
          )}
        </>
      )}
    </div>
  );
};

export default WeekSheetsPhone;
