import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, ClipboardList, MoreVertical, RefreshCw, Trash2, User, Users } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { sardText } from '../../lib/recitation';
import DayBar from './DayBar';

const STATUS = {
  not_recorded: { label: 'لم يُسجّل', dot: 'bg-slate-400', text: 'text-muted-foreground' },
  recited: { label: 'سمّع', dot: 'bg-emerald-600', text: 'text-brand' },
  did_not_recite: { label: 'لم يسمّع', dot: 'bg-red-400/80', text: 'text-red-700 dark:text-red-300/90' },
  absent: { label: 'غائب', dot: 'bg-orange-300/70', text: 'text-orange-700 dark:text-orange-200/80' },
};

// ما سُمّع في سطر واحد: حفظ ثم مراجعة ثم سرد ثم النقاط
const summary = (rec) => {
  if (rec.did_not_recite) return 'لم يسمّع';
  const parts = [];
  if (rec.has_new_memorization || rec.juz_number) {
    const pages = rec.page_from && rec.page_to ? ` ص ${rec.page_from === rec.page_to ? rec.page_from : `${rec.page_from}-${rec.page_to}`}` : '';
    parts.push(`حفظ: جزء ${rec.juz_number || '-'}${pages}`);
  }
  if (rec.review_juz?.length) parts.push(`مراجعة: ${[...rec.review_juz].sort((a, b) => a - b).join('، ')}`);
  if (rec.partial_review_pages > 0) parts.push(`مراجعة ${rec.partial_review_pages} ص من جزء ${rec.partial_review_juz}`);
  if (sardText(rec)) parts.push(sardText(rec));
  return [...parts, `${rec.points_earned || 0} نقطة`].join(' · ');
};

// تسجيل التسميع في الجوال: سطر لكل طالب بزرّين، والباقي في قائمة الطالب
const RecitationsPhone = ({
  dayBar, students, statusOf, isAbsent, recitations, planStatuses, saving, readOnly, canAssess, onRecite, onNotRecited, onPlan, onDelete,
}) => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('');
  const [menuFor, setMenuFor] = useState(null);
  const count = (key) => students.filter((s) => statusOf(s.id) === key).length;
  const list = filter ? students.filter((s) => statusOf(s.id) === filter) : students;

  return (
    <div className="space-y-3" data-testid="recitations-phone">
      <DayBar {...dayBar} readOnly={readOnly} />

      {students.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground"><Users className="w-12 h-12 mx-auto mb-3 opacity-50" />لا يوجد طلاب في هذه المجموعة</div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="تصفية حسب الحالة">
            {Object.entries(STATUS).map(([key, s]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(filter === key ? '' : key)} data-testid={`filter-${key}`}
                className={`rounded-xl border py-1.5 text-center ${filter === key ? 'border-foreground/40 bg-muted' : 'border-border bg-card'}`}>
                <span className={`block text-lg font-bold leading-6 ${s.text}`}>{count(key)}</span>
                <span className="block text-[11px] text-muted-foreground">{s.label}</span>
              </button>
            ))}
          </div>

          {list.length === 0 ? <p className="text-center py-10 text-sm text-muted-foreground">لا أحد في هذه الحالة</p> : (
          <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
            {list.map((student) => {
              const status = statusOf(student.id);
              const recs = recitations[student.id] || [];
              const plan = planStatuses[student.id];
              const canRecord = !isAbsent(student.id) && !readOnly;
              const todo = canRecord && recs.length === 0;
              // المسجَّل: النقر على الطالب يفتح خياراته (تسميع آخر، حذف...). وغير المسجَّل: يفتح نموذج التسميع
              const onName = todo ? () => onRecite(student) : () => setMenuFor(student.id);
              return (
                <li key={student.id} className="flex items-center gap-1.5 pr-3 pl-1 min-h-[68px]" data-testid="recitation-row">
                  <button type="button" onClick={onName} disabled={saving} className="flex-1 min-w-0 py-2 flex items-center gap-2.5 text-right">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS[status].dot}`} />
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground leading-5 line-clamp-2">{student.name}</span>
                      {(recs.length ? recs.map((rec) => [rec.id, summary(rec)]) : [['status', STATUS[status].label]]).map(([key, text]) => (
                        <span key={key} className={`block text-xs leading-5 ${STATUS[status].text}`}>{text}</span>
                      ))}
                      {plan?.status === 'behind' && <span className="block text-xs leading-5 text-red-700 dark:text-red-300/90">متأخر عن الخطة {plan.behind_by} ص</span>}
                    </span>
                  </button>
                  {todo && (
                    <>
                      <button type="button" onClick={() => onRecite(student)} disabled={saving} data-testid={`recite-${student.id}`}
                        className="btn-brand h-11 w-[68px] rounded-xl text-sm font-bold shrink-0 disabled:opacity-50">سمّع</button>
                      <button type="button" onClick={() => onNotRecited(student)} disabled={saving} data-testid={`not-recited-${student.id}`}
                        className="h-11 w-[72px] rounded-xl border border-border text-foreground text-sm font-bold shrink-0 active:bg-muted disabled:opacity-50">لم يسمّع</button>
                    </>
                  )}
                  <DropdownMenu dir="rtl" open={menuFor === student.id} onOpenChange={(o) => setMenuFor(o ? student.id : null)}>
                    <DropdownMenuTrigger className="w-9 h-11 rounded-xl flex items-center justify-center text-muted-foreground active:bg-muted shrink-0" aria-label={`خيارات ${student.name}`}>
                      <MoreVertical className="w-5 h-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-[210px] max-w-[300px] [&>[role=menuitem]]:min-h-[48px] [&>[role=menuitem]]:gap-3 [&>[role=menuitem]]:text-base">
                      {canRecord && recs.length > 0 && <DropdownMenuItem onSelect={() => onRecite(student)}><BookOpen className="w-5 h-5 shrink-0" />تسميع آخر</DropdownMenuItem>}
                      <DropdownMenuItem onSelect={() => onPlan(student)}><ClipboardList className="w-5 h-5 shrink-0" />خطة الحفظ</DropdownMenuItem>
                      {canAssess && <DropdownMenuItem onSelect={() => navigate(`/initial-assessment?student=${student.id}`)}><RefreshCw className="w-5 h-5 shrink-0" />إعادة تقييم</DropdownMenuItem>}
                      <DropdownMenuItem onSelect={() => navigate(`/student/${student.id}`)}><User className="w-5 h-5 shrink-0" />صفحة الطالب</DropdownMenuItem>
                      {!readOnly && recs.length > 0 && <DropdownMenuSeparator />}
                      {!readOnly && recs.map((rec) => (
                        <DropdownMenuItem key={rec.id} onSelect={() => onDelete(rec, student)} className="text-red-700 dark:text-red-300/90">
                          <Trash2 className="w-5 h-5 shrink-0" />{recs.length > 1 ? <span className="text-sm">حذف: {summary(rec)}</span> : 'حذف التسميع'}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
          )}
        </>
      )}
    </div>
  );
};

export default RecitationsPhone;
