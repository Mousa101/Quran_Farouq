import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Check, CheckCircle2, ChevronLeft, Copy, Link2, Phone, RefreshCw, Trash2, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useSave } from '../../hooks/usePhonePage';
import { usePolling } from '../../hooks/usePolling';
import { countAr } from '../../lib/arabicCount';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { localPhone } from '../../lib/constants';
import { isAssistant } from '../../lib/permissions';
import { formatDate } from '../../lib/utils';
import { LINKS } from '../RegistrationLinks';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import ConfirmSheet from './ConfirmSheet';
import { card, LoadFailed } from './HomeParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const RED = 'text-red-700 dark:text-red-300/90';
const AMBER = 'text-amber-700 dark:text-amber-200/80';
const ROLES = { student: 'طالب', sheikh: 'مشرف', admin: 'مدير' };
const VIEWS = [['', 'الكل'], ['student', 'طلاب'], ['sheikh', 'مشرفون'], ['admin', 'مدراء']];
const sheetClass = 'p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200';

const copy = async (text, done) => {
  try { await navigator.clipboard.writeText(text); toast.success(done); return true; } catch (e) { toast.error('تعذّر النسخ'); return false; }
};

const Info = ({ label, children }) => (children ? (
  <div className="min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-4">
    <span className="text-sm text-muted-foreground shrink-0">{label}</span>
    <span className="text-sm font-bold text-foreground text-left min-w-0 break-words">{children}</span>
  </div>
) : null);

const PhoneInfo = ({ label, value }) => (value ? (
  <a href={`tel:${localPhone(value)}`} data-testid="pending-call" className="min-h-[52px] px-4 py-2.5 flex items-center justify-between gap-4 active:bg-muted">
    <span className="text-sm text-muted-foreground shrink-0">{label}</span>
    <span className="text-sm font-bold text-brand flex items-center gap-2"><Phone className="w-4 h-4" /><span dir="ltr">{localPhone(value)}</span></span>
  </a>
) : null);

const RequestSheet = ({ request: u, open, onClose, canActivate, onActivate, onReject, busy, onNewCode }) => (u ? (
  <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
    <SheetContent side="bottom" dir="rtl" data-testid="pending-sheet" className={sheetClass}>
      <header className="px-4 pt-4 pb-3 pl-14 flex items-center gap-3">
        {u.profile_image && <img src={avatarSrc(u.profile_image, u.role)} onError={onAvatarError(u.role)} alt="الصورة الشخصية" data-testid="pending-photo" className="w-16 h-16 rounded-full object-cover border border-border shrink-0" />}
        <div className="min-w-0">
          <SheetTitle className="text-right text-lg font-bold text-foreground break-words">{u.name}</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">{ROLES[u.role]} · تاريخ الطلب {formatDate(u.created_at)}</SheetDescription>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
          {u.code_stopped ? (
            <div data-testid="pending-stopped">
              <p className={`font-bold ${AMBER}`}>توقف رمز التفعيل</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">كُتب خطأً 5 مرات. {canActivate ? 'أعطه رمزًا جديدًا، أو فعّل حسابه من الزر أدناه.' : 'المدير وحده يعطيه رمزًا جديدًا.'}</p>
              {canActivate && <button type="button" onClick={onNewCode} disabled={busy} data-testid="pending-new-code" className="mt-3 w-full h-12 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted disabled:opacity-40"><RefreshCw className={`w-5 h-5 ${busy ? 'animate-spin' : ''}`} />رمز جديد</button>}
            </div>
          ) : (<>
          <p className="text-sm text-muted-foreground">رمز التفعيل</p>
          <p dir="ltr" className={`my-2 text-3xl font-bold tracking-[0.25em] ${AMBER}`} data-testid="pending-sheet-code">{u.activation_code}</p>
          <button type="button" onClick={() => copy(u.activation_code, 'نُسخ الرمز')} data-testid="pending-sheet-copy" className="w-full h-12 rounded-xl border border-border bg-card text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted"><Copy className="w-5 h-5" />نسخ الرمز</button>
          <p className="mt-3 text-xs text-muted-foreground">{canActivate ? 'أرسله لصاحب الطلب ليفعّل حسابه بنفسه، أو فعّله أنت من الزر أدناه.' : 'أرسله لصاحب الطلب ليفعّل به حسابه.'}</p>
          </>)}
        </section>
        <div className="rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden" data-testid="pending-info">
          <Info label="البريد"><span dir="ltr" className="break-all">{u.email}</span></Info>
          <PhoneInfo label="الهاتف" value={u.student_phone} />
          <PhoneInfo label="هاتف الأب" value={u.father_phone} />
          <PhoneInfo label="هاتف الأم" value={u.mother_phone} />
          <Info label="المسجد">{u.mosque_name}</Info>
          <Info label="المدرسة">{u.school_name}</Info>
          <Info label="الصف">{u.school_grade}</Info>
          <Info label="المعدل">{u.school_average}</Info>
          <Info label="تاريخ الميلاد">{u.birth_date && formatDate(u.birth_date)}</Info>
          <Info label="تاريخ الالتحاق">{u.join_date && formatDate(u.join_date)}</Info>
          <Info label="التخصص">{u.specialization}</Info>
          <Info label="سنوات الخبرة">{u.experience_years}</Info>
        </div>
      </div>
      <footer className="px-4 py-3 border-t border-border flex gap-2">
        {canActivate && <button type="button" onClick={onActivate} data-testid="pending-activate" className="btn-brand flex-1 h-[52px] rounded-2xl font-bold flex items-center justify-center gap-2"><UserCheck className="w-5 h-5" />تفعيل الحساب</button>}
        <button type="button" onClick={onReject} data-testid="pending-reject" className={`${canActivate ? 'px-4' : 'w-full'} h-[52px] rounded-2xl border border-border font-bold flex items-center justify-center gap-2 active:bg-muted ${RED}`}><Trash2 className="w-5 h-5" />رفض الطلب</button>
      </footer>
    </SheetContent>
  </Sheet>
) : null);

