import { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { LoadFailed } from './HomeParts';
import { Loading } from './ListParts';
import { ProfileTop } from './ProfileParts';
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
      <ProfileTop role="student" data={data} onEdit={() => setEditing(true)} />
      <PersonalCards own data={data} group={data.group} />
      <StudentDataForm own data={data} open={editing} onClose={() => setEditing(false)} onSubmit={submit} />
    </div>
  );
};

export default ProfilePhone;
