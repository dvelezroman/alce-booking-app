import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, OnChanges, SimpleChanges, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { ModalComponent } from '../../../components/modal/modal.component';
import { ModalDto, modalInitializer } from '../../../components/modal/modal.dto';
import { UserDto, UserRole, SuspensionInfo } from '../../../services/dtos/user.dto';
import { StageAssessment } from '../../../services/dtos/stage-assessment.dto';
import { UsersService } from '../../../services/users.service';
import { StudentsService } from '../../../services/students.service';
import { setDataCompleted, updateStudentData, updateUserData } from '../../../store/user.action';
import { CountdownBannerComponent } from '../../../components/home/countdown-banner/countdown-banner.component';
import { AssessmentAnnouncementComponent } from '../../../components/home/assessment-announcement/assessment-announcement.component';
import { StudentLiveClassesComponent } from '../../../components/student-live-classes/student-live-classes.component';
import { PendingAssessmentCardComponent } from '../../../components/home/pending-assessment-card/pending-assessment-card.component';
import { PendingPlatformAssessmentCardComponent } from '../../../components/home/pending-platform-assessment-card/pending-platform-assessment-card.component';
import { PlatformAssessmentAssignment } from '../../../services/dtos/platform-assessment.dto';
import { StudentCuencaBannerComponent } from '../../../components/home/student-cuenca-banner/student-cuenca-banner.component';
import { StudentCuencaCommBannerComponent } from '../../../components/home/student-cuenca-comm-banner/student-cuenca-comm-banner.component';
import { ImageBannerComponent } from '../../../components/home/image-banner/image-banner.component';
import { StudentSuspensionModalComponent } from '../../../components/home/student-suspension-modal/student-suspension-modal.component';
import { UserInfoFormComponent } from '../../../components/home/user-info-form/user-info-form.component';
import { InstructorEvaluationService } from '../../../services/instructor-evaluation.service';
import { PendingClassEvaluationBannerComponent } from "../../home/pending-class-evaluation-banner/pending-class-evaluation-banner.component";
import { StudentIntroVideoService } from '../../../services/student-intro-video.service';
import { StudentIntroVideoComponent } from "../../home/student-intro-video/student-intro-video.component";
import { StudentBannerComponent } from "../../student-banner/student-banner.component";
import { AssessmentPointsConfigService } from '../../../services/assessment-points-config.service';
import { AlceKidsAvisoComponent } from '../../home/alce-kids-aviso/alce-kids-aviso.component';
import {
  getDashboardAgendaBlockMessage,
  isStudentSchedulingBlockedForAgenda,
} from '../../../utils/scheduling-block-reason.util';
import { AnnouncementViewerComponent } from '../../announcements/announcement-viewer/announcement-viewer.component';
import { AnnouncementBannerComponent } from '../../announcements/announcement-banner/announcement-banner.component';
import { Announcement } from '../../../services/dtos/announcement.dto';
import {
  getVisibleModalAnnouncements,
  markModalAnnouncementSeen,
} from '../../../shared/utils/announcement-display.util';
import { StudentClassification } from '../../../services/dtos/student.dto';
import { AnnouncementService } from '../../../services/announcement.service';
import { MeetingDTO, MeetingStatusEnum } from '../../../services/dtos/booking.dto';
import { BookingService } from '../../../services/booking.service';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { StudentProgressCardComponent } from './student-progress-card/student-progress-card.component';
import { StudentImportantNoticesComponent } from "./student-important-notices/student-important-notices.component";
import { StudentDailyQuoteComponent } from "./student-daily-quote/student-daily-quote.component";
import { StudentDailySparkOverlayComponent } from "./student-daily-spark-overlay/student-daily-spark-overlay.component";
import { StudentStudyStreakComponent } from "./student-study-streak/student-study-streak.component";
import { MeetingDetailModalComponent } from '../../scheduled-meetings/meeting-detail-modal/meeting-detail-modal.component';
import { DailySparkService } from '../../../services/daily-spark.service';
import { DailySpark } from '../../../services/dtos/daily-spark.dto';
import { NotificationService } from '../../../services/notification.service';
import { Notification } from '../../../services/dtos/notification.dto';
import {
  hasSeenRetakeModal,
  markRetakeModalSeen,
} from '../../../shared/utils/assessment-retake-announcement.util';
import { AssessmentAnnouncementVariant } from '../../../components/home/assessment-announcement/assessment-announcement.component';

