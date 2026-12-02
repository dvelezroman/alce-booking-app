import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { EarlyWarningsService } from '../../../services/early-warnings.service';
import { StagesService } from '../../../services/stages.service';
import {
  EarlyWarningAlertTypeFilter,
  EarlyWarningAttentionChannel,
  EarlyWarningClassification,
  EarlyWarningFilterOptionsDto,
  EarlyWarningFollowUpChannel,
  EarlyWarningFollowUpFilter,
  EarlyWarningListParams,
  EarlyWarningListResponseDto,
  EarlyWarningMode,
  EarlyWarningNoveltyFilter,
  EarlyWarningRowDto,
  EarlyWarningStudentReportDto,
  EarlyWarningSummaryDto,
  StageTenureStintDto,
} from '../../../services/dtos/early-warnings.dto';
import { Stage } from '../../../services/dtos/student.dto';
import {
  computeEarlyWarningCriticality,
  EARLY_WARNING_CRITICALITY_LEGEND,
  EarlyWarningCriticalityLevel,
  earlyWarningCriticalityLabel,
  earlyWarningCriticalityRowClass,
} from '../../../utils/early-warning-criticality.util';

@Component({
  selector: 'app-early-warnings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './early-warnings.component.html',
  styleUrl: './early-warnings.component.scss',
})
export class EarlyWarningsComponent implements OnInit {
  readonly criticalityLegend = EARLY_WARNING_CRITICALITY_LEGEND;

  loading = false;
  summaryLoading = false;
  exporting = false;
  studentReportLoading = false;
  error: string | null = null;

  summary: EarlyWarningSummaryDto | null = null;
  list: EarlyWarningListResponseDto | null = null;
  studentReport: EarlyWarningStudentReportDto | null = null;
  stages: Stage[] = [];
  filterOptions: EarlyWarningFilterOptionsDto = {
    cities: [],
    classifications: ['KIDS', 'TEENS', 'ADULTS'],
    modes: ['ONLINE', 'PRESENCIAL', 'SEMIPRESENCIAL'],
  };

  page = 1;
  limit = 20;
  alertType: EarlyWarningAlertTypeFilter = 'any';
  stageId: number | null = null;
  studentIdFilter: number | null = null;
  studentIdInput = '';
  search = '';
  classification: EarlyWarningClassification | null = null;
  mode: EarlyWarningMode | null = null;
  city: string | null = null;
  minDaysInStage: number | null = null;
  maxDaysInStage: number | null = null;
  minMeetingsInWindow: number | null = null;
  maxMeetingsInWindow: number | null = null;
  followUpFilter: EarlyWarningFollowUpFilter = 'all';
  noveltyFilter: EarlyWarningNoveltyFilter = 'all';
  expandedTenureStudentIds = new Set<number>();

  followUpModalOpen = false;
  followUpSaving = false;
  followUpEditorRow: EarlyWarningRowDto | null = null;
  followUpChannel: EarlyWarningFollowUpChannel | null = null;
  followUpNotes = '';
  followUpContactDate = '';
  savingFollowUpStudentIds = new Set<number>();

  selectedStudentIds = new Set<number>();
  attentionModalOpen = false;
  attentionSending = false;
  attentionTargetIds: number[] = [];
  attentionChannelInApp = true;
  attentionChannelEmail = true;
  attentionChannelWhatsapp = false;
  attentionTitle = 'Llamada de atención — seguimiento académico';
  attentionMessage =
    'Hemos detectado señales de seguimiento académico (poca programación de clases y/o mucho tiempo en la misma etapa). Te pedimos agendar tus clases y mantener contacto con la academia. Si necesitas apoyo, responde a este mensaje o escríbenos.';
  attentionMarkFollowUpDone = true;

