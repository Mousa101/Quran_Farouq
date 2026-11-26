import { useEffect, useState } from 'react';
import axios from 'axios';
import { Label } from './ui/label';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const SOURCE_LABELS = { center: 'طالب في المركز', community: 'من المجتمع المحلي' };

// نص قصير لعمود «المصدر» في الجداول
export const originText = (r) => {
  if (r.source === 'community') return SOURCE_LABELS.community;
  if (r.source === 'center' || r.group_name) return `طالب في المركز${r.group_name ? ` · ${r.group_name}` : ''}`;
  return '—';
};

let groupsCache = null;

// المشارك باسم المركز: طالب في المركز (مع مجموعته) أو من المجتمع المحلي
const ParticipantOrigin = ({ value, onChange, isDark, muted = 'text-slate-400' }) => {
  const [groups, setGroups] = useState(groupsCache || []);
  useEffect(() => {
    if (groupsCache) return;
    axios.get(`${API}/groups`).then((r) => { groupsCache = r.data || []; setGroups(groupsCache); }).catch(() => {});
  }, []);
  const sel = `w-full h-10 px-3 rounded-md border ${isDark ? 'bg-slate-800 border-slate-700 text-white' : 'border-slate-300'}`;
  return (
    <>
      <div>
        <Label className={muted}>المشارك</Label>
        <select value={value.source || ''} className={sel} data-testid="origin-source"
          onChange={(e) => onChange({ ...value, source: e.target.value, group_id: e.target.value === 'center' ? value.group_id : '' })}>
          <option value="">تلقائيًا (حسب الربط بحساب الطالب)</option>
          <option value="center">{SOURCE_LABELS.center}</option>
          <option value="community">{SOURCE_LABELS.community}</option>
        </select>
      </div>
      <div>
        <Label className={muted}>المجموعة</Label>
        <select value={value.group_id || ''} className={sel} disabled={value.source !== 'center'} data-testid="origin-group"
          onChange={(e) => onChange({ ...value, group_id: e.target.value })}>
          <option value="">{value.source === 'center' ? 'مجموعته الحالية (إن كان مرتبطًا)' : '—'}</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
    </>
  );
};

export default ParticipantOrigin;
