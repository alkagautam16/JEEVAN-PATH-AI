import {
  AppointmentRecord,
  Doctor,
  DoctorDetailResponse,
  DoctorSlot,
  Hospital,
  HospitalDetailResponse,
  InAppNotification,
} from '../types/hospital';

export async function fetchHospitalsFromDb(params: {
  q?: string;
  city?: string;
  specialty?: string;
  type?: string;
}): Promise<Hospital[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.city) qs.set('city', params.city);
  if (params.specialty) qs.set('specialty', params.specialty);
  if (params.type) qs.set('type', params.type);

  const response = await fetch(`/api/hospitals?${qs.toString()}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch hospitals (${response.status})`);
  }
  const data = (await response.json()) as { hospitals: Hospital[] };
  return data.hospitals || [];
}

export async function fetchHospitalDetailFromDb(
  hospitalId: string
): Promise<HospitalDetailResponse | null> {
  const response = await fetch(`/api/hospitals/${encodeURIComponent(hospitalId)}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch hospital detail (${response.status})`);
  }
  return (await response.json()) as HospitalDetailResponse;
}

export async function fetchDoctorsFromDb(params: {
  q?: string;
  specialty?: string;
  hospitalId?: string;
  mode?: string;
}): Promise<Doctor[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.specialty) qs.set('specialty', params.specialty);
  if (params.hospitalId) qs.set('hospitalId', params.hospitalId);
  if (params.mode) qs.set('mode', params.mode);

  const response = await fetch(`/api/doctors?${qs.toString()}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch doctors (${response.status})`);
  }
  const data = (await response.json()) as { doctors: Doctor[] };
  return data.doctors || [];
}

export async function fetchDoctorDetailFromDb(
  doctorId: string
): Promise<DoctorDetailResponse | null> {
  const response = await fetch(`/api/doctors/${encodeURIComponent(doctorId)}`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Failed to fetch doctor profile (${response.status})`);
  }
  return (await response.json()) as DoctorDetailResponse;
}

export async function fetchDoctorSlotsFromDb(
  doctorId: string,
  params?: { date?: string; mode?: string }
): Promise<{ slots: DoctorSlot[]; availableDates: string[] }> {
  const qs = new URLSearchParams();
  if (params?.date) qs.set('date', params.date);
  if (params?.mode) qs.set('mode', params.mode);

  const response = await fetch(
    `/api/doctors/${encodeURIComponent(doctorId)}/slots?${qs.toString()}`
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch available slots (${response.status})`);
  }
  return (await response.json()) as { slots: DoctorSlot[]; availableDates: string[] };
}

export async function setupDemoScheduleInDb(): Promise<{
  hospitalId: string;
  doctorId: string;
  dates: string[];
}> {
  const response = await fetch('/api/providers/setup-demo-schedule', {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(`Failed to configure demo schedule (${response.status})`);
  }
  return (await response.json()) as {
    hospitalId: string;
    doctorId: string;
    dates: string[];
  };
}

export async function fetchAppointmentsFromDb(): Promise<{
  appointments: AppointmentRecord[];
  transactionEngine: string;
}> {
  const response = await fetch('/api/appointments');
  if (!response.ok) {
    throw new Error(`Failed to load appointments (${response.status})`);
  }
  return (await response.json()) as {
    appointments: AppointmentRecord[];
    transactionEngine: string;
  };
}

export async function createAppointmentInDb(payload: {
  hospitalId: string;
  doctorId: string;
  consultationMode: string;
  preferredDate: string;
  slotId: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  notes?: string;
}): Promise<{
  appointment: AppointmentRecord;
  transaction: { synced: boolean; engine: string };
}> {
  const response = await fetch('/api/appointments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Booking failed (${response.status})`);
  }
  return (await response.json()) as {
    appointment: AppointmentRecord;
    transaction: { synced: boolean; engine: string };
  };
}

export async function confirmAppointmentInDb(
  appointmentId: string
): Promise<AppointmentRecord> {
  const response = await fetch(
    `/api/appointments/${encodeURIComponent(appointmentId)}/confirm`,
    { method: 'POST' }
  );
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Confirmation failed (${response.status})`);
  }
  const data = (await response.json()) as { appointment: AppointmentRecord };
  return data.appointment;
}

export async function cancelAppointmentInDb(
  appointmentId: string,
  reason?: string
): Promise<AppointmentRecord> {
  const response = await fetch(
    `/api/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Cancelled by patient' }),
    }
  );
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Cancellation failed (${response.status})`);
  }
  const data = (await response.json()) as { appointment: AppointmentRecord };
  return data.appointment;
}

export async function rescheduleAppointmentInDb(
  appointmentId: string,
  newSlotId: string
): Promise<AppointmentRecord> {
  const response = await fetch(
    `/api/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newSlotId }),
    }
  );
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Reschedule failed (${response.status})`);
  }
  const data = (await response.json()) as { appointment: AppointmentRecord };
  return data.appointment;
}

export async function fetchNotificationsFromDb(): Promise<InAppNotification[]> {
  const response = await fetch('/api/notifications');
  if (!response.ok) return [];
  const data = (await response.json()) as { notifications: InAppNotification[] };
  return data.notifications || [];
}

export async function markNotificationReadInDb(notificationId: string): Promise<void> {
  await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST',
  });
}
