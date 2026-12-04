import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';

import { ModalComponent } from '../../../components/modal/modal.component';
import {
  ModalDto,
  modalInitializer,
} from '../../../components/modal/modal.dto';

import { BookingService } from '../../../services/booking.service';
import {
  AdminBookMeetingsResultDto,
  MeetingDTO,
  FilterMeetingsDto,
  UpdateMeetingLinkDto,
} from '../../../services/dtos/booking.dto';

import { Instructor } from '../../../services/dtos/instructor.dto';
import { Stage } from '../../../services/dtos/student.dto';
import { InstructorsService } from '../../../services/instructors.service';
import { StagesService } from '../../../services/stages.service';
import { UserStatus } from '../../../services/dtos/user.dto';

import { SearchingMeetingHeaderComponent } from '../../../components/searching-meeting/searching-meeting-header/searching-meeting-header.component';
import { SearchingMeetingFiltersComponent } from '../../../components/searching-meeting/searching-meeting-filters/searching-meeting-filters.component';
import { SearchingMeetingTableComponent } from '../../../components/searching-meeting/searching-meeting-table/searching-meeting-table.component';
import { SearchingMeetingSelectionSummaryComponent } from '../../../components/searching-meeting/searching-meeting-selection-summary/searching-meeting-selection-summary.component';
import { SearchingMeetingAssignmentFormComponent } from '../../../components/searching-meeting/searching-meeting-assignment-form/searching-meeting-assignment-form.component';
import { AdminCreateMeetingModalComponent } from '../../../components/admin/admin-create-meeting/admin-create-meeting-modal.component';

@Component({
  selector: 'app-searching-meeting-v2',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    ModalComponent,
    SearchingMeetingHeaderComponent,
    SearchingMeetingFiltersComponent,
    SearchingMeetingTableComponent,
    SearchingMeetingSelectionSummaryComponent,
    SearchingMeetingAssignmentFormComponent,
    AdminCreateMeetingModalComponent,
  ],
  templateUrl: './searching-meeting-v2.component.html',
  styleUrl: './searching-meeting-v2.component.scss',
})
export class SearchingMeetingV2Component implements OnInit {

  isModalOpen = false;
  isCreateMeetingModalOpen = false;
  link: string = '';

  availableHours: number[] = [];

  searchMode: 'assign' | 'unassign' = 'assign';

  meetings: MeetingDTO[] = [];
  originalMeetings: MeetingDTO[] = [];
  isLoadingMeetings = false;

  stages: Stage[] = [];

  selectedInstructor:
    | Instructor
    | null
    | undefined = null;

  instructorList: Instructor[] = [];

  selectedMeetingIds: any[] = [];

  ageGroupOptions: string[] = [
    'KIDS',
    'TEENS',
    'ADULTS',
  ];

  mode: string[] = [
    'ONLINE',
    'PRESENCIAL',
  ];

  toastMessage: string = '';

  toastType:
    | 'success'
    | 'error' = 'success';

  isToastVisible: boolean = false;

  modalConfig: ModalDto =
    modalInitializer();

  filter: FilterMeetingsDto = {
    from: '',
    to: '',
    hour: '',
    stageId: '',
    assigned: false,
    category: undefined,
    mode: undefined,
    instructorId: '',
  };

  constructor(
    private bookingService: BookingService,
    private stagesService: StagesService,
    private instructorsService: InstructorsService,
  ) {}

  ngOnInit(): void {
    const today = this.getTodayDate();

    this.filter.from = today;
    this.filter.to = today;

    this.filter.category = undefined;

    this.availableHours =
      Array.from(
        { length: 13 },
        (_, i) => 8 + i,
      );

    this.stagesService
      .getAll()
      .subscribe(response => {
        this.stages = response;
      });

    this.instructorsService
      .getAll()
      .subscribe(response => {
        this.instructorList = response
          .filter(
            instructor =>
              instructor.user?.status ===
              UserStatus.ACTIVE,
          )
          .sort((a, b) => {
            const nameA =
              `${a.user?.firstName || ''} ${a.user?.lastName || ''}`
                .toLowerCase();

            const nameB =
              `${b.user?.firstName || ''} ${b.user?.lastName || ''}`
                .toLowerCase();

            return nameA.localeCompare(
              nameB,
            );
          });
      });

    this.onFilterChange();
  }

  get hasAssignedMeetingSelected(): boolean {
    return this.meetings.some(
      meeting =>
        meeting.id !== undefined &&
        this.selectedMeetingIds.includes(meeting.id) &&
        !!meeting.instructorId
    );
  }

