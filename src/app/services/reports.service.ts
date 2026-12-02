import {Store} from "@ngrx/store";
import {Observable} from "rxjs";
import {HttpClient, HttpParams} from "@angular/common/http";
import {environment} from "../../environments/environment";
import {Injectable} from "@angular/core";
import {GenerateStudentHistoryResponse, MeetingDataI, MeetingReportDetailed, StatisticalDataI, StudentHistoryStatusResponse} from "./dtos/meeting-theme.dto";
import {UserRole, UsersResponse, UserStatus} from "./dtos/user.dto";
import { InstructorsGroupedByDate } from "./dtos/instructor-attendance-grouped.dto";
import { InstructorPeriodPerformanceResponse } from "./dtos/instructor-period-performance.dto";
import {
  AbsentStudentsExcelFilterDto,
  ActiveStudentsReportFiltersDto,
  ActiveStudentsReportJobCreatedDto,
  ActiveStudentsReportJobStatusDto,
  DistractedStudentsFilterDto,
  DistractedStudentsListResponseDto,
  UsersExcelFilterDto,
} from "./dtos/reports.dto";

@Injectable({
  providedIn: 'root',
})
export class ReportsService {
  private apiUrl = `${environment.apiUrl}/reports`;

  constructor(
    private http: HttpClient,
    private store: Store,
  ) {}

  getDetailedStatistics(studentId: number, from: string, to: string, stageId?: number): Observable<MeetingReportDetailed[]> {
    let params = new HttpParams();

    if (studentId) {
      params = params.set('studentId', studentId.toString());
    }
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get<MeetingReportDetailed[]>(`${this.apiUrl}/detail`, { params });
  }

  getStatisticsByStudentId(studentId: number, from: string, to: string, stageId?: number): Observable<StatisticalDataI> {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get<StatisticalDataI>(`${this.apiUrl}/statistics/${studentId}`, { params });
  }

  getMeetingsByStudentId(studentId: number, from: string, to: string, stageId?: number): Observable<MeetingDataI[]> {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get<MeetingDataI[]>(`${this.apiUrl}/statistics/${studentId}/meetings`, { params });
  }

  getCsvReport(type: string, studentId: number, from: string, to: string, stageId?: number) {
    let params = new HttpParams();

    if (type) {
      params = params.set('type', type);
    }
    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get(`${this.apiUrl}/statistics/${studentId}/csv`, { params, responseType: 'blob' });
  }

  getCsvSummaryReport(from: string, to: string, stageId?: number) {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get(`${this.apiUrl}/statistics/total/summary/excel`, { params, responseType: 'blob' });
  }

  getCsvDailySummaryReport(from: string, to: string, studentId?: number, stageId?: number) {
    let params = new HttpParams();

    if (studentId) {
      params = params.set('studentId', studentId.toString());
    }

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get(`${this.apiUrl}/statistics/daily/summary/csv`, { params, responseType: 'blob' });
  }

  getInstructorAssistanceGroupedByReport(instructorId: number, from: string, to: string): Observable<InstructorsGroupedByDate> {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }

