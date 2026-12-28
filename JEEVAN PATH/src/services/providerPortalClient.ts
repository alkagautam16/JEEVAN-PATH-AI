import {
  AppointmentRecord,
  Doctor,
  Hospital,
  PatientReview,
} from '../types/hospital';

export interface AuditLogEntry {
  id: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface HospitalAdminDashboardData {
  hospital: Hospital;
  affiliatedDoctors: Doctor[];
  unaffiliatedDoctors: {
    id: string;
    name: string;
    specialization: string;
    qualification: string | null;
    verifiedProvider: boolean;
  }[];
  appointments: AppointmentRecord[];
  slots: {
    id: string;
    doctorId: string;
    doctorName: string;
    date: string;
    time: string;
    mode: string;
    isBooked: boolean;
  }[];
  reviews: PatientReview[];
  auditLogs: AuditLogEntry[];
}

export interface DoctorPortalDashboardData {
  doctor: Doctor & { onlineAvailable: boolean };
  hospitals: { id: string; name: string; city: string }[];
  slots: {
    id: string;
    date: string;
    time: string;
    mode: string;
    isBooked: boolean;
  }[];
  appointments: AppointmentRecord[];
  auditLogs: AuditLogEntry[];
}

async function parseOrThrow<T>(res: Response, fallback: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || fallback);
  }
  return data as T;
}

export async function fetchHospitalAdminDashboard(): Promise<HospitalAdminDashboardData> {
  const res = await fetch('/api/hospital-admin/dashboard', { credentials: 'same-origin' });
  return parseOrThrow(res, 'Failed to load Hospital Dashboard');
}

export async function updateHospitalAdminProfile(payload: {
  name: string;
  hospitalType: string;
  city: string;
  area: string;
  pinCode: string;
  actualAddress: string;
  description: string;
  contactPhone: string;
  contactEmail: string;
  websiteUrl: string;
  departments: string[];
  specialties: string[];
  facilities: string[];
}): Promise<void> {
  const res = await fetch('/api/hospital-admin/profile', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Failed to update hospital profile');
}

export async function addHospitalDoctorAffiliation(doctorId: string): Promise<void> {
  const res = await fetch('/api/hospital-admin/affiliations', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ doctorId }),
  });
  await parseOrThrow(res, 'Failed to add doctor affiliation');
}

export async function removeHospitalDoctorAffiliation(doctorId: string): Promise<void> {
  const res = await fetch(
    `/api/hospital-admin/affiliations/${encodeURIComponent(doctorId)}`,
    { method: 'DELETE', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Failed to remove doctor affiliation');
}

export async function createHospitalSlot(payload: {
  doctorId: string;
  date: string;
  time: string;
  mode: string;
}): Promise<void> {
  const res = await fetch('/api/hospital-admin/slots', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Failed to create availability slot');
}

export async function deleteHospitalSlot(slotId: string): Promise<void> {
  const res = await fetch(
    `/api/hospital-admin/slots/${encodeURIComponent(slotId)}`,
    { method: 'DELETE', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Failed to delete slot');
}

export async function fetchDoctorPortalDashboard(): Promise<DoctorPortalDashboardData> {
  const res = await fetch('/api/doctor-portal/dashboard', { credentials: 'same-origin' });
  return parseOrThrow(res, 'Failed to load Doctor Dashboard');
}

export async function updateDoctorPortalProfile(payload: {
  name: string;
  qualification: string;
  experienceYears: string;
  specialization: string;
  hospitalId: string;
  timings: string;
  bio: string;
  onlineAvailable: boolean;
}): Promise<void> {
  const res = await fetch('/api/doctor-portal/profile', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Failed to update doctor profile');
}

export async function createDoctorSlot(payload: {
  date: string;
  time: string;
  mode: string;
}): Promise<void> {
  const res = await fetch('/api/doctor-portal/slots', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Failed to create appointment slot');
}

export async function deleteDoctorSlot(slotId: string): Promise<void> {
  const res = await fetch(
    `/api/doctor-portal/slots/${encodeURIComponent(slotId)}`,
    { method: 'DELETE', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Failed to delete appointment slot');
}

export async function updateDoctorAppointmentStatus(
  appointmentId: string,
  status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
): Promise<void> {
  const res = await fetch(
    `/api/doctor-portal/appointments/${encodeURIComponent(appointmentId)}/status`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }
  );
  await parseOrThrow(res, 'Failed to update appointment status');
}
