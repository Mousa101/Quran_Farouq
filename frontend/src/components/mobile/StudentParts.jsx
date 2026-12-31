import { useState } from 'react';
import { localPhone } from '../../lib/constants';
import { formatDate } from '../../lib/utils';
import { phonesOf } from './DataFields';
import { FormCard } from './FormParts';
import { card, Hero, HeroFigures, Ring } from './HomeParts';
import { Num } from './HomeStage';
import { secondary } from './ListParts';
import { AMBER, RED } from './PhoneSheet';
import { birthText } from './ProfileParts';

// أجزاء مشتركة بين صفحات الطالب عن نفسه وصفحة الطالب عند المشرف والمدير: الأرقام نفسها في المكانين. own: الطالب يقرأ عن نفسه

// بطاقة الحفظ: مجموع المحفوظ، ونسبتا التسميع والحضور
export const StudentHero = ({ title, stats, hifz }) => (
  <Hero data-testid="student-hero">
    <div className="flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm opacity-85 truncate">{title}</p>
        <p className="mt-1 text-4xl font-bold leading-tight"><Num value={stats.memorization.total_memorized} /><span className="text-lg font-medium opacity-85"> صفحة محفوظة</span></p>
      </div>
      <Ring value={stats.memorization.percentage} label="من القرآن" />
    </div>
    <HeroFigures items={[
      { label: 'أجزاء مكتملة', value: hifz ? hifz.totals.juz_count : '-' },
      { label: 'نسبة التسميع', value: `${Math.round(stats.recitation?.recitation_rate || 0)}%` },
      { label: 'نسبة الحضور', value: `${Math.round(stats.attendance?.percentage || 0)}%` },
    ]} />
  </Hero>
);

const JUZ_LOOK = {
  weak: 'border-red-400/70 bg-red-500/15 text-foreground', before: 'border-emerald-500/40 bg-emerald-500/15 text-foreground', now: 'btn-brand border-transparent',
  current: 'border-foreground/60 text-foreground', none: 'border-border text-muted-foreground',
};

// الأجزاء الثلاثون: ما حُفظ قبل الفصل، وما اكتمل فيه، والجزء الجاري. weak: الضعيف منها في التقييم (للمشرف)
export const JuzMap = ({ hifz, own, weak = [] }) => {
  const names = { weak: 'ضعيف في التقييم', before: 'محفوظ من قبل', now: 'اكتمل هذا الفصل', current: own ? 'تحفظه الآن' : 'يحفظه الآن', none: 'لم يُحفظ بعد' };
  const kind = (j) => (weak.includes(j) ? 'weak' : hifz.previous_juz.includes(j) ? 'before' : hifz.memorized_juz.includes(j) ? 'now' : hifz.current?.juz === j ? 'current' : 'none');
  const kinds = Array.from({ length: 30 }, (_, i) => kind(i + 1));
  return (
    <div className={`${card} p-3 space-y-3`} data-testid="juz-map">
      <div className="grid grid-cols-6 gap-1.5">
        {kinds.map((k, i) => <div key={i} role="img" aria-label={`الجزء ${i + 1}، ${names[k]}`} data-kind={k} className={`h-10 rounded-lg border flex items-center justify-center font-bold ${JUZ_LOOK[k]}`}>{i + 1}</div>)}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-muted-foreground">
        {['before', 'weak', 'now', 'current'].filter((k) => kinds.includes(k)).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={`w-3.5 h-3.5 rounded border ${JUZ_LOOK[k]}`} />{names[k]}</span>)}
      </div>
      {hifz.current && (
        <div className="px-1" data-testid="juz-current">
          <p className="flex justify-between text-sm"><b className="text-foreground">الجزء {hifz.current.juz}</b><span className="text-muted-foreground">{own ? 'حفظت' : 'حفظ'} {hifz.current.done} من {hifz.current.total} صفحة</span></p>
          <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full btn-brand" style={{ width: `${(hifz.current.done / hifz.current.total) * 100}%` }} /></div>
        </div>
      )}
    </div>
  );
};

