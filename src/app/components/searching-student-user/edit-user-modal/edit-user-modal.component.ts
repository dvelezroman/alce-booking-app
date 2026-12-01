import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserDto, UserRole, UserStatus } from '../../../services/dtos/user.dto';
import { MeetingLinkDto } from '../../../services/dtos/booking.dto';
import { Stage } from '../../../services/dtos/student.dto';

@Component({
  selector: 'app-edit-user-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './edit-user-modal.component.html',
  styleUrl: './edit-user-modal.component.scss'
})
export class EditUserModalComponent {
  @Input() showModal = false;
  @Input() user: UserDto | null = null;
  @Input() stages: Stage[] = [];
  @Input() links: MeetingLinkDto[] = [];
  @Input() roles: string[] = [];
  @Input() ageGroupOptions: string[] = [];

  @Output() close = new EventEmitter<void>();
  @Output() save = new EventEmitter<any>();
  @Output() suspend = new EventEmitter<number>();
  @Output() removeSuspension = new EventEmitter<number>();

  form!: FormGroup;
  isMinor = false;
  private initialStageId: string | number | null = null;
  protected readonly UserRole = UserRole;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initForm();

    if (this.user) {
      this.patchForm(this.user);
    }
  }

  ngOnChanges(): void {
    if (this.form && this.user) {
      this.patchForm(this.user);
    }
  }

  /** Inicializa formulario */
  private initForm() {
    this.form = this.fb.group({
      idNumber: [{ value: '', disabled: true }, Validators.required],
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      role: ['', Validators.required],
      stageId: [''],
      email: [''],
      emailAddress: [''],
      contact: [''],
      country: [''],
      city: [''],
      birthday: [''],
      tutorName: [''],
      tutorEmail: [''],
      tutorPhone: [''],
      occupation: [''],
      status: [false],
      register: [''],
      linkId: [''],
      ageGroup: [''],
      studentId: [''],
      comment: [''],
      temporaryComment: [''],
      createdAt: [{ value: '', disabled: true }],
      updatedAt: [{ value: '', disabled: true }],
      startClassDate: [''],
      endClassDate: [''],
      
    });

    this.form.addControl('suspensionDays', this.fb.control(null, [Validators.min(1)]));

    // Detectar si es menor de edad
    this.form.get('birthday')?.valueChanges.subscribe((value) => this.checkIfMinor(value));
  }

  onSuspendStudent() {
    const days = this.form.get('suspensionDays')?.value;
    if (!days || days < 1) return;

    this.suspend.emit(days);
  }

  /** Pasa los valores del usuario al formulario */
  private patchForm(user: UserDto): void {
    const student = user.student;

    this.form.patchValue({
      idNumber: user.idNumber ?? '',
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      role: user.role ?? '',
      email: user.email ?? '',
      emailAddress: user.emailAddress ?? '',
      contact: user.contact ?? '',
      country: user.country ?? '',
      city: user.city ?? '',
      birthday: user.birthday ? this.formatLocalDate(user.birthday) : '',
      occupation: user.occupation ?? '',
      status: user.status === UserStatus.ACTIVE || user.status === UserStatus.BLOCK,
      register: user.register ?? '',
      comment: user.comment ?? '',
      temporaryComment: user.temporaryComment ?? '',

      studentId: student?.id ?? '',
      stageId: student?.stageId ?? student?.stage?.id ?? '',
      ageGroup: student?.studentClassification ?? '',
      startClassDate: student?.startClassDate ? this.formatLocalDate(student.startClassDate) : '',
      endClassDate: student?.endClassDate ? this.formatLocalDate(student.endClassDate) : '',

      tutorName: student?.tutorName ?? '',
      tutorEmail: student?.tutorEmail ?? '',
      tutorPhone: student?.tutorPhone ?? '',

      suspensionDays: student?.suspensionDays ?? null,

      linkId: user.instructor?.meetingLink?.id ?? '',

      createdAt: user.createdAt ? this.formatLocalDate(user.createdAt) : '',
      updatedAt: user.updatedAt ? this.formatLocalDate(user.updatedAt) : '',
    });

    this.initialStageId = student?.stageId ?? student?.stage?.id ?? null;

    if (user.birthday) {
      this.checkIfMinor(user.birthday);
    }
  }

  /** Convierte fecha a formato local YYYY-MM-DD */
  private formatLocalDate(dateString: string): string {
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  /** Verifica si es menor de edad */
  private checkIfMinor(birthday: string): void {
    if (!birthday) {
      this.isMinor = false;
      return;
    }

    const birth = new Date(birthday);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) age--;

    this.isMinor = age < 18;
  }

  get hasActiveSuspension(): boolean {
    return !!this.user?.student?.suspensionEndDate;
  }

  onRemoveSuspension() {
    if (!this.user?.student?.id) return;
    this.removeSuspension.emit(this.user.student.id);
  }

  /** Envía datos al backend */
  onSubmit() {
    if (this.form.invalid) return;

    const updated = { ...this.form.getRawValue() };
    updated.status = updated.status ? UserStatus.ACTIVE : UserStatus.INACTIVE;

    if (this.user?.role === UserRole.INSTRUCTOR) {
      if (updated.linkId === '' || updated.linkId == null) {
        (updated as { linkId?: number | null }).linkId = null;
      }
    } else {
      delete updated.linkId;
    }

    const currentStage =
      updated.stageId === '' || updated.stageId == null
        ? null
        : Number(updated.stageId);
    const initial =
      this.initialStageId === '' || this.initialStageId == null
        ? null
        : Number(this.initialStageId);
    if (currentStage === initial) {
      delete updated.stageId;
    }

    this.save.emit(updated);
  }

  /** Cierra modal */
  onClose() {
    this.close.emit();
  }
}