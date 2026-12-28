import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeftRight, ChevronLeft, Loader2, Pencil, Plus, RotateCcw, Trash2, UserMinus, UserPlus, UsersRound } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useGroupsData } from '../../hooks/useGroupsData';
import { useLast, useOpenItem } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { countAr } from '../../lib/arabicCount';
import { can } from '../../lib/permissions';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import ConfirmSheet from './ConfirmSheet';
import GroupForm from './GroupForm';
import { card, LoadFailed } from './HomeParts';
import { NotAssessed, studentsText } from './ListParts';
import MoveStudents from './MoveStudents';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const RED = 'text-red-700 dark:text-red-300/90';
const AMBER = 'text-amber-700 dark:text-amber-200/80';
const plain = 'h-[52px] px-4 rounded-2xl border border-border font-bold flex items-center justify-center gap-2 shrink-0 active:bg-muted';
const teachers = (g) => (g.sheikh_names?.length ? g.sheikh_names.join('، ') : null);

// طلاب المجموعة. من أُخرج يبقى في مكانه مع «إعادة» حتى تُغلق النافذة
const Members = ({ group, students, canOpen, onChanged }) => {
  const navigate = useNavigate();
  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState('');
  useEffect(() => { setRemoved([]); }, [group.id]);
  const list = students.filter((s) => s.group_id === group.id || (removed.includes(s.id) && !s.group_id));

  const change = async (s, out) => {
    setBusy(s.id);
    try {
      await axios.post(`${API}/groups/${group.id}/${out ? 'remove' : 'add'}-student`, { student_id: s.id });
      setRemoved((r) => (out ? [...r, s.id] : r.filter((id) => id !== s.id)));
      await onChanged();
    } catch (e) { toast.error(e.response?.data?.detail || 'لم يُحفظ التغيير. تأكد من الاتصال بالإنترنت'); } finally { setBusy(''); }
  };

  if (list.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">لا يوجد طلاب في هذه المجموعة</p>;
  return (
    <ul className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
      {list.map((s) => {
        const out = s.group_id !== group.id;
        return (
          <li key={s.id} className="flex items-center pl-1" data-testid="group-student">
            <button type="button" disabled={!canOpen} onClick={() => navigate(`/student/${s.id}`)} data-testid="group-student-open" className="flex-1 min-w-0 min-h-[60px] px-3 py-2 flex items-center gap-3 text-right active:bg-muted disabled:active:bg-transparent">
              <img src={avatarSrc(s.profile_image, 'student')} onError={onAvatarError('student')} alt="" className={`w-10 h-10 rounded-full object-cover bg-muted shrink-0 ${out ? 'opacity-40' : ''}`} />
              <span className="min-w-0">
                <span className={`flex flex-wrap items-center gap-x-2 font-bold leading-5 ${out ? 'text-muted-foreground' : 'text-foreground'}`}>{s.name}{!out && <NotAssessed student={s} />}</span>
                {out && <span className={`block text-xs leading-5 ${AMBER}`}>أُخرج من المجموعة</span>}
              </span>
            </button>
            {busy === s.id ? <span className="w-24 h-11 flex items-center justify-center text-muted-foreground shrink-0"><Loader2 className="w-5 h-5 animate-spin" /></span> : (
              <button type="button" disabled={!!busy} onClick={() => change(s, !out)} data-testid={out ? 'group-student-return' : 'group-student-remove'} aria-label={`${out ? 'إعادة' : 'إخراج'} ${s.name}`}
                className={`h-11 px-3 rounded-xl text-sm font-bold flex items-center gap-1.5 shrink-0 active:bg-muted disabled:opacity-40 ${out ? 'text-brand' : 'text-muted-foreground'}`}>
                {out ? <RotateCcw className="w-4 h-4" /> : <UserMinus className="w-4 h-4" />}{out ? 'إعادة' : 'إخراج'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const GroupSheet = ({ group: g, open, onClose, students, canStudents, onChanged, onAdd, onEdit, onDelete }) => {
  if (!g) return null;
  const names = g.sheikh_names || [];
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="group-sheet"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">{g.name}</SheetTitle>
          <SheetDescription className={`text-right text-sm ${names.length ? 'text-muted-foreground' : AMBER}`}>
            {names.length ? names.map((n, i) => (i === 0 && names.length > 1 ? `${n} (الرئيسي)` : n)).join('، ') : 'بلا مشرف'}
          </SheetDescription>
          {g.description && <p className="mt-1 text-sm text-foreground whitespace-pre-wrap break-words" data-testid="group-about">{g.description}</p>}
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
          <p className="px-1 mb-2 text-sm font-bold text-foreground" data-testid="group-count">{studentsText(students.filter((s) => s.group_id === g.id).length)}</p>
          <Members group={g} students={students} canOpen={canStudents} onChanged={onChanged} />
        </div>
        <footer className="px-4 py-3 border-t border-border flex gap-2">
          <button type="button" onClick={onAdd} data-testid="group-add" className="btn-brand flex-1 min-w-0 h-[52px] rounded-2xl font-bold flex items-center justify-center gap-2"><UserPlus className="w-5 h-5" />إضافة طلاب</button>
          <button type="button" onClick={onEdit} data-testid="group-edit" className={`${plain} text-foreground`}><Pencil className="w-5 h-5" />تعديل</button>
          <button type="button" onClick={onDelete} data-testid="group-delete" className={`${plain} ${RED}`}><Trash2 className="w-5 h-5" />حذف</button>
        </footer>
      </SheetContent>
    </Sheet>
  );
};

// إدارة المجموعات في الجوال. المجموعة المفتوحة في الرابط، فالرجوع من صفحة طالب يعيد إليها
const GroupsPhone = () => {
  const { user } = useAuth();
  const [openId, show, close] = useOpenItem('group');
  const { data, failed, load } = useGroupsData();
  const [form, setForm] = useState({ open: false, group: null });
  const [move, setMove] = useState({ open: false, target: null, from: '' });
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const canStudents = can(user, 'students');

  const openGroup = data?.groups.find((g) => g.id === openId);
  const last = useLast(openGroup);

  const remove = async () => {
    setDeleting(true);
    try {
      await axios.delete(`${API}/groups/${openGroup.id}`);
      toast.success('حُذفت المجموعة');
      setConfirming(false);
      close();
      await load();
    } catch (e) { toast.error(e.response?.data?.detail || 'لم تُحذف المجموعة. تأكد من الاتصال بالإنترنت'); } finally { setDeleting(false); }
  };

  const { groups = [], sheikhs = [], students = [] } = data || {};
  const members = (g) => students.filter((s) => s.group_id === g.id).length;
  const loose = students.filter((s) => s.is_activated !== false && !groups.some((g) => g.id === s.group_id)).length;
  const inGroup = openGroup ? members(openGroup) : 0;

  const closeForm = () => setForm((f) => ({ ...f, open: false }));
  const closeMove = () => setMove((m) => ({ ...m, open: false }));

  return (
    <div className="space-y-3" data-testid="groups-phone">
      {failed && <LoadFailed />}
      {!data ? (!failed && (
        <div className="space-y-2" data-testid="groups-loading">{[48, 76, 76].map((h, i) => <div key={i} className="rounded-2xl bg-muted animate-pulse" style={{ height: h }} />)}</div>
      )) : (
        <>
          <div className="flex gap-2">
            <button type="button" onClick={() => setForm({ open: true, group: null })} data-testid="group-new" className="btn-brand flex-1 h-12 rounded-xl font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />مجموعة جديدة</button>
            {canStudents && students.length > 0 && groups.length > 0 && (
              <button type="button" onClick={() => setMove({ open: true, target: null, from: '' })} data-testid="groups-move" className="flex-1 h-12 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted"><ArrowLeftRight className="w-5 h-5" />نقل طلاب</button>
            )}
          </div>

          {loose > 0 && canStudents && groups.length > 0 && (
            <button type="button" onClick={() => setMove({ open: true, target: null, from: 'none' })} data-testid="groups-loose" className="w-full min-h-[52px] px-3 py-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-between gap-2 text-right">
              <span className={`text-sm font-bold ${AMBER}`}>{studentsText(loose)} بلا مجموعة</span>
              <span className="text-sm text-foreground flex items-center gap-1 shrink-0">توزيعهم<ChevronLeft className="w-4 h-4" /></span>
            </button>
          )}

          {groups.length === 0 ? (
            <div className="text-center py-14 text-muted-foreground"><UsersRound className="w-12 h-12 mx-auto mb-3 opacity-50" />لا توجد مجموعات بعد</div>
          ) : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {groups.map((g) => (
                <li key={g.id}>
                  <button type="button" onClick={() => show(g.id)} data-testid="group-row" className="w-full min-h-[72px] px-3 py-2.5 flex items-center gap-2 text-right active:bg-muted">
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-bold text-foreground">{g.name}</span>
                        <span className="text-sm text-muted-foreground shrink-0">{studentsText(members(g))}</span>
                      </span>
                      <span className={`block truncate text-sm leading-6 ${teachers(g) ? 'text-muted-foreground' : AMBER}`}>{teachers(g) || 'بلا مشرف'}</span>
                      {g.description && <span className="block truncate text-xs leading-5 text-muted-foreground">{g.description}</span>}
                    </span>
                    <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <GroupSheet group={last} open={!!openGroup} onClose={close} students={students} canStudents={canStudents} onChanged={load}
        onAdd={() => setMove({ open: true, target: openGroup, from: '' })} onEdit={() => setForm({ open: true, group: openGroup })} onDelete={() => setConfirming(true)} />
      {/* بعد الإنشاء تُفتح المجموعة الجديدة لإضافة طلابها */}
      <GroupForm open={form.open} group={form.group} sheikhs={sheikhs} onClose={closeForm} onSaved={async (id) => { await load(); closeForm(); if (id) show(id); }} />
      <MoveStudents open={move.open} target={move.target} startFrom={move.from} groups={groups} students={students} canMove={canStudents} onClose={closeMove} onDone={async (ok) => { await load(); if (ok) closeMove(); }} />
      <ConfirmSheet open={confirming} busy={deleting} title={`حذف «${last?.name || ''}»؟`} action="حذف المجموعة" onConfirm={remove} onClose={() => setConfirming(false)}
        description={inGroup ? `فيها ${countAr(inGroup, ['طالب واحد سيبقى حسابه وسجلاته', 'طالبان سيبقى حسابهما وسجلاتهما', 'طلاب ستبقى حساباتهم وسجلاتهم', 'طالبًا ستبقى حساباتهم وسجلاتهم'])}، لكن بلا مجموعة.` : 'لا يوجد طلاب في هذه المجموعة.'} />
    </div>
  );
};

export default GroupsPhone;
