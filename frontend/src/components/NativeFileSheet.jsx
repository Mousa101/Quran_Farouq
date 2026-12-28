import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileCheck2, FolderOpen, Share2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { FILE_SAVED_EVENT, openSavedFile, shareSavedFile } from '../lib/nativeApp';

// داخل تطبيق أندرويد فقط: بعد حفظ ملف (Excel / Word / صورة) نعرض فتحه أو مشاركته.
const NativeFileSheet = () => {
  const [file, setFile] = useState(null);

  useEffect(() => {
    const onSaved = (event) => {
      if (event.detail?.error) toast.error('تعذّر حفظ الملف على الهاتف');
      else setFile(event.detail);
    };
    window.addEventListener(FILE_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(FILE_SAVED_EVENT, onSaved);
  }, []);

  const open = async () => {
    const { opened } = await openSavedFile(file);
    if (opened) setFile(null);
    else toast.error('لا يوجد على الهاتف برنامج يفتح هذا الملف — يمكنك مشاركته');
  };

  const share = async () => {
    await shareSavedFile(file);
    setFile(null);
  };

  return (
    <Dialog open={!!file} onOpenChange={(isOpen) => !isOpen && setFile(null)}>
      <DialogContent dir="rtl" className="max-w-[calc(100vw-2rem)] rounded-xl sm:max-w-sm" data-testid="native-file-sheet">
        <DialogHeader className="text-right sm:text-right pr-6">
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <FileCheck2 className="w-5 h-5 text-emerald-500 shrink-0" />تم حفظ الملف
          </DialogTitle>
          <DialogDescription className="break-all"><bdi dir="ltr">{file?.name}</bdi></DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={open} className="h-11 bg-emerald-600 hover:bg-emerald-700 text-white"><FolderOpen className="w-4 h-4 ml-1" />فتح</Button>
          <Button onClick={share} variant="outline" className="h-11 text-foreground"><Share2 className="w-4 h-4 ml-1" />مشاركة</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NativeFileSheet;
