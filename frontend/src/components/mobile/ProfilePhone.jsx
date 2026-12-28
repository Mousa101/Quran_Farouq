import { useState } from 'react';
import axios from 'axios';
import { Pencil } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { avatarSrc, onAvatarError } from '../../lib/avatar';
import { LoadFailed } from './HomeParts';
import { Loading, secondary } from './ListParts';
import StudentDataForm from './StudentDataForm';
import { PersonalCards } from './StudentParts';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// ملفي في الجوال: بيانات الطالب الشخصية كلها في مكان واحد، وزر لتعديلها
const ProfilePhone = () => {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const { data, failed, load } = usePageData(`${user.id}:profile`, async () => {
    const [profile, groups] = await Promise.all([axios.get(`${API}/students/me/profile`), axios.get(`${API}/groups`)]);
    return { ...profile.data, group: groups.data.find((g) => g.id === profile.data.group_id)?.name };
  });
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[110, 150, 200, 150]} testId="profile-loading" />;
  const submit = async (body) => {
    await axios.put(`${API}/students/me/profile`, body);
    updateUser({ ...user, name: body.name, profile_image: body.profile_image });
    await load();
  };

  return (
    <div className="space-y-3" data-testid="profile-phone">
      {failed && <LoadFailed />}
      <div className="flex items-center gap-4 px-1 py-2">
        <img src={avatarSrc(data.profile_image, 'student')} onError={onAvatarError('student')} alt="صورتي" className="w-20 h-20 rounded-full object-cover border border-border shrink-0" />
        <h2 className="flex-1 min-w-0 text-xl font-bold leading-7 text-foreground break-words">{data.name}</h2>
      </div>
      <button type="button" onClick={() => setEditing(true)} data-testid="profile-edit" className={`${secondary} w-full`}><Pencil className="w-4 h-4" />تعديل بياناتي</button>
      <PersonalCards own data={data} group={data.group} />
      <StudentDataForm own data={data} open={editing} onClose={() => setEditing(false)} onSubmit={submit} />
    </div>
  );
};

export default ProfilePhone;
