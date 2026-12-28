import { parseISO } from 'date-fns';

// اليوم بتوقيت الأردن (YYYY-MM-DD)، كما يحسبه الخادم
export const jordanToday = () => new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);

// ?date= في الرابط: يوم صحيح غير مستقبلي، وإلا فاليوم
export const dayFromParams = (params) => {
  const value = params.get('date') || '';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISO(value) : null;
  return day && !Number.isNaN(day.getTime()) && day <= new Date() ? day : new Date();
};
