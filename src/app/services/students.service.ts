import {Injectable, OnInit} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable, Subject, take, takeUntil, tap, withLatestFrom} from 'rxjs';
import {environment} from "../../environments/environment";
import {Store} from "@ngrx/store";
import {Mode, RegisterStudentDto, RegisterStudentResponseDto, Student, StudentMeetingStatsDto, StudentSuspensionHistory} from "./dtos/student.dto";
import {setUserData} from "../store/user.action";
import {UserDto} from "./dtos/user.dto";
import {selectUserData} from "../store/user.selector";
import { CreateStudentWithUserDto } from './dtos/notification.dto';

@Injectable({
  providedIn: 'root',
})
export class StudentsService implements OnInit{
  private apiUrl = `${environment.apiUrl}/students`;
  private userData$: Observable<UserDto | null>;
  userData: UserDto | null = null;
  private unsubscribe$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private store: Store,
  ) {
    this.userData$ = this.store.select(selectUserData);
  }

  ngOnInit(): void {
    this.userData$.pipe(takeUntil(this.unsubscribe$)).subscribe(state => {
      //console.log(state);
      this.userData = state;
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe$.next();
    this.unsubscribe$.complete();
  }

  registerStudent(user: RegisterStudentDto): Observable<[RegisterStudentResponseDto, UserDto | null]> {
    return this.http.post<RegisterStudentResponseDto>(`${this.apiUrl}/register`, user).pipe(
      withLatestFrom(this.userData$), // Wait for latest user data
      tap(([response, userData]) => {
        this.store.dispatch(setUserData({
          data: {
            ...userData,
            student: { ...response }
          } as UserDto
        }));
      })
    );
  }

  /**
   * Registra un estudiante nuevo junto con su usuario.
   * POST /students/register-with-user
   */
  registerStudentWithUser( payload: CreateStudentWithUserDto ): Observable<Student> {
    return this.http.post<Student>(
      `${this.apiUrl}/register-with-user`,
      payload
    );
  }

  // Find student by ID
  findStudentById(id: number): Observable<Student> {
    return this.http.get<Student>(`${this.apiUrl}/find/${id}`);
  }

  getMeetingStats(
    studentId: number,
    attendanceLookbackYears = 5,
  ): Observable<StudentMeetingStatsDto> {
    const params = new HttpParams().set(
      'attendanceLookbackYears',
      String(attendanceLookbackYears),
    );

    return this.http.get<StudentMeetingStatsDto>(
      `${this.apiUrl}/${studentId}/meeting-stats`,
      { params },
    );
  }

  // Find students by stageId or mode
  findStudentsByStageOrMode(stageId?: number, mode?: Mode): Observable<Student[]> {
    let params = new HttpParams();
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }
    if (mode) {
      params = params.set('mode', mode);
    }

    return this.http.get<Student[]>(`${this.apiUrl}/search`, {
      params: params
    });
  }

  updateStudentById(id: number, data: Partial<Student>): Observable<Student> {
    return this.http.patch<Student>(`${this.apiUrl}/${id}`, data).pipe(
      tap((updatedStudent) => {
        // ✅ Actualizar snapshot en localStorage (sin duplicar token)
        if (typeof window !== 'undefined' && localStorage) {
          const raw = localStorage.getItem('userData');
          const current: UserDto | null = raw ? JSON.parse(raw) : null;

          if (current) {
            const merged: UserDto = {
              ...current, // mantiene el accessToken y demás datos
              student: { ...(current.student || {}), ...updatedStudent },
            };

            localStorage.setItem('userData', JSON.stringify(merged));
          }
        }
      })
    );
  }

  // Buscar estudiantes con filtros
  findStudents(filters: {
    firstName?: string;
    lastName?: string;
    email?: string;
    idNumber?: string;
    status?: string;
    mode?: string;
    stageId?: number;
    classification?: string;
    city?: 'Cuenca' | 'Portoviejo';
  }): Observable<Student[]> {
    let params = new HttpParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, value.toString());
      }
    });

    return this.http.get<Student[]>(`${this.apiUrl}`, { params });
  }

  /**
   * Suspende a un estudiante por un número específico de días
   * POST /v0/students/{id}/suspend
   */
  suspendStudent(studentId: number, days: number): Observable<Student> {
    return this.http.post<Student>(
      `${this.apiUrl}/${studentId}/suspend`,
      { suspensionDays: days }
    ).pipe(
      tap((updatedStudent) => {
        if (typeof window !== 'undefined' && localStorage) {
          const raw = localStorage.getItem('userData');
          const current: UserDto | null = raw ? JSON.parse(raw) : null;

          if (current?.student?.id === studentId) {
            const merged: UserDto = {
              ...current,
              student: {
                ...(current.student || {}),
                ...updatedStudent,
              },
            };

            localStorage.setItem('userData', JSON.stringify(merged));
          }
        }
      })
    );
  }

  /**
   * Cancela la suspensión activa de un estudiante
   * DELETE /v0/students/{id}/suspension
   */
  removeStudentSuspension(studentId: number): Observable<Student> {
    return this.http
      .delete<Student>(`${this.apiUrl}/${studentId}/suspension`)
      .pipe(
        tap((updatedStudent) => {
          // Actualizar snapshot local si el estudiante es el usuario logueado
          if (typeof window !== 'undefined' && localStorage) {
            const raw = localStorage.getItem('userData');
            const current: UserDto | null = raw ? JSON.parse(raw) : null;

            if (current?.student?.id === studentId) {
              const merged: UserDto = {
                ...current,
                student: {
                  ...(current.student || {}),
                  ...updatedStudent,
                },
              };

              localStorage.setItem('userData', JSON.stringify(merged));
            }
          }
        })
      );
  }
  
  getSuspensionHistory(params?: {
    studentId?: number;
    stageId?: number;
    limit?: number;
    offset?: number;
  }): Observable<StudentSuspensionHistory[]> {
    let httpParams = new HttpParams();

    if (params?.studentId !== undefined) {
      httpParams = httpParams.set('studentId', params.studentId.toString());
    }

    if (params?.stageId !== undefined) {
      httpParams = httpParams.set('stageId', params.stageId.toString());
    }

    if (params?.limit !== undefined) {
      httpParams = httpParams.set('limit', params.limit.toString());
    }

    if (params?.offset !== undefined) {
      httpParams = httpParams.set('offset', params.offset.toString());
    }

    return this.http.get<StudentSuspensionHistory[]>(
      `${this.apiUrl}/suspension-history`,
      { params: httpParams }
    );
  }
}

