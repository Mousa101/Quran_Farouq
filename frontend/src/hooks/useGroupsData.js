import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { usePageData } from './usePhonePage';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// المجموعات والمشرفون والطلاب معًا، لصفحتي إدارة المجموعات وإدارة الطلاب
export const useGroupsData = () => {
  const { user } = useAuth();
  return usePageData(`${user.id}:groups`, async () => {
    const [groups, sheikhs, students] = await Promise.all(['/groups', '/sheikhs', '/users?role=student'].map((p) => axios.get(`${API}${p}`).then((r) => r.data || [])));
    students.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return { groups, sheikhs, students };
  });
};
