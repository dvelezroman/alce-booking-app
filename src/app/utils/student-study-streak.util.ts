import { MeetingDTO } from '../services/dtos/booking.dto';

export type StudyStreakDayState =
  | 'attended'
  | 'cancelled'
  | 'absent'
  | 'upcoming'
  | 'rest';

export type StudyStreakDayView = {
  date: Date;
  dateKey: string;
  label: string;
  isToday: boolean;
  state: StudyStreakDayState;
};

const STREAK_MILESTONES = [3, 7, 14, 30] as const;

export function getMeetingLocalDate(
  meeting: MeetingDTO,
): Date | null {
  const rawDate = meeting.localdate ?? meeting.date;

  if (!rawDate) {
    return null;
  }

  if (rawDate instanceof Date) {
    return startOfDay(rawDate);
  }

  const dateText = String(rawDate);
  const datePart = dateText.split('T')[0];
  const [year, month, day] = datePart.split('-').map(Number);

  if (year && month && day) {
    return new Date(year, month - 1, day);
  }

  const parsedDate = new Date(rawDate);

  return Number.isNaN(parsedDate.getTime())
    ? null
    : startOfDay(parsedDate);
}

export function formatStudyStreakDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSunday(date: Date): boolean {
  return date.getDay() === 0;
}

function isCancelledStatus(status: unknown): boolean {
  const normalized = String(status ?? '').trim().toUpperCase();

  return normalized === 'CANCELLED' || normalized === 'CANCELED';
}

function getAttendedDateKeys(meetings: MeetingDTO[]): Set<string> {
  const dates = new Set<string>();

  for (const meeting of meetings) {
    if (meeting.present !== true) {
      continue;
    }

    const date = getMeetingLocalDate(meeting);

    if (!date) {
      continue;
    }

    dates.add(formatStudyStreakDateKey(date));
  }

  return dates;
}

function moveToPreviousClassDay(date: Date): void {
  do {
    date.setDate(date.getDate() - 1);
  } while (isSunday(date));
}

/**
 * Consecutive class days with attendance (Sundays do not break or add).
 */
