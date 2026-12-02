export interface InstructorPeriodPerformanceGlossaryItem {
  term: string;
  description: string;
}

export interface InstructorPeriodPerformanceInstructor {
  instructorId: number;
  instructorName: string;
  instructorEmail: string;
  totalMeetings: number;
  totalClassSessions: number;
  presentMeetings: number;
  absentMeetings: number;
  unmarkedMeetings: number;
  cancelledMeetings: number;
  uniqueStudentsCount: number;
  attendanceRate: string;
  attendanceRateMarkedOnly: string;
  onlineMeetings: number;
  presencialMeetings: number;
  avgStudentsPerClass: string;
  avgPresentStudentsPerClass: string;
  avgAbsentStudentsPerClass: string;
  avgCancelledStudentsPerClass: string;
  avgUnmarkedStudentsPerClass: string;
  avgStudentAttendanceRatePerClass: string;
  averageRating: string | null;
  evaluationCount: number;
}

export interface InstructorPeriodPerformanceResponse {
  period: { from: string; to: string };
  instructor: InstructorPeriodPerformanceInstructor;
  evaluations: {
    averageRating: string | null;
    evaluationCount: number;
  };
  glossary: InstructorPeriodPerformanceGlossaryItem[];
}