type AnnouncementViewerUser = {
  role?: UserRole;
  classification?: StudentClassification | null;
  city?: 'Portoviejo' | 'Cuenca' | null;
};

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    ModalComponent,
    CountdownBannerComponent,
    AssessmentAnnouncementComponent,
    StudentLiveClassesComponent,
    PendingAssessmentCardComponent,
    PendingPlatformAssessmentCardComponent,
    StudentCuencaBannerComponent,
    // StudentCuencaCommBannerComponent,
    // ImageBannerComponent,
    StudentSuspensionModalComponent,
    UserInfoFormComponent,
    PendingClassEvaluationBannerComponent,
    // StudentIntroVideoComponent,
    // AlceKidsAvisoComponent,
    AnnouncementViewerComponent,
    AnnouncementBannerComponent,
    StudentProgressCardComponent,
    StudentImportantNoticesComponent,
    StudentDailyQuoteComponent,
    StudentDailySparkOverlayComponent,
    StudentStudyStreakComponent,
    MeetingDetailModalComponent,
],
  templateUrl: './student-dashboard.component.html',
  styleUrl: './student-dashboard.component.scss',
})
export class StudentDashboardComponent implements OnInit, OnChanges, OnDestroy {

  private readonly INTRO_VIDEO_SESSION_KEY = 'intro-video-shown-session';
  private readonly URGENT_MODAL_KEY = 'urgent_assessment_last_shown';
  private readonly PORTOVIEJO_NOTICE_SESSION_KEY = 'portoviejo-notice-session';

  @Input() userData: UserDto | null = null;
  @Input() isLoggedIn = false;

  modal: ModalDto = modalInitializer();

  currentDate = new Date();

  /* UI FLAGS */
  showUserInfoForm = false;
  showBannerCuenca = false;
  showBannerCuencaComm = false;
  showImageBanner = true;
  showAssessmentAnnouncement = false;
  assessmentAnnouncementVariant: AssessmentAnnouncementVariant = 'pending';
  retakeAnnouncementTitle = '';
  private activeRetakeDismissKey: string | null = null;
  private readonly destroy$ = new Subject<void>();
  showSuspensionModal = false;
  showPortoviejoNotice = false;
  /** True while admin announcement modal still in queue (not just list length). */
  announcementQueueActive = false;
  private announcementQueueSettled = false;

  /* DATA */
  pendingAssessmentsCount = 0;
  pendingPlatformAssessmentsCount = 0;
  pendingClassEvaluationsCount = 0;
  hasPendingClassEvaluations = false;
  assessments: StageAssessment[] = [];
  platformAssessments: PlatformAssessmentAssignment[] = [];
  hasLiveClasses = false;
  suspensionInfo: SuspensionInfo | null = null;
  meetings: MeetingDTO[] = [];
  isLoadingMeetings = false;
  selectedMeeting: MeetingDTO | null = null;
  isMeetingDetailModalActive = false;

  /* intro video */
  showIntroVideo = false;
  canCloseIntroVideo = false;

  private urgentReminderInterval: any = null;
  hasUrgentAssessment = false;

  minHoursRequired: number | null = null;

  announcements: Announcement[] = [];


  constructor(
    private router: Router,
    private store: Store,
    private usersService: UsersService,
    private studentsService: StudentsService,
    private introVideoService: StudentIntroVideoService,
    private instructorEvaluationService: InstructorEvaluationService,
    private configService: AssessmentPointsConfigService,
    private announcementService: AnnouncementService,
    private readonly bookingService: BookingService,
    private readonly dailySparkService: DailySparkService,
    private readonly notificationService: NotificationService,
  ) {}