const LinksSheet = ({ open, onClose }) => {
  const [copied, setCopied] = useState('');
  useEffect(() => { if (open) setCopied(''); }, [open]);
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="links-sheet" className={sheetClass}>
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground">روابط التسجيل والدخول</SheetTitle>
          <SheetDescription className="text-right text-sm text-muted-foreground">انسخ رابط كل فئة وأرسله لها. منه يسجّلون الدخول أو ينشئون حسابًا جديدًا.</SheetDescription>
        </header>
        <ul className="mx-4 mb-[calc(1rem+env(safe-area-inset-bottom))] rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden">
          {LINKS.map(({ path, icon: Icon }) => {
            const url = `${window.location.origin}${path}`;
            const label = { '/login/student': 'الطلاب', '/login/teacher': 'المشرفون', '/login/admin': 'المدراء' }[path];
            return (
              <li key={path}>
                <button type="button" onClick={async () => { if (await copy(url, `نُسخ رابط ${label}`)) setCopied(path); }} data-testid="link-copy" aria-label={`نسخ رابط ${label}`}
                  className="w-full min-h-[64px] px-4 py-2 flex items-center gap-3 text-right active:bg-muted">
                  <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold text-foreground">{label}</span>
                    <span dir="ltr" className="block truncate text-xs text-muted-foreground text-right">{url}</span>
                  </span>
                  <span className="text-sm font-bold text-brand flex items-center gap-1.5 shrink-0">{copied === path ? <><Check className="w-4 h-4" />نُسخ</> : <><Copy className="w-4 h-4" />نسخ</>}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
};

let cached; // آخر قائمة: العودة إلى الصفحة تعرضها فورًا ثم تحدّثها

// طلبات التسجيل في الجوال: الرمز ظاهر ويُنسخ بضغطة، والضغط على الاسم يفتح بيانات الطلب
const PendingPhone = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState(cached);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState('');
  const [openId, setOpenId] = useState(null);
  const [last, setLast] = useState(null); // يبقى الطلب ظاهرًا أثناء إغلاق نافذته
  const [linksOpen, setLinksOpen] = useState(false);
  const [confirming, setConfirming] = useState(''); // activate أو reject
  const [busy, save] = useSave();

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/admin/pending-registrations`);
      cached = [...data.students, ...data.sheikhs, ...data.admins].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setRequests(cached);
      setFailed(false);
    } catch (e) { setFailed(true); }
  }, []);
  usePolling(load, 60000);

  const all = requests || [];
  const list = view ? all.filter((u) => u.role === view) : all;
  const current = all.find((u) => u.id === openId);
  const open = (u) => { setLast(u); setOpenId(u.id); };

  const run = (action, fallback) => save(async () => {
    await action();
    setConfirming('');
    setOpenId(null);
    await load();
  }, fallback);
  const reject = () => run(async () => {
    await axios.delete(`${API}/admin/pending-registrations/${last.id}`);
    toast.success('حُذف طلب التسجيل');
  }, 'لم يُحذف الطلب');
  // تبقى النافذة مفتوحة لنسخ الرمز الجديد
  const newCode = () => save(async () => {
    await axios.post(`${API}/admin/pending-registrations/${last.id}/new-code`);
    await load();
    toast.success(`رمز جديد لـ ${last.name}`);
  }, 'لم يُنشأ رمز جديد');
  const activate = () => run(async () => {
    const { data } = await axios.post(`${API}/admin/bulk/activate`, { user_ids: [last.id] });
    toast.success(`فُعّل حساب ${last.name}`, data.fees_created ? { description: `أُضيفت له رسوم ${countAr(data.fees_created, ['شهر واحد', 'شهرين', 'أشهر', 'شهرًا'])}` } : undefined);
  }, 'لم يُفعّل الحساب');

  return (
    <div className="space-y-3" data-testid="pending-phone">
      <button type="button" onClick={() => setLinksOpen(true)} data-testid="pending-links" className={`${card} w-full min-h-[56px] px-4 flex items-center gap-3 text-right active:bg-muted`}>
        <Link2 className="w-5 h-5 text-brand shrink-0" />
        <span className="flex-1 font-bold text-foreground">روابط التسجيل والدخول</span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>

      {failed && <LoadFailed />}
      {!requests ? (!failed && (
        <div className="space-y-2" data-testid="pending-loading">{[56, 72, 72].map((h, i) => <div key={i} className="rounded-2xl bg-muted animate-pulse" style={{ height: h }} />)}</div>
      )) : all.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground" data-testid="pending-empty"><CheckCircle2 className="w-12 h-12 mx-auto mb-3 opacity-50" />لا توجد طلبات معلقة</div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="تصفية الطلبات">
            {VIEWS.map(([role, label]) => {
              const n = role ? all.filter((u) => u.role === role).length : all.length;
              return (
                <button key={role} type="button" aria-pressed={view === role} onClick={() => setView(role)} data-testid={`pending-view-${role || 'all'}`}
                  className={`rounded-xl border py-1.5 text-center ${view === role ? 'border-foreground/40 bg-muted' : 'border-border bg-card'}`}>
                  <span className={`block text-lg font-bold leading-6 ${n ? 'text-foreground' : 'text-muted-foreground'}`}>{n}</span>
                  <span className="block text-[11px] text-muted-foreground">{label}</span>
                </button>
              );
            })}
          </div>
          {list.length === 0 ? <p className="text-center py-10 text-sm text-muted-foreground">لا توجد طلبات من هذا النوع</p> : (
            <ul className={`${card} divide-y divide-border overflow-hidden`}>
              {list.map((u) => (
                <li key={u.id} className="flex items-center pl-2" data-testid="pending-row">
                  <button type="button" onClick={() => open(u)} data-testid="pending-open" className="flex-1 min-w-0 min-h-[72px] px-3 py-2.5 text-right active:bg-muted">
                    <span className="block font-bold text-foreground leading-5">{u.name}</span>
                    <span className="block text-xs leading-6 text-muted-foreground">{ROLES[u.role]} · {formatDate(u.created_at)}</span>
                  </button>
                  {u.code_stopped ? <button type="button" onClick={() => open(u)} data-testid="pending-row-stopped" className={`h-12 px-3 rounded-xl border border-border text-sm font-bold shrink-0 active:bg-muted ${AMBER}`}>توقف الرمز</button> : <button type="button" onClick={() => copy(u.activation_code, `نُسخ رمز ${u.name}`)} aria-label={`نسخ رمز تفعيل ${u.name}`} data-testid="pending-copy"
                    className="h-12 px-3 rounded-xl border border-border flex items-center gap-2 shrink-0 active:bg-muted">
                    <span dir="ltr" className={`text-lg font-bold tracking-wider ${AMBER}`}>{u.activation_code}</span>
                    <Copy className="w-4 h-4 text-muted-foreground" />
                  </button>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <RequestSheet request={current || last} open={!!current} onClose={() => setOpenId(null)}
        canActivate={!((current || last)?.role === 'admin' && isAssistant(user))} onActivate={() => setConfirming('activate')} onReject={() => setConfirming('reject')} busy={busy} onNewCode={newCode} />
      <LinksSheet open={linksOpen} onClose={() => setLinksOpen(false)} />
      <ConfirmSheet calm open={confirming === 'activate'} busy={busy} title={`تفعيل حساب «${last?.name || ''}»؟`} action="تفعيل" onConfirm={activate} onClose={() => setConfirming('')}
        description={last?.role === 'admin' ? 'يدخل فورًا بلا رمز، وبكل صلاحيات المدير.' : last?.role === 'sheikh' ? 'يدخل فورًا بلا رمز، ويصله إشعار بالتفعيل.' : 'يدخل فورًا بلا رمز، وتُضاف له رسوم السنة الحالية كلها (من شهر 1) إن كانت الإضافة التلقائية مفعّلة في إعدادات الرسوم.'} />
      <ConfirmSheet open={confirming === 'reject'} busy={busy} title={`حذف طلب «${last?.name || ''}»؟`} action="حذف الطلب" onConfirm={reject} onClose={() => setConfirming('')}
        description="لا يمكن استرجاعه، ويستطيع صاحبه إرسال طلب جديد." />
    </div>
  );
};

export default PendingPhone;
