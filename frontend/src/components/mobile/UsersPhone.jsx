import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Key, Shield, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, SearchBox, Tiles } from './ListParts';
import { AMBER } from './PhoneSheet';
import { PasswordSheet } from './StudentSheets';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const ROLES = { student: 'طالب', sheikh: 'مشرف', admin: 'مدير' };
const TILES = [['', 'الكل'], ['student', 'الطلاب'], ['sheikh', 'المشرفون'], ['admin', 'المدراء']];

// كما يفحصه الخادم عند الدخول: المشرف والمدير بلا رمز تفعيل حسابهما معتمد
const isWaiting = (u) => u.is_activated === false && (u.role === 'student' || !!u.activation_code);
const statusOf = (u) => (isWaiting(u) ? 'غير مفعّل بعد' : u.is_assistant && u.is_active === false ? 'موقوف' : '');
const roleOf = (u, me) => (u.id === me ? 'حسابك' : u.is_assistant ? 'مدير مساعد' : ROLES[u.role]);

// بيانات كل شخص في صفحته وحدها: الطالب في ملفه، والمشرف في إدارة المشرفين، والمساعد في حسابات المساعدين
const pageOf = (u) => {
  if (u.role === 'student') return `/student/${u.id}`;
  if (u.role === 'sheikh') return `/sheikh-management?sheikh=${u.id}`;
  if (u.is_assistant) return `/admin-accounts?assistant=${u.id}`;
  return isWaiting(u) ? '/pending-students' : '';
};

const UserRow = ({ person, me, onPassword }) => {
  const to = pageOf(person);
  const status = statusOf(person);
  const Row = to ? Link : 'div';
  return (
    <li className="flex items-center" data-testid="user-row">
      <Row {...(to && { to })} data-testid="user-open" className={`flex-1 min-w-0 min-h-[72px] pr-3 py-2 flex items-center gap-3 ${to ? 'active:bg-muted' : ''}`}>
        {person.role === 'admin' && !person.profile_image
          ? <span className="w-11 h-11 rounded-full bg-muted text-brand flex items-center justify-center shrink-0"><Shield className="w-5 h-5" /></span>
          : <img src={avatarSrc(person.profile_image, person.role)} onError={onAvatarError(person.role)} alt="" className="w-11 h-11 rounded-full object-cover bg-muted shrink-0" />}
        <span className="flex-1 min-w-0">
          <span className="block font-bold text-foreground truncate">{person.name}</span>
          <bdi dir="ltr" className="block text-sm leading-6 text-muted-foreground text-right truncate">{person.email}</bdi>
          <span className="block text-xs leading-5 text-muted-foreground">{roleOf(person, me)}{status && <span className={`font-bold ${AMBER}`}> · {status}</span>}</span>
        </span>
      </Row>
      {/* كلمة مرور المساعد تتغيّر من صفحته */}
      {person.role === 'admin'
        ? <span className="w-3 shrink-0" />
        : <button type="button" onClick={onPassword} aria-label={`تغيير كلمة مرور ${person.name}`} data-testid="user-password" className="w-14 self-stretch flex items-center justify-center text-muted-foreground active:bg-muted shrink-0"><Key className="w-5 h-5" /></button>}
    </li>
  );
};

// المستخدمون في الجوال: إيجاد أي حساب باسمه أو بريده، وتغيير كلمة مروره
const UsersPhone = () => {
  const { user } = useAuth();
  const [search, setSearch] = useKept('users-search', '');
  const [role, setRole] = useKept('users-role', '');
  const [person, setPerson] = useState(null); // يبقى بعد الإغلاق ليظهر اسمه أثناء الحركة
  const [changing, setChanging] = useState(false);
  const { data: users, failed } = usePageData(`${user.id}:users`, async () => {
    const { data } = await axios.get(`${API}/users`);
    return data.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  });

  const words = search.trim().toLowerCase();
  const found = (users || []).filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(words));
  const list = role ? found.filter((u) => u.role === role) : found;
  const count = (key) => (key ? found.filter((u) => u.role === key).length : found.length);

  return (
    <div className="space-y-3" data-testid="users-phone">
      {failed && <LoadFailed />}
      {!users ? (!failed && <Loading testId="users-loading" />) : (
        <>
          <SearchBox value={search} onChange={setSearch} placeholder="ابحث بالاسم أو البريد" testId="users-search" />
          <Tiles tiles={TILES.map(([key, text]) => [key, text, count(key)])} value={role} onChange={setRole} label="نوع الحساب" testId="users" />
          {list.length === 0 ? <Empty icon={Users}>{words ? 'لا يوجد حساب بهذا الاسم أو البريد' : 'لا توجد حسابات'}</Empty> : (
            <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
              {list.map((u) => <UserRow key={u.id} person={u} me={user.id} onPassword={() => { setPerson(u); setChanging(true); }} />)}
            </ul>
          )}
        </>
      )}
      <PasswordSheet open={changing} person={person} onClose={() => setChanging(false)} />
    </div>
  );
};

export default UsersPhone;
