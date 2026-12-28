import { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { usePageData } from '../../hooks/usePhonePage';
import { LoadFailed } from './HomeParts';
import { Loading } from './ListParts';
import { ProfileTop } from './ProfileParts';
import TeacherCards from './TeacherCards';
import TeacherDataForm from './TeacherDataForm';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// ملفي عند المشرف: بياناته الشخصية كلها، وزر لتعديلها
const TeacherProfilePhone = () => {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const { data, failed, load } = usePageData(`${user.id}:profile`, () => axios.get(`${API}/users/me/full`).then((r) => r.data));
  if (!data) return failed ? <LoadFailed /> : <Loading rows={[110, 200, 200]} testId="profile-loading" />;
  const submit = async (body) => {
    await axios.put(`${API}/users/me`, body);
    updateUser({ ...user, name: body.name, profile_image: body.profile_image });
    await load();
  };

  return (
    <div className="space-y-3" data-testid="profile-phone">
      {failed && <LoadFailed />}
      <ProfileTop role="sheikh" data={data} onEdit={() => setEditing(true)} />
      <TeacherCards own data={data} />
      <TeacherDataForm own data={data} open={editing} onClose={() => setEditing(false)} onSubmit={submit} />
    </div>
  );
};

export default TeacherProfilePhone;
