import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, ChevronLeft, Circle, CircleDot, ClipboardCheck, Loader2, Pencil, PlayCircle, RotateCcw, Trash2, WifiOff } from 'lucide-react';
import { addDays, format, parseISO } from 'date-fns';
import { RichText } from '../RichText';
import TaskFiles, { filesText } from '../TaskFiles';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { jordanToday } from '../../lib/day';
import { CATEGORY_COLORS } from '../../lib/taskCategories';
import { TASK_PRIORITY, TASK_STATUS } from '../../lib/tasks';
import { formatClock, formatDate } from '../../lib/utils';
import { keepVisible } from './FormParts';

// أجزاء صفحتي «المهام» (المدير) و«مهامي» (المشرف) في الجوال

export const RED = 'text-red-700 dark:text-red-300/90';
export const AMBER = 'text-amber-700 dark:text-amber-200/80';

export const categoryDot = (color) => (CATEGORY_COLORS[color] || CATEGORY_COLORS.slate).dot;

const dueText = (t) => {
  const today = jordanToday();
  if (t.due_date === today) return 'اليوم';
  if (t.due_date === format(addDays(parseISO(today), 1), 'yyyy-MM-dd')) return 'غدًا';
  return formatDate(t.due_date, { withWeekday: true }).replace(/\/\d{4}$/, '');
};

// الحالات في مربّعات: العدد واضح، والضغط يصفّي، والضغط ثانية يعرض الكل
export const VIEWS = {
  open: { label: 'مفتوحة', tone: 'text-foreground', of: (t) => t.status !== 'done' },
  overdue: { label: 'متأخرة', tone: RED, of: (t) => t.is_overdue },
  today: { label: 'اليوم', tone: AMBER, of: (t) => t.status !== 'done' && t.due_date === jordanToday() },
  done: { label: 'منجزة', tone: 'text-brand', of: (t) => t.status === 'done' },
};

export const ViewTiles = ({ tasks, view, onView }) => (
  <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="تصفية حسب الحالة">
    {Object.entries(VIEWS).map(([key, v]) => {
      const n = tasks.filter(v.of).length;
      return (
        <button key={key} type="button" aria-pressed={view === key} onClick={() => onView(view === key ? '' : key)} data-testid={`task-view-${key}`}
          className={`rounded-xl border py-1.5 text-center ${view === key ? 'border-foreground/40 bg-muted' : 'border-border bg-card'}`}>
          <span className={`block text-lg font-bold leading-6 ${n ? v.tone : 'text-muted-foreground'}`}>{n}</span>
          <span className="block text-[11px] text-muted-foreground">{v.label}</span>
        </button>
      );
    })}
  </div>
);

export const TasksLoading = ({ failed, onRetry }) => (failed ? (
  <div className="rounded-2xl border border-border bg-card p-6 text-center text-muted-foreground" role="status">
    <WifiOff className="w-8 h-8 mx-auto mb-3" />
    <p className="text-sm">تعذّر تحميل المهام. تأكد من الاتصال بالإنترنت.</p>
    <button type="button" onClick={onRetry} className="mt-4 h-11 px-6 rounded-xl border border-border font-bold text-foreground active:bg-muted">إعادة المحاولة</button>
  </div>
) : (
  <div className="space-y-2" data-testid="tasks-loading">{[56, 72, 72].map((h, i) => <div key={i} className="rounded-2xl bg-muted animate-pulse" style={{ height: h }} />)}</div>
));

export const TasksEmpty = ({ text }) => (
  <div className="text-center py-14 text-muted-foreground"><ClipboardCheck className="w-12 h-12 mx-auto mb-3 opacity-50" />{text}</div>
);

const StatusIcon = ({ status }) => {
  if (status === 'done') return <CheckCircle2 className="w-6 h-6 text-brand" />;
  if (status === 'in_progress') return <CircleDot className={`w-6 h-6 ${AMBER}`} />;
  return <Circle className="w-6 h-6 text-muted-foreground" />;
};