  ngOnInit(): void {

    if (
      this.isLoggedIn &&
      this.userData?.id &&
      !sessionStorage.getItem(this.INTRO_VIDEO_SESSION_KEY)
    ) {
      const hasSeenVideo =
        this.introVideoService.hasSeenVideo(this.userData.id);

      this.showIntroVideo = true;
      this.canCloseIntroVideo = hasSeenVideo;
    }

    this.loadMinHoursRequired();
    this.loadAnnouncements();

    this.notificationService.unreadCount$
      .pipe(
        debounceTime(400),
        distinctUntilChanged(),
        takeUntil(this.destroy$),
      )
      .subscribe(() => {
        this.checkForRetakeAnnouncement();
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Cuando llega el user (async) o cuando cambia (ej: updateUserData),
    // aquí recalculamos TODO lo que depende del usuario.
    if (changes['userData']) {
      this.applyUserState();
    }

  }

  ngOnDestroy(): void {
    this.clearUrgentReminder();
    this.destroy$.next();
    this.destroy$.complete();
  }

  onLiveClassesRefreshed(): void {
    const studentId = this.userData?.student?.id;
    if (studentId) {
      this.loadMeetings(studentId);
    }
  }

  private formatDateForMeetingsRequest(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /** Lookback for attendance stats ("Clases tomadas", racha). */
  private static readonly ATTENDANCE_LOOKBACK_YEARS = 5;

  private loadMeetings(studentId: number): void {
    this.isLoadingMeetings = true;

    const today = new Date();
    const fromDate = new Date(today);
    fromDate.setDate(today.getDate() - 1);
    const toDate = new Date(today);
    toDate.setDate(today.getDate() + 15);

    const attendanceFrom = new Date(today);
    attendanceFrom.setFullYear(
      today.getFullYear() -
        StudentDashboardComponent.ATTENDANCE_LOOKBACK_YEARS
    );

    const recentFrom = new Date(today);
    recentFrom.setDate(today.getDate() - 14);

    forkJoin({
      scheduleWindow: this.bookingService.searchMeetings({
        studentId,
        from: this.formatDateForMeetingsRequest(fromDate),
        to: this.formatDateForMeetingsRequest(toDate),
        assigned: undefined,
        status: MeetingStatusEnum.ACTIVE,
      }),
      attendedHistory: this.bookingService.searchMeetings({
        studentId,
        from: this.formatDateForMeetingsRequest(attendanceFrom),
        to: this.formatDateForMeetingsRequest(today),
        assigned: undefined,
        present: 'true',
      }),
      recentActivity: this.bookingService.searchMeetings({
        studentId,
        from: this.formatDateForMeetingsRequest(recentFrom),
        to: this.formatDateForMeetingsRequest(toDate),
        assigned: undefined,
      }),
    }).subscribe({
      next: ({ scheduleWindow, attendedHistory, recentActivity }) => {
        this.meetings = this.mergeMeetingsById(
          scheduleWindow,
          attendedHistory,
          recentActivity,
        );
        this.isLoadingMeetings = false;
      },
      error: (error) => {
        console.error(
          'Error obteniendo las clases del estudiante:',
          error
        );

        this.meetings = [];
        this.isLoadingMeetings = false;
      },
    });
  }

  private mergeMeetingsById(
    ...meetingLists: MeetingDTO[][]
  ): MeetingDTO[] {
    const byId = new Map<number, MeetingDTO>();
    const withoutId: MeetingDTO[] = [];

    for (const list of meetingLists) {
      for (const meeting of list) {
        if (meeting.id != null) {
          byId.set(meeting.id, meeting);
          continue;
        }

        withoutId.push(meeting);
      }
    }

    return [...byId.values(), ...withoutId];
  }

  private loadPendingClassEvaluations(): void {
    this.instructorEvaluationService
      .getPendingEvaluations(50, 0)
      .subscribe({
        next: (pending) => {
          this.pendingClassEvaluationsCount = pending.length;
          this.hasPendingClassEvaluations = pending.length > 0;
        },
        error: () => {
          this.pendingClassEvaluationsCount = 0;
          this.hasPendingClassEvaluations = false;
        }
      });
  }

  loadAnnouncements() {
    this.announcementService.getAnnouncementsForMe().subscribe({
      next: (data) => {
        this.announcements = data;
        this.announcementQueueSettled = false;
        this.syncAnnouncementQueueFlag();
      },
      error: (err) => {
        console.error('Error cargando anuncios', err);
        this.announcementQueueSettled = true;
        this.announcementQueueActive = false;
      }
    });
  }

  private syncAnnouncementQueueFlag(): void {
    if (this.announcementQueueSettled) {
      this.announcementQueueActive = false;
      return;
    }

    const hasVisible = this.visibleAnnouncements.length > 0;
    if (!hasVisible) {
      this.announcementQueueSettled = true;
      this.announcementQueueActive = false;
      return;
    }

    // Block spark until viewer mounts and emits finished (or filters to empty).
    this.announcementQueueActive = true;
  }

  private loadMinHoursRequired(): void {
    this.configService.getById().subscribe({
      next: (config) => {
        this.minHoursRequired = config.minHoursScheduled;
      },
      error: () => {
        this.minHoursRequired = null;
      }
    });
  }

  private applyUserState(): void {
    const user = this.userData;

    if (!user || user.role !== UserRole.STUDENT) return;

    const studentId = user.student?.id;

    if (studentId) {
      this.loadMeetings(studentId);
    } else {
      this.meetings = [];
      this.platformAssessments = [];
      this.pendingPlatformAssessmentsCount = 0;
      this.pendingAssessmentsCount = 0;
    }

    // ===== BANNER CUENCA =====
    const city = (user.city || '').toLowerCase().trim();
    const showCityBanners = city === 'cuenca';

    this.showBannerCuenca = showCityBanners;
    this.showBannerCuencaComm = showCityBanners;

    // ===== AVISO PORTOVIEJO =====
    if (
      city === 'portoviejo' &&
      !sessionStorage.getItem(this.PORTOVIEJO_NOTICE_SESSION_KEY)
    ) {
      this.showPortoviejoNotice = true;
      sessionStorage.setItem(this.PORTOVIEJO_NOTICE_SESSION_KEY, 'true');
    }

    this.notificationService.loadUnreadCount().subscribe();
    this.checkForRetakeAnnouncement();

    // ===== SUSPENSIÓN =====
    if (user.suspensionInfo?.isSuspended) {
      this.suspensionInfo = user.suspensionInfo;
      this.showSuspensionModal = true;
    } else {
      this.suspensionInfo = null;
      this.showSuspensionModal = false;
    }

    // ===== FORM DATOS USUARIO =====
    this.checkUserFormRequirements(user);

    this.loadAnnouncements();
    this.loadPendingClassEvaluations();
  }

  /* ============================
     UI HELPERS (SALUDO / STAGE)
     ============================ */
  get studentName(): string {
    return this.userData?.firstName || '';
  }

  get currentStage() {
    return this.userData?.stage ?? this.userData?.student?.stage ?? null;
  }

  get studentStage(): string {
    return this.currentStage?.description || 'Sin asignar';
  }

  get isAgendaBlocked(): boolean {
    return isStudentSchedulingBlockedForAgenda(this.userData);
  }

  get agendaBlockMessage(): string {
    return getDashboardAgendaBlockMessage(
      this.userData?.schedulingBlockReason
    );
  }

  get isKidsRestrictionActive(): boolean {
    return (
      this.userData?.student?.studentClassification === 'KIDS'
    );
  }

  get visibleAnnouncements(): Announcement[] {
    const user = this.announcementUser;
    if (!user) {
      return [];
    }

    return getVisibleModalAnnouncements(this.announcements, user);
  }

  get todayTrivia(): DailySpark | null {
    if (!this.userData?.id) {
      return null;
    }

    return this.dailySparkService.getTodayTrivia(
      this.userData.id,
      this.userData.student?.studentClassification
    );
  }

  /** Assessment modal mounts for pending list or platform retake alert. */
  get isAssessmentModalVisible(): boolean {
    if (!this.showAssessmentAnnouncement) {
      return false;
    }
    if (this.assessmentAnnouncementVariant === 'retake') {
      return true;
    }
    return this.pendingAssessmentsCount > 0;
  }

  get pendingEvaluationsRoute(): string {
    if (this.pendingPlatformAssessmentsCount > 0) {
      return '/dashboard/platform-assessments';
    }

    return '/dashboard/stage-assessment-student';
  }

  /**
   * Daily Spark overlay waits behind blocking modals that are actually visible.
   * Card in sidebar still shows regardless.
   */
  get canShowSpark(): boolean {
    return (
      !!this.userData?.id &&
      !!this.todayTrivia &&
      !(this.showSuspensionModal && !!this.suspensionInfo) &&
      !this.showUserInfoForm &&
      !this.announcementQueueActive &&
      !this.isAssessmentModalVisible &&
      this.dailySparkService.shouldShowOverlay(this.userData.id)
    );
  }

  onDailySparkClosed(): void {
    if (!this.userData?.id) {
      return;
    }

    this.dailySparkService.markSeen(
      this.userData.id,
      this.todayTrivia?.id
    );
  }

  /* ============================
     USER INFO FORM
     (MISMO NOMBRE)
     ============================ */
  private checkUserFormRequirements(user: UserDto): void {
    const noBirthday = !user.birthday;
    const notCompleted = user.dataCompleted === false;

    const isMinor =
      user.role === UserRole.STUDENT &&
      !!user.birthday &&
      this.calculateAge(user.birthday) < 18;

    const missingTutorData =
      isMinor &&
      (!user.student?.tutorName ||
        !user.student?.tutorEmail ||
        !user.student?.tutorPhone);

    this.showUserInfoForm = noBirthday || notCompleted || missingTutorData;
  }

  handleUserInfoSubmit(data: {
    email: string;
    contact: string;
    city: string;
    country: string;
    birthday: string;
    occupation: string;
    tutorName?: string;
    tutorEmail?: string;
    tutorPhone?: string;
  }) {
    if (!this.userData?.id) return;

    const payload = {
      emailAddress: data.email,
      birthday: data.birthday,
      contact: data.contact,
      city: data.city,
      country: data.country,
      occupation: data.occupation,
    };

    this.usersService.update(this.userData.id, payload).subscribe({
      next: () => {
        // actualiza store
        this.store.dispatch(updateUserData({ user: { ...this.userData!, ...payload } }));
        this.store.dispatch(setDataCompleted({ completed: true }));

        // cierra form
        this.showUserInfoForm = false;

        // recalcular banners INMEDIATO (sin esperar a que llegue userData nuevo)
        const city = (data.city || '').toLowerCase().trim();
        const showCuencaBanner = city === 'cuenca';

        this.showBannerCuenca = showCuencaBanner;
        this.showBannerCuencaComm = showCuencaBanner;

        // tutor info si aplica
        const hasTutorData = !!(data.tutorName || data.tutorEmail || data.tutorPhone);
        if (this.userData?.student?.id && hasTutorData) {
          this.updateTutorInfo(this.userData.student.id, data);
        }

        this.showModal(false, 'Información actualizada con éxito.');
      },
      error: () => {
        this.showModal(true, 'Error al actualizar información.');
      },
    });
  }

  private updateTutorInfo(studentId: number, data: any) {
    const tutorPayload = {
      tutorName: data.tutorName || null,
      tutorEmail: data.tutorEmail || null,
      tutorPhone: data.tutorPhone || null,
    };

    this.studentsService.updateStudentById(studentId, tutorPayload).subscribe({
      next: (updatedStudent) => {
        this.store.dispatch(updateStudentData({ student: updatedStudent }));
      },
    });
  }

  /* ============================
     ASSESSMENTS
     ============================ */
  onPendingAssessmentsCount(count: number): void {
    this.pendingAssessmentsCount = count;

    if (
      count > 0 &&
      this.shouldShowAnnouncement() &&
      this.assessmentAnnouncementVariant !== 'retake'
    ) {
      this.assessmentAnnouncementVariant = 'pending';
      this.showAssessmentAnnouncement = true;
    }
  }

  onAssessmentsLoaded(list: StageAssessment[]): void {
    this.assessments = list;
    this.syncUrgentAssessmentModalState();
  }

  onPlatformAssessmentsLoaded(
    list: PlatformAssessmentAssignment[],
  ): void {
    this.platformAssessments = list;
    this.pendingPlatformAssessmentsCount = list.length;
    this.syncUrgentAssessmentModalState();
    this.checkForRetakeAnnouncement();
  }

  private checkForRetakeAnnouncement(): void {
    if (!this.userData?.id || this.userData.role !== UserRole.STUDENT) {
      return;
    }

    this.notificationService
      .getUserNotifications({ page: 1, limit: 40 })
      .subscribe({
        next: (res) => {
          const pendingAssignmentIds = new Set(
            this.platformAssessments
              .filter((a) => a.status === 'pending')
              .map((a) => a.assignmentId),
          );

          const retake = this.pickLatestUnreadRetakeNotification(
            res.notifications ?? [],
            pendingAssignmentIds,
          );
          if (!retake) {
            return;
          }

          const dismissKey =
            retake.message?.eventId?.trim() || String(retake.id);
          if (hasSeenRetakeModal(dismissKey)) {
            return;
          }

          this.assessmentAnnouncementVariant = 'retake';
          this.retakeAnnouncementTitle =
            retake.message?.templateTitle?.trim() ||
            retake.title.replace(/^Puedes volver a intentar:\s*/i, '').trim();
          this.activeRetakeDismissKey = dismissKey;
          this.showAssessmentAnnouncement = true;
        },
        error: () => {
          /* non-blocking */
        },
      });
  }

  private pickLatestUnreadRetakeNotification(
    notifications: Notification[],
    pendingAssignmentIds: Set<string>,
  ): Notification | null {
    const candidates = notifications.filter((n) => {
      if (this.isNotificationRead(n)) {
        return false;
      }
      const msg = n.message;
      if (msg?.kind !== 'assessment-assigned' || msg.reason !== 'RETAKE') {
        return false;
      }
      if (
        pendingAssignmentIds.size > 0 &&
        msg.assignmentId &&
        !pendingAssignmentIds.has(msg.assignmentId)
      ) {
        return false;
      }
      const key = msg.eventId?.trim() || String(n.id);
      return !hasSeenRetakeModal(key);
    });

    if (candidates.length === 0) {
      return null;
    }

    candidates.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return candidates[0];
  }

  private isNotificationRead(notification: Notification): boolean {
    if (notification.isRead === true) {
      return true;
    }
    if (notification.readAt) {
      return true;
    }
    if (notification.status === 'READ') {
      return true;
    }
    const userId = this.userData?.id;
    if (userId && notification.readBy?.includes(userId)) {
      return true;
    }
    return false;
  }

  private finishRetakeAnnouncementDismissal(): void {
    if (this.activeRetakeDismissKey) {
      markRetakeModalSeen(this.activeRetakeDismissKey);
    }
    this.activeRetakeDismissKey = null;
    this.assessmentAnnouncementVariant = 'pending';
    this.retakeAnnouncementTitle = '';
  }

  private syncUrgentAssessmentModalState(): void {
    this.hasUrgentAssessment =
      this.checkUrgentStageAssessments(this.assessments) ||
      this.checkUrgentPlatformAssessments(this.platformAssessments);

    const FIVE_MINUTES = 5 * 60 * 1000;

    if (this.hasUrgentAssessment) {
      const lastShown = localStorage.getItem(this.URGENT_MODAL_KEY);

      if (!lastShown) {
        this.showAssessmentAnnouncement = true;
        localStorage.setItem(this.URGENT_MODAL_KEY, Date.now().toString());
      } else {
        const diff = Date.now() - Number(lastShown);

        if (diff >= FIVE_MINUTES) {
          this.showAssessmentAnnouncement = true;
          localStorage.setItem(this.URGENT_MODAL_KEY, Date.now().toString());
        }
      }

      this.startUrgentReminder();
    } else {
      this.clearUrgentReminder();
      localStorage.removeItem(this.URGENT_MODAL_KEY);
    }
  }

  private checkUrgentStageAssessments(list: StageAssessment[]): boolean {
    const now = Date.now();
    const LIMIT = 24 * 60 * 60 * 1000;

    return list.some((a) => {
      if (!a.dueDate) return false;
      if (a.finished && a.finished.length > 0) return false;

      const due = new Date(a.dueDate).getTime();
      const diff = due - now;

      return diff > 0 && diff <= LIMIT;
    });
  }

  private checkUrgentPlatformAssessments(
    list: PlatformAssessmentAssignment[],
  ): boolean {
    const now = Date.now();
    const LIMIT = 24 * 60 * 60 * 1000;

    return list.some((a) => {
      if (!a.expiresAt) return false;

      const due = new Date(a.expiresAt).getTime();
      if (!Number.isFinite(due)) return false;

      const diff = due - now;
      return diff > 0 && diff <= LIMIT;
    });
  }

  onAnnouncementClosed() {
    if (this.assessmentAnnouncementVariant === 'retake') {
      this.finishRetakeAnnouncementDismissal();
    }
    this.showAssessmentAnnouncement = false;

    if (this.hasUrgentAssessment) {
      this.startUrgentReminder();
    }
  }

  startUrgentReminder(): void {
    if (this.urgentReminderInterval) return;

    const FIVE_MINUTES = 5 * 60 * 1000;

    this.urgentReminderInterval = setInterval(() => {
      if (this.hasUrgentAssessment) {
        this.showAssessmentAnnouncement = true;
        localStorage.setItem(this.URGENT_MODAL_KEY, Date.now().toString());
      } else {
        this.clearUrgentReminder();
      }
    }, FIVE_MINUTES);
  }

  private clearUrgentReminder(): void {
    if (this.urgentReminderInterval) {
      clearInterval(this.urgentReminderInterval);
      this.urgentReminderInterval = null;
    }
  }

  /* ============================
     HELPERS
     ============================ */
  private calculateAge(dateStr: string): number {
    const birth = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  }

  private shouldShowAnnouncement(): boolean {
    return !localStorage.getItem('assessment_announced');
  }

  goToBooking(): void {
    this.router.navigate(['/dashboard/booking-v2']);
  }

  onViewMeetingDetails(meeting: MeetingDTO): void {
    this.selectedMeeting = meeting;
    this.isMeetingDetailModalActive = true;
  }

  onCloseMeetingDetailModal(): void {
    this.isMeetingDetailModalActive = false;
    this.selectedMeeting = null;
  }

  goToInstructorEvaluations(): void {
    this.router.navigate(['/dashboard/instructor-evaluations']);
  }

  goToAssessments(assessmentId?: number): void {
    this.router.navigate(
      ['/dashboard/stage-assessment-student'],
      assessmentId ? { queryParams: { highlight: assessmentId } } : undefined
    );
  }

  goToPlatformAssessments(): void {
    this.router.navigate(['/dashboard/platform-assessments']);
  }

  openPlatformAssessment(assessment: PlatformAssessmentAssignment): void {
    const url = assessment.directAccessUrl?.trim();
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    this.goToPlatformAssessments();
  }

  goToNotifications(): void {
    this.router.navigate(['/dashboard/notifications-inbox']);
  }

  goToProfile(): void {
    this.router.navigate(['/dashboard/profile']);
  }

  showModal(isError: boolean, message: string) {
    this.modal = {
      ...this.modal,
      show: true,
      isError,
      isSuccess: !isError,
      message,
      close: () => (this.modal.show = false),
    };
    setTimeout(() => (this.modal.show = false), 2500);
  }

  onIntroVideoCompleted(): void {
    if (!this.userData?.id) return;

    this.introVideoService.markAsSeen(this.userData.id);

    this.canCloseIntroVideo = true;
  }

  onIntroVideoClosed(): void {
    // Persist again on close (redundant but ensures we don't miss writes on mobile/PWA)
    if (this.userData?.id) {
      this.introVideoService.markAsSeen(this.userData.id);
    }
    this.showIntroVideo = false;
    sessionStorage.setItem(this.INTRO_VIDEO_SESSION_KEY, 'true');
  }

  get shouldShowAssessmentBanner(): boolean {
    return (
      this.isLoggedIn &&
      this.userData?.role === UserRole.STUDENT &&
      (this.userData?.assessmentResources?.length || 0) > 0
    );
  }

  get hasStudentAlerts(): boolean {
    return !!this.userData?.meetingsAlert || this.shouldShowAssessmentBanner;
  }

  get announcementUser(): AnnouncementViewerUser | null {
    if (!this.userData) return null;

    const city =
      this.userData.city === 'Portoviejo' || this.userData.city === 'Cuenca'
        ? this.userData.city
        : null;

    return {
      role: this.userData.role,
      classification: this.userData.student?.studentClassification ?? null,
      city
    };
  }

  onCustomAnnouncementClosed(a: Announcement) {
    const user = this.announcementUser;
    if (user) {
      markModalAnnouncementSeen(a, user);
    }
  }

  onAnnouncementQueueFinished(): void {
    this.announcementQueueSettled = true;
    this.announcementQueueActive = false;
  }

}