  get isUnassignMode(): boolean {
    return this.searchMode === 'unassign';
  }

  get isAssignMode(): boolean {
    return this.searchMode === 'assign';
  }

  get totalSelectedMeetings(): number {
    return this.selectedMeetingIds.length;
  }

  get totalMeetings(): number {
    return this.meetings.length;
  }

  openModal(): void {
    this.selectedInstructor = null;
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
  }

  openCreateMeetingModal(): void {
    this.isCreateMeetingModalOpen = true;
  }

  closeCreateMeetingModal(): void {
    this.isCreateMeetingModalOpen = false;
  }

  onAdminMeetingsCreated(result: AdminBookMeetingsResultDto): void {
    this.isCreateMeetingModalOpen = false;

    const createdCount = result.created?.length ?? 0;
    const errorCount = result.errors?.length ?? 0;

    if (createdCount === 0 && errorCount === 0) {
      this.showModalMessage(
        'No se crearon clases.',
        true,
      );
      return;
    }

    if (errorCount === 0) {
      this.showModalMessage(
        createdCount === 1
          ? 'Se agendó 1 clase correctamente.'
          : `Se agendaron ${createdCount} clases correctamente.`,
        false,
        false,
        true,
      );
      this.fetchMeetings();
      return;
    }

    const errorDetails = result.errors
      .map((error) => `Estudiante ${error.studentId}: ${error.message}`)
      .join('\n');

    if (createdCount > 0) {
      this.showModalMessage(
        `Se agendaron ${createdCount} clase(s). ${errorCount} no se pudieron crear:\n${errorDetails}`,
        false,
        true,
        false,
      );
      this.fetchMeetings();
      return;
    }

    this.showModalMessage(
      `No se pudo agendar ninguna clase:\n${errorDetails}`,
      true,
    );
  }

  onFilterChange(): void {
    this.selectedInstructor = null;

    this.searchMode =
      this.filter.assigned || !!this.filter.instructorId
        ? 'unassign'
        : 'assign';

    const filterParams: FilterMeetingsDto = {
      ...this.filter,
      hour: this.filter.hour
        ? this.filter.hour.toString()
        : undefined,
      assigned: !!this.filter.assigned,
      category: this.filter.category
        ? this.filter.category
        : undefined,
      mode: this.filter.mode
        ? this.filter.mode
        : undefined,
      instructorId: this.filter.instructorId
        ? this.filter.instructorId
        : undefined,
    };

    if (this.filter.stageId === '') {
      delete filterParams.stageId;
    } else {
      filterParams.stageId =
        this.filter.stageId?.toString();
    }

    this.fetchMeetings(filterParams);
  }

  onClearFilters(): void {
    const today =
      this.getTodayDate();

    this.filter = {
      from: today,
      to: today,
      hour: '',
      stageId: '',
      assigned: false,
      category: undefined,
      mode: undefined,
      instructorId: '',
    };

    this.selectedMeetingIds = [];

    this.onFilterChange();
  }

  private fetchMeetings(
    params?: FilterMeetingsDto,
  ): void {
    this.isLoadingMeetings = true;

    this.bookingService
      .searchMeetings(
        params ?? this.filter,
      )
      .subscribe({
        next: meetings => {
          this.meetings = meetings;

          this.meetings.sort(
            (a, b) => {
              const stageA =
                a.stage?.number
                  ? parseFloat(
                      a.stage.number.replace(
                        /[^0-9.]/g,
                        '',
                      ),
                    )
                  : Infinity;

              const stageB =
                b.stage?.number
                  ? parseFloat(
                      b.stage.number.replace(
                        /[^0-9.]/g,
                        '',
                      ),
                    )
                  : Infinity;

              return stageA - stageB;
            },
          );

          this.originalMeetings =
            this.meetings;

          this.selectedMeetingIds = [];

          this.isLoadingMeetings = false;
        },

        error: error => {
          console.error(
            'Error al buscar reuniones:',
            error,
          );

          this.meetings = [];
          this.originalMeetings = [];
          this.selectedMeetingIds = [];

          this.isLoadingMeetings = false;
        },
      });
  }

  toggleSelection(
    meetingId: number | undefined,
  ) {
    if (
      this.selectedMeetingIds.includes(
        meetingId,
      )
    ) {
      // Remove the meeting Id from the selectedMeetings array
      this.selectedMeetingIds =
        this.selectedMeetingIds.filter(
          id => id !== meetingId,
        );
    } else {
      // Add the meeting Id to the selectedMeetings array
      this.selectedMeetingIds.push(
        meetingId,
      );
    }
  }

