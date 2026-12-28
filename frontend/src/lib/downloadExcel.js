import axios from 'axios';

// ينزّل ملف Excel من الخادم ويحفظه بهذا الاسم
export const downloadExcel = async (path, params, name) => {
  const res = await axios.get(`${process.env.REACT_APP_BACKEND_URL}/api${path}`, { params, responseType: 'blob' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(new Blob([res.data]));
  link.download = `${name.replace(/[\\/:*?"<>|\s]+/g, ' ').trim()}.xlsx`; // رموز لا تقبلها أسماء الملفات
  link.click();
};
