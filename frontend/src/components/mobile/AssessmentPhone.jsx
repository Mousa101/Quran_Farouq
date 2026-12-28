import { useEffect, useState } from 'react';
import { ChevronLeft, History, Search, Users } from 'lucide-react';
import { countAr } from '../../lib/arabicCount';

const plain = (s) => (s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();

const memorized = (s) => {
  const juz = s.previous_memorization_juz?.length || 0;
  return [juz ? `الحفظ: ${countAr(juz, ['جزء', 'جزآن', 'أجزاء', 'جزءًا'])}` : 'لا أجزاء محفوظة', s.tajweed_level && `التجويد: ${s.tajweed_level}`].filter(Boolean).join(' · ');
};

// تقييم الطلاب في الجوال: بحث بالاسم ثم نقرة على الطالب تفتح التقييم
const AssessmentPhone = ({ pending, assessed, initialTab, current, onOpen, onHistory }) => {
  const [tab, setTab] = useState(initialTab || (pending.length ? 'new' : 'again'));
  const [q, setQ] = useState('');
  // من فُتح تقييمه برابط (من التسميع أو صفحته): القائمة خلفه على تبويبه، فيظهر بعد الحفظ
  useEffect(() => { if (current) setTab(current.initial_assessment_done ? 'again' : 'new'); }, [current]);
  const source = tab === 'new' ? pending : assessed;
  const list = source.filter((s) => plain(s.name).includes(plain(q)));

  return (
    <div className="space-y-3" data-testid="assessment-phone">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist">
        {[['again', 'إعادة تقييم', assessed.length], ['new', 'تقييم أول', pending.length]].map(([key, label, n]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} data-testid={`assess-tab-${key}`}
            className={`h-11 rounded-lg text-sm font-bold ${tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}>
            {label} ({n})
          </button>
        ))}
      </div>

      <label className="h-12 rounded-xl border border-border bg-card px-3 flex items-center gap-2">
        <Search className="w-5 h-5 text-muted-foreground shrink-0" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الطالب" data-testid="assess-search"
          className="flex-1 min-w-0 bg-transparent outline-none text-base text-foreground placeholder:text-muted-foreground" />
      </label>

      {list.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground"><Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
          {q ? 'لا يوجد طالب بهذا الاسم' : tab === 'new' ? 'كل الطلاب تم تقييمهم' : 'لا يوجد طلاب مقيَّمون بعد'}
        </div>
      ) : (
        <ul className="rounded-2xl border border-border bg-card divide-y divide-border">
          {list.map((s) => (
            <li key={s.id} className="flex items-center">
              <button type="button" onClick={() => onOpen(s)} data-testid={`assess-${s.id}`}
                className="flex-1 min-w-0 min-h-[64px] px-3 py-2 flex items-center gap-2 text-right active:bg-muted">
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-foreground truncate">{s.name}</span>
                  <span className="block text-xs text-muted-foreground truncate">{tab === 'new' ? s.group_name : memorized(s)}</span>
                </span>
                <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
              </button>
              {tab === 'again' && (
                <button type="button" onClick={() => onHistory(s)} aria-label={`سجل تقييمات ${s.name}`} data-testid={`assess-history-${s.id}`}
                  className="w-16 h-16 flex flex-col items-center justify-center gap-1 text-[11px] text-muted-foreground border-r border-border shrink-0 active:bg-muted">
                  <History className="w-4 h-4" />السجل
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AssessmentPhone;
