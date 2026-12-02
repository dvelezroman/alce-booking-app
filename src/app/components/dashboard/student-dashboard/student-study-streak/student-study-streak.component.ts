import {
  Component,
  Input,
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { MeetingDTO } from '../../../../services/dtos/booking.dto';
import {
  buildLastSevenStudyDays,
  buildStudyMotivationalMessage,
  computeBestStudyStreak,
  computeCurrentStudyStreak,
  countAttendedDaysThisWeek,
  getNextStreakMilestone,
  getStudyStreakDayAriaLabel,
  StudyStreakDayView,
} from '../../../../utils/student-study-streak.util';

@Component({
  selector: 'app-student-study-streak',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './student-study-streak.component.html',
  styleUrl: './student-study-streak.component.scss',
})
export class StudentStudyStreakComponent {

  @Input() meetings: MeetingDTO[] = [];

  @Input() isLoading = false;

  get streakDays(): StudyStreakDayView[] {
    return buildLastSevenStudyDays(this.meetings);
  }

  get currentStreak(): number {
    return computeCurrentStudyStreak(this.meetings);
  }

  get bestStreak(): number {
    return computeBestStudyStreak(this.meetings);
  }

  get classesThisWeek(): number {
    return countAttendedDaysThisWeek(this.meetings);
  }

  get streakTitle(): string {
    return this.currentStreak === 1
      ? '1 día'
      : `${this.currentStreak} días`;
  }

  get motivationalMessage(): string {
    return buildStudyMotivationalMessage(
      this.currentStreak,
      this.classesThisWeek,
      getNextStreakMilestone(this.currentStreak),
    );
  }

  get showBestStreak(): boolean {
    return this.bestStreak > this.currentStreak;
  }

  trackByDate(
    _index: number,
    day: StudyStreakDayView,
  ): string {
    return day.dateKey;
  }

  dayAriaLabel(day: StudyStreakDayView): string {
    return getStudyStreakDayAriaLabel(day);
  }
}