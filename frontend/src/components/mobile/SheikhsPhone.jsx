import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { BookUser, ChevronLeft, Key, Pencil, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useKept, useLast, useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { convoQuery } from '../../lib/chat';
import { localPhone } from '../../lib/constants';
import { isNativeApp } from '../../lib/nativeApp';
import { can, canOpenRoute } from '../../lib/permissions';
import ConfirmSheet from './ConfirmSheet';
import { CallRows, MessageRow, optionBox } from './ContactRows';
import { FormCard } from './FormParts';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, SearchBox, studentsText } from './ListParts';
import PhoneSheet, { AMBER, MainButton } from './PhoneSheet';
import RowMenu from './RowMenu';
import SheikhForm from './SheikhForm';
import { Line } from './StudentParts';
import { PasswordSheet } from './StudentSheets';
import TeacherCards from './TeacherCards';
import TeacherDataForm from './TeacherDataForm';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const SEARCH_FROM = 8; // البحث يظهر عندما تطول القائمة

const groupsText = (n) => countAr(n, ['مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة']);
const work = (s) => (s.groups_count ? `${groupsText(s.groups_count)} · ${studentsText(s.students_count)}` : 'بلا مجموعة');
const isWaiting = (s) => s.is_activated === false;

const linkRow = 'w-full min-h-[56px] px-4 py-2 flex items-center justify-between gap-3 text-right';

// بيانات المشرف وعمله. التعديل من الزر أسفلها، وكلمة المرور والحذف من قائمة صفه
const SheikhSheet = ({ sheikh, groups, open, onClose, onEdit }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data } = usePageData(`${user.id}:sheikh:${sheikh.id}`, () => axios.get(`${API}/admin/sheikh/${sheikh.id}`).then((r) => r.data.stats));
  const waiting = isWaiting(sheikh);
  const number = localPhone(sheikh.student_phone || '');
  const mine = groups.filter((g) => (g.sheikh_ids || []).includes(sheikh.id));
  const canGroups = canOpenRoute(user, '/group-management');
  const count = (n, words) => (data ? (n ? countAr(n, words) : 'لا يوجد') : '...');
  return (
    <PhoneSheet open={open} onClose={onClose} testId="sheikh-sheet" title={sheikh.name} subtitle={mine.length ? studentsText(sheikh.students_count) : 'مشرف'}
      footer={<MainButton onClick={onEdit} data-testid="sheikh-edit"><Pencil className="w-5 h-5" />تعديل بياناته</MainButton>}>
      {waiting && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3" data-testid="sheikh-waiting">
          <span className={`text-sm font-bold ${AMBER}`}>حسابه غير مفعّل بعد، فلا يستطيع الدخول</span>
          {canOpenRoute(user, '/pending-students') && <Link to="/pending-students" className="text-sm text-foreground flex items-center gap-1 shrink-0">تفعيله<ChevronLeft className="w-4 h-4" /></Link>}
        </div>
      )}
      <div className={optionBox} data-testid="contact-options">
        {can(user, 'chat') && !waiting && <MessageRow onClick={() => navigate(`/chat?${convoQuery({ type: 'admin_sheikh', sheikh_id: sheikh.id })}`, { state: { name: sheikh.name } })} />}
        <CallRows numbers={number ? [['', number]] : []} whatsapp={isNativeApp()} />
      </div>
      <FormCard title="مجموعاته" data-testid="sheikh-groups">
        {mine.map((g) => {
          const row = <><span className="min-w-0 font-bold text-foreground break-words">{g.name}</span><span className="text-sm text-muted-foreground flex items-center gap-1 shrink-0">{studentsText(g.student_count)}{canGroups && <ChevronLeft className="w-4 h-4" />}</span></>;
          return canGroups
            ? <Link key={g.id} to={`/group-management?group=${g.id}`} data-testid="sheikh-group" className={`${linkRow} active:bg-muted`}>{row}</Link>
            : <div key={g.id} data-testid="sheikh-group" className={linkRow}>{row}</div>;
        })}
        {mine.length === 0 && (canGroups
          ? <Link to="/group-management" data-testid="sheikh-no-group" className={`${linkRow} active:bg-muted`}><span className={`font-bold ${AMBER}`}>بلا مجموعة</span><span className="text-sm text-foreground flex items-center gap-1 shrink-0">إدارة المجموعات<ChevronLeft className="w-4 h-4" /></span></Link>
          : <p className={`${linkRow} font-bold ${AMBER}`} data-testid="sheikh-no-group">بلا مجموعة</p>)}
      </FormCard>
      <FormCard title="عمله" data-testid="sheikh-work">
        <Line label="تسميعات سجّلها">{count(data?.recitations_given, ['تسميع واحد', 'تسميعان', 'تسميعات', 'تسميعًا'])}</Line>
        <Line label="نقاط طلابه">{count(data?.total_points, ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة'])}</Line>
      </FormCard>
      <TeacherCards data={sheikh} />
    </PhoneSheet>
  );
};