    return this.http.get<InstructorsGroupedByDate>(`${this.apiUrl}/instructor/${instructorId}/hours`, { params });
  }

  getInstructorPeriodPerformance(
    instructorId: number,
    from: string,
    to: string,
  ): Observable<InstructorPeriodPerformanceResponse> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<InstructorPeriodPerformanceResponse>(
      `${this.apiUrl}/instructor/${instructorId}/performance`,
      { params },
    );
  }

  getInstructorsMeetingsGroupedByHour(from: string, to: string): Observable<InstructorsGroupedByDate> {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    return this.http.get<InstructorsGroupedByDate>(`${this.apiUrl}/instructors/hours`, { params });
  }

  getInstructorsMeetingsGroupedByHourCsv(from: string, to: string) {
    let params = new HttpParams();

    if (from) {
      params = params.set('from', from);
    }
    if (to) {
      params = params.set('to', to);
    }
    return this.http.get(`${this.apiUrl}/instructors/hours/csv`, { params, responseType: 'blob' });
  }

  getUsersData(
    page: number,
    userId?: number,
    userRole?: UserRole,
    userStatus?: UserStatus,
    stageId?: number,
    comment?: boolean,
    alert?: boolean,
    newStudents?: boolean
  ) {
    let params = new HttpParams().set('page', page.toString());

    if (userId) params = params.set('userId', userId.toString());
    if (userRole) params = params.set('userRole', userRole);
    if (userStatus) params = params.set('userStatus', userStatus);
    if (stageId) params = params.set('stageId', stageId.toString());
    if (comment) params = params.set('comment', comment.toString());
    if (alert) params = params.set('alert', alert.toString());
    if (newStudents) params = params.set('newStudents', newStudents.toString());

    return this.http.get<UsersResponse>(`${this.apiUrl}/users/data`, { params });
  }

  getUsersDataExcel(
    page: number,
    userId?: number,
    userRole?: UserRole,
    userStatus?: UserStatus,
    stageId?: number,
    comment?: boolean,
    alert?: boolean,
    newStudents?: boolean
  ) {
    let params = new HttpParams().set('page', page.toString());

    if (userId) params = params.set('userId', userId.toString());
    if (userRole) params = params.set('userRole', userRole);
    if (userStatus) params = params.set('userStatus', userStatus);
    if (stageId) params = params.set('stageId', stageId.toString());
    if (comment) params = params.set('comment', comment.toString());
    if (alert) params = params.set('alert', alert.toString());
    if (newStudents) params = params.set('newStudents', newStudents.toString());

    return this.http.get(`${this.apiUrl}/users/data/excel`, {
      params,
      responseType: 'blob',
    });
  }

  downloadAbsentStudentsExcel(filters: AbsentStudentsExcelFilterDto) {
    let params = new HttpParams()
      .set('from', filters.from)
      .set('to', filters.to);

    if (filters.stageId) params = params.set('stageId', filters.stageId.toString());

    const url = `${this.apiUrl}/absent-students/excel`;
    return this.http.get(url, { params, responseType: 'blob' });
  }

  private distractedParams(filters: DistractedStudentsFilterDto, includePage: boolean): HttpParams {
    let params = new HttpParams()
      .set('from', filters.from)
      .set('to', filters.to)
      .set('groupBy', filters.groupBy);

    if (includePage) {
      params = params
        .set('page', String(filters.page ?? 1))
        .set('limit', String(filters.limit ?? 20));
    }
    if (filters.studentId) params = params.set('studentId', String(filters.studentId));
    if (filters.meetingId) params = params.set('meetingId', String(filters.meetingId));
    if (filters.classDate) params = params.set('classDate', filters.classDate);
    if (filters.classHour != null) params = params.set('classHour', String(filters.classHour));
    if (filters.stageId) params = params.set('stageId', String(filters.stageId));
    if (filters.instructorId) params = params.set('instructorId', String(filters.instructorId));
    if (filters.category) params = params.set('category', filters.category);
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.hasBehaviorComment) params = params.set('hasBehaviorComment', 'true');

    return params;
  }

  getDistractedStudents(filters: DistractedStudentsFilterDto) {
    return this.http.get<DistractedStudentsListResponseDto>(
      `${this.apiUrl}/distracted-students`,
      { params: this.distractedParams(filters, true) },
    );
  }

  downloadDistractedStudentsExcel(filters: DistractedStudentsFilterDto) {
    return this.http.get(`${this.apiUrl}/distracted-students/excel`, {
      params: this.distractedParams(filters, false),
      responseType: 'blob',
    });
  }

  private usersReportHttpParams(filters: UsersExcelFilterDto): HttpParams {
    let params = new HttpParams();

    if (filters.role) params = params.set('role', filters.role);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.stageId !== undefined && filters.stageId !== null) {
      params = params.set('stageId', filters.stageId.toString());
    }
    if (filters.noClasses !== undefined && filters.noClasses !== null) {
      params = params.set('noClasses', String(filters.noClasses));
    }

    return params;
  }

  downloadUsersExcel(filters: UsersExcelFilterDto) {
    return this.http.get(`${this.apiUrl}/users/excel`, {
      params: this.usersReportHttpParams(filters),
      responseType: 'blob',
    });
  }

  downloadUsersCsv(filters: UsersExcelFilterDto) {
    return this.http.get(`${this.apiUrl}/users/csv`, {
      params: this.usersReportHttpParams(filters),
      responseType: 'blob',
    });
  }

  downloadStudentsWithoutMeetingsExcel(filters: AbsentStudentsExcelFilterDto) {
    let params = new HttpParams()
      .set('from', filters.from)
      .set('to', filters.to);

    if (filters.stageId) {
      params = params.set('stageId', filters.stageId.toString());
    }

    const url = `${this.apiUrl}/students-without-meetings/excel`;
    return this.http.get(url, { params, responseType: 'blob' });
  }

  generateStudentHistoryReport(studentId: number): Observable<GenerateStudentHistoryResponse> {
    return this.http.post<GenerateStudentHistoryResponse>(
      `${this.apiUrl}/student-history/${studentId}/generate`,
      {}
    );
  }

  checkStudentHistoryReportStatus(jobId: string): Observable<StudentHistoryStatusResponse> {
    return this.http.get<StudentHistoryStatusResponse>(
      `${this.apiUrl}/student-history/${jobId}/status`
    );
  }

  createActiveStudentsReportJob(
    filters?: ActiveStudentsReportFiltersDto,
  ): Observable<ActiveStudentsReportJobCreatedDto> {
    let params = new HttpParams();
    if (filters?.stageId != null) {
      params = params.set('stageId', filters.stageId.toString());
    }
    if (filters?.noClasses != null) {
      params = params.set('noClasses', String(filters.noClasses));
    }
    return this.http.post<ActiveStudentsReportJobCreatedDto>(
      `${this.apiUrl}/active-students/jobs`,
      {},
      { params },
    );
  }

  getActiveStudentsReportJobStatus(
    jobId: string,
  ): Observable<ActiveStudentsReportJobStatusDto> {
    return this.http.get<ActiveStudentsReportJobStatusDto>(
      `${this.apiUrl}/active-students/jobs/${jobId}`,
    );
  }

  downloadActiveStudentsReport(jobId: string) {
    return this.http.get(`${this.apiUrl}/active-students/jobs/${jobId}/download`, {
      responseType: 'blob',
      observe: 'response',
    });
  }
}
