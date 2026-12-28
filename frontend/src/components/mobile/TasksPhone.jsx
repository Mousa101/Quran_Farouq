import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { FileText, MoreVertical, Plus, SlidersHorizontal, Tags, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../hooks/useLiveData';
import { useTasks } from '../../hooks/useTasks';
import { TASK_STATUS } from '../../lib/tasks';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import ConfirmSheet from './ConfirmSheet';
import { FormCard, FormRow, nativeSelect } from './FormParts';
import { LoadFailed } from './HomeParts';
import TaskCategories from './TaskCategories';
import TaskForm from './TaskForm';
import { NextMeeting, TaskRow, TaskSheet, TasksEmpty, TasksLoading, VIEWS, ViewTiles } from './TaskParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const EMPTY_TEXT = { open: 'لا توجد مهام مفتوحة', overdue: 'لا توجد مهام متأخرة', today: 'لا توجد مهام لليوم', done: 'لا توجد مهام منجزة' };
const squareButton = 'w-12 h-12 rounded-xl border border-border bg-card text-foreground flex items-center justify-center shrink-0 active:bg-muted';

// المهام في الجوال (المدير): القائمة أولًا، والإضافة والتصفية والتصنيفات في نوافذ من أسفل الشاشة
const TasksPhone = () => {
  const { user } = useAuth();
  const { tasks, failed, reload, setStatus } = useTasks();
  const { data: summary } = useLiveData('/tasks/summary');
  const [sheikhs, setSheikhs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meetings, setMeetings] = useState([]);

  const [view, setView] = useState('open'); // مفتاح من VIEWS، أو todo/in_progress، أو '' للكل
  const [assignee, setAssignee] = useState('');
  const [category, setCategory] = useState('');
  const [sheet, setSheet] = useState(null); // filter | form | categories
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [last, setLast] = useState(null); // تبقى المهمة ظاهرة أثناء إغلاق نافذتها
  const [doomed, setDoomed] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(() => axios.get(`${API}/task-categories`).then((r) => setCategories(r.data || [])).catch(() => {}), []);
  useEffect(() => {
    axios.get(`${API}/sheikhs`).then((r) => setSheikhs(r.data || [])).catch(() => {});
    axios.get(`${API}/meetings`).then((r) => setMeetings(r.data || [])).catch(() => {});
    loadCategories();
  }, [loadCategories]);

  if (!tasks) return <TasksLoading failed={failed} onRetry={reload} />;

  const isMine = (t) => !t.assignee_id || t.assignee_id === user.id;
  const byPerson = (t) => !assignee || (assignee === 'me' ? isMine(t) : assignee === 'sheikhs' ? sheikhs.some((s) => s.id === t.assignee_id) : t.assignee_id === assignee);
  const inScope = tasks.filter((t) => byPerson(t) && (!category || t.category_id === category));
  const list = inScope.filter(VIEWS[view]?.of || ((t) => !view || t.status === view));
  const current = tasks.find((t) => t.id === openId);

  const chips = [
    ['todo', 'in_progress'].includes(view) && ['view', TASK_STATUS[view].label, () => setView('open')],
    assignee && ['assignee', { me: 'مهام الإدارة', sheikhs: 'مهام المشرفين' }[assignee] || sheikhs.find((s) => s.id === assignee)?.name || 'مشرف', () => setAssignee('')],
    category && ['category', categories.find((c) => c.id === category)?.name || 'تصنيف', () => setCategory('')],
  ].filter(Boolean);

  const open = (t) => { setLast(t); setOpenId(t.id); };
  const closeTask = () => { if (current) setLast(current); setOpenId(null); };
  const edit = (t) => { closeTask(); setEditing(t); setSheet('form'); };
  const askDelete = (t) => { setDoomed(t); setConfirming(true); };

  const check = async (t) => {
    const next = t.status === 'done' ? 'todo' : 'done';
    if (!(await setStatus(t, next))) return;
    toast.success(next === 'done' ? 'أُنجزت المهمة' : 'أُعيدت غير منجزة', { action: { label: 'تراجع', onClick: () => setStatus(t, t.status) } });
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await axios.delete(`${API}/tasks/${doomed.id}`);
      toast.success('حُذفت المهمة');
      setConfirming(false);
      setOpenId(null);
      reload();
      loadCategories();
    } catch (e) { toast.error(e.response?.data?.detail || 'لم تُحذف المهمة. تأكد من الاتصال بالإنترنت'); } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-3" data-testid="tasks-phone">
      <div className="flex gap-2">
        <button type="button" onClick={() => { setEditing(null); setSheet('form'); }} data-testid="task-new" className="flex-1 h-12 rounded-xl btn-brand font-bold flex items-center justify-center gap-2"><Plus className="w-5 h-5" />مهمة جديدة</button>
        <button type="button" onClick={() => setSheet('filter')} aria-label="تصفية" data-testid="task-filter" className={squareButton}><SlidersHorizontal className="w-5 h-5" /></button>
        <DropdownMenu dir="rtl">
          <DropdownMenuTrigger className={squareButton} aria-label="خيارات" data-testid="task-menu"><MoreVertical className="w-5 h-5" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[210px] [&>[role=menuitem]]:min-h-[48px] [&>[role=menuitem]]:gap-3 [&>[role=menuitem]]:text-base">
            <DropdownMenuItem onSelect={() => { loadCategories(); setSheet('categories'); }} data-testid="menu-categories"><Tags className="w-5 h-5 shrink-0" />التصنيفات</DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/meetings" data-testid="menu-meetings"><FileText className="w-5 h-5 shrink-0" />محاضر الاجتماعات</Link></DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {failed && <LoadFailed />}
      {summary?.next_meeting && <NextMeeting meeting={summary.next_meeting} />}
      <ViewTiles tasks={inScope} view={view} onView={setView} />

      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2" data-testid="task-chips">
          {chips.map(([key, text, clear]) => (
            <button key={key} type="button" onClick={clear} aria-label={`إلغاء التصفية: ${text}`} data-testid={`task-chip-${key}`}
              className="h-10 max-w-full px-3 rounded-full bg-muted text-foreground text-sm font-bold flex items-center gap-2"><span className="truncate">{text}</span><X className="w-4 h-4 shrink-0" /></button>
          ))}
        </div>
      )}

      {list.length === 0 ? <TasksEmpty text={chips.length ? 'لا توجد مهام بهذه التصفية' : EMPTY_TEXT[view] || 'لا توجد مهام'} /> : (
        <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
          {list.map((t) => <TaskRow key={t.id} task={t} onCheck={check} onOpen={open} />)}
        </ul>
      )}

      <TaskSheet task={current || last} open={!!current} onClose={closeTask} onStatus={setStatus} onEdit={edit} onDelete={askDelete} />
      <TaskForm open={sheet === 'form'} task={editing} onClose={() => setSheet(null)} onSaved={() => { setSheet(null); reload(); loadCategories(); }} sheikhs={sheikhs} categories={categories} meetings={meetings} />
      <TaskCategories open={sheet === 'categories'} categories={categories} onClose={() => setSheet(null)}
        onChanged={(removed) => { if (removed && removed === category) setCategory(''); loadCategories(); reload(); }}
        onShow={(c) => { setCategory(c.id); setAssignee(''); setView(''); setSheet(null); }} />
      <ConfirmSheet open={confirming} busy={deleting} title={`حذف المهمة «${doomed?.title || ''}»؟`} action="حذف المهمة" onConfirm={remove} onClose={() => setConfirming(false)}
        description={doomed?.batch ? 'تُحذف نسخة هذا المشرف فقط، ولا يمكن استرجاعها.' : 'لا يمكن استرجاعها بعد الحذف.'} />

      <Sheet open={sheet === 'filter'} onOpenChange={(o) => { if (!o) setSheet(null); }}>
        <SheetContent side="bottom" dir="rtl" data-testid="task-filter-sheet"
          className="rounded-t-3xl border-border bg-card px-4 pt-5 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4 data-[state=open]:duration-300 data-[state=closed]:duration-200">
          <SheetTitle className="text-right text-lg font-bold">تصفية المهام</SheetTitle>
          <SheetDescription className="sr-only">الحالة والمسؤول والتصنيف</SheetDescription>
          <FormCard>
            <FormRow label="الحالة" htmlFor="filter-status">
              <select id="filter-status" data-testid="filter-status" value={view} onChange={(e) => setView(e.target.value)} className={`${nativeSelect} w-[190px]`}>
                <option value="open">غير المنجزة</option>
                <option value="todo">لم تبدأ</option>
                <option value="in_progress">قيد التنفيذ</option>
                <option value="overdue">المتأخرة</option>
                <option value="today">المستحقة اليوم</option>
                <option value="done">المنجزة</option>
                <option value="">الكل</option>
              </select>
            </FormRow>
            <FormRow label="المسؤول" htmlFor="filter-assignee">
              <select id="filter-assignee" data-testid="filter-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className={`${nativeSelect} w-[190px]`}>
                <option value="">الجميع</option>
                <option value="me">مهام الإدارة</option>
                <option value="sheikhs">مهام المشرفين</option>
                {sheikhs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </FormRow>
            {categories.length > 0 && (
              <FormRow label="التصنيف" htmlFor="filter-category">
                <select id="filter-category" data-testid="filter-category" value={category} onChange={(e) => setCategory(e.target.value)} className={`${nativeSelect} w-[190px]`}>
                  <option value="">كل التصنيفات</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </FormRow>
            )}
          </FormCard>
          <button type="button" onClick={() => setSheet(null)} data-testid="filter-show" className="w-full h-[52px] rounded-2xl btn-brand font-bold">عرض المهام ({list.length})</button>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default TasksPhone;
