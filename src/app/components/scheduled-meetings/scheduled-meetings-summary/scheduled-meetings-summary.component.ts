import { CommonModule } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  Input,
} from '@angular/core'
import { MeetingDTO } from '../../../services/dtos/booking.dto'
import { isMeetingCancelled } from '../../../utils/student-study-streak.util'

interface SummaryItem {
  label: string
  value: number
  icon: string
  variant: 'upcoming' | 'completed'
  hint?: string
}

@Component({
  selector: 'app-scheduled-meetings-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl:
    './scheduled-meetings-summary.component.html',
  styleUrls: [
    './scheduled-meetings-summary.component.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduledMeetingsSummaryComponent {
  @Input()
  meetings: MeetingDTO[] = []

  get summaryItems(): SummaryItem[] {
    return [
      {
        label: 'Próximas clases',
        value: this.upcomingMeetings,
        icon: 'event',
        variant: 'upcoming',
      },
      {
        label: 'Clases completadas',
        value: this.completedMeetings,
        icon: 'check_circle',
        variant: 'completed',
        hint: 'Con asistencia confirmada por tu instructor.',
      },
    ]
  }

  get completedMeetings(): number {
    return this.meetings.filter((meeting) => {
      return meeting.present === true
    }).length
  }

  get upcomingMeetings(): number {
    const now = Date.now() - 5 * 60 * 60 * 1000

    return this.meetings.filter((meeting) => {
      const meetingDate =
        this.getMeetingTimestamp(meeting)

      if (isMeetingCancelled(meeting)) {
        return false
      }

      return (
        meetingDate >= now &&
        meeting.present !== true
      )
    }).length
  }

  private getMeetingTimestamp(
    meeting: MeetingDTO
  ): number {
    const rawDate =
      meeting.localdate ??
      meeting.date

    const timestamp = new Date(rawDate).getTime()

    return Number.isNaN(timestamp)
      ? 0
      : timestamp
  }
}