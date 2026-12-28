import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { BookOpen, CheckCircle2, Sparkles, UserCheck, Users } from 'lucide-react';
import StudentLink from '../StudentLink';
import { useAuth } from '../../context/AuthContext';
import { canOpenRoute } from '../../lib/permissions';
import DayBar from './DayBar';

export const CHOICES = [
  { status: 'present', label: 'حاضر', on: 'btn-brand border-transparent' },
  { status: 'absent', label: 'غائب', on: 'bg-[hsl(355_36%_34%)] border-transparent text-rose-50' },
  { status: 'excused', label: 'معذور', on: 'bg-[hsl(35_42%_30%)] border-transparent text-amber-50' },
];

// تسجيل الحضور في الجوال: سطر لكل طالب وثلاثة أزرار كبيرة، والحفظ فوري عند النقر
const AttendancePhone = ({
  dayBar, students, attendance, excuseReasons, saving, savingIds, readOnly, groupId, onMark, onExcuse, onMarkRest, onInteraction,
}) => {
  const { user } = useAuth();
  const count = (status) => students.filter((s) => attendance[s.id] === status).length;
  const rest = students.filter((s) => !attendance[s.id]);

  return (
    <div className="space-y-3" data-testid="attendance-phone">
      <DayBar {...dayBar} readOnly={readOnly} />

      {students.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground"><Users className="w-12 h-12 mx-auto mb-3 opacity-50" />لا يوجد طلاب في هذه المجموعة</div>
      ) : (
        <>
          <div className="flex items-center gap-2 min-h-[44px]">
            <p className="flex-1 text-sm text-muted-foreground" data-testid="attendance-counts">
              <b className="text-brand">{count('present')}</b> حاضر · <b className="text-red-700 dark:text-red-300/90">{count('absent')}</b> غائب · <b className="text-amber-700 dark:text-amber-200/80">{count('excused')}</b> معذور
            </p>
            {rest.length === 0 ? (
              <span className="text-sm font-bold text-brand flex items-center gap-1"><CheckCircle2 className="w-5 h-5" />اكتمل</span>
            ) : !readOnly && (
              <button type="button" onClick={() => onMarkRest(rest)} disabled={saving} data-testid="mark-rest"
                className="h-11 px-4 rounded-xl btn-brand text-sm font-bold flex items-center gap-1.5 disabled:opacity-50">
                <UserCheck className="w-4 h-4" />{rest.length === students.length ? 'الكل حاضر' : `الباقي حاضر (${rest.length})`}
              </button>
            )}
          </div>

          <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
            {students.map((student) => {
              const status = attendance[student.id];
              const busy = savingIds.includes(student.id);
              return (
                <li key={student.id} className="px-3 py-2.5 flex items-center gap-2" data-testid="attendance-row">
                  <div className="flex-1 min-w-0">
                    <StudentLink studentId={student.id} name={student.name} className="block w-full font-bold text-foreground leading-6 line-clamp-2" />
                    {status === 'present' && !readOnly ? (
                      <button type="button" onClick={() => onInteraction(student)} className="text-xs text-pink-700 dark:text-pink-300/80 flex items-center gap-1 h-6">
                        <Sparkles className="w-3.5 h-3.5" />نقاط تفاعل
                      </button>
                    ) : (
                      <p className="text-xs text-muted-foreground h-6 leading-6 truncate">
                        {status === 'excused' ? (excuseReasons[student.id] || 'معذور') : status === 'absent' ? 'غائب' : status === 'present' ? 'حاضر' : 'لم يُسجّل'}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0" role="group" aria-label={`حضور ${student.name}`}>
                    {CHOICES.map((c) => (
                      <button key={c.status} type="button" disabled={busy || readOnly} aria-pressed={status === c.status}
                        data-testid={`${c.status}-${student.id}`}
                        onClick={() => (c.status === 'excused' ? onExcuse(student) : onMark(student.id, c.status))}
                        className={`w-[54px] h-12 rounded-xl border text-[13px] font-bold ${status === c.status ? c.on : 'border-border bg-background text-foreground active:bg-muted'} ${busy ? 'opacity-60' : ''}`}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>

          {rest.length === 0 && !readOnly && canOpenRoute(user, '/recitations') && (
            <Link to={`/recitations?group=${groupId}&date=${format(dayBar.date, 'yyyy-MM-dd')}`} className="h-14 rounded-2xl btn-brand font-bold flex items-center justify-center gap-2" data-testid="to-recitations">
              <BookOpen className="w-5 h-5" />انتقل إلى التسميع
            </Link>
          )}
        </>
      )}
    </div>
  );
};

export default AttendancePhone;
