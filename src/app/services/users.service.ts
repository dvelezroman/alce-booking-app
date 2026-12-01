import {Injectable, OnInit} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
import {Observable, Subject, tap, firstValueFrom, throwError} from 'rxjs';
import {environment} from "../../environments/environment";
import {Store} from "@ngrx/store";
import {setAdminStatus, setInstructorLink, setLoggedInStatus, setUserData, unsetUserData} from "../store/user.action";
import {LoginDto, LoginResponseDto, RegisterResponseDto, UserDto, UserRole} from "./dtos/user.dto";
import {Router} from "@angular/router";
import {selectUserData} from "../store/user.selector";
import { LinksService } from './links.service';
import { PushNotificationService } from './push-notification.service';
import { BannerStateService } from './banner-state.service';

@Injectable({
  providedIn: 'root',
})
export class UsersService implements OnInit{
  private apiUrl = `${environment.apiUrl}/users`;
  private userData$: Observable<UserDto | null>;
  userData: UserDto | null = null;
  private unsubscribe$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private store: Store,
    private linksService: LinksService,
    private router: Router,
    private pushNotificationService: PushNotificationService,
    private bannerState: BannerStateService
  ) {
    this.userData$ = this.store.select(selectUserData);
  }

  /**
   * Log only in development mode
   */
  private devLog(message: string, ...args: any[]): void {
    if (!environment.production) {
      //console.log(`[UsersService] ${message}`, ...args);
    }
  }

  ngOnInit(): void {
    this.userData$.subscribe(state => {
      console.log(state);
      this.userData = state;
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe$.next();
    this.unsubscribe$.complete();
  }

  create(user: Partial<UserDto>) {
    return this.http.post<RegisterResponseDto>(this.apiUrl, user);
  }

  register(user: Partial<UserDto>): Observable<RegisterResponseDto> {
    return this.http.post<RegisterResponseDto>(`${this.apiUrl}/register`, user);
  }

  completeRegister(user: Partial<UserDto>): Observable<RegisterResponseDto> {
    return this.http.post<RegisterResponseDto>(`${this.apiUrl}/complete-register`, user).pipe(
      tap(response => {
        this.store.dispatch(setAdminStatus({ isAdmin: response.user.role === UserRole.ADMIN }));
        this.store.dispatch(setUserData({ data: { ...this.userData, ...response.user } }));
      })
    );
  }

  login(credentials: LoginDto): Observable<LoginResponseDto> {
    return this.http.post<LoginResponseDto>(`${this.apiUrl}/login`, credentials)
      .pipe(
        tap((response) => {
          if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
            localStorage.setItem('accessToken', response.accessToken);
            if (response.refreshToken) {
              localStorage.setItem('refreshToken', response.refreshToken);
            } else {
              localStorage.removeItem('refreshToken');
            }
          }
          this.store.dispatch(setAdminStatus({ isAdmin: response.role === UserRole.ADMIN }));
          this.store.dispatch(setLoggedInStatus({ isLoggedIn: !!response.accessToken }));
          this.store.dispatch(setUserData({ data: response }));
          
          this.syncInstructorMeetingLinkFromSession(response);
          
          // Subscribe to push notifications after successful login
          if (response.accessToken) {
            this.subscribeToPushNotificationsAfterLogin();
            this.router.navigate(['register-complete']);
          }
        })
      );
  }

  refreshLogin(): Observable<LoginResponseDto> {
    return this.http.get<LoginResponseDto>(`${this.apiUrl}/refresh/login`)
      .pipe(
        tap((response) => {
          if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
            localStorage.setItem('accessToken', response.accessToken);
            if (response.refreshToken) {
              localStorage.setItem('refreshToken', response.refreshToken);
            }
          }
          this.store.dispatch(setAdminStatus({ isAdmin: response.role === UserRole.ADMIN }));
          this.store.dispatch(setLoggedInStatus({ isLoggedIn: !!response.accessToken }));
          this.store.dispatch(setUserData({ data: response }));
          this.syncInstructorMeetingLinkFromSession(response);
        })
      );
  }

  /**
   * Exchange refresh token for a new access token (and rotated refresh token).
   */
  refreshWithToken(): Observable<LoginResponseDto> {
    const refreshToken =
      typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null;
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }

    return this.http
      .post<LoginResponseDto>(`${this.apiUrl}/refresh`, { refreshToken })
      .pipe(
        tap((response) => {
          if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
            localStorage.setItem('accessToken', response.accessToken);
            if (response.refreshToken) {
              localStorage.setItem('refreshToken', response.refreshToken);
            }
          }
          this.store.dispatch(setAdminStatus({ isAdmin: response.role === UserRole.ADMIN }));
          this.store.dispatch(setLoggedInStatus({ isLoggedIn: !!response.accessToken }));
          this.store.dispatch(setUserData({ data: response }));
          this.syncInstructorMeetingLinkFromSession(response);
        })
      );
  }

  private syncInstructorMeetingLinkFromSession(
    response: LoginResponseDto,
  ): void {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return;
    }

    if (response.role !== UserRole.INSTRUCTOR) {
      return;
    }

    const link = response.instructor?.meetingLink?.link?.trim();
    if (link) {
      localStorage.setItem('instructorLink', link);
      this.store.dispatch(setInstructorLink({ link }));
      return;
    }

    localStorage.removeItem('instructorLink');
    this.store.dispatch(setInstructorLink({ link: null }));
  }

  /**
   * Subscribe to push notifications after successful login
   */
  private async subscribeToPushNotificationsAfterLogin(): Promise<void> {
    try {
      // Wait a bit to ensure the user is fully logged in
      setTimeout(async () => {
        // Check if push notifications are supported
        if (!this.pushNotificationService.isSupported()) {
          this.devLog('Push notifications not supported, skipping subscription');
          return;
        }

        // Check if user already has an active subscription on the server
        const rebound = await this.pushNotificationService.ensureInstalledPwaPushSubscription();
        const hasActiveSubscription =
          !!rebound || (await this.pushNotificationService.hasActiveSubscription());
        if (hasActiveSubscription) {
          this.devLog('User already has an active push subscription on server');
          this.pushNotificationService.startPeriodicNotificationCheck(5);
          return;
        }

        if (!this.pushNotificationService.isPreferenceEnabled()) {
          this.devLog('Push preference is off, skipping banner');
          return;
        }

        if (Notification.permission === 'denied') {
          this.devLog('Notification permission denied, skipping banner');
          return;
        }

        if (this.pushNotificationService.isBannerDismissed()) {
          this.devLog('Push banner dismissed recently, skipping');
          return;
        }

        const isSubscribed = await firstValueFrom(this.pushNotificationService.isSubscribed());
        if (isSubscribed) {
          this.devLog('User already subscribed locally to push notifications');
          return;
        }

        this.devLog('User does not have active subscription, showing permission request...');
        
        // Show notification permission banner/toast
        this.showPushNotificationPermissionBanner();

      }, 1000); // Wait 1 second after login
    } catch (error) {
      console.error('Error subscribing to push notifications after login:', error);
    }
  }

  /**
   * Show push notification permission banner
   */
  private showPushNotificationPermissionBanner(): void {
    // This will trigger the notification permission component to show
    // The component should be listening for this event
    const event = new CustomEvent('show-push-notification-banner', {
      detail: {
        message: '¿Te gustaría recibir notificaciones push para estar al día con las novedades?',
        showBanner: true
      }
    });
    window.dispatchEvent(event);
  }

  logout(): void {
    if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      const refreshToken = localStorage.getItem('refreshToken');
      const accessToken = localStorage.getItem('accessToken');

      // Best-effort server revoke; clear local session regardless of network
      if (refreshToken || accessToken) {
        this.http
          .post(
            `${this.apiUrl}/logout`,
            refreshToken ? { refreshToken } : {},
            {
              headers: accessToken
                ? { Authorization: `Bearer ${accessToken}` }
                : undefined,
            }
          )
          .subscribe({ error: () => undefined });
      }

      this.bannerState.reset();
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('instructorLink');
      localStorage.removeItem('assessment_announced');
      localStorage.removeItem('globalNoticeDismissed');
      sessionStorage.removeItem('portoviejo-notice-session');

      Object.keys(sessionStorage).forEach(key => {
        if (key.startsWith('announcement_seen_')) {
          sessionStorage.removeItem(key);
        }
      });

      // limpiar session announcements
      Object.keys(sessionStorage).forEach(key => {
        if (key.startsWith('announcement_session_')) {
          sessionStorage.removeItem(key);
        }
      });

      // Daily Spark: avoid leaking seen/history across users on same browser
      Object.keys(localStorage).forEach((key) => {
        if (
          key.startsWith('alce.spark.seen.') ||
          key.startsWith('alce.spark.history.')
        ) {
          localStorage.removeItem(key);
        }
      });

      // sessionStorage.removeItem('intro-video-shown-session');
      this.store.dispatch(setLoggedInStatus({ isLoggedIn: false }));
      this.store.dispatch(setAdminStatus({ isAdmin: false }));
      this.store.dispatch(unsetUserData());
      this.store.dispatch(setInstructorLink({ link: null }));
    }
  }

  update(id: number, user: any): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}`, user);
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  searchUsers(
    page?: number,
    limit?: number,
    email?: string,
    firstName?: string,
    lastName?: string,
    status?: string,
    role?: string,
    register?: boolean,
    stageId?: number,
  ): Observable<{ users: UserDto[], total: number }> {
    let params = new HttpParams();

    if (page) {
      params = params.set('page', page);
    }
    if (limit) {
      params = params.set('limit', limit);
    }

    if (email) {
      params = params.set('email', email);
    }
    if (firstName) {
      params = params.set('firstName', firstName);
    }
    if (lastName) {
      params = params.set('lastName', lastName);
    }
    if (status) {
      params = params.set('status', status);
    }
    if (role) {
      params = params.set('role', role);
    }
    if (register) {
      params = params.set('register', register.toString());
    }
    if (stageId) {
      params = params.set('stageId', stageId.toString());
    }

    return this.http.get<{ users: UserDto[], total: number }>(`${this.apiUrl}/search`, { params });
  }

  requestPasswordReset(email: string): Observable<any> {
    const body = { emailAddress: email };
    return this.http.post(`${this.apiUrl}/restore-password`, body);
  }

  updateUserPassword(id: number, password: string): Observable<any> {
    const payload = { password };
    return this.http.put(`${this.apiUrl}/profile/${id}`, payload);
  }
}