// سجل طويل: آخر المرات، والباقي بزر
export const LogList = ({ items, render, first = 5, testId, lessText = 'آخر المرات فقط', moreText = 'عرض السجل كله' }) => {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className={`${card} divide-y divide-border`} data-testid={testId}>{(all ? items : items.slice(0, first)).map(render)}</ul>
      {items.length > first && <button type="button" onClick={() => setAll(!all)} data-testid="log-more" className={`${secondary} w-full mt-2`}>{all ? lessText : `${moreText} (${items.length})`}</button>}
    </>
  );
};

const TONE = { high: RED, medium: AMBER };
// own: كما يراه الطالب، نص الإنذار بلا نوع ولا شدّة
export const WarningCard = ({ warning: w, own }) => own ? (
  <li className={`${card} p-4`} data-testid="warning-row">
    <p className="leading-7 text-foreground whitespace-pre-line break-words">{w.message || w.type_label}</p>
    <p className="mt-2 text-xs text-muted-foreground">{formatDate(w.display_date)} · {w.issued_by}</p>
  </li>
) : (
  <li className={`${card} p-4`} data-testid="warning-row">
    <p className="flex items-start justify-between gap-3"><b className="text-foreground">{w.type_label}</b>{w.severity_label && <b className={`text-sm shrink-0 ${TONE[w.severity] || 'text-muted-foreground'}`}>{w.severity_label}</b>}</p>
    {w.message && <p className="mt-1 text-sm leading-6 text-foreground whitespace-pre-line break-words">{w.message}</p>}
    <p className="mt-2 text-xs text-muted-foreground">{formatDate(w.display_date)} · {w.issued_by}</p>
  </li>
);

export const Line = ({ label, children, ltr }) => (
  <div className="min-h-[48px] px-4 py-2.5 flex items-center justify-between gap-4">
    <span className="text-sm text-muted-foreground shrink-0">{label}</span>
    <span dir={ltr ? 'ltr' : undefined} className={`min-w-0 text-left break-words ${children ? 'font-bold text-foreground' : 'text-muted-foreground'}`}>{children || 'لم يُكتب'}</span>
  </div>
);

// بيانات الطالب الشخصية كلها. عند المشرف: النقر على الرقم يتصل به
export const PersonalCards = ({ data, group, own }) => {
  const average = data.school_average && `${String(data.school_average).replace(/%/g, '')}%`;
  return (
    <>
      <FormCard title="في المركز" data-testid="profile-center">
        <Line label="المجموعة">{group || 'بلا مجموعة'}</Line>
        <Line label="مستوى التجويد">{data.tajweed_level || 'لم يُحدَّد'}</Line>
        {data.registration_date && <Line label="تاريخ التسجيل">{formatDate(data.registration_date)}</Line>}
        {data.join_date && <Line label="تاريخ الانضمام">{formatDate(data.join_date)}</Line>}
        <Line label="البريد للدخول" ltr>{data.email}</Line>
      </FormCard>
      <FormCard title="الهواتف" data-testid="profile-phones">
        {phonesOf(own).map(([key, label]) => (
          <Line key={key} label={label} ltr={!!data[key]}>{own || !data[key] ? localPhone(data[key]) : <a href={`tel:${localPhone(data[key])}`} data-testid={`call-${key}`} className="-my-2 py-2 inline-block text-brand">{localPhone(data[key])}</a>}</Line>
        ))}
      </FormCard>
      <FormCard title={own ? 'عنّي' : 'عنه'}>
        <Line label="تاريخ الميلاد">{birthText(data.birth_date)}</Line>
        <Line label="المدرسة">{data.school_name}</Line>
        <Line label="الصف">{data.school_grade}</Line>
        <Line label="المعدل" ltr={!!average}>{average}</Line>
        <Line label="المسجد">{data.mosque_name}</Line>
      </FormCard>
    </>
  );
};