// سطر المهمة: الدائرة للإنجاز (أو لفتحها عند المشرف)، وباقي السطر يفتح التفاصيل
export const TaskRow = ({ task: t, own, onCheck, onOpen }) => {
  const done = t.status === 'done';
  // من وموعد، ثم ما يميّزها إن وُجد
  const main = [
    !own && [t.assignee_name || 'الإدارة', ''],
    done ? t.done_at && [`أُنجزت ${formatDate(t.done_at)}`, ''] : t.due_date && [t.is_overdue ? `متأخرة، موعدها ${dueText(t)}` : dueText(t), t.is_overdue ? RED : t.due_date === jordanToday() ? AMBER : ''],
  ].filter(Boolean);
  const extra = [
    t.category_name && [t.category_name, '', categoryDot(t.category_color)],
    t.status === 'in_progress' && [TASK_STATUS.in_progress.label, AMBER],
    !done && t.priority === 'high' && ['أولوية عالية', RED],
    !done && t.priority === 'low' && ['أولوية منخفضة', ''],
    t.batch && [`مشتركة ${t.batch.done}/${t.batch.count}`, ''],
    t.files?.length > 0 && [filesText(t.files), 'text-brand'],
  ].filter(Boolean);
  const line = (parts) => parts.length > 0 && (
    <span className="block text-xs leading-5 text-muted-foreground">
      {parts.map(([text, cls, dot], i) => (
        <span key={text}>{i > 0 && ' · '}{dot && <span className={`inline-block w-2 h-2 rounded-full ml-1 ${dot}`} />}<span className={cls}>{text}</span></span>
      ))}
    </span>
  );
  return (
    <li className="flex items-stretch" data-testid="task-row">
      <button type="button" onClick={() => onCheck(t)} data-testid="task-check" aria-label={`${own ? 'فتح المهمة' : done ? 'إرجاعها غير منجزة' : 'تعليمها منجزة'}: ${t.title}`}
        className="w-12 shrink-0 flex items-center justify-center active:bg-muted"><StatusIcon status={t.status} /></button>
      <button type="button" onClick={() => onOpen(t)} data-testid="task-open" className="flex-1 min-w-0 min-h-[64px] py-2.5 pl-3 flex items-center gap-2 text-right active:bg-muted">
        <span className="flex-1 min-w-0">
          <span className={`block font-bold leading-5 line-clamp-2 ${done ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{t.title}</span>
          {line(main)}
          {line(extra)}
          {t.note && <span className={`block text-xs leading-5 truncate ${AMBER}`}>{own ? 'ملاحظتي' : 'ملاحظة المشرف'}: {t.note}</span>}
        </span>
        <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    </li>
  );
};

// أولوية المهمة أو بند المحضر، سطر في نموذج
export const PriorityRow = ({ value, onChange, testId }) => (
  <div className="min-h-[60px] px-4 py-2 flex items-center justify-between gap-3" role="group" aria-label="الأولوية">
    <span className="font-medium text-foreground">الأولوية</span>
    <span className="flex gap-1.5">
      {['low', 'normal', 'high'].map((k) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} data-testid={`${testId}-${k}`}
          className={`h-11 px-2 min-[340px]:px-3 rounded-xl border text-sm font-bold ${value === k ? 'btn-brand border-transparent' : 'border-border bg-card text-foreground'}`}>{TASK_PRIORITY[k].label}</button>
      ))}
    </span>
  </div>
);

const Info = ({ label, children }) => (
  <div className="min-h-[48px] px-4 py-2.5 flex items-start justify-between gap-4">
    <span className="text-sm text-muted-foreground shrink-0">{label}</span>
    <span className="text-sm font-bold text-foreground text-left min-w-0 break-words">{children}</span>
  </div>
);

const wide = 'h-[52px] rounded-2xl text-base font-bold flex items-center justify-center gap-2 disabled:opacity-50';
const plain = `${wide} border border-border text-foreground active:bg-muted`;

// تفاصيل المهمة. المدير: يغيّر الحالة ويعدّل ويحذف. المشرف: يبدأ وينجز مع ملاحظة للإدارة
export const TaskSheet = ({ task: t, open, onClose, own, onStatus, onEdit, onDelete }) => {
  const [busy, setBusy] = useState(false);
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { if (open) { setNoting(false); setNote(t?.note || ''); } }, [open, t?.id]);
  if (!t) return null;
  const change = async (status, text) => { setBusy(true); const ok = await onStatus(t, status, text); setBusy(false); return ok; };
  const spin = <Loader2 className="w-5 h-5 animate-spin" />;

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" dir="rtl" data-testid="task-sheet"
        className="p-0 rounded-t-3xl border-border bg-card max-h-[94dvh] flex flex-col gap-0 data-[state=open]:duration-300 data-[state=closed]:duration-200">
        <header className="px-4 pt-4 pb-3 pl-14">
          <SheetTitle className="text-right text-lg font-bold text-foreground break-words">{t.title}</SheetTitle>
          <SheetDescription className={`text-right text-sm ${t.is_overdue ? RED : 'text-muted-foreground'}`}>
            {t.is_overdue ? `متأخرة، موعدها ${dueText(t)}` : TASK_STATUS[t.status]?.label}
          </SheetDescription>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 space-y-3">
          {!own && (
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="حالة المهمة">
              {Object.entries(TASK_STATUS).map(([key, s]) => (
                <button key={key} type="button" aria-pressed={t.status === key} disabled={busy} onClick={() => t.status !== key && change(key)} data-testid={`task-status-${key}`}
                  className={`h-11 rounded-xl border text-sm font-bold ${t.status === key ? 'btn-brand border-transparent' : 'border-border text-foreground active:bg-muted'}`}>{s.label}</button>
              ))}
            </div>
          )}

          {t.details && <div className="rounded-2xl border border-border bg-background/40 p-4"><RichText text={t.details} className="text-foreground break-words" /></div>}
          <TaskFiles files={t.files} />
          {t.note && !noting && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
              <p className={`text-xs font-bold mb-1 ${AMBER}`}>{own ? 'ملاحظتي للإدارة' : 'ملاحظة المشرف'}</p>
              <p className="text-foreground whitespace-pre-wrap break-words">{t.note}</p>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-background/40 divide-y divide-border">
            {!own && <Info label="المسؤول">{t.assignee_name || 'الإدارة'}</Info>}
            {t.batch && !own && <Info label="مهمة مشتركة">أنجزها {t.batch.done} من {t.batch.count}<span className="block font-normal text-muted-foreground">{t.batch.names.join('، ')}</span></Info>}
            <Info label="آخر موعد">{t.due_date ? <span className={t.is_overdue ? RED : ''}>{formatDate(t.due_date, { withWeekday: true })}</span> : 'بلا موعد'}</Info>
            <Info label="الأولوية">{TASK_PRIORITY[t.priority]?.label}</Info>
            {t.category_name && <Info label="التصنيف"><span className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-full ${categoryDot(t.category_color)}`} />{t.category_name}</span></Info>}
            {t.meeting_title && (own ? <Info label="من اجتماع">{t.meeting_title}</Info> : (
              <Link to={`/meetings?open=${t.meeting_id}`} data-testid="task-meeting" className="min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-4 active:bg-muted">
                <span className="text-sm text-muted-foreground shrink-0">من اجتماع</span>
                <span className="text-sm font-bold text-brand flex items-center gap-1 min-w-0"><span className="truncate">{t.meeting_title}</span><ChevronLeft className="w-4 h-4 shrink-0" /></span>
              </Link>
            ))}
            {t.status === 'done' && t.done_at && <Info label="أُنجزت">{formatDate(t.done_at, { withWeekday: true })}</Info>}
          </div>

          {noting && (
            <label className="block">
              <span className="block text-sm font-bold text-foreground mb-2">ملاحظة للإدارة (اختياري)</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} autoFocus onFocus={keepVisible} placeholder="مثال: تم التنسيق مع أولياء الأمور" data-testid="task-note"
                className="w-full rounded-2xl border border-border bg-background/40 text-foreground text-base p-3 outline-none placeholder:text-muted-foreground" />
            </label>
          )}
        </div>

        <footer className="px-4 py-3 border-t border-border grid grid-cols-2 gap-2">
          {!own ? (
            <>
              <button type="button" onClick={() => onEdit(t)} data-testid="task-edit" className={plain}><Pencil className="w-5 h-5" />تعديل</button>
              <button type="button" onClick={() => onDelete(t)} data-testid="task-delete" className={`${plain} ${RED}`}><Trash2 className="w-5 h-5" />حذف</button>
            </>
          ) : t.status === 'done' ? (
            <button type="button" disabled={busy} onClick={() => change('in_progress')} data-testid="task-reopen" className={`${plain} col-span-2`}>{busy ? spin : <><RotateCcw className="w-5 h-5" />إعادة فتح</>}</button>
          ) : noting ? (
            <>
              <button type="button" disabled={busy} onClick={async () => { if (await change('done', note)) onClose(); }} data-testid="task-finish-yes" className={`${wide} btn-brand`}>{busy ? spin : 'تأكيد الإنجاز'}</button>
              <button type="button" disabled={busy} onClick={() => setNoting(false)} className={plain}>رجوع</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setNoting(true)} data-testid="task-finish" className={`${wide} btn-brand ${t.status === 'todo' ? '' : 'col-span-2'}`}><CheckCircle2 className="w-5 h-5" />أنجزتها</button>
              {t.status === 'todo' && <button type="button" disabled={busy} onClick={() => change('in_progress')} data-testid="task-start" className={plain}>{busy ? spin : <><PlayCircle className="w-5 h-5" />بدأت العمل</>}</button>}
            </>
          )}
        </footer>
      </SheetContent>
    </Sheet>
  );
};

// الاجتماع القادم (المدير)
export const NextMeeting = ({ meeting: m }) => (
  <Link to={`/meetings?open=${m.id}`} data-testid="next-meeting" className="min-h-[52px] rounded-2xl border border-border bg-card px-3 py-2 flex items-center gap-3 active:bg-muted">
    <CalendarDays className="w-5 h-5 text-brand shrink-0" />
    <span className="flex-1 min-w-0">
      <span className="block text-sm font-bold text-foreground truncate">{m.title}</span>
      <span className="block text-xs text-muted-foreground">الاجتماع القادم: {formatDate(m.date, { withWeekday: true })}{m.time ? ` الساعة ${formatClock(m.time)}` : ''}</span>
    </span>
    <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
  </Link>
);
