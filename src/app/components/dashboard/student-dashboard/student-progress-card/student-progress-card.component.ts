import { CommonModule } from '@angular/common';
import {
  Component,
  Input,
} from '@angular/core';

import {
  MeetingDTO,
} from '../../../../services/dtos/booking.dto';

import {
  Stage,
  StudentMeetingStatsDto,
} from '../../../../services/dtos/student.dto';

import {
  BookingService,
} from '../../../../services/booking.service';
import {
  canStudentEnterMeeting,
  getStudentMeetingAccessEndUtcMs,
  getStudentMeetingStartUtcMs,
  markStudentMeetingLinkOpened,
  pickActiveStudentMeeting,
  STUDENT_CLASS_ACCESS_BEFORE_MS,
} from '../../../../utils/student-meeting-access.util';
import { formatMeetingUrlForOpen } from '../../../../utils/meeting-url.util';
import {
  buildStudyMotivationalMessage,
  computeBestStudyStreak,
  computeCurrentStudyStreak,
  countAttendedDaysThisWeek,
  formatStudyStreakDateKey,
  getMeetingLocalDate,
  getNextStreakMilestone,
  startOfDay,
  STUDENT_CLASS_METRIC_HELP,
  summarizeRecentStudentActivity,
} from '../../../../utils/student-study-streak.util';


@Component({
  selector: 'app-student-progress-card',
  standalone: true,
  imports: [
    CommonModule,
  ],
  templateUrl: './student-progress-card.component.html',
  styleUrl: './student-progress-card.component.scss',
})
export class StudentProgressCardComponent {

  @Input() meetings: MeetingDTO[] = [];
  @Input() meetingStats: StudentMeetingStatsDto | null = null;
  @Input() isLoading = false;
  @Input() stage: Stage | null = null;


  /* =========================
     CLASS ACCESS
  ========================= */

  constructor(
    private readonly bookingService: BookingService,
  ) {}


  /* =========================
     STAGE
  ========================= */

  get stageNumber(): string | null {
    const number =
      this.stage?.number?.trim();

    return number || null;
  }


  get stageDescription(): string | null {
    const description =
      this.stage?.description?.trim();

    return description || null;
  }


  get hasAssignedStage(): boolean {
    return !!(
      this.stageNumber ||
      this.stageDescription
    );
  }


  get stageAriaLabel(): string {
    if (!this.hasAssignedStage) {
      return 'Stage actual no asignado';
    }

    const parts = [
      this.stageNumber
        ? `Stage ${this.stageNumber}`
        : null,

      this.stageDescription,
    ].filter(Boolean);

    return `Stage actual: ${parts.join(' — ')}`;
  }


  /* =========================
     CLASS STATUS
  ========================= */

  get activeMeeting(): MeetingDTO | null {
    return pickActiveStudentMeeting(this.meetings);
  }


  get hasActiveMeeting(): boolean {
    return !!this.activeMeeting;
  }


  get activeMeetingStatus():
    | 'upcoming'
    | 'started'
    | null {

    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return null;
    }

    const meetingStart =
      getStudentMeetingStartUtcMs(meeting);

    if (meetingStart === null) {
      return null;
    }

