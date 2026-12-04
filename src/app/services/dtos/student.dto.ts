import {UserDto} from "./user.dto";

export interface RegisterStudentDto {
  id?: number;
  stageId?: number;
  mode: Mode;
  userId: number | null | undefined;
  studentClassification: StudentClassification;
  startClassDate?: string | null;
  endClassDate?: string | null;
  tutorId?: number | null;
}

export interface Student {
  id: number;
  name?: string;
  email?: string;
  stageId: number;
  progressPercentage?:number;
  mode: Mode;
  userId: number;
  createdAt?: Date;
  updatedAt?: Date;
  user?: UserDto;
  stage?: Stage;
  currentStageProgress?: number;
  studentClassification?: StudentClassification;
  StudentAndStagesHistory?: StudentStageHistory[];
  startClassDate?: string | null;
  endClassDate?: string | null;
  tutorId?: number | null;
  tutorName?: string | null;
  tutorEmail?: string | null;
  tutorPhone?: string | null;
  suspensionDays?: number;
  suspensionStartDate?: string;
  suspensionEndDate?: string;
  stageEntryDate?: string;
}

export interface StudentSuspensionHistory {
  id: number;
  studentId: number;
  userId: number;
  suspensionDays: number;
  suspensionStartDate: string;
  suspensionEndDate: string;
  reason?: string | null;
  processedByUserId: number;
  createdAt: string;
  updatedAt?: string;
  student?: Student;
  user?: UserDto;
}

export interface SuspensionHistoryFilters {
  studentId?: number;
  stageId?: number;
}

export interface StudentStageHistory {
  id: number;
  stageId: number;
  studentId: number;
  processedByUserId: number;
  createdAt: string;
  updatedAt?: string;
  stage?: Stage;
}

export enum StudentClassification {
  ADULTS = "ADULTS",
  TEENS = "TEENS",
  KIDS = "KIDS",
}

export enum Mode {
  PRESENCIAL = 'PRESENCIAL',
  ONLINE = 'ONLINE',
  SEMIPRESENCIAL = 'SEMIPRESENCIAL',
}

export interface RegisterStudentResponseDto {
  id: number;
  mode: Mode;
  stageId: number;
  userId: number;
  stage: Stage;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Stage {
  id: number;
  number: string;
  description: string;
}

export interface CreateStageDto {
  number: string;
  description: string;
}

export interface UpdateStageDto {
  number?: string;
  description?: string;
}

export interface CreateLinkDto {
  description: string;
  link: string;
  password?: string;
}

export interface UpdateLinkDto {
  description?: string;
  link?: string;
  password?: string;
}

export interface StudentMeetingStatsDto {
  attendedTotal: number;
  currentStreak: number;
  bestStreak: number;
  classesThisWeek: number;
  recentWindowDays: number;
  recentCancelled: number;
  recentAbsent: number;
  attendanceLookbackYears: number;
}
