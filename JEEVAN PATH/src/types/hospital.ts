export type HospitalType =
  | 'Multi-Specialty Hospital'
  | 'Specialty Center'
  | 'Diagnostics & Clinic'
  | 'Teaching & Research Hospital';

export type HospitalFacility =
  | '24/7 Emergency'
  | 'ICU'
  | 'Diagnostics Lab'
  | 'MRI & CT Imaging'
  | 'Pharmacy'
  | 'Ambulance'
  | 'Wheelchair Accessible'
  | 'Online Consult Desk';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface Hospital {
  id: string;
  name: string;
  hospitalType: HospitalType;
  city: string;
  area: string;
  pinCode: string;
  /** Actual address from verified/live API or DB, or null when unavailable */
  actualAddress: string | null;
  coordinates: GeoCoordinates | null;
  description?: string | null;
  departments?: string[];
  consultationOptions?: string[];
  photos?: string[];
  /** Genuine distance in km (only populated from live GPS/Routes API) */
  distanceKm: number | null;
  /** Genuine driving travel time in minutes (only populated from Google Routes API) */
  etaMinutes: number | null;
  routeSummary: string | null;
  /** Specialty IDs matching MEDICAL_SPECIALTIES */
  specialties: string[];
  facilities: HospitalFacility[];
  photoUrl: string;
  photoAlt: string;
  contactPhone: string | null;
  contactEmail?: string | null;
  websiteUrl: string | null;
  /** Genuine rating only (never invented) */
  genuineRating: number | null;
  genuineRatingCount: number | null;
  ratingSource: 'Google Places' | 'Verified Visits' | null;
  verifiedInfo: boolean;
  isDemonstration: boolean;
  dataSourceLabel: string;
}

export interface DoctorSlot {
  id: string;
  date: string;
  time: string;
  mode: string;
}

export interface Doctor {
  id: string;
  name: string;
  photoUrl: string | null;
  qualification: string | null;
  experienceYears: number | null;
  specialization: string;
  hospitalId: string | null;
  hospitalName: string | null;
  consultationModes: string[];
  timings: string | null;
  bio: string | null;
  availableSlots: DoctorSlot[];
  genuineRating?: number | null;
  genuineRatingCount?: number | null;
  verifiedProvider: boolean;
  isDemonstration: boolean;
}

export interface PatientReview {
  id: string;
  patientName: string;
  rating: number;
  hospitalRating?: number;
  doctorRating?: number;
  comment: string;
  verifiedVisit: boolean;
  moderationStatus?: string;
  createdAt: string;
}

export interface HospitalDetailResponse {
  hospital: Hospital;
  doctors: Doctor[];
  reviews: PatientReview[];
}

export interface DoctorDetailResponse {
  doctor: Doctor;
  hospital: Hospital | null;
  reviews: PatientReview[];
}

export interface HospitalSearchInput {
  locationQuery: string;
  specialty: string;
  hospitalQuery: string;
  userCoords: GeoCoordinates | null;
}

export interface HospitalFilters {
  specialty: string;
  maxDistanceKm: number | null;
  hospitalType: HospitalType | 'ALL';
  facilities: HospitalFacility[];
  minRating: number | null;
}

export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'RESCHEDULED';

export interface AppointmentHistoryEntry {
  id: string;
  status: AppointmentStatus;
  note: string;
  createdAt: string;
}

export interface AppointmentRecord {
  id: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  notes: string;
  city: string;
  specialty: string;
  hospitalId: string | null;
  hospitalName: string | null;
  doctorId: string | null;
  doctorName: string | null;
  slotId: string | null;
  consultationMode: string;
  preferredDate: string;
  slotTime: string;
  status: AppointmentStatus;
  rescheduleCount: number;
  maxReschedules: number;
  canCancel: boolean;
  canReschedule: boolean;
  createdAt: string;
  updatedAt: string;
  history: AppointmentHistoryEntry[];
}

export interface InAppNotification {
  id: string;
  appointmentId: string | null;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  isRead: boolean;
  createdAt: string;
}

export interface RankedHospital {
  hospital: Hospital;
  score: number;
  specialtyMatched: boolean;
  matchedFacilitiesCount: number;
  requestedFacilitiesCount: number;
  reasons: string[];
}
