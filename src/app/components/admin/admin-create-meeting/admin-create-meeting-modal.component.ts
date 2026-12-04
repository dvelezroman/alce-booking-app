import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DateTime } from 'luxon';
import { Subject, debounceTime } from 'rxjs';

import { BookingService } from '../../../services/booking.service';
import {
  AdminBookMeetingsResultDto,
  AdminCreateMeetingsDto,
} from '../../../services/dtos/booking.dto';
import { Instructor } from '../../../services/dtos/instructor.dto';
import { Mode, StudentClassification } from '../../../services/dtos/student.dto';
import { UserDto } from '../../../services/dtos/user.dto';
import { UsersService } from '../../../services/users.service';
import {
  convertEcuadorDateToLocal,
  convertEcuadorHourToLocal,
  getTimezoneOffsetHours,
} from '../../../shared/utils/dates.util';

@Component({
  selector: 'app-admin-create-meeting-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-create-meeting-modal.component.html',
  styleUrls: ['./admin-create-meeting-modal.component.scss'],
})
export class AdminCreateMeetingModalComponent implements OnInit {
  @Input() instructors: Instructor[] = [];

  @Output() meetingsCreated = new EventEmitter<AdminBookMeetingsResultDto>();
  @Output() close = new EventEmitter<void>();

  searchTerm = '';
  filteredUsers: UserDto[] = [];
  selectedStudents: UserDto[] = [];
  showUserDropdown = false;
  searchInput$ = new Subject<string>();

  selectedDateIso = '';
  selectedHour: number | null = null;
  selectedMode: Mode = Mode.ONLINE;
  selectedInstructorId: number | null = null;

  availableHours: number[] = [];
  isSubmitting = false;

  showErrorToast = false;
  errorToastMessage = '';
  showSuccessToast = false;
  successToastMessage = '';

  constructor(
    private readonly usersService: UsersService,
    private readonly bookingService: BookingService,
  ) {
    this.searchInput$.pipe(debounceTime(300)).subscribe((term: string) => {
      this.filterUsers(term);
    });
  }

  ngOnInit(): void {
    this.selectedDateIso = this.todayIsoDate;
    this.regenerateAvailableHours();
  }

  get today(): DateTime {
    return DateTime.now().setZone('America/Guayaquil');
  }

  get todayIsoDate(): string {
    return this.today.toFormat('yyyy-MM-dd');
  }

  get minDateIso(): string {
    return this.todayIsoDate;
  }

  get selectedDateLabel(): string {
    if (!this.selectedDateIso) {
      return 'Sin fecha';
    }

    const date = DateTime.fromISO(this.selectedDateIso, {
      zone: 'America/Guayaquil',
    }).setLocale('es');

    if (!date.isValid) {
      return this.selectedDateIso;
    }

    const formatted = date.toFormat("cccc, dd 'de' LLLL 'de' yyyy");
    return this.capitalize(formatted);
  }

  get currentTimeLabel(): string {
    return this.today.toFormat('HH:mm');
  }

  get isOnlineSelected(): boolean {
    return this.selectedMode === Mode.ONLINE;
  }

  get isPresentialSelected(): boolean {
    return this.selectedMode === Mode.PRESENCIAL;
  }

  get canCreateMeeting(): boolean {
    return (
      this.selectedStudents.length > 0 &&
      !!this.selectedDateIso &&
      this.selectedHour !== null &&
      !!this.selectedMode &&
      !this.isSubmitting
    );
  }

  get validationMessage(): string | null {
    if (this.selectedStudents.length === 0) {
      return 'Selecciona al menos un estudiante.';
    }
    if (!this.selectedDateIso) {
      return 'Selecciona la fecha de la clase.';
    }
    if (this.selectedHour === null) {
      return 'Selecciona la hora de la clase.';
    }
    return null;
  }

  onSearchChange(term: string): void {
    this.searchInput$.next(term);
  }

  filterUsers(term: string): void {
    if (!term || term.trim().length < 2) {
      this.filteredUsers = [];
      this.showUserDropdown = false;
      return;
    }

    this.usersService
      .searchUsers(undefined, undefined, undefined, term, term, undefined)
      .subscribe({
        next: (result) => {
          const selectedIds = new Set(
            this.selectedStudents.map((student) => student.student?.id),
          );

          this.filteredUsers = result.users.filter(
            (user) => !!user.student && !selectedIds.has(user.student.id),
          );
          this.showUserDropdown = true;
        },
        error: () => {
          this.filteredUsers = [];
          this.showUserDropdown = false;
        },
      });
  }

  selectUser(user: UserDto): void {
    if (!user.student) {
      return;
    }

    const alreadySelected = this.selectedStudents.some(
      (selected) => selected.student?.id === user.student?.id,
    );
    if (alreadySelected) {
      return;
    }

    this.selectedStudents = [...this.selectedStudents, user];
    this.searchTerm = '';
    this.filteredUsers = [];
    this.showUserDropdown = false;
  }

  removeSelectedStudent(studentId: number | undefined): void {
    if (studentId === undefined) {
      return;
    }

    this.selectedStudents = this.selectedStudents.filter(
      (user) => user.student?.id !== studentId,
    );
  }

