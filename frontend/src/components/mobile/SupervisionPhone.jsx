import axios from 'axios';
import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { RECORD_FILES } from '../../lib/supervision';
import { card, LoadFailed } from './HomeParts';
import { Loading } from './ListParts';
import { recordsText } from './RecordSheets';

const people = (n) => countAr(n, ['مشارك واحد', 'مشاركان', 'مشاركين', 'مشاركًا']);
const years = (n) => countAr(n, ['سنة واحدة', 'سنتين', 'سنوات', 'سنة']);
const records = (n) => (n ? recordsText(n) : 'لا سجلات بعد');

// ملف الإشراف الفني: ملفاته الأربعة وزيارات الدروس
const SupervisionPhone = () => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:supervision`, () => axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/supervision/summary`).then((r) => r.data));
  if (!data && !failed) return <Loading rows={[72, 72, 72, 72, 72]} testId="supervision-loading" />;
  const annual = data?.annual_competition;
  const files = [
    ['/annual-competition', RECORD_FILES.annual.title, annual && (annual.total ? `${people(annual.total)} في ${years(annual.years)}` : 'لا مشاركين بعد')],
    ['/technical-supervision/young-hafiz', RECORD_FILES.young_hafiz.title, data && records(data.young_hafiz)],
    ['/technical-supervision/tajweed', RECORD_FILES.tajweed.title, data && records(data.tajweed)],
    ['/technical-supervision/mufassal', RECORD_FILES.mufassal.title, data && records(data.mufassal)],
    ['/lesson-observations', 'متابعة الدروس', 'زيارات المشرف التربوي للحلقات'],
  ];
  return (
    <div className="space-y-3" data-testid="supervision-phone">
      {failed && <LoadFailed />}
      <ul className={`${card} divide-y divide-border`}>
        {files.map(([to, title, hint]) => (
          <li key={to}>
            <Link to={to} data-testid="supervision-file" className="min-h-[72px] px-4 py-3 flex items-center gap-3 active:bg-muted">
              <span className="flex-1 min-w-0"><b className="block text-foreground">{title}</b>{hint && <span className="block text-sm text-muted-foreground">{hint}</span>}</span>
              <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default SupervisionPhone;
