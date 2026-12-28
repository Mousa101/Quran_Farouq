import { Link } from 'react-router-dom';
import { AlertTriangle, BookOpen, BookText, FileText, RotateCcw, Star, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../hooks/useLiveData';
import { jordanToday } from '../../lib/day';
import { hiddenPathsFor } from '../../lib/navItems';
import { getCurrentWeekStart } from '../../lib/trackingWeek';
import { formatDate } from '../../lib/utils';
import AnnouncementCards from '../../components/mobile/AnnouncementCards';
import { AlertList, card, HeroSkeleton, LoadFailed, Section } from '../../components/mobile/HomeParts';
import { HomeStage } from '../../components/mobile/HomeStage';
import { secondary } from '../../components/mobile/ListParts';
import { nextNewText, reviewText } from '../../components/mobile/PlanParts';
import { StudentHero } from '../../components/mobile/StudentParts';

const NextLine = ({ icon: Icon, tone, title, text }) => (
  <div className="flex items-start gap-3 p-3">
    <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${tone}`} />
    <div>
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="font-bold text-foreground">{text}</p>
    </div>
  </div>
);

const Activity = ({ activity: a }) => {
  const terms = [a.required_fee > 0 && `رسوم ${a.required_fee}`, a.required_points > 0 && `${a.required_points} نقطة`].filter(Boolean).join(' أو ');
  return (
    <li className="px-4 py-3" data-testid="home-activity">
      <p className="font-bold text-foreground">{a.title}</p>
      <p className="text-sm text-brand">{formatDate(a.date, { withWeekday: true })}{a.time && `، ${a.time}`}{a.end_time && ` إلى ${a.end_time}`}{a.location && `، ${a.location}`}</p>
      {a.description && <p className="mt-1 text-sm leading-6 text-muted-foreground whitespace-pre-line">{a.description}</p>}
      {terms && <p className="mt-1 text-sm text-foreground">المطلوب: {terms}</p>}
      {a.joined && <p className="mt-1 text-sm font-bold text-brand" data-testid="home-joined">أنت من المشاركين</p>}
    </li>
  );
};

// رئيسية الطالب: ما حفظه، وما عليه الآن. كل معلومة لها صفحة واحدة، فلا يُكرَّر هنا رقم معروض في صفحة أخرى
const StudentHome = () => {
  const { user, uiSettings } = useAuth();
  const { data: stats, failed } = useLiveData(`/statistics/student/${user.id}`);
  const { data: hifz } = useLiveData(`/students/${user.id}/hifz-status`);
  const { data: sheets } = useLiveData('/tracking-sheets');
  const { data: activities } = useLiveData('/activities');

  const hidden = hiddenPathsFor('student', uiSettings);
  const shown = (path) => !hidden.includes(path);
  const { data: homework } = useLiveData('/homework', shown('/homework'));
  const sheetDone = sheets?.some((s) => s.week_start === getCurrentWeekStart());
  const homeworkWaiting = homework?.some((h) => !['submitted', 'graded'].includes(h.submission?.status));
  const review = hifz?.review_suggestion && reviewText(hifz.review_suggestion);
  const next = hifz?.suggestion;
  const upcoming = (activities || []).filter((a) => String(a.date).slice(0, 10) >= jordanToday()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const shortcuts = [['/my-points', 'نقاطي', Star], ['/my-progress', 'تقدّمي', Trophy]].filter(([to]) => shown(to));

  return (
    <HomeStage data-testid="student-home">
      <AnnouncementCards />
      {stats ? (
        <StudentHero title={`أهلًا ${user.name}`} stats={stats} hifz={hifz} />
      ) : failed ? <LoadFailed /> : <HeroSkeleton />}

      {(next || review) && (
        <Section title="التسميع القادم">
          <div className={`${card} divide-y divide-border`} data-testid="student-next">
            {next && <NextLine icon={BookOpen} tone="text-brand" title="حفظ جديد" text={nextNewText(next)} />}
            {review && <NextLine icon={RotateCcw} tone="text-blue-700 dark:text-blue-300/80" title="مراجعة" text={review} />}
          </div>
        </Section>
      )}

      {sheets && !sheetDone && shown('/student-tracking') && (
        <Link to="/student-tracking" data-testid="student-sheet" className="h-14 rounded-2xl btn-brand font-bold flex items-center justify-center gap-2">
          <FileText className="w-5 h-5" />تعبئة ورقة متابعة هذا الأسبوع
        </Link>
      )}

      <AlertList items={[
        homeworkWaiting && shown('/homework') && { to: '/homework', icon: BookText, tone: 'purple', text: 'لديك واجب بانتظار التسليم' },
        stats?.warnings?.count > 0 && shown('/my-warnings') && { to: '/my-warnings', icon: AlertTriangle, tone: 'pink', text: 'لديك إنذار، اضغط لقراءته' },
      ]} />

      {shortcuts.length > 0 && (
        <div className={`grid gap-2 ${shortcuts.length > 1 ? 'grid-cols-2' : ''}`}>
          {shortcuts.map(([to, label, Icon]) => <Link key={to} to={to} data-testid={`home${to.replace('/', '-')}`} className={secondary}><Icon className="w-5 h-5 text-brand" />{label}</Link>)}
        </div>
      )}

      {upcoming.length > 0 && (
        <Section title="الأنشطة القادمة">
          <ul className={`${card} divide-y divide-border`}>{upcoming.map((a) => <Activity key={a.id} activity={a} />)}</ul>
        </Section>
      )}
    </HomeStage>
  );
};

export default StudentHome;
