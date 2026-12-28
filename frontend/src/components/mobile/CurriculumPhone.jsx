import { useState } from 'react';
import axios from 'axios';
import { BookOpen, Check, ChevronDown, ChevronLeft, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useOpenItem, usePageData, useSave } from '../../hooks/usePhonePage';
import { countAr } from '../../lib/arabicCount';
import { jordanToday } from '../../lib/day';
import { formatDate } from '../../lib/utils';
import { DateField, FormCard, FormRow } from './FormParts';
import { LoadFailed, card } from './HomeParts';
import { Empty, Loading, secondary } from './ListParts';
import { MainButton } from './PhoneSheet';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const FIELDS = [['topic', 'الموضوع'], ['goal', 'الهدف'], ['references', 'المراجع'], ['results', 'النتائج']];
const about = (c) => [c.pdf_filename && 'ملف PDF', c.entries_count > 0 && countAr(c.entries_count, ['خطة واحدة', 'خطتان', 'خطط', 'خطة'])].filter(Boolean).join(' · ') || 'لا محتوى بعد';

// متى أعطى المشرف الدرس لكل مجموعة. من حضر ذلك اليوم يُحسب له الدرس في تقرير الطلاب
const attended = (g) => (!g ? 'لم يُعطَ بعد' : g.recorded ? `حضره ${g.present} من ${g.recorded}` : 'لا حضور مسجّل في هذا اليوم');
const GivenDays = ({ plan, groups, given, onGive }) => (
  <div className="px-3 pb-4">
    <FormCard title="متى أعطيت الدرس؟" data-testid="lesson-given">
      {groups.map((g) => {
        const done = given.find((x) => x.entry_id === plan.id && x.group_id === g.id);
        return (
          <FormRow key={g.id} label={g.name} hint={attended(done)}>
            <DateField id={`given-${g.id}`} label={`يوم إعطاء الدرس لمجموعة ${g.name}`} value={done?.date || ''} onChange={(date) => onGive(plan, g, date)} />
          </FormRow>
        );
      })}
    </FormCard>
  </div>
);

const Plan = ({ plan, tag, open, onToggle, groups, given, onGive }) => (
  <li data-testid="curriculum-plan">
    <button type="button" onClick={onToggle} aria-expanded={open} className="w-full min-h-[64px] px-4 py-2.5 flex items-center gap-3 text-right">
      <span className="w-6 shrink-0 text-center text-sm font-bold text-muted-foreground">{plan.number}</span>
      <span className="flex-1 min-w-0">
        <b className="block text-foreground break-words">{plan.title}</b>
        <span className="block text-sm text-muted-foreground">{formatDate(plan.date, { withWeekday: true })}{tag && <b className="text-brand"> · {tag}</b>}</span>
        {given.some((x) => x.entry_id === plan.id) && <span className="flex items-center gap-1 text-sm text-brand" data-testid="lesson-done"><Check className="w-4 h-4" />{groups.length > 1 ? `أُعطي لـ ${groups.filter((g) => given.some((x) => x.entry_id === plan.id && x.group_id === g.id)).map((g) => g.name).join('، ')}` : 'أُعطي'}</span>}
      </span>
      <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && (<>
      <dl className="ps-[52px] pe-4 pb-4 space-y-3">
        {FIELDS.filter(([key]) => plan[key]).map(([key, label]) => (
          <div key={key}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-foreground leading-7 whitespace-pre-line break-words">{plan[key]}</dd></div>
        ))}
      </dl>
      {groups.length > 0 && <GivenDays plan={plan} groups={groups} given={given} onGive={onGive} />}
    </>)}
  </li>
);

// خطط الدروس: الدرس القادم أولًا ومفتوح، وما مضى خلف زر
const Plans = ({ entries, ...lesson }) => {
  const today = jordanToday();
  const plans = entries.map((e, i) => ({ ...e, number: i + 1 }));
  const past = plans.filter((p) => p.date < today);
  const coming = plans.filter((p) => !past.includes(p));
  const nextDay = coming.map((p) => p.date).sort()[0];
  const [open, setOpen] = useState(coming.find((p) => p.date === nextDay)?.id);
  const [showPast, setShowPast] = useState(coming.length === 0);
  const list = (items, testId) => (
    <ul className={`${card} divide-y divide-border`} data-testid={testId}>
      {items.map((p) => <Plan key={p.id} plan={p} {...lesson} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} tag={p.date === nextDay && (nextDay === today ? 'اليوم' : 'القادمة')} />)}
    </ul>
  );
  return (
    <div className="space-y-3">
      {coming.length > 0 && list(coming, 'plans-coming')}
      {coming.length > 0 && past.length > 0 && <button type="button" onClick={() => setShowPast(!showPast)} aria-expanded={showPast} data-testid="plans-past-toggle" className={`${secondary} w-full`}>{showPast ? 'إخفاء الخطط السابقة' : `الخطط السابقة (${past.length})`}</button>}
      {showPast && past.length > 0 && list(past, 'plans-past')}
    </div>
  );
};

const Curriculum = ({ item }) => {
  const { user } = useAuth();
  const [busy, save] = useSave();
  const { data: groups = [] } = usePageData(`${user.id}:group-names`, () => axios.get(`${API}/groups`).then((r) => r.data));
  const { data, failed, load } = usePageData(`${user.id}:curriculum:${item.id}`, () => axios.get(`${API}/curriculum/${item.id}`, { params: { file: false } }).then((r) => r.data));

  const give = (plan, group, date) => save(async () => {
    await axios.put(`${API}/curriculum/entries/${plan.id}/given`, { group_id: group.id, date: date || null });
    toast.success(date ? 'حُفظ يوم الدرس' : 'أُلغي يوم الدرس');
    await load();
  }, 'لم يُحفظ يوم الدرس');

  // الملف قد يكون كبيرًا، فلا يُحمّل إلا عند طلبه
  const openFile = () => save(async () => {
    const full = await axios.get(`${API}/curriculum/${item.id}`);
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(await (await fetch(full.data.pdf_url)).blob());
    link.download = item.pdf_filename;
    link.click();
    window.URL.revokeObjectURL(link.href);
  }, 'لم يُنزَّل الملف');

  return (
    <div className="space-y-4" data-testid="curriculum-details">
      <div className="px-1">
        <h2 className="text-lg font-bold text-foreground break-words">{item.name}</h2>
        {item.description && <p className="mt-1 text-muted-foreground leading-7 whitespace-pre-line break-words">{item.description}</p>}
      </div>
      {item.pdf_filename && (
        <div>
          <div className="flex"><MainButton onClick={openFile} busy={busy} data-testid="curriculum-file"><FileText className="w-5 h-5" />تنزيل ملف المنهج</MainButton></div>
          <p className="mt-2 px-1 text-sm text-muted-foreground text-center truncate" dir="ltr">{item.pdf_filename}</p>
        </div>
      )}
      {failed && <LoadFailed />}
      {!data && !failed && <Loading rows={[64, 64, 64]} />}
      {data?.entries.length > 0 && <Plans entries={data.entries} groups={groups} given={data.given || []} onGive={give} />}
      {data?.entries.length === 0 && !item.pdf_filename && <Empty icon={BookOpen}>لم تضف الإدارة خططًا لهذا المنهج بعد</Empty>}
    </div>
  );
};

// المنهج للمشرف: يقرؤه ويحدّد متى أعطى كل درس، والإضافة والتعديل عند المدير
const CurriculumPhone = () => {
  const { user } = useAuth();
  const [openId, open] = useOpenItem('c');
  const { data: items, failed } = usePageData(`${user.id}:curriculum`, () => axios.get(`${API}/curriculum`).then((r) => r.data));
  if (!items) return failed ? <LoadFailed /> : <Loading rows={[72, 72, 72]} testId="curriculum-loading" />;
  if (items.length === 0) return <Empty icon={BookOpen}>لم تضف الإدارة منهجًا بعد</Empty>;

  const item = items.length === 1 ? items[0] : items.find((c) => c.id === openId);
  if (item) return <Curriculum key={item.id} item={item} />;
  return (
    <div className="space-y-4">
      {failed && <LoadFailed />}
      <ul className={`${card} divide-y divide-border`} data-testid="curriculum-list">
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => open(c.id)} data-testid="curriculum-row" className="w-full min-h-[72px] px-4 py-3 flex items-center gap-3 text-right active:bg-muted">
              <span className="flex-1 min-w-0">
                <b className="block text-foreground break-words">{c.name}</b>
                <span className="block text-sm text-muted-foreground">{about(c)}</span>
              </span>
              <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default CurriculumPhone;