    return Date.now() < meetingStart
      ? 'upcoming'
      : 'started';
  }


  get isMeetingUpcoming(): boolean {
    return (
      this.activeMeetingStatus ===
      'upcoming'
    );
  }


  get isMeetingStarted(): boolean {
    return (
      this.activeMeetingStatus ===
      'started'
    );
  }


  /* =========================
     MAIN MESSAGE
  ========================= */

  get mainTitle(): string {
    if (this.isMeetingUpcoming) {
      return 'Tu clase está por comenzar';
    }

    if (this.isMeetingStarted) {
      return 'Tienes una clase ahora';
    }

    return '¡Vas por buen camino!';
  }


  get mainDescription(): string {
    if (this.isMeetingUpcoming) {
      return (
        'Tu acceso ya está disponible. ' +
        'Puedes ingresar desde 5 minutos antes del inicio.'
      );
    }

    if (this.isMeetingStarted) {
      if (this.activeMeeting?.linkOpened) {
        return (
          'Ya ingresaste a esta clase. ' +
          'Puedes volver a abrir el enlace hasta que termine la hora de la clase.'
        );
      }

      return (
        'Tu clase ya comenzó. ' +
        'Puedes ingresar hasta 6 minutos después de la hora programada.'
      );
    }

    return this.progressMessage;
  }


  get classStatusLabel(): string | null {
    if (this.isMeetingUpcoming) {
      return 'CLASE POR COMENZAR';
    }

    if (this.isMeetingStarted) {
      return 'CLASE INICIADA';
    }

    return null;
  }


  /* =========================
     ACTIVE MEETING INFO
  ========================= */

  get activeMeetingTime(): string | null {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return null;
    }

    const rawHour =
      meeting.localhour ??
      meeting.hour;

    const hour =
      Number(rawHour);

    if (Number.isNaN(hour)) {
      return null;
    }

    return this.formatHour(hour);
  }


  get activeMeetingDate(): string | null {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return null;
    }

    const rawDate =
      meeting.localdate ??
      meeting.date;

    if (!rawDate) {
      return null;
    }

    const datePart =
      String(rawDate).slice(0, 10);

    const [
      year,
      month,
      day,
    ] = datePart
      .split('-')
      .map(Number);

    if (
      !year ||
      !month ||
      !day
    ) {
      return null;
    }

    const date =
      new Date(
        year,
        month - 1,
        day
      );

    return date.toLocaleDateString(
      'es-EC',
      {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }
    );
  }


  get accessAvailableFrom(): string | null {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return null;
    }

    const meetingStart =
      this.getMeetingTimestamp(
        meeting
      );

    if (!meetingStart) {
      return null;
    }

    const availableFrom =
      new Date(
        meetingStart -
        STUDENT_CLASS_ACCESS_BEFORE_MS
      );

    return this.formatTimeFromDate(
      availableFrom
    );
  }


  get accessClosesAt(): string | null {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return null;
    }

    const meetingStart =
      this.getMeetingTimestamp(
        meeting
      );

    if (!meetingStart) {
      return null;
    }

    const accessEnd =
      getStudentMeetingAccessEndUtcMs(
        meeting
      );

    if (!accessEnd) {
      return null;
    }

    return this.formatTimeFromDate(
      new Date(accessEnd)
    );
  }


  get accessWindowLabel(): string | null {
    if (
      !this.accessAvailableFrom ||
      !this.accessClosesAt
    ) {
      return null;
    }

    return (
      `${this.accessAvailableFrom} - ` +
      `${this.accessClosesAt}`
    );
  }


  /* =========================
     CLASS LINK
  ========================= */

  get canEnterActiveMeeting(): boolean {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return false;
    }

    return (
      canStudentEnterMeeting(meeting) &&
      this.hasValidLink(meeting)
    );
  }


  enterActiveClass(): void {
    const meeting =
      this.activeMeeting;

    if (!meeting) {
      return;
    }

    if (!canStudentEnterMeeting(meeting)) {
      return;
    }

    if (!this.hasValidLink(meeting)) {
      return;
    }

    const finalUrl =
      this.getFormattedLink(
        meeting.link
      );

    if (!finalUrl) {
      return;
    }

    markStudentMeetingLinkOpened(
      meeting,
      this.meetings,
    );

    const openLink = () => {
      this.openClassLink(finalUrl);
    };

    if (meeting.id) {
      this.bookingService
        .clickAssistanceByStudent(
          meeting.id
        )
        .subscribe({
          next: openLink,
          error: openLink,
        });

      return;
    }

    openLink();
  }


  private openClassLink(
    url: string
  ): void {
    window.open(
      url,
      '_blank',
      'noopener,noreferrer'
    );
  }


  private hasValidLink(
    meeting: MeetingDTO
  ): boolean {
    return !!formatMeetingUrlForOpen(meeting.link);
  }


  private getFormattedLink(
    link: string | undefined
  ): string {
    return formatMeetingUrlForOpen(link);
  }


  /* =========================
     TOTAL CLASSES
  ========================= */

  readonly classMetricHelp = STUDENT_CLASS_METRIC_HELP;

  get totalClasses(): number {
    if (this.meetingStats) {
      return this.meetingStats.attendedTotal;
    }

    return this.meetings.filter(
      (meeting) =>
        meeting.present === true
    ).length;
  }

  get classesThisWeek(): number {
    if (this.meetingStats) {
      return this.meetingStats.classesThisWeek;
    }

    return countAttendedDaysThisWeek(this.meetings);
  }

  get recentActivitySummary(): string {
    if (this.meetingStats) {
      return (
        `Últimos ${this.meetingStats.recentWindowDays} días: ` +
        `${this.meetingStats.recentAbsent} no asistida` +
        `${this.meetingStats.recentAbsent === 1 ? '' : 's'} · ` +
        `${this.meetingStats.recentCancelled} cancelada` +
        `${this.meetingStats.recentCancelled === 1 ? '' : 's'}`
      );
    }

    const summary = summarizeRecentStudentActivity(
      this.meetings,
    );

    return (
      `Últimos ${summary.windowDays} días: ` +
      `${summary.absent} no asistida` +
      `${summary.absent === 1 ? '' : 's'} · ` +
      `${summary.cancelled} cancelada` +
      `${summary.cancelled === 1 ? '' : 's'}`
    );
  }

  get showRecentActivitySummary(): boolean {
    if (this.meetingStats) {
      return (
        this.meetingStats.recentAbsent > 0 ||
        this.meetingStats.recentCancelled > 0
      );
    }

    const summary = summarizeRecentStudentActivity(
      this.meetings,
    );

    return summary.absent > 0 || summary.cancelled > 0;
  }


  /* =========================
     PROGRESS
  ========================= */

  get progressPercentage(): number {
    if (this.totalClasses === 0) {
      return 0;
    }

    /*
     * Progreso visual provisional.
     * Después podemos reemplazarlo
     * por el progreso real del nivel.
     */
    return Math.min(
      this.totalClasses * 4,
      100
    );
  }


  get progressMessage(): string {
    if (this.totalClasses === 0) {
      return (
        'Agenda tu primera clase ' +
        'y comienza a avanzar.'
      );
    }

    if (
      this.progressPercentage < 40
    ) {
      return (
        'Cada clase te acerca más ' +
        'a tu objetivo.'
      );
    }

    if (
      this.progressPercentage < 80
    ) {
      return (
        'Completa más clases y actividades ' +
        'para seguir avanzando.'
      );
    }

    return (
      'Cada clase completada ' +
      'fortalece tu aprendizaje.'
    );
  }


  /* =========================
     STUDY STREAK
  ========================= */

  get studyStreak(): number {
    if (this.meetingStats) {
      return this.meetingStats.currentStreak;
    }

    return computeCurrentStudyStreak(this.meetings);
  }

  get bestStreak(): number {
    if (this.meetingStats) {
      return this.meetingStats.bestStreak;
    }

    return computeBestStudyStreak(this.meetings);
  }

  get streakMessage(): string {
    return buildStudyMotivationalMessage(
      this.studyStreak,
      this.classesThisWeek,
      getNextStreakMilestone(this.studyStreak),
    );
  }

  get streakRecordCaption(): string | null {
    if (this.bestStreak <= this.studyStreak) {
      return null;
    }

    return `Tu récord: ${this.bestStreak} días`;
  }


  /* =========================
     ACCESS WINDOW
  ========================= */

  private getMeetingTimestamp(
    meeting: MeetingDTO
  ): number {
    return (
      getStudentMeetingStartUtcMs(meeting) ?? 0
    );
  }

  /* =========================
     ATTENDANCE DATES
  ========================= */

  private getUniqueClassDates(): string[] {
    const today =
      this.startOfDay(
        new Date()
      );

    return [
      ...new Set(
        this.meetings
          .filter(
            (meeting) =>
              this.hasStudentAttendance(
                meeting
              )
          )
          .map(
            (meeting) =>
              this.getAttendanceDate(
                meeting
              )
          )
          .filter(
            (
              date
            ): date is Date => {
              return (
                date instanceof Date &&
                !Number.isNaN(
                  date.getTime()
                )
              );
            }
          )
          .map(
            (date) =>
              this.startOfDay(
                date
              )
          )
          .filter(
            (date) =>
              date.getTime() <=
              today.getTime()
          )
          .map((date) => formatStudyStreakDateKey(date))
      ),
    ].sort(
      (a, b) =>
        b.localeCompare(a)
    );
  }


  private hasStudentAttendance(
    meeting: MeetingDTO
  ): boolean {
    return (
      meeting.present === true
    );
  }


  private getAttendanceDate(
    meeting: MeetingDTO
  ): Date | null {
    return getMeetingLocalDate(meeting);
  }


  /* =========================
     DATE HELPERS
  ========================= */

  private startOfDay(
    date: Date
  ): Date {
    return startOfDay(date);
  }


  private formatHour(
    hour: number
  ): string {
    const normalizedHour =
      ((hour % 24) + 24) % 24;

    const period =
      normalizedHour >= 12
        ? 'PM'
        : 'AM';

    const twelveHour =
      normalizedHour % 12 ||
      12;

    return (
      `${twelveHour
        .toString()
        .padStart(
          2,
          '0'
        )}:00 ${period}`
    );
  }


  private formatTimeFromDate(
    date: Date
  ): string {
    return date
      .toLocaleTimeString(
        'es-EC',
        {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'America/Guayaquil',
        }
      );
  }

}