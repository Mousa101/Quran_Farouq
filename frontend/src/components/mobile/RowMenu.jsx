import { MoreVertical } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { RED } from './PhoneSheet';

// خيارات صف في قائمة، بأسمائها. actions: [[الاسم، الأيقونة، التنفيذ]]، وdanger (إن وُجد) مثلها للحذف وحده في الأسفل
const RowMenu = ({ label, actions, danger, testId }) => {
  const item = ([text, Icon, run], className) => <DropdownMenuItem key={text} onSelect={run} className={className}><Icon className="w-5 h-5" />{text}</DropdownMenuItem>;
  return (
    <DropdownMenu dir="rtl">
      <DropdownMenuTrigger className="w-12 h-16 flex items-center justify-center text-muted-foreground active:bg-muted shrink-0" aria-label={label} data-testid={testId}>
        <MoreVertical className="w-5 h-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[210px] [&>[role=menuitem]]:h-12 [&>[role=menuitem]]:gap-3 [&>[role=menuitem]]:text-base">
        {actions.map((a) => item(a))}
        {danger && <DropdownMenuSeparator />}
        {danger && item(danger, RED)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default RowMenu;
