import { useState } from 'react';
import { FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useSave } from '../../hooks/usePhonePage';
import { downloadExcel } from '../../lib/downloadExcel';
import { FormCard, FormRow } from './FormParts';
import { Pick, Segments } from './ListParts';
import PhoneSheet, { MainButton, RED } from './PhoneSheet';
import { PeriodDates, periodProblem, PERIODS, rangeOf } from './ReportPeriod';
import { Box } from './StudentPicker';

// بنود التقرير بترتيب ظهورها فيه. تطابق REPORT_SECTIONS في الخادم
const PARTS = [
  ['attendance', 'الدوام', 'الحضور والغياب والنسبة'],
  ['prayers', 'الصلوات'],
  ['sitting', 'الجلوس مع القرآن'],
  ['new', 'الحفظ الجديد'],
  ['curriculum', 'المنهاج', 'الدروس التي أخذها كل طالب'],
  ['review', 'المراجعة'],
  ['contacts', 'التواصل مع الأهل', 'عدد المرات'],
  ['activities', 'الأنشطة', 'ما شارك فيه كل طالب'],
  ['sard', 'السرد', 'عدد المرات والأجزاء والأخطاء'],
  ['more', 'بيانات أخرى', 'الحفظ الكلي، والتسميعات، والنقاط، وكل صلاة وحدها، والصف والمعدل، والمسابقات'],
];
const ALL = PARTS.map(([key]) => key);
const SUM_OR_AVERAGE = [['sum', 'المجموع'], ['average', 'المتوسط في الأسبوع']];
const MODES = { prayers: SUM_OR_AVERAGE, sitting: SUM_OR_AVERAGE, review: [['all', 'مع التكرار'], ['once', 'بدون تكرار']] };
const HINTS = { once: 'الجزء الذي رُوجع أكثر من مرة يُحسب مرة واحدة' };
const START = { parts: ALL, modes: { prayers: 'sum', sitting: 'sum', review: 'all' }, period: 'term', custom: ['', ''] };

const Check = ({ on, onClick, label, hint, testId }) => (
  <button type="button" role="checkbox" aria-checked={on} onClick={onClick} data-testid={testId} className="w-full min-h-[56px] px-4 py-2 flex items-center gap-3 text-right active:bg-muted">
    <Box on={on} />
    <span className="min-w-0">
      <span className="block font-bold text-foreground">{label}</span>
      {hint && <span className="block text-xs leading-5 text-muted-foreground">{hint}</span>}
    </span>
  </button>
);

// تقرير Excel للطلاب المعروضين في الإحصائيات: يختار المدير بنوده كلها أو بعضها، ويبقى اختياره للمرة القادمة
const StatsReport = ({ open, onClose, params, subtitle }) => {
  const { user } = useAuth();
  const key = `report-choice:${user.id}`;
  const [choice, setChoice] = useState(() => { try { return { ...START, ...JSON.parse(localStorage.getItem(key)) }; } catch { return START; } });
  const [busy, save] = useSave();
  const { parts, modes, period, custom } = choice;
  const set = (patch) => { const next = { ...choice, ...patch }; localStorage.setItem(key, JSON.stringify(next)); setChoice(next); };
  const all = parts.length === ALL.length;
  const range = period === 'term' ? null : rangeOf(period, custom);
  const problem = range && periodProblem(range);

  const download = () => save(async () => {
    await downloadExcel('/export/student-stats', {
      ...params,
      sections: parts.join(','),
      average: ['prayers', 'sitting'].filter((k) => modes[k] === 'average').join(',') || undefined,
      once: modes.review === 'once' || undefined,
      ...(range && { date_from: range[0], date_to: range[1] }),
    }, 'تقرير_الطلاب');
    toast.success('نُزّل التقرير');
    onClose();
  }, 'لم يُنزَّل التقرير');

  return (
    <PhoneSheet open={open} onClose={onClose} busy={busy} tall title="تقرير Excel" subtitle={subtitle} testId="stats-report"
      footer={<MainButton onClick={download} busy={busy} disabled={parts.length === 0 || !!problem} data-testid="report-download">
        {parts.length === 0 ? 'اختر بندًا واحدًا على الأقل' : <><FileDown className="w-5 h-5" />{all ? 'تنزيل التقرير كاملًا' : `تنزيل التقرير (${parts.length} من ${ALL.length})`}</>}
      </MainButton>}>
      <FormCard>
        <FormRow label="الفترة"><Pick value={period} onChange={(p) => set({ period: p, ...(p === 'custom' && { custom: range || rangeOf('month') }) })} label="الفترة" testId="report-period" className="w-44" options={[['term', 'الفصل كله'], ...PERIODS]} /></FormRow>
        {period === 'custom' && <PeriodDates dates={custom} onChange={(dates) => set({ custom: dates })} testId="report" />}
      </FormCard>
      {problem && <p className={`px-1 text-sm font-bold ${RED}`} data-testid="report-problem">{problem}</p>}
      <FormCard>
        <Check on={all} onClick={() => set({ parts: all ? [] : ALL })} label="الكل" testId="report-all" />
        {PARTS.map(([part, label, hint]) => {
          const on = parts.includes(part);
          return (
            <div key={part}>
              <Check on={on} label={label} hint={hint} testId={`report-part-${part}`} onClick={() => set({ parts: on ? parts.filter((p) => p !== part) : ALL.filter((p) => p === part || parts.includes(p)) })} />
              {on && MODES[part] && (
                <div className="px-4 pb-3">
                  <Segments items={MODES[part]} value={modes[part]} onChange={(mode) => set({ modes: { ...modes, [part]: mode } })} label={label} testId={`report-${part}`} />
                  {HINTS[modes[part]] && <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{HINTS[modes[part]]}</p>}
                </div>
              )}
            </div>
          );
        })}
      </FormCard>
    </PhoneSheet>
  );
};

export default StatsReport;
