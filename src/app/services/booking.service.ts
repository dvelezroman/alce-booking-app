import { Injectable } from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AdminBookMeetingsResultDto,
  AdminCreateMeetingsDto,
  CreateMeetingDto,
  FilterInstructorMeetingDto,
  FilterMeetingsDto,
  MeetingDTO,
  UnassignMeetingsDto,
  UpdateMeetingLinkDto
} from "./dtos/booking.dto";

@Injectable({
  providedIn: 'root'
})
export class BookingService {
  private apiUrl = `${environment.apiUrl}/meetings`; // Adjust the API endpoint as needed

  constructor(private http: HttpClient) {}

  bookMeeting(bookingData: CreateMeetingDto
  ): Observable<any> {
    return this.http.post(`${this.apiUrl}/book`, bookingData)
  }

  bookMeetingsAsAdmin(
    bookingData: AdminCreateMeetingsDto,
  ): Observable<AdminBookMeetingsResultDto> {
    return this.http.post<AdminBookMeetingsResultDto>(
      `${this.apiUrl}/book-admin`,
      bookingData,
    );
  }

  searchMeetings(filterParams: FilterMeetingsDto): Observable<MeetingDTO[]> {
    const {
      from,
      to,
      hour,
      studentId,
      stageId,
      assigned,
      instructorId,
      category,
      status,
      mode,
      createdByInstructor,
    } = filterParams;
    let params = new HttpParams();

    if (from) {
      if (to) {
        params = params.set('from', from);
      } else {
        params = params.set('date', from);
      }
    }

    if (to) {
      params = params.set('to', to);
    }

    if (hour !== undefined) {
      params = params.set('hour', hour.toString());
    }

    if (studentId !== undefined) {
      params = params.set('studentId', studentId);
    }

    if (stageId !== undefined) {
      params = params.set('stageId', stageId);
    }

    if (assigned !== undefined) {
      params = params.set('assigned', assigned);
    }

    if (instructorId) {
      params = params.set('instructorId', instructorId);
    }

    if (category) {
      params = params.set('category', category);
    }

    if (status) {
      params = params.set('status', status);
    }
    if (mode) {
      params = params.set('mode', mode);
    }

    if (createdByInstructor !== undefined) {
      params = params.set('createdByInstructor', String(createdByInstructor));
    }

    return this.http.get<MeetingDTO[]>(`${this.apiUrl}/search`, { params });
  }

  updateMeetingLink(data: UpdateMeetingLinkDto): Observable<any> {
    return this.http.patch(`${this.apiUrl}/link`, data);
  }

  unassignMeetings(data: UnassignMeetingsDto): Observable<any> {
    return this.http.patch(`${this.apiUrl}/unassign`, data);
  }

  deleteMeeting(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  updateAssistance( id: number, present: boolean, studyContentIds: number[], studentBehaviorComment?: string ): Observable<any> {
    const body: any = { present, studyContentIds };

    if (studentBehaviorComment) {
      body.studentBehaviorComment = studentBehaviorComment;
    }

    return this.http.patch(`${this.apiUrl}/assistance/${id}`, body);
  }

  updateMeetingDistracted(
    id: number,
    distractedInClass: boolean,
    studentBehaviorComment?: string,
  ): Observable<any> {
    const body: {
      distractedInClass: boolean;
      studentBehaviorComment?: string;
    } = { distractedInClass };

    if (studentBehaviorComment) {
      body.studentBehaviorComment = studentBehaviorComment;
    }

    return this.http.patch(`${this.apiUrl}/distracted/${id}`, body);
  }

  clickAssistanceByStudent(meetingId: number): Observable<any> {
    return this.http.patch(`${this.apiUrl}/click-link/${meetingId}`, {});
  }

  getInstructorMeetingsGroupedByHour(data: FilterInstructorMeetingDto): Observable<any> {
    const { from, to, instructorId, present } = data;
    let params = new HttpParams();

    if (from) {
      if (to) {
        params = params.set('from', from.split('T')[0]);
      } else {
        params = params.set('date', from.split('T')[0]);
      }
    }

    if (to) {
      params = params.set('to', to.split('T')[0]);
    }

    if (instructorId) {
      params = params.set('instructorId', instructorId);
    }

    if (present) {
      params = params.set('present', present);
    }

    return this.http.get(`${this.apiUrl}/grouped-by-hour`, { params });
  }

  updateInstructorNote(meetingId: number, note: string): void {
    console.log('/meetings/' + meetingId + '/instructor-note');
    console.log({
      meetingId,
      instructorNote: note
    });
  }
}