export function computeCurrentStudyStreak(
  meetings: MeetingDTO[],
): number {
  const attendedDates = getAttendedDateKeys(meetings);

  if (attendedDates.size === 0) {
    return 0;
  }

  const cursor = startOfDay(new Date());

  if (isSunday(cursor)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  const cursorKey = formatStudyStreakDateKey(cursor);

  if (!attendedDates.has(cursorKey)) {
    moveToPreviousClassDay(cursor);
  }

  let streak = 0;

  while (attendedDates.has(formatStudyStreakDateKey(cursor))) {
    streak += 1;
    moveToPreviousClassDay(cursor);
  }

  return streak;
}

export function computeBestStudyStreak(
  meetings: MeetingDTO[],
): number {
  const attended = getAttendedDateKeys(meetings);

  if (attended.size === 0) {
    return 0;
  }

  let best = 0;

  for (const endKey of attended) {
    const end = parseDateKey(endKey);

    if (!end) {
      continue;
    }

    let streak = 0;
    const cursor = new Date(end);

    while (attended.has(formatStudyStreakDateKey(cursor))) {
      streak += 1;
      moveToPreviousClassDay(cursor);
    }

    best = Math.max(best, streak);
  }

  return best;
}

function parseDateKey(key: string): Date | null {
  const [year, month, day] = key.split('-').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  return new Date(year, month - 1, day);
}

export function countAttendedDaysThisWeek(
  meetings: MeetingDTO[],
): number {
  const attended = getAttendedDateKeys(meetings);
  const now = startOfDay(new Date());
  const weekStart = new Date(now);

  const day = weekStart.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  weekStart.setDate(weekStart.getDate() + diffToMonday);

  let count = 0;

  for (let offset = 0; offset < 7; offset += 1) {
    const cursor = new Date(weekStart);
    cursor.setDate(weekStart.getDate() + offset);

    if (attended.has(formatStudyStreakDateKey(cursor))) {
      count += 1;
    }
  }

  return count;
}

export function getNextStreakMilestone(
  currentStreak: number,
): number | null {
  for (const milestone of STREAK_MILESTONES) {
    if (currentStreak < milestone) {
      return milestone;
    }
  }

  return null;
}

export function buildStudyMotivationalMessage(
  currentStreak: number,
  classesThisWeek: number,
  nextMilestone: number | null,
): string {
  if (currentStreak === 0) {
    return 'Asiste a una clase y empieza tu racha.';
  }

  if (nextMilestone != null) {
    const remaining = nextMilestone - currentStreak;

    return `Te faltan ${remaining} ${
      remaining === 1 ? 'día' : 'días'
    } para una racha de ${nextMilestone}.`;
  }

  if (classesThisWeek >= 3) {
    return 'Semana sólida. Mantén el ritmo.';
  }

  if (currentStreak < 3) {
    return 'Buen comienzo. Sigue así.';
  }

  if (currentStreak < 7) {
    return 'Constancia que suma. Agenda tu próxima clase.';
  }

  return 'Tu constancia está dando resultados.';
}

function isMeetingInPast(
  meeting: MeetingDTO,
  now: Date,
): boolean {
  const meetingDate = getMeetingLocalDate(meeting);

  if (!meetingDate) {
    return false;
  }

  const today = startOfDay(now);

  if (meetingDate.getTime() < today.getTime()) {
    return true;
  }

  if (meetingDate.getTime() > today.getTime()) {
    return false;
  }

  const rawHour = meeting.localhour ?? meeting.hour;
  const hour = Number(rawHour);

  if (Number.isNaN(hour)) {
    return false;
  }

  return hour <= now.getHours();
}

function resolveDayState(
  meetingsOnDay: MeetingDTO[],
  now: Date,
): StudyStreakDayState {
  if (meetingsOnDay.length === 0) {
    return 'rest';
  }

  if (meetingsOnDay.some((meeting) => meeting.present === true)) {
    return 'attended';
  }

  if (
    meetingsOnDay.some((meeting) =>
      isCancelledStatus(meeting.status),
    )
  ) {
    return 'cancelled';
  }

  const hasPastWithoutAttendance = meetingsOnDay.some(
    (meeting) =>
      !isCancelledStatus(meeting.status) &&
      meeting.present !== true &&
      isMeetingInPast(meeting, now),
  );

  if (hasPastWithoutAttendance) {
    return 'absent';
  }

  if (
    meetingsOnDay.some(
      (meeting) => !isCancelledStatus(meeting.status),
    )
  ) {
    return 'upcoming';
  }

  return 'rest';
}

export function buildLastSevenStudyDays(
  meetings: MeetingDTO[],
): StudyStreakDayView[] {
  const now = startOfDay(new Date());
  const meetingsByDay = new Map<string, MeetingDTO[]>();

  for (const meeting of meetings) {
    const date = getMeetingLocalDate(meeting);

    if (!date) {
      continue;
    }

    const key = formatStudyStreakDateKey(date);
    const bucket = meetingsByDay.get(key) ?? [];
    bucket.push(meeting);
    meetingsByDay.set(key, bucket);
  }

  return Array.from({ length: 7 }, (_, index) => {
    const daysAgo = 6 - index;
    const date = new Date(now);
    date.setDate(now.getDate() - daysAgo);

    const dateKey = formatStudyStreakDateKey(date);
    const isToday = dateKey === formatStudyStreakDateKey(now);
    const meetingsOnDay = meetingsByDay.get(dateKey) ?? [];

    return {
      date,
      dateKey,
      label: isToday
        ? 'Hoy'
        : getShortDayLabel(date),
      isToday,
      state: resolveDayState(meetingsOnDay, new Date()),
    };
  });
}

function getShortDayLabel(date: Date): string {
  const label = date
    .toLocaleDateString('es-ES', { weekday: 'short' })
    .replace('.', '');

  const clean = label.slice(0, 3);

  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function getStudyStreakDayAriaLabel(
  day: StudyStreakDayView,
): string {
  switch (day.state) {
    case 'attended':
      return `${day.label}: asististe`;
    case 'cancelled':
      return `${day.label}: clase cancelada`;
    case 'absent':
      return `${day.label}: no asististe`;
    case 'upcoming':
      return `${day.label}: clase programada`;
    default:
      return `${day.label}: sin clase`;
  }
}

export const STUDENT_ACTIVITY_WINDOW_DAYS = 30;

export const STUDENT_CLASS_METRIC_HELP = {
  attendedTotal:
    'Clases en las que tu instructor confirmó asistencia.',
  streak:
    'Días seguidos con al menos una clase asistida. Los domingos no suman ni cortan la racha.',
  recent:
    'Resumen de los últimos 30 días calendario (hasta hoy).',
} as const;

export function isMeetingCancelled(meeting: MeetingDTO): boolean {
  return isCancelledStatus(meeting.status);
}

export function isMeetingStudentAbsent(
  meeting: MeetingDTO,
  now: Date = new Date(),
): boolean {
  if (isMeetingCancelled(meeting)) {
    return false;
  }

  if (meeting.present === true) {
    return false;
  }

  return isMeetingInPast(meeting, now);
}

export type StudentRecentActivitySummary = {
  windowDays: number;
  cancelled: number;
  absent: number;
};

function isMeetingWithinDateWindow(
  meeting: MeetingDTO,
  windowStart: Date,
  windowEnd: Date,
): boolean {
  const meetingDate = getMeetingLocalDate(meeting);

  if (!meetingDate) {
    return false;
  }

  return (
    meetingDate.getTime() >= windowStart.getTime() &&
    meetingDate.getTime() <= windowEnd.getTime()
  );
}

export function summarizeRecentStudentActivity(
  meetings: MeetingDTO[],
  windowDays = STUDENT_ACTIVITY_WINDOW_DAYS,
  now: Date = new Date(),
): StudentRecentActivitySummary {
  const windowEnd = startOfDay(now);
  const windowStart = new Date(windowEnd);
  windowStart.setDate(windowEnd.getDate() - windowDays);

  let cancelled = 0;
  let absent = 0;

  for (const meeting of meetings) {
    if (
      !isMeetingWithinDateWindow(
        meeting,
        windowStart,
        windowEnd,
      )
    ) {
      continue;
    }

    if (isMeetingCancelled(meeting)) {
      cancelled += 1;
      continue;
    }

    if (isMeetingStudentAbsent(meeting, now)) {
      absent += 1;
    }
  }

  return { windowDays, cancelled, absent };
}