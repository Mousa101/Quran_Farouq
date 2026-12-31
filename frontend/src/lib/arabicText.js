// تطبيع عربي بسيط للبحث والمطابقة: يوحّد الهمزات والتاء المربوطة والألف المقصورة ويحذف التشكيل
export const normAr = (s) => (s || '').toString().toLowerCase()
  .replace(/[ً-ْـ]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/\s+/g, ' ').trim();