  readonly followUpChannels: {
    value: EarlyWarningFollowUpChannel;
    label: string;
  }[] = [
    { value: 'PHONE', label: 'Llamada telefónica' },
    { value: 'EMAIL', label: 'Correo' },
    { value: 'MESSAGE', label: 'Mensaje' },
    { value: 'WARNING_CALL', label: 'Llamada de atención' },
  ];

  constructor(
    private readonly earlyWarnings: EarlyWarningsService,
    private readonly stagesService: StagesService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.loadStages();
    this.loadFilterOptions();

    const qpStudentId = this.route.snapshot.queryParamMap.get('studentId');
    if (qpStudentId) {
      const parsed = Number(qpStudentId);
      if (!Number.isNaN(parsed) && parsed > 0) {
        this.studentIdFilter = parsed;
        this.studentIdInput = String(parsed);
      }
    }

    this.loadSummary();
    this.loadList();
    if (this.studentIdFilter != null) {
      this.loadStudentReport(this.studentIdFilter);
    }
  }

  private currentFilterParams(
    includePagination = false,
  ): EarlyWarningListParams {
    const params: EarlyWarningListParams = {
      alertType: this.alertType,
      stageId: this.stageId ?? undefined,
      studentId: this.studentIdFilter ?? undefined,
      search: this.search || undefined,
      classification: this.classification ?? undefined,
      mode: this.mode ?? undefined,
      city: this.city || undefined,
      minDaysInStage: this.minDaysInStage,
      maxDaysInStage: this.maxDaysInStage,
      minMeetingsInWindow: this.minMeetingsInWindow,
      maxMeetingsInWindow: this.maxMeetingsInWindow,
      followUp: this.followUpFilter === 'all' ? undefined : this.followUpFilter,
      novelty: this.noveltyFilter === 'all' ? undefined : this.noveltyFilter,
    };
    if (includePagination) {
      params.page = this.page;
      params.limit = this.limit;
    }
    return params;
  }

  loadStages(): void {
    this.stagesService.getAll().subscribe({
      next: (stages) => {
        this.stages = stages ?? [];
      },
      error: () => {
        this.stages = [];
      },
    });
  }

  loadFilterOptions(): void {
    this.earlyWarnings.getFilterOptions().subscribe({
      next: (options) => {
        this.filterOptions = options;
      },
      error: () => {
        /* keep defaults */
      },
    });
  }

  loadSummary(): void {
    this.summaryLoading = true;
    this.earlyWarnings.getSummary(this.currentFilterParams()).subscribe({
      next: (summary) => {
        this.summary = summary;
        this.summaryLoading = false;
      },
      error: () => {
        this.summaryLoading = false;
      },
    });
  }

  loadList(): void {
    this.loading = true;
    this.error = null;
    this.earlyWarnings.list(this.currentFilterParams(true)).subscribe({
      next: (res) => {
        this.list = res;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudo cargar el listado de alertas tempranas.';
        this.loading = false;
      },
    });
  }

