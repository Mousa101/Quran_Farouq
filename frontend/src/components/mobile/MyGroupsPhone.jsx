import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BookOpen, ChevronLeft, UserCheck, UsersRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { hiddenPathsFor } from '../../lib/navItems';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, NotAssessed, Pick, SearchBox, secondary, studentsText } from './ListParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data || []);

// مجموعاتي في الجوال (المشرف): طلاب المجموعة، ومنها مباشرة إلى حضورها وتسميعها
const MyGroupsPhone = () => {
  const { user, uiSettings } = useAuth();
  const navigate = useNavigate();
  const [picked, setGroup] = useKept('my-group', '');
  const [search, setSearch] = useKept('my-group-search', '');
  const { data: groups, failed } = usePageData(`${user.id}:my-groups`, async () => {
    const all = await get('/groups');
    return Promise.all(all.map(async (g) => ({ ...g, students: (await get(`/groups/${g.id}/students`)).sort((a, b) => a.name.localeCompare(b.name, 'ar')) })));
  });
  const group = groups?.find((g) => g.id === picked) || groups?.[0];
  const list = (group?.students || []).filter((s) => s.name.includes(search.trim()));
  const hidden = hiddenPathsFor(user.role, uiSettings);
  const links = [['/attendance', 'الحضور', UserCheck], ['/recitations', 'التسميع', BookOpen]].filter(([to]) => !hidden.includes(to));

  return (
    <div className="space-y-3" data-testid="my-groups-phone">
      {failed && <LoadFailed />}
      {!groups ? (!failed && <Loading testId="my-groups-loading" />) : !group ? <Empty icon={UsersRound}>لم تُسند إليك مجموعة بعد. تواصل مع الإدارة.</Empty> : (
        <>
          {groups.length > 1 && <Pick value={group.id} onChange={setGroup} label="المجموعة" testId="my-group" className="block" options={groups.map((g) => [g.id, `${g.name} (${g.students.length})`])} />}
          <div className="px-1">
            {groups.length === 1 && <h2 className="font-bold text-foreground">{group.name}</h2>}
            {group.description && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{group.description}</p>}
            <p className="text-sm text-muted-foreground" data-testid="my-group-count">{studentsText(group.students.length)}</p>
          </div>
          {group.students.length > 0 && links.length > 0 && (
            <div className={`grid gap-2 ${links.length > 1 ? 'grid-cols-2' : ''}`}>
              {links.map(([to, label, Icon]) => <Link key={to} to={`${to}?group=${group.id}`} data-testid={`my-group-${to.slice(1)}`} className={secondary}><Icon className="w-5 h-5 text-brand" />{label}</Link>)}
            </div>
          )}
          {group.students.length > 8 && <SearchBox value={search} onChange={setSearch} testId="my-group-search" />}
          {list.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">{group.students.length ? 'لا يوجد طالب بهذا الاسم' : 'لا يوجد طلاب في هذه المجموعة'}</p> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => navigate(`/student/${s.id}`)} data-testid="my-student" className="w-full min-h-[64px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                    <img src={avatarSrc(s.profile_image, 'student')} onError={onAvatarError('student')} alt="" className="w-11 h-11 rounded-full object-cover bg-muted shrink-0" />
                    <span className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 font-bold text-foreground leading-5">{s.name}<NotAssessed student={s} /></span>
                    <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
};

export default MyGroupsPhone;
