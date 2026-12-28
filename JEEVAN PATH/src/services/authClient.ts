import { AuthUser, PatientDashboardData } from '../types/auth';

async function parseOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || fallbackMsg);
  }
  return data as T;
}

export async function fetchCurrentUser(): Promise<{
  user: AuthUser | null;
  firebaseAuthConfigured: boolean;
}> {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
  return parseOrThrow(res, 'Failed to check session');
}

export async function registerPatient(payload: {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  city?: string;
  role?: 'patient' | 'doctor' | 'hospital_admin';
  organizationName?: string;
  specialization?: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseOrThrow<{ user: AuthUser }>(res, 'Registration failed');
  return data.user;
}

export async function loginPatient(payload: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseOrThrow<{ user: AuthUser }>(res, 'Login failed');
  return data.user;
}

export async function logoutPatient(): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
  });
}

export async function requestPasswordReset(email: string): Promise<{
  ok: boolean;
  message: string;
  devResetToken?: string;
}> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseOrThrow(res, 'Password reset request failed');
}

export async function completePasswordReset(
  token: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, newPassword }),
  });
  return parseOrThrow(res, 'Password reset failed');
}

export async function fetchPatientDashboard(): Promise<PatientDashboardData> {
  const res = await fetch('/api/patient/dashboard', { credentials: 'same-origin' });
  return parseOrThrow(res, 'Failed to load patient dashboard');
}

export async function updatePatientProfile(payload: {
  fullName: string;
  phone: string;
  city: string;
  bloodGroup: string;
  emergencyContact: string;
}): Promise<AuthUser> {
  const res = await fetch('/api/patient/profile', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseOrThrow<{ profile: AuthUser }>(res, 'Profile update failed');
  return data.profile;
}

export async function saveHospitalForPatient(hospitalId: string): Promise<void> {
  const res = await fetch('/api/patient/saved-hospitals', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hospitalId }),
  });
  await parseOrThrow(res, 'Unable to save hospital');
}

export async function removeSavedHospitalForPatient(hospitalId: string): Promise<void> {
  const res = await fetch(
    `/api/patient/saved-hospitals/${encodeURIComponent(hospitalId)}`,
    { method: 'DELETE', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Unable to remove saved hospital');
}

export async function saveDoctorForPatient(doctorId: string): Promise<void> {
  const res = await fetch('/api/patient/saved-doctors', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ doctorId }),
  });
  await parseOrThrow(res, 'Unable to save doctor');
}

export async function removeSavedDoctorForPatient(doctorId: string): Promise<void> {
  const res = await fetch(
    `/api/patient/saved-doctors/${encodeURIComponent(doctorId)}`,
    { method: 'DELETE', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Unable to remove saved doctor');
}

export async function createOnlineConsultationForPatient(payload: {
  specialty: string;
  callType: string;
  reason: string;
}): Promise<void> {
  const res = await fetch('/api/patient/consultations', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Unable to submit online consultation');
}

export async function submitVerifiedReviewForPatient(payload: {
  appointmentId: string;
  hospitalRating: number;
  doctorRating: number;
  comment: string;
}): Promise<void> {
  const res = await fetch('/api/patient/reviews', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await parseOrThrow(res, 'Unable to submit review');
}

export async function reportReviewInDb(
  reviewId: string,
  reason: string
): Promise<{ message: string; moderationStatus: string }> {
  const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/report`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res, 'Unable to report review');
}

export async function markAppointmentCompletedInDb(appointmentId: string): Promise<void> {
  const res = await fetch(
    `/api/appointments/${encodeURIComponent(appointmentId)}/complete`,
    { method: 'POST', credentials: 'same-origin' }
  );
  await parseOrThrow(res, 'Unable to mark appointment completed');
}