  onSelectAllMeetings(
    checked: boolean,
  ): void {
    if (checked) {
      this.selectedMeetingIds =
        this.meetings
          .map(meeting => meeting.id)
          .filter(
            (id): id is number =>
              id !== undefined,
          );

      return;
    }

    this.selectedMeetingIds = [];
  }

  assignLink(): void {
    const link =
      this.selectedInstructor
        ?.meetingLink
        ?.link
        ?.trim();

    if (
      !this.selectedInstructor ||
      !link
    ) {
      this.showModalMessage(
        'No se puede asignar este instructor porque no tiene enlace asignado.',
      );

      return;
    }

    if (
      this.selectedMeetingIds.length
    ) {
      const updateLinkParams: UpdateMeetingLinkDto = {
        link,
        instructorId: +this.selectedInstructor.id,
        meetingIds: this.selectedMeetingIds,
        ...(this.selectedInstructor.meetingLink?.password
          ? {
              password:
                this.selectedInstructor.meetingLink.password,
            }
          : {}),
      };

      this.bookingService
        .updateMeetingLink(
          updateLinkParams,
        )
        .subscribe({
          next: response => {
            //console.log('Link asignado correctamente', response);

            this.showModalMessage(
              'El link fue asignado correctamente.',
              false,
              false,
              true,
            );

            this.selectedMeetingIds = [];

            this.fetchMeetings();
          },

          error: error => {
            //console.error('Error al asignar el link', error);

            this.showModalMessage(
              'Error al asignar el link.',
              true,
            );

            this.fetchMeetings();
          },
        });
    }
  }

  confirmUnassignMeetings(): void {
    if (!this.selectedMeetingIds.length) {
      return;
    }

    const count = this.selectedMeetingIds.length;

    const label =
      count === 1
        ? '1 reunión seleccionada'
        : `${count} reuniones seleccionadas`;

    this.modalConfig = {
      ...modalInitializer(),
      show: true,
      isInfo: true,
      message: `¿Desasignar el tutor de ${label}? Las reuniones volverán al estado no asignado.`,
      showButtons: true,
      close: () => {
        this.modalConfig.show = false;
      },
      confirm: () => {
        this.modalConfig.show = false;
        this.unassignMeetings();
      },
    };
  }

  unassignMeetings(): void {
    if (!this.selectedMeetingIds.length) {
      return;
    }

    this.bookingService
      .unassignMeetings({
        meetingIds: this.selectedMeetingIds,
      })
      .subscribe({
        next: () => {
          this.showModalMessage(
            'El tutor fue desasignado correctamente.',
            false,
            false,
            true,
          );

          this.selectedMeetingIds = [];

          this.fetchMeetings();
        },

        error: () => {
          this.showModalMessage(
            'Error al desasignar el tutor.',
            true,
          );

          this.fetchMeetings();
        },
      });
  }

  getStudentDisplayName(
    meeting: MeetingDTO,
  ): string {
    const first =
      meeting.student
        ?.user
        ?.firstName || '';

    const last =
      meeting.student
        ?.user
        ?.lastName || '';

    return (
      (first + ' ' + last).trim() ||
      'Nombre no disponible'
    );
  }

  isNewUser(
    meeting: MeetingDTO,
  ): boolean {
    return !!meeting.isNewUser;
  }

  getInstructorDisplayName(
    meeting: MeetingDTO,
  ): string {
    const first =
      meeting.instructor
        ?.user
        ?.firstName || '';

    const last =
      meeting.instructor
        ?.user
        ?.lastName || '';

    return (
      (first + ' ' + last).trim() ||
      'No asignada'
    );
  }

  private getTodayDate(): string {
    return new Date()
      .toISOString()
      .split('T')[0];
  }

  //  showToast(message: string, isSuccess: boolean): void {
  //   this.toastMessage = message;
  //   this.toastType = isSuccess ? 'success' : 'error';
  //   this.isToastVisible = true;
  //
  //   setTimeout(() => {
  //     this.isToastVisible = false;
  //   }, 3000);
  // }

  openCommentModal(
    comment: string,
  ): void {
    // Logic to open the modal
    alert(comment);
    // Replace with your modal service logic
  }

  showModalMessage(
    message: string,
    isError: boolean = true,
    isInfo: boolean = false,
    isSuccess: boolean = false,
  ) {
    this.modalConfig = {
      show: true,
      message,
      isError,
      isSuccess,
      isInfo,

      close: () => {
        this.modalConfig.show = false;
      },
    };

    // Auto cierre con delay
    setTimeout(() => {
      this.modalConfig.show = false;
    }, 3000);
  }
}