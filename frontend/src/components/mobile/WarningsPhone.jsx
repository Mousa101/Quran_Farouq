import axios from 'axios';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useKept, usePageData } from '../../hooks/usePhonePage';
import { LoadFailed } from './HomeParts';
import { Empty, Loading, Pick, Tiles } from './ListParts';
import { RED } from './PhoneSheet';
import { WarningCard } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const VIEWS = { high: (w) => w.severity === 'high', auto: (w) => w.auto_generated, admin: (w) => !w.auto_generated };

// الإنذارات في الجوال: الأعداد تصفّي، ونص الإنذار كله ظاهر بلا فتح
const WarningsPhone = () => {
  const { user } = useAuth();
  const [view, setView] = useKept('warnings-view', '');
  const [type, setType] = useKept('warnings-type', '');
  const { data, failed } = usePageData(`${user.id}:warnings`, () => axios.get(`${API}/students/${user.id}/warnings`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[52, 110, 110]} testId="warnings-loading" />;

  const types = [...new Set(data.map((w) => w.type_label))];
  const list = data.filter((w) => (!view || VIEWS[view](w)) && (!types.includes(type) || w.type_label === type));
  const count = (key) => data.filter(VIEWS[key]).length;

  return (
    <div className="space-y-3" data-testid="warnings-phone">
      {failed && <LoadFailed />}
      {data.length === 0 ? <Empty icon={ShieldCheck}>سجلك نظيف، لا إنذارات عليك</Empty> : (
        <>
          <Tiles label="تصفية الإنذارات" testId="warnings-view" value={view} onChange={setView} tiles={[
            ['', 'الكل', data.length], ['high', 'شديدة', count('high'), RED], ['auto', 'تلقائية', count('auto')], ['admin', 'من الإدارة', count('admin')],
          ]} />
          {types.length > 1 && <Pick value={types.includes(type) ? type : ''} onChange={setType} label="نوع الإنذار" testId="warnings-type" className="block" options={[['', 'كل الأنواع'], ...types.map((t) => [t, t])]} />}
          {list.length === 0 ? <Empty icon={ShieldCheck}>لا شيء هنا</Empty> : (
            <ul className="space-y-2">{list.map((w) => <WarningCard key={w.id} warning={w} />)}</ul>
          )}
        </>
      )}
    </div>
  );
};

export default WarningsPhone;