  applyFilters(): void {
    this.page = 1;
    const parsed = Number(this.studentIdInput.trim());
    this.studentIdFilter =
      this.studentIdInput.trim() && !Number.isNaN(parsed) && parsed > 0
        ? parsed
        : null;

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        studentId: this.studentIdFilter ?? null,
      },
      queryParamsHandling: 'merge',
    });

    this.loadList();
    this.loadSummary();
    if (this.studentIdFilter != null) {
      this.loadStudentReport(this.studentIdFilter);
    } else {
      this.studentReport = null;
    }
  }

  clearFilters(): void {
    this.alertType = 'any';
    this.stageId = null;
    this.studentIdFilter = null;
    this.studentIdInput = '';
    this.search = '';
    this.classification = null;
    this.mode = null;
    this.city = null;
    this.minDaysInStage = null;
    this.maxDaysInStage = null;
    this.minMeetingsInWindow = null;
    this.maxMeetingsInWindow = null;
    this.followUpFilter = 'all';
    this.noveltyFilter = 'all';
    this.studentReport = null;
    this.page = 1;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { studentId: null },
      queryParamsHandling: 'merge',
    });
    this.loadList();
    this.loadSummary();
  }

  loadStudentReport(studentId: number): void {
    this.studentReportLoading = true;
    this.earlyWarnings.getStudentReport(studentId).subscribe({
      next: (report) => {
        this.studentReport = report;
        this.studentReportLoading = false;
      },
      error: () => {
        this.studentReport = null;
        this.studentReportLoading = false;
        this.error =
          'No se pudo cargar la ficha del estudiante para alertas tempranas.';
      },
    });
  }

  toggleTenure(studentId: number): void {
    if (this.expandedTenureStudentIds.has(studentId)) {
      this.expandedTenureStudentIds.delete(studentId);
    } else {
      this.expandedTenureStudentIds.add(studentId);
    }
  }

  isTenureExpanded(studentId: number): boolean {
    return this.expandedTenureStudentIds.has(studentId);
  }

  reportFullName(report: EarlyWarningStudentReportDto): string {
    return (
      `${report.firstName ?? ''} ${report.lastName ?? ''}`.trim() || '—'
    );
  }

  ineligibleLabel(reason: string | null): string {
    switch (reason) {
      case 'new_student':
        return 'Estudiante nuevo (fuera de evaluación)';
      case 'suspended':
        return 'Suspensión activa';
      case 'inactive':
        return 'Usuario inactivo';
      default:
        return '';
    }
  }

  alertTypeLabel(type: string): string {
    return type === 'long_stage' ? 'Mucho tiempo en etapa' : 'Poca programación';
  }

  formatTenureDate(iso: string | null | undefined): string {
    if (!iso) return 'actual';
    return new Date(iso).toLocaleDateString('es-EC');
  }

  stageLabel(stint: StageTenureStintDto): string {
    return stint.stageNumber
      ? `Etapa ${stint.stageNumber}`
      : `Etapa #${stint.stageId}`;
  }

  downloadExcel(): void {
    if (this.exporting) return;
    this.exporting = true;
    this.earlyWarnings.downloadExcel(this.currentFilterParams()).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        const dateStr = new Date().toISOString().split('T')[0];
        anchor.href = url;
        anchor.download = `alertas-tempranas-${dateStr}.xlsx`;
        anchor.click();
        window.URL.revokeObjectURL(url);
        this.exporting = false;
      },
      error: () => {
        this.error = 'No se pudo descargar el informe Excel.';
        this.exporting = false;
      },
    });
  }

  goToPage(page: number): void {
    if (page < 1) return;
    const totalPages = this.totalPages;
    if (page > totalPages) return;
    this.page = page;
    this.selectedStudentIds.clear();
    this.loadList();
  }

  get totalPages(): number {
    if (!this.list || this.list.limit <= 0) return 1;
    return Math.max(1, Math.ceil(this.list.totalCount / this.list.limit));
  }

  get displaySummary(): EarlyWarningSummaryDto | null {
    if (this.list?.filteredSummary && this.summary) {
      return {
        ...this.summary,
        ...this.list.filteredSummary,
      };
    }
    return this.summary;
  }

  fullName(row: EarlyWarningRowDto): string {
    return `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() || '—';
  }

  classificationLabel(value: string | null | undefined): string {
    switch (value) {
      case 'KIDS':
        return 'Kids';
      case 'TEENS':
        return 'Teens';
      case 'ADULTS':
        return 'Adults';
      default:
        return '—';
    }
  }

  modeLabel(value: string | null | undefined): string {
    switch (value) {
      case 'ONLINE':
        return 'Online';
      case 'PRESENCIAL':
        return 'Presencial';
      case 'SEMIPRESENCIAL':
        return 'Semipresencial';
      default:
        return '—';
    }
  }

  trackByStudentId(_index: number, row: EarlyWarningRowDto): number {
    return row.studentId;
  }

  criticalityLevel(row: EarlyWarningRowDto): EarlyWarningCriticalityLevel {
    return computeEarlyWarningCriticality(row);
  }

  rowCriticalityClass(row: EarlyWarningRowDto): string {
    return earlyWarningCriticalityRowClass(
      this.criticalityLevel(row),
      'early-warnings',
    );
  }

  rowCriticalityTitle(row: EarlyWarningRowDto): string {
    return earlyWarningCriticalityLabel(this.criticalityLevel(row));
  }

  criticalityLegendSwatchClass(
    level: EarlyWarningCriticalityLevel,
  ): string {
    return earlyWarningCriticalityRowClass(level, 'early-warnings');
  }

  followUpDone(row: EarlyWarningRowDto): boolean {
    return !row.followUpPending;
  }

  isSavingFollowUp(row: EarlyWarningRowDto): boolean {
    return this.savingFollowUpStudentIds.has(row.studentId);
  }

  onFollowUpToggle(row: EarlyWarningRowDto, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.checked) {
      this.openFollowUpEditor(row);
      input.checked = this.followUpDone(row);
      return;
    }
    this.saveFollowUp(row, {
      status: 'PENDING',
    });
  }

  openFollowUpEditor(row: EarlyWarningRowDto): void {
    this.followUpEditorRow = row;
    this.followUpChannel = row.followUp?.channel ?? null;
    this.followUpNotes = row.followUp?.notes ?? '';
    this.followUpContactDate = row.followUp?.contactedAt
      ? row.followUp.contactedAt.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    this.followUpModalOpen = true;
  }

  closeFollowUpEditor(): void {
    this.followUpModalOpen = false;
    this.followUpEditorRow = null;
    this.followUpSaving = false;
  }

  submitFollowUpEditor(): void {
    if (!this.followUpEditorRow) return;
    this.saveFollowUp(this.followUpEditorRow, {
      status: 'DONE',
      channel: this.followUpChannel,
      notes: this.followUpNotes.trim() || null,
      contactedAt: this.followUpContactDate
        ? new Date(`${this.followUpContactDate}T12:00:00`).toISOString()
        : null,
    });
  }

  private saveFollowUp(
    row: EarlyWarningRowDto,
    body: {
      status: 'PENDING' | 'DONE';
      channel?: EarlyWarningFollowUpChannel | null;
      notes?: string | null;
      contactedAt?: string | null;
    },
  ): void {
    if (this.savingFollowUpStudentIds.has(row.studentId)) return;
    this.savingFollowUpStudentIds.add(row.studentId);
    this.followUpSaving = true;
    this.earlyWarnings.upsertFollowUp(row.studentId, body).subscribe({
      next: (res) => {
        this.patchRowFollowUp(row.studentId, res);
        this.savingFollowUpStudentIds.delete(row.studentId);
        this.followUpSaving = false;
        if (body.status === 'DONE') {
          this.closeFollowUpEditor();
        }
        this.loadSummary();
      },
      error: () => {
        this.error = 'No se pudo guardar el seguimiento.';
        this.savingFollowUpStudentIds.delete(row.studentId);
        this.followUpSaving = false;
      },
    });
  }

  private patchRowFollowUp(
    studentId: number,
    res: {
      followUp: EarlyWarningRowDto['followUp'];
      followUpPending: boolean;
      isNewAlert: boolean;
    },
  ): void {
    if (!this.list?.items) return;
    const idx = this.list.items.findIndex((r) => r.studentId === studentId);
    if (idx < 0) return;
    this.list.items[idx] = {
      ...this.list.items[idx],
      followUp: res.followUp,
      followUpPending: res.followUpPending,
      isNewAlert: res.isNewAlert,
    };
  }

  channelLabel(value: string | null | undefined): string {
    return (
      this.followUpChannels.find((c) => c.value === value)?.label ?? '—'
    );
  }

  get selectedCount(): number {
    return this.selectedStudentIds.size;
  }

  get allPageSelected(): boolean {
    if (!this.list?.items.length) return false;
    return this.list.items.every((r) =>
      this.selectedStudentIds.has(r.studentId),
    );
  }

  isRowSelected(row: EarlyWarningRowDto): boolean {
    return this.selectedStudentIds.has(row.studentId);
  }

  toggleRowSelection(row: EarlyWarningRowDto, event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.checked) {
      this.selectedStudentIds.add(row.studentId);
    } else {
      this.selectedStudentIds.delete(row.studentId);
    }
  }

  toggleSelectAllPage(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!this.list?.items) return;
    if (input.checked) {
      for (const row of this.list.items) {
        this.selectedStudentIds.add(row.studentId);
      }
    } else {
      for (const row of this.list.items) {
        this.selectedStudentIds.delete(row.studentId);
      }
    }
  }

  openAttentionForSelection(): void {
    if (this.selectedStudentIds.size === 0) return;
    this.openAttentionModal([...this.selectedStudentIds]);
  }

  openAttentionForRow(row: EarlyWarningRowDto): void {
    this.openAttentionModal([row.studentId]);
  }

  get attentionWhatsappAllowed(): boolean {
    return this.attentionTargetIds.length === 1;
  }

  private openAttentionModal(studentIds: number[]): void {
    this.attentionTargetIds = studentIds;
    if (studentIds.length > 1) {
      this.attentionChannelWhatsapp = false;
    }
    this.attentionModalOpen = true;
  }

  closeAttentionModal(): void {
    this.attentionModalOpen = false;
    this.attentionTargetIds = [];
    this.attentionSending = false;
  }

  submitAttentionCall(): void {
    const channels: EarlyWarningAttentionChannel[] = [];
    if (this.attentionChannelInApp) channels.push('IN_APP');
    if (this.attentionChannelEmail) channels.push('EMAIL');
    if (this.attentionChannelWhatsapp) {
      if (!this.attentionWhatsappAllowed) {
        this.error =
          'WhatsApp solo está disponible para un estudiante a la vez.';
        return;
      }
      channels.push('WHATSAPP');
    }
    if (channels.length === 0) {
      this.error = 'Selecciona al menos un canal de envío.';
      return;
    }
    const message = this.attentionMessage.trim();
    if (!message) {
      this.error = 'Escribe el mensaje de la llamada de atención.';
      return;
    }
    this.attentionSending = true;
    this.error = null;
    this.earlyWarnings
      .sendAttentionCall({
        studentIds: this.attentionTargetIds,
        channels,
        title: this.attentionTitle.trim() || undefined,
        message,
        markFollowUpDone: this.attentionMarkFollowUpDone,
      })
      .subscribe({
        next: (res) => {
          this.attentionSending = false;
          this.closeAttentionModal();
          this.selectedStudentIds.clear();
          this.loadList();
          this.loadSummary();
          const parts = [
            `Procesados: ${res.requested}`,
            res.inApp.sent ? `In-app: ${res.inApp.sent}` : null,
            res.email.sent || res.email.skipped
              ? `Email: ${res.email.sent} enviados, ${res.email.skipped} sin correo`
              : null,
            res.whatsapp.enqueued || res.whatsapp.skipped
              ? `WhatsApp: ${res.whatsapp.enqueued} encolados, ${res.whatsapp.skipped} sin teléfono`
              : null,
          ].filter(Boolean);
          this.attentionResultMessage = parts.join(' · ');
          if (res.errors.length) {
            this.error = res.errors.slice(0, 2).join(' ');
          }
        },
        error: (err) => {
          this.attentionSending = false;
          this.error =
            err?.error?.message ||
            'No se pudo enviar la llamada de atención.';
        },
      });
  }

  attentionResultMessage: string | null = null;
}
