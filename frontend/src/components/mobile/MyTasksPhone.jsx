import { useState } from 'react';
import { toast } from 'sonner';
import { useTasks } from '../../hooks/useTasks';
import { LoadFailed } from './HomeParts';
import { TaskRow, TaskSheet, TasksEmpty, TasksLoading, VIEWS, ViewTiles } from './TaskParts';

const EMPTY = { open: 'لا توجد مهام مفتوحة 🎉', overdue: 'لا توجد مهام متأخرة', today: 'لا توجد مهام لليوم', done: 'لا توجد مهام منجزة', '': 'لا توجد مهام' };

// مهامي في الجوال: ما أسندته الإدارة للمشرف. الدائرة أو السطر يفتحان المهمة ليبدأها أو ينجزها بملاحظة
const MyTasksPhone = () => {
  const { tasks, failed, reload, setStatus } = useTasks();
  const [view, setView] = useState('open');
  const [openId, setOpenId] = useState(null);
  const [last, setLast] = useState(null); // تبقى المهمة ظاهرة أثناء إغلاق نافذتها

  if (!tasks) return <TasksLoading failed={failed} onRetry={reload} />;
  const list = view ? tasks.filter(VIEWS[view].of) : tasks;
  const current = tasks.find((t) => t.id === openId);
  const open = (t) => { setLast(t); setOpenId(t.id); };
  const change = async (task, status, note) => {
    const ok = await setStatus(task, status, note);
    if (ok) toast.success(status === 'done' ? 'أُبلغت الإدارة بإنجاز المهمة' : 'تم تحديث الحالة');
    return ok;
  };

  return (
    <div className="space-y-3" data-testid="my-tasks-phone">
      {failed && <LoadFailed />}
      <ViewTiles tasks={tasks} view={view} onView={setView} />
      {list.length === 0 ? <TasksEmpty text={EMPTY[view]} /> : (
        <ul className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
          {list.map((t) => <TaskRow key={t.id} task={t} own onCheck={open} onOpen={open} />)}
        </ul>
      )}
      <TaskSheet own task={current || last} open={!!current} onClose={() => { setLast(current); setOpenId(null); }} onStatus={change} />
    </div>
  );
};

export default MyTasksPhone;
