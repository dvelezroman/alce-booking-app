import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AdminReportNotificationTrigger {
  key: string;
  label: string;
  description: string;
  templateName?: string;
  scheduleHint?: string;
  available: boolean;
  unavailableReason?: string;
}

export interface TriggerAdminReportNotificationResponse {
  key: string;
  message: string;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class AdminReportNotificationsService {
  private readonly apiUrl = `${environment.apiUrl}/admin-report-notifications`;

  constructor(private readonly http: HttpClient) {}

  listTriggers(): Observable<AdminReportNotificationTrigger[]> {
    return this.http.get<AdminReportNotificationTrigger[]>(
      `${this.apiUrl}/triggers`,
    );
  }

  trigger(key: string): Observable<TriggerAdminReportNotificationResponse> {
    return this.http.post<TriggerAdminReportNotificationResponse>(
      `${this.apiUrl}/triggers/${encodeURIComponent(key)}`,
      {},
    );
  }
}