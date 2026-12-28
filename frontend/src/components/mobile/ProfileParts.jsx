import { useRef } from 'react';
import { differenceInYears } from 'date-fns';
import { Camera, Loader2, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { avatarSrc, onAvatarError, readImageFile } from '../../lib/avatar';
import { formatDate } from '../../lib/utils';
import { secondary } from './ListParts';

// أجزاء «ملفي» المشتركة بين الطالب والمشرف

const MAX_MB = 5;
const photoLook = 'w-20 h-20 rounded-full object-cover border border-border shrink-0';

export const ProfileTop = ({ data, role, onEdit }) => (
  <>
    <div className="flex items-center gap-4 px-1 py-2">
      <img src={avatarSrc(data.profile_image, role)} onError={onAvatarError(role)} alt="صورتي" className={photoLook} />
      <h2 className="flex-1 min-w-0 text-xl font-bold leading-7 text-foreground break-words">{data.name}</h2>
    </div>
    <button type="button" onClick={onEdit} data-testid="profile-edit" className={`${secondary} w-full`}><Pencil className="w-4 h-4" />تعديل بياناتي</button>
  </>
);

export const birthText = (date) => {
  if (!date) return null;
  const born = new Date(date);
  return `${formatDate(date)}${Number.isNaN(born.getTime()) ? '' : ` (${differenceInYears(new Date(), born)} سنة)`}`;
};

// reading: تُقرأ الصورة الآن، فلا يُحفظ النموذج قبل أن تصل
export const PhotoField = ({ value, onChange, role, reading, setReading }) => {
  const picker = useRef(null);
  const choose = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('اختر صورة'); return; }
    if (file.size > MAX_MB * 1024 * 1024) { toast.error(`الصورة أكبر من ${MAX_MB} ميجابايت`); return; }
    setReading(true);
    try { onChange(await readImageFile(file)); } catch { toast.error('لم نستطع قراءة الصورة. جرّب صورة أخرى'); } finally { setReading(false); }
  };
  return (
    <div className="flex items-center gap-3">
      <img src={avatarSrc(value, role)} onError={onAvatarError(role)} alt="الصورة الشخصية" className={photoLook} />
      <button type="button" onClick={() => picker.current.click()} disabled={reading} data-testid="profile-photo" className={`${secondary} flex-1`}>{reading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}{value ? 'تغيير الصورة' : 'إضافة صورة'}</button>
      {value && <button type="button" onClick={() => onChange('')} aria-label="إزالة الصورة" data-testid="profile-photo-remove" className={`${secondary} w-12 shrink-0`}><Trash2 className="w-5 h-5" /></button>}
      <input ref={picker} type="file" accept="image/*" onChange={choose} className="hidden" data-testid="profile-photo-input" />
    </div>
  );
};
