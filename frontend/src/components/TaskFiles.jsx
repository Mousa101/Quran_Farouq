import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Download, File, FileArchive, FileAudio, FileImage, FileSpreadsheet, FileText, Loader2, Paperclip, X } from 'lucide-react';
import { toast } from 'sonner';
import { useIsPhone } from '../hooks/useIsPhone';
import { countAr } from '../lib/arabicCount';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// مرفقات المهمة، للموقع والتطبيق. الحدود والأنواع نفسها في الخادم (TASK_FILE_TYPES)
const MAX_FILES = 10;
const MAX_MB = 10;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.mp3,.m4a,.zip';

const ICONS = [[/^image\//, FileImage], [/^audio\//, FileAudio], [/zip/, FileArchive], [/sheet|excel/, FileSpreadsheet], [/pdf|word|text|presentation|powerpoint/, FileText]];
const isImage = (file) => file.type.startsWith('image/');
const isPdf = (file) => file.type === 'application/pdf';
export const sizeText = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
export const filesText = (files) => countAr(files.length, ['ملف مرفق', 'ملفان مرفقان', 'ملفات مرفقة', 'ملفًا مرفقًا']);

const FileLabel = ({ file }) => {
  const Icon = ICONS.find(([type]) => type.test(file.type))?.[1] || File;
  return (
    <>
      <Icon className="w-5 h-5 text-brand shrink-0" />
      <span className="flex-1 min-w-0 text-right">
        <span className="block text-sm font-bold text-foreground break-words [overflow-wrap:anywhere] leading-5"><bdi>{file.name}</bdi></span>
        <span dir="ltr" className="block text-right text-xs text-muted-foreground">{sizeText(file.size)}</span>
      </span>
    </>
  );
};

const box = 'rounded-2xl border border-border bg-background/40 divide-y divide-border overflow-hidden';

// في التطبيق يحوّلها nativeApp.js إلى حفظ على الهاتف ثم «فتح» أو «مشاركة»
export const download = (url, name) => {
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
};

// الصورة تُعرض هنا، وPDF أيضًا على الكمبيوتر، والباقي يُنزَّل
const TaskFiles = ({ files }) => {
  const [loading, setLoading] = useState('');
  const [shown, setShown] = useState(null); // { file, url }
  const isPhone = useIsPhone();
  if (!files?.length) return null;

  const open = async (file) => {
    setLoading(file.id);
    try {
      const { data } = await axios.get(`${API}/tasks/files/${file.id}`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      if (isImage(file) || (isPdf(file) && !isPhone)) setShown({ file, url });
      else { download(url, file.name); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    } catch (e) {
      toast.error(e.response ? 'الملف لم يعد متاحًا لك' : 'لم يُفتح الملف. تأكد من الاتصال بالإنترنت');
    } finally { setLoading(''); }
  };
  const close = () => { URL.revokeObjectURL(shown.url); setShown(null); };

  return (
    <>
      <div className={box} data-testid="task-files">
        {files.map((f) => (
          <button key={f.id} type="button" disabled={!!loading} onClick={() => open(f)} data-testid="task-file" className="w-full min-h-[56px] px-4 py-2 flex items-center gap-3 active:bg-muted hover:bg-muted/60">
            <FileLabel file={f} />
            {loading === f.id ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground shrink-0" /> : <span className="text-sm font-bold text-brand shrink-0">فتح</span>}
          </button>
        ))}
      </div>
      <Dialog open={!!shown} onOpenChange={(o) => { if (!o) close(); }}>
        {shown && (
          <DialogContent dir="rtl" data-testid="task-file-view" className={`p-0 gap-0 overflow-hidden border-border bg-card rounded-2xl ${isPdf(shown.file) ? 'max-w-4xl' : 'max-w-[calc(100vw-1.5rem)] sm:max-w-3xl'}`}>
            <DialogTitle className="py-4 pr-4 pl-14 md:pr-12 md:pl-4 text-right text-base font-bold text-foreground break-words [overflow-wrap:anywhere]"><bdi>{shown.file.name}</bdi></DialogTitle>
            <DialogDescription className="sr-only">عرض الملف المرفق بالمهمة</DialogDescription>
            {isImage(shown.file)
              ? <img src={shown.url} alt={shown.file.name} className="w-full max-h-[70dvh] object-contain bg-black/20" />
              : <iframe src={shown.url} title={shown.file.name} className="w-full h-[75dvh] border-0" />}
            <div className="p-3">
              <button type="button" onClick={() => download(shown.url, shown.file.name)} data-testid="task-file-download" className="w-full h-12 rounded-xl border border-border text-foreground font-bold flex items-center justify-center gap-2 active:bg-muted hover:bg-muted/60"><Download className="w-5 h-5" />تنزيل</button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
};

// إرفاق الملفات في نموذج المهمة (المدير): يُرفع كل ملف فور اختياره. onChange يستقبل دالة (القائمة) => قائمة
export const TaskFilesField = ({ files, onChange, onBusy }) => {
  const [uploading, setUploading] = useState('');
  const input = useRef(null);
  const alive = useRef(true);
  const busy = useRef(onBusy);
  busy.current = onBusy;
  useEffect(() => { alive.current = true; return () => { alive.current = false; busy.current(false); }; }, []);

  const choose = async (e) => {
    const picked = [...e.target.files];
    e.target.value = ''; // يسمح باختيار الملف نفسه مرة أخرى
    const room = MAX_FILES - files.length;
    if (picked.length > room) toast.error(`الحد ${MAX_FILES} ملفات للمهمة`);
    onBusy(true);
    for (const file of picked.slice(0, room)) {
      if (!alive.current) return;
      if (file.size > MAX_MB * 1048576) { toast.error(`«${file.name}» أكبر من ${MAX_MB} ميغابايت`); continue; }
      setUploading(file.name);
      const body = new FormData();
      body.append('file', file);
      try {
        const { data } = await axios.post(`${API}/tasks/files`, body);
        if (alive.current) onChange((list) => [...list, data]);
      } catch (err) {
        const detail = err.response?.data?.detail;
        toast.error(typeof detail === 'string' ? detail : `لم يُرفع «${file.name}». تأكد من الاتصال بالإنترنت`);
      }
    }
    if (alive.current) { setUploading(''); onBusy(false); }
  };

  return (
    <div className="space-y-2" data-testid="task-files-field">
      {files.length > 0 && (
        <ul className={box}>
          {files.map((f) => (
            <li key={f.id} className="min-h-[56px] pr-4 pl-1 py-1 flex items-center gap-3" data-testid="task-file-added">
              <FileLabel file={f} />
              <button type="button" onClick={() => onChange((list) => list.filter((x) => x.id !== f.id))} aria-label={`إزالة ${f.name}`} data-testid="task-file-remove" className="w-11 h-11 rounded-xl flex items-center justify-center text-muted-foreground shrink-0 active:bg-muted hover:bg-muted/60"><X className="w-5 h-5" /></button>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" multiple accept={ACCEPT} onChange={choose} className="hidden" data-testid="task-file-input" />
      {files.length < MAX_FILES && (
        <button type="button" disabled={!!uploading} onClick={() => input.current.click()} data-testid="task-file-attach" className="min-h-[44px] max-w-full px-2 flex items-center gap-2 text-sm font-bold text-muted-foreground disabled:opacity-60">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Paperclip className="w-4 h-4 shrink-0" />}
          <span className="truncate">{uploading ? `يُرفع ${uploading}` : 'إرفاق ملفات'}</span>
        </button>
      )}
    </div>
  );
};

export default TaskFiles;