// إدارة المشرفين في الجوال. المشرف المفتوح في الرابط، فالرجوع من مجموعته أو محادثته يعيد إليه
const SheikhsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('sheikh');
  const [search, setSearch] = useKept('sheikhs-search', '');
  const [sheet, setSheet] = useState(''); // add, edit, password, delete
  const [sheikh, setSheikh] = useState(null); // يبقى بعد الإغلاق ليظهر اسمه أثناء الحركة
  const [busy, save] = useSave();
  const { data, failed, load } = usePageData(`${user.id}:sheikhs`, async () => {
    const [sheikhs, groups] = await Promise.all(['/admin/sheikhs', '/groups'].map((p) => axios.get(`${API}${p}`).then((r) => r.data || [])));
    sheikhs.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return { sheikhs, groups };
  });

  const { sheikhs = [], groups = [] } = data || {};
  const opened = sheikhs.find((s) => s.id === openId);
  const last = useLast(opened);
  const words = search.trim().toLowerCase();
  const list = sheikhs.filter((s) => `${s.name} ${s.email}`.toLowerCase().includes(words));
  const act = (kind, s) => { setSheikh(s); setSheet(kind); };
  const done = () => setSheet('');

  const update = async (body) => {
    await axios.put(`${API}/admin/sheikhs/${sheikh.id}`, body);
    await load();
  };
  const remove = () => save(async () => {
    await axios.delete(`${API}/admin/sheikh/${sheikh.id}`);
    toast.success(`حُذف ${sheikh.name}`);
    done();
    await load();
  }, 'لم يُحذف المشرف');

  return (
    <div className="space-y-3" data-testid="sheikhs-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && <Loading testId="sheikhs-loading" />) : (
        <>
          <button type="button" onClick={() => setSheet('add')} data-testid="sheikh-new" className="btn-brand w-full h-12 rounded-xl font-bold flex items-center justify-center gap-2"><UserPlus className="w-5 h-5" />إضافة مشرف</button>
          {(sheikhs.length >= SEARCH_FROM || search) && <SearchBox value={search} onChange={setSearch} placeholder="ابحث باسم المشرف" testId="sheikh-search" />}
          {list.length === 0 ? <Empty icon={BookUser}>{search ? 'لا يوجد مشرف بهذا الاسم' : 'لا يوجد مشرفون بعد'}</Empty> : (
            <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
              {list.map((s) => (
                <li key={s.id} className="flex items-center" data-testid="sheikh-row">
                  <button type="button" onClick={() => show(s.id)} data-testid="sheikh-open" className="flex-1 min-w-0 min-h-[72px] pr-3 py-2 flex items-center gap-3 text-right active:bg-muted">
                    <img src={avatarSrc(s.profile_image, 'sheikh')} onError={onAvatarError('sheikh')} alt="" className="w-11 h-11 rounded-full object-cover bg-muted shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-foreground truncate">{s.name}</span>
                      <span className={`block text-sm truncate ${isWaiting(s) || !s.groups_count ? AMBER : 'text-muted-foreground'}`}>{isWaiting(s) ? 'حسابه غير مفعّل بعد' : work(s)}</span>
                    </span>
                  </button>
                  <RowMenu label={`خيارات ${s.name}`} testId="sheikh-menu" danger={['حذف المشرف', Trash2, () => act('delete', s)]}
                    actions={[['تعديل البيانات', Pencil, () => act('edit', s)], ['تغيير كلمة المرور', Key, () => act('password', s)]]} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {last && <SheikhSheet sheikh={last} groups={groups} open={!!opened} onClose={close} onEdit={() => act('edit', last)} />}
      <SheikhForm open={sheet === 'add'} groups={groups} onClose={done} onSaved={async () => { await load(); done(); }} />
      {sheikh && <TeacherDataForm data={sheikh} open={sheet === 'edit'} onClose={done} onSubmit={update} />}
      <PasswordSheet open={sheet === 'password'} person={sheikh} onClose={done} />
      <ConfirmSheet open={sheet === 'delete'} busy={busy} title={`حذف ${sheikh?.name || ''}؟`} action="حذف المشرف" onConfirm={remove} onClose={done}
        description={`يُحذف حسابه نهائيًا ولا يمكن استرجاعه. ${sheikh?.groups_count ? 'مجموعاته وطلابها يبقون، وما كان له وحده منها يصبح بلا مشرف.' : 'ما سجّله من حضور وتسميع يبقى للطلاب.'}`} />
    </div>
  );
};

export default SheikhsPhone;
