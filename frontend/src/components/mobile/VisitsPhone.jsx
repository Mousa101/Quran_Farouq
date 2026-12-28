import { useState } from 'react';
import axios from 'axios';
import { ChevronLeft, Eye, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { formatDate } from '../../lib/utils';
import { TextArea } from './FormParts';
import { card, LoadFailed } from './HomeParts';
import { Empty, Loading, secondary } from './ListParts';
import { AMBER, MainButton } from './PhoneSheet';
import VisitReport from './VisitReport';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const get = (path) => axios.get(`${API}${path}`).then((r) => r.data);

const VisitRow = ({ visit: v, onOpen }) => (
  <li>
    <button type="button" onClick={onOpen} data-testid="visit-row" className="w-full min-h-[72px] px-3 py-2.5 flex items-center gap-3 text-right active:bg-muted">
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-foreground">{formatDate(v.date)}</span>
        <span className="block truncate text-sm text-muted-foreground">{[v.group_name, v.lesson_type].filter(Boolean).join(' · ')}</span>
        {!v.acknowledged_at && <span className={`block text-xs leading-5 font-bold ${AMBER}`}>بانتظار اطّلاعك</span>}
      </span>
      {v.score && (
        <span className="shrink-0 text-center">
          <span className="block text-lg font-bold leading-6 text-foreground">{v.score.percent}%</span>
          <span className="block text-xs text-muted-foreground">{v.score.grade}</span>
        </span>
      )}
      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
    </button>
  </li>
);

const Reply = ({ visit: v, onDone }) => {
  const [comment, setComment] = useState(v.teacher_comment || '');
  const [busy, save] = useSave();
  const acknowledge = async () => {
    const ok = await save(() => axios.patch(`${API}/lesson-observations/${v.id}/acknowledge`, { comment }), 'لم يُحفظ اطّلاعك');
    if (!ok) return;
    toast.success(v.acknowledged_at ? 'حُفظ تعليقك' : 'أُبلغت الإدارة باطّلاعك');
    onDone();
  };
  return (
    <>
      <TextArea label="تعليقك للإدارة (اختياري)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} data-testid="visit-comment" />
      <div className="flex gap-2">
        <MainButton onClick={acknowledge} busy={busy} disabled={!!v.acknowledged_at && comment.trim() === (v.teacher_comment || '')} data-testid="visit-ack">{v.acknowledged_at ? 'حفظ التعليق' : 'اطّلعت على التقرير'}</MainButton>
        <button type="button" onClick={() => window.print()} data-testid="visit-print" className={`${secondary} h-[52px] rounded-2xl px-4`}><Printer className="w-5 h-5" />طباعة</button>
      </div>
    </>
  );
};

// زيارات الدروس في الجوال (المشرف): تقارير الإدارة عن حلقاته. التقرير صفحة كاملة ليُقرأ ويُطبع كله، والرجوع يعيد إلى القائمة
const VisitsPhone = () => {
  const { user } = useAuth();
  const [openId, open, close] = useOpenItem('visit');
  const { data, failed, load } = usePageData(`${user.id}:visits`, async () => {
    const [list, criteria] = await Promise.all([get('/lesson-observations'), get('/lesson-observations/criteria')]);
    return { visits: list.observations, criteria };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[72, 72, 72]} testId="visits-loading" />;

  const visit = data.visits.find((v) => v.id === openId);
  if (visit) return <VisitReport key={visit.id} visit={visit} criteria={data.criteria}><Reply visit={visit} onDone={() => { load(); close(); }} /></VisitReport>;
  return (
    <div className="space-y-3" data-testid="visits-phone">
      {failed && <LoadFailed />}
      {data.visits.length === 0 ? <Empty icon={Eye}>لا توجد تقارير زيارات بعد</Empty> : (
        <ul className={`${card} divide-y divide-border overflow-hidden`}>
          {data.visits.map((v) => <VisitRow key={v.id} visit={v} onOpen={() => open(v.id)} />)}
        </ul>
      )}
    </div>
  );
};

export default VisitsPhone;