  hideDropdown(): void {
    setTimeout(() => {
      this.showUserDropdown = false;
    }, 200);
  }

  onDateChange(value: string): void {
    this.selectedDateIso = value;
    this.selectedHour = null;
    this.regenerateAvailableHours();
  }

  selectHour(hour: number): void {
    if (!this.availableHours.includes(hour)) {
      return;
    }
    this.selectedHour = hour;
  }

  isHourSelected(hour: number): boolean {
    return this.selectedHour === hour;
  }

  selectMode(mode: Mode): void {
    this.selectedMode = mode;
  }

  formatHour(hour: number): string {
    const period = hour >= 12 ? 'PM' : 'AM';
    const normalizedHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${normalizedHour.toString().padStart(2, '0')}:00 ${period}`;
  }

  getStudentStageLabel(user: UserDto): string {
    const stage = user.student?.stage;
    if (!stage) {
      return 'Sin stage';
    }
    return `Stage ${stage.number}${stage.description ? ` - ${stage.description}` : ''}`;
  }

  getStudentCategoryLabel(user: UserDto): string {
    return (
      user.student?.studentClassification ?? StudentClassification.ADULTS
    );
  }

  getStudentInitials(user: UserDto): string {
    const firstName = user.firstName?.trim()?.charAt(0) ?? '';
    const lastName = user.lastName?.trim()?.charAt(0) ?? '';
    return `${firstName}${lastName}`.toUpperCase() || 'ES';
  }

  getInstructorLabel(instructor: Instructor): string {
    const firstName = instructor.user?.firstName ?? '';
    const lastName = instructor.user?.lastName ?? '';
    return `${firstName} ${lastName}`.trim() || `Instructor #${instructor.id}`;
  }

  createMeeting(): void {
    if (!this.canCreateMeeting) {
      this.showError(
        this.validationMessage ?? 'Faltan datos para crear la clase.',
      );
      return;
    }

    const selectedHour = this.selectedHour!;
    const [year, month, day] = this.selectedDateIso.split('-').map(Number);
    const formattedMonth = month.toString().padStart(2, '0');
    const formattedDay = day.toString().padStart(2, '0');
    const formattedHour = selectedHour.toString().padStart(2, '0');

    const formattedDate = `${year}-${formattedMonth}-${formattedDay}T${formattedHour}:00:00-05:00`;
    const date =
      getTimezoneOffsetHours() !== 0
        ? convertEcuadorDateToLocal(formattedDate)
        : formattedDate;
    const hour =
      getTimezoneOffsetHours() !== 0
        ? convertEcuadorHourToLocal(selectedHour)
        : selectedHour;

    const payload: AdminCreateMeetingsDto = {
      studentIds: this.selectedStudents
        .map((user) => user.student?.id)
        .filter((id): id is number => id !== undefined),
      date,
      hour,
      localdate: formattedDate,
      localhour: selectedHour,
      mode: this.selectedMode,
      ...(this.selectedInstructorId
        ? { instructorId: this.selectedInstructorId }
        : {}),
    };

    this.isSubmitting = true;
    this.bookingService.bookMeetingsAsAdmin(payload).subscribe({
      next: (result) => {
        this.isSubmitting = false;
        this.meetingsCreated.emit(result);
      },
      error: (error) => {
        this.isSubmitting = false;
        const message =
          error?.error?.message ||
          'No se pudo agendar la clase. Intenta nuevamente.';
        this.showError(
          Array.isArray(message) ? message.join(', ') : message,
        );
      },
    });
  }

  closeModal(): void {
    if (this.isSubmitting) {
      return;
    }
    this.close.emit();
  }

  trackByUserId(_index: number, user: UserDto): number {
    return user.id;
  }

  trackByHour(_index: number, hour: number): number {
    return hour;
  }

  trackByInstructorId(_index: number, instructor: Instructor): number {
    return instructor.id;
  }

  private regenerateAvailableHours(): void {
    if (!this.selectedDateIso) {
      this.availableHours = [];
      return;
    }

    const selectedDate = DateTime.fromISO(this.selectedDateIso, {
      zone: 'America/Guayaquil',
    });
    if (!selectedDate.isValid) {
      this.availableHours = [];
      return;
    }

    const isToday = selectedDate.hasSame(this.today, 'day');
    const isSaturday = selectedDate.weekday === 6;
    const startHour = 8;
    const endHour = isSaturday ? 14 : 20;
    const effectiveStartHour = isToday
      ? Math.max(startHour, this.today.hour)
      : startHour;

    if (effectiveStartHour > endHour) {
      this.availableHours = [];
      return;
    }

    this.availableHours = Array.from(
      { length: endHour - effectiveStartHour + 1 },
      (_, index) => effectiveStartHour + index,
    );
  }

  private showError(message: string): void {
    this.errorToastMessage = message;
    this.showErrorToast = true;
    setTimeout(() => {
      this.showErrorToast = false;
    }, 3500);
  }

  private capitalize(value: string): string {
    if (!value) {
      return '';
    }
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
}
