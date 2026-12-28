import {
  AppointmentRecord,
  Doctor,
  Hospital,
  InAppNotification,
} from './hospital';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  bloodGroup: string;
  emergencyContact: string;
  role: string;
  authProvider: string;
  createdAt: string;
}

export interface OnlineConsultationRecord {
  id: string;
  specialty: string;
  callType: string;
  reason: string;
  status: string;
  createdAt: string;
}

export interface SubmittedReviewRecord {
  id: string;
  hospitalId: string | null;
  doctorId: string | null;
  appointmentId: string | null;
  hospitalName: string | null;
  doctorName: string | null;
  rating: number;
  hospitalRating?: number;
  doctorRating?: number;
  comment: string;
  moderationStatus?: string;
  createdAt: string;
}

export interface PatientDashboardData {
  profile: AuthUser;
  upcomingAppointments: AppointmentRecord[];
  pastAppointments: AppointmentRecord[];
  statusCounts: {
    PENDING: number;
    CONFIRMED: number;
    RESCHEDULED: number;
    COMPLETED: number;
    CANCELLED: number;
  };
  savedHospitals: Hospital[];
  savedDoctors: Doctor[];
  onlineConsultations: OnlineConsultationRecord[];
  reviewableAppointments: AppointmentRecord[];
  submittedReviews: SubmittedReviewRecord[];
  notifications: InAppNotification[];
}
