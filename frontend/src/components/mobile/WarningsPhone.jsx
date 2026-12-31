import axios from 'axios';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { LoadFailed } from './HomeParts';
import { Empty, Loading } from './ListParts';
import { WarningCard } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// إنذارات الطالب في الجوال: قائمة واحدة، الأحدث أولًا
const WarningsPhone = () => {
  const { user } = useAuth();
  const { data, failed } = usePageData(`${user.id}:warnings`, () => axios.get(`${API}/students/${user.id}/warnings`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[110, 110]} testId="warnings-loading" />;

  return (
    <div className="space-y-3" data-testid="warnings-phone">
      {failed && <LoadFailed />}
      {data.length === 0 ? <Empty icon={ShieldCheck}>سجلك نظيف، لا إنذارات عليك</Empty> : (
        <ul className="space-y-2">{data.map((w) => <WarningCard key={w.id} warning={w} own />)}</ul>
      )}
    </div>
  );
};

export default WarningsPhone;
