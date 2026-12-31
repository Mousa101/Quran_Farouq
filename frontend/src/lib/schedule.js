// الجدول الدراسي كما يراه المشرف، ومواعيد جرس الحصص منه

export const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
export const dayIndex = (ymd) => (new Date(ymd).getUTCDay() + 1) % 7;

// بلا أيام محددة: أيام الحصص نفسها، كما يحسبها الخادم
export const lessonDaysOf = (schedule, slots) => DAYS.filter((d) => (schedule.lesson_days?.length ? schedule.lesson_days.includes(d) : slots.some((s) => s.day === d)));

// حصص يومها ليس من أيام الدوام المحددة
export const outsideSlots = (schedule, slots) => { const days = lessonDaysOf(schedule, slots); return slots.filter((s) => !days.includes(s.day)); };

// حصة أخرى في الوقت نفسه للمجموعة نفسها، أو مشتركة بين كل المجموعات
export const clashingSlot = (slot, slots) => slot.start_time && slot.end_time && slots.find((s) => s.id !== slot.id && s.day === slot.day
  && s.start_time < slot.end_time && slot.start_time < s.end_time && (!s.group_id || !slot.group_id || s.group_id === slot.group_id));

// حصص مجموعات المشرف والحصص المشتركة، في أيام الدوام
export const teacherSlots = (schedule, slots, groups) => {
  const days = lessonDaysOf(schedule, slots);
  return slots.filter((s) => days.includes(s.day) && (!s.group_id || groups.some((g) => g.id === s.group_id)));
};

const DAY_MS = 24 * 3600 * 1000;
const LATE_MS = 5 * 60 * 1000; // موعد رنّ أو يرنّ الآن يبقى في القائمة، وLessonBell.java لا يكرره
const JORDAN = 3 * 3600 * 1000;

// مواعيد الجرس القادمة مرتبة: [{at, title, text}]. حصة تنتهي وأخرى تبدأ في الوقت نفسه: تنبيه واحد. لا جرس في العطلة
export const bellEvents = (schedule, slots, groups, holidays = [], now = Date.now(), days = 60) => {
  const mine = teacherSlots(schedule, slots, groups);
  const names = (list) => [...new Set(list.map((s) => `«${s.subject}»`))].join(' و');
  const groupOf = (s) => groups.find((g) => g.id === s.group_id)?.name;
  const full = (list) => list.map((s) => [s.subject, groupOf(s)].filter(Boolean).join('، ')).join(' + ');
  // العنوان يذكر المادة، فيكفي تحته اسم المجموعة
  const groupsOnly = (list) => (new Set(list.map((s) => s.subject)).size === 1 ? list.map(groupOf).filter(Boolean).join(' + ') : full(list));
  const events = [];
  for (let i = 0; i < days; i += 1) {
    const day = new Date(now + JORDAN + i * DAY_MS).toISOString().slice(0, 10);
    if (day < schedule.start_date || (schedule.end_date && day > schedule.end_date)) continue;
    const off = holidays.filter((h) => h.date_from <= day && day <= h.date_to);
    const today = mine.filter((s) => s.day === DAYS[dayIndex(day)] && !off.some((h) => !h.group_id || h.group_id === s.group_id));
    for (const time of [...new Set(today.flatMap((s) => [s.start_time, s.end_time]))].sort()) {
      const at = Date.parse(`${day}T${time}:00+03:00`);
      if (!(at > now - LATE_MS)) continue;
      const ended = today.filter((s) => s.end_time === time);
      const starting = today.filter((s) => s.start_time === time);
      const nextTime = today.map((s) => s.start_time).filter((t) => t > time).sort()[0];
      const running = today.filter((s) => s.start_time < time && s.end_time > time);
      let text = 'انتهت حصصك اليوم';
      if (starting.length) text = [ended.length ? `الآن: ${full(starting)}` : groupsOnly(starting), `حتى ${starting.map((s) => s.end_time).sort().pop()}`].filter(Boolean).join('، ');
      else if (nextTime) text = `التالية: ${full(today.filter((s) => s.start_time === nextTime))}، الساعة ${nextTime}`;
      else if (running.length) text = `مستمرة: ${full(running)}، حتى ${running.map((s) => s.end_time).sort().pop()}`;
      events.push({ at, title: `${ended.length ? 'انتهى وقت' : 'حان وقت'} ${names(ended.length ? ended : starting)}`, text });
    }
  }
  return events;
};
