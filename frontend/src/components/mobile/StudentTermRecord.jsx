import { formatDate } from '../../lib/utils';
import { dailyTotals, formatMinutes, PRAYERS, PRAYERS_MAX, SITTING_DAYS_MAX } from '../../lib/trackingWeek';
import { recitedParts, recitedResult, STATUS_TEXT } from './StudentLogs';

const Table = ({ title, head, rows, empty }) => (
  <section className="mt-5">
    <h2 className="mb-1.5 text-base font-bold">{title}</h2>
    {rows.length === 0 ? <p className="text-sm">{empty}</p> : (
      <table className="w-full border-collapse text-xs">
        <thead><tr>{head.map((h) => <th key={h} className="border border-neutral-400 bg-neutral-100 px-1.5 py-1 text-right font-bold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="break-inside-avoid">{r.map((c, k) => <td key={k} className="border border-neutral-400 px-1.5 py-1 align-top">{c}</td>)}</tr>)}</tbody>
      </table>
    )}
  </section>
);

// سجل الطالب في الفصل الجاري: للطباعة أو الحفظ PDF فقط، لا يظهر على الشاشة
const StudentTermRecord = ({ student, group, points, term, attendance, recitations, sheets }) => {
  const start = String(term?.start_date || '').slice(0, 10);
  const end = String(term?.end_date || '').slice(0, 10);
  // السجل المختوم برقم فصل يتبع فصله، وما قبله يُعرف بتاريخه
  const inTerm = (row, date) => (term && row.term_id ? row.term_id === term.id : (!start || date >= start) && (!end || date <= end));
  const days = attendance.filter((a) => inTerm(a, a.date));
  const recs = recitations.filter((r) => inTerm(r, r.day));
  const weeks = sheets.filter((s) => inTerm(s, s.week_start));
  const count = (status) => days.filter((a) => a.status === status).length;
  return (
    <article className="hidden print:block text-black" data-testid="student-record">
      <h1 className="text-xl font-bold">سجل الطالب: {student.name}</h1>
      <p className="mt-1 text-sm">{['مركز الفاروق القرآني', group?.name, term?.name].filter(Boolean).join(' · ')}</p>
      <p className="mt-1 text-sm">{[student.school_name && `المدرسة: ${student.school_name}`, `مجموع النقاط: ${points}`, `حضور ${count('present')}، غياب ${count('absent')}، بعذر ${count('excused')}`].filter(Boolean).join(' · ')}</p>
      <Table title="التسميع" empty="لا يوجد تسميع في هذا الفصل." head={['التاريخ', 'ما سمّعه', 'النتيجة', 'النقاط']}
        rows={recs.map((r) => [formatDate(r.day), recitedParts(r).map((p) => `${p.text}${p.failed ? ' (لم يجتزها)' : ''}`).join('، ') || '-', recitedResult(r)[0], r.points_earned || 0])} />
      <Table title="الحضور" empty="لا يوجد حضور مسجّل في هذا الفصل." head={['التاريخ', 'الحالة', 'سبب العذر']}
        rows={days.map((a) => [formatDate(a.date, { withWeekday: true }), STATUS_TEXT[a.status]?.[0] || a.status, a.excuse_reason || ''])} />
      <Table title="ورق المتابعة" empty="لا يوجد ورق متابعة في هذا الفصل." head={['الأسبوع', ...PRAYERS.map((p) => p.label), 'الصلوات', 'أيام الجلوس', 'ساعات الجلوس', 'النقاط']}
        rows={weeks.map((s) => {
          const daily = s.data?.daily;
          return [formatDate(s.week_start), ...PRAYERS.map((p) => (daily ? daily.filter((d) => d[p.key]).length : '-')), `${s.data?.prayers_count || 0}/${PRAYERS_MAX}`, `${s.data?.quran_sitting_days || 0}/${SITTING_DAYS_MAX}`,
            daily ? formatMinutes(dailyTotals(daily).quranMinutes) : '-', s.points_earned || 0];
        })} />
    </article>
  );
};

export default StudentTermRecord;
