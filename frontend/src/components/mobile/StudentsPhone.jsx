import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AlertTriangle, ArrowLeftRight, Award, Key, MoreVertical, RefreshCw, Send, Trash2, User, UserPlus, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useGroupsData } from '../../hooks/useGroupsData';
import { useKept, useSave } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import ConfirmSheet from './ConfirmSheet';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, SearchBox, secondary, studentsText } from './ListParts';
import MoveStudents from './MoveStudents';
import StudentForm from './StudentForm';
import { isGrouped, isWaiting } from './StudentPicker';
import { BonusSheet, NotifySheet, PasswordSheet, WarnSheet } from './StudentSheets';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// إدارة الطلاب في الجوال: النقر على الطالب يفتح صفحته، وبقية الإجراءات بأسمائها في قائمة
const StudentsPhone = () => {
  const navigate = useNavigate();
  const { data, failed, load } = useGroupsData();
  const [search, setSearch] = useKept('students-search', '');
  const [group, setGroup] = useKept('students-group', ''); // '' الكل، none بلا مجموعة، أو معرّف مجموعة
  const [sheet, setSheet] = useState(''); // add, notify, move, warn, bonus, password, delete
  const [student, setStudent] = useState(null); // يبقى بعد الإغلاق ليظهر اسمه أثناء الحركة
  const [excellence, setExcellence] = useState({ points: 50, period_days: 7 });
  const [busy, save] = useSave();
  useEffect(() => {
    axios.get(`${API}/settings/excellence-points`).then((r) => setExcellence(r.data)).catch(() => {}); // القيم الافتراضية كافية إذا فشل الجلب
  }, []);

  const { groups = [], students = [] } = data || {};
  const known = group === 'none' || groups.some((g) => g.id === group) ? group : ''; // مجموعة حُذفت
  const list = students.filter((s) => (!known || (known === 'none' ? !isGrouped(s, groups) : s.group_id === known))
    && `${s.name} ${s.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  const groupName = (s) => groups.find((g) => g.id === s.group_id)?.name || 'بلا مجموعة';
  const show = (kind) => (s) => { setStudent(s); setSheet(kind); };
  const close = () => setSheet('');
  const remove = () => save(async () => {
    await axios.delete(`${API}/students/${student.id}`);
    toast.success(`حُذف ${student.name}`);
    close();
    await load();
  }, 'لم يُحذف الطالب');

  const actions = [
    ['صفحة الطالب', User, (s) => navigate(`/student/${s.id}`)],
    ['إعادة تقييم', RefreshCw, (s) => navigate(`/initial-assessment?student=${s.id}`)],
    ['نقل إلى مجموعة', ArrowLeftRight, show('move')],
    [`نقاط التميز (${excellence.points})`, Award, show('bonus')],
    ['إصدار إنذار', AlertTriangle, show('warn')],
    ['تغيير كلمة المرور', Key, show('password')],
  ];

  return (
    <div className="space-y-3" data-testid="students-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading testId="students-loading" />) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setSheet('add')} data-testid="phone-add-student" className="btn-brand h-12 rounded-xl font-bold flex items-center justify-center gap-2"><UserPlus className="w-5 h-5" />إضافة طالب</button>
            <button type="button" onClick={() => setSheet('notify')} disabled={students.length === 0} data-testid="phone-bulk-notify" className={secondary}><Send className="w-5 h-5" />إشعار جماعي</button>
          </div>
          <SearchBox value={search} onChange={setSearch} testId="phone-search-student" />
          <div className="flex items-center justify-between gap-3">
            <Pick value={known} onChange={setGroup} label="المجموعة" testId="phone-group-filter" className="flex-1 max-w-[65%]" options={[['', 'كل المجموعات'], ['none', 'بلا مجموعة'], ...groups.map((g) => [g.id, g.name])]} />
            <span className="text-sm text-muted-foreground shrink-0" data-testid="students-count">{list.length ? studentsText(list.length) : ''}</span>
          </div>

          {list.length === 0 ? <Empty icon={Users}>{search ? 'لا يوجد طالب بهذا الاسم' : 'لا يوجد طلاب'}</Empty> : (
            <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
              {list.map((s) => (
                <li key={s.id} className="flex items-center" data-testid="student-row">
                  <button type="button" onClick={() => navigate(`/student/${s.id}`)} data-testid="student-open" className="flex-1 min-w-0 min-h-[68px] pr-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                    <img src={avatarSrc(s.profile_image, 'student')} onError={onAvatarError('student')} alt="" className="w-11 h-11 rounded-full object-cover bg-muted shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-foreground truncate">{s.name}</span>
                      <span className="block text-xs text-muted-foreground truncate">{groupName(s)}{isWaiting(s) && ' · حسابه غير مفعّل بعد'}</span>
                    </span>
                  </button>
                  <DropdownMenu dir="rtl">
                    <DropdownMenuTrigger className="w-12 h-16 flex items-center justify-center text-muted-foreground active:bg-muted shrink-0" aria-label={`خيارات ${s.name}`} data-testid="student-menu">
                      <MoreVertical className="w-5 h-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[210px] [&>[role=menuitem]]:h-12 [&>[role=menuitem]]:gap-3 [&>[role=menuitem]]:text-base">
                      {actions.map(([label, Icon, run]) => (
                        <DropdownMenuItem key={label} onSelect={() => run(s)}><Icon className="w-5 h-5" />{label}</DropdownMenuItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => show('delete')(s)} className="text-red-700 dark:text-red-300/90"><Trash2 className="w-5 h-5" />حذف الطالب</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <StudentForm open={sheet === 'add'} groups={groups} startGroup={known === 'none' ? '' : known} onClose={close} onSaved={async () => { await load(); close(); }} />
      <NotifySheet open={sheet === 'notify'} students={students} groups={groups} startFrom={known} onClose={close} />
      <MoveStudents canMove open={sheet === 'move'} only={student} groups={groups} students={students} onClose={close} onDone={async (ok) => { await load(); if (ok) close(); }} />
      <WarnSheet open={sheet === 'warn'} student={student} onClose={close} />
      <BonusSheet open={sheet === 'bonus'} student={student} excellence={excellence} onClose={close} />
      <PasswordSheet open={sheet === 'password'} student={student} onClose={close} />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف ${student?.name || ''}؟`} action="حذف الطالب" onConfirm={remove} onClose={close}
        description="يُحذف حسابه وكل سجلاته نهائيًا: الحضور والتسميع وورق المتابعة والنقاط. لا يمكن استرجاعها." />
    </div>
  );
};

export default StudentsPhone;
