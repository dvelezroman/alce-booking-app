import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { InstructorPeriodPerformanceResponse } from '../../../services/dtos/instructor-period-performance.dto';

@Component({
  selector: 'app-report-instructor-period-performance',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './report-instructor-period-performance.component.html',
  styleUrl: './report-instructor-period-performance.component.scss',
})
export class ReportInstructorPeriodPerformanceComponent {
  @Input() loading = false;
  @Input() error = '';
  @Input() data: InstructorPeriodPerformanceResponse | null = null;
  @Input() instructorName = '';

  get instructor() {
    return this.data?.instructor;
  }

  get ratingLabel(): string {
    const rating = this.data?.evaluations.averageRating;
    if (!rating) {
      return 'Sin evaluaciones en el periodo';
    }
    return `${rating} / 10 (${this.data?.evaluations.evaluationCount ?? 0} eval.)`;
  }
}