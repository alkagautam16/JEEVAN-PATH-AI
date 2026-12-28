import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Bell,
  Building2,
  UserRound,
  Video,
  RefreshCw,
  XCircle,
  ShieldCheck,
  AlertCircle,
  History,
  Wrench,
} from 'lucide-react';
import {
  AppointmentRecord,
  AppointmentStatus,
  Doctor,
  DoctorSlot,
  Hospital,
  InAppNotification,
} from '../types/hospital';
import {
  cancelAppointmentInDb,
  confirmAppointmentInDb,
  createAppointmentInDb,
  fetchAppointmentsFromDb,
  fetchDoctorsFromDb,
  fetchDoctorSlotsFromDb,
  fetchHospitalsFromDb,
  fetchNotificationsFromDb,
  markNotificationReadInDb,
  rescheduleAppointmentInDb,
  setupDemoScheduleInDb,
} from '../services/apiClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

function getStatusBadgeVariant(
  status: AppointmentStatus
): 'blue' | 'sage' | 'coral' | 'neutral' {
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'sage';
  if (status === 'CANCELLED') return 'coral';
  if (status === 'RESCHEDULED') return 'blue';
  return 'neutral';
}

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export const AppointmentsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'book' | 'dashboard'>('book');

  // Step 1–6 Booking Form State
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [hospitalId, setHospitalId] = useState(searchParams.get('hospitalId') || '');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [doctorId, setDoctorId] = useState(searchParams.get('doctorId') || '');
  const [consultationMode, setConsultationMode] = useState(
    searchParams.get('mode') || ''
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState(searchParams.get('slotId') || '');

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [settingUpDemo, setSettingUpDemo] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<{
    appointment: AppointmentRecord;
    engine: string;
  } | null>(null);

  // Patient Dashboard & Notifications State
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [transactionEngine, setTransactionEngine] = useState('sqlite-transaction');
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

  // Reschedule Modal State
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [rescheduleSlots, setRescheduleSlots] = useState<DoctorSlot[]>([]);
  const [rescheduleSlotId, setRescheduleSlotId] = useState('');
  const [rescheduleLoading, setRescheduleLoading] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const selectedHospital = useMemo(
    () => hospitals.find((h) => h.id === hospitalId) || null,
    [hospitals, hospitalId]
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === doctorId) || null,
    [doctors, doctorId]
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) || null,
    [slots, selectedSlotId]
  );

  const loadDashboardAndNotifications = useCallback(async () => {
    try {
      const [aptData, notifList] = await Promise.all([
        fetchAppointmentsFromDb(),
        fetchNotificationsFromDb(),
      ]);
      setAppointments(aptData.appointments);
      setTransactionEngine(aptData.transactionEngine);
      setNotifications(notifList);
    } catch {
      // ignore transient errors
    }
  }, []);

  // Load hospitals + dashboard on mount
  useEffect(() => {
    fetchHospitalsFromDb({})
      .then((list) => setHospitals(list))
      .catch(() => setHospitals([]));
    loadDashboardAndNotifications();
  }, [loadDashboardAndNotifications]);

  // Step 2: Load doctors when hospital changes
  useEffect(() => {
    if (!hospitalId) {
      setDoctors([]);
      setDoctorId('');
      return;
    }
    let active = true;
    fetchDoctorsFromDb({ hospitalId })
      .then((list) => {
        if (!active) return;
        setDoctors(list);
        if (list.length > 0 && !list.some((d) => d.id === doctorId)) {
          setDoctorId('');
        }
      })
      .catch(() => {
        if (active) setDoctors([]);
      });
    return () => {
      active = false;
    };
  }, [hospitalId]);

  // Step 3–5: Load configured slots & dates when doctor/date/mode changes
  useEffect(() => {
    if (!doctorId) {
      setSlots([]);
      setAvailableDates([]);
      setSelectedSlotId('');
      return;
    }
    let active = true;
    fetchDoctorSlotsFromDb(doctorId, {
      date: selectedDate || undefined,
      mode: consultationMode || undefined,
    })
      .then((data) => {
        if (!active) return;
        setAvailableDates(data.availableDates);
        setSlots(data.slots);
        if (!data.slots.some((s) => s.id === selectedSlotId)) {
          setSelectedSlotId('');
        }
      })
      .catch(() => {
        if (active) {
          setSlots([]);
          setAvailableDates([]);
        }
      });
    return () => {
      active = false;
    };
  }, [doctorId, selectedDate, consultationMode]);

  const handleSetupDemoSchedule = async () => {
    setSettingUpDemo(true);
    setFormError('');
    try {
      const res = await setupDemoScheduleInDb();
      const updatedHospitals = await fetchHospitalsFromDb({});
      setHospitals(updatedHospitals);
      setHospitalId(res.hospitalId);
      const docList = await fetchDoctorsFromDb({ hospitalId: res.hospitalId });
      setDoctors(docList);
      setDoctorId(res.doctorId);
      setConsultationMode('In-Clinic');
      if (res.dates[0]) {
        setSelectedDate(res.dates[0]);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to configure demo schedule.'
      );
    } finally {
      setSettingUpDemo(false);
    }
  };

  const handleSubmitBooking = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');

    if (!hospitalId) {
      setFormError('Step 1: Please select a hospital.');
      return;
    }
    if (!doctorId) {
      setFormError('Step 2: Please select an available doctor.');
      return;
    }
    if (!consultationMode) {
      setFormError('Step 3: Please select a consultation type.');
      return;
    }
    if (!selectedDate || selectedDate < getTodayIso()) {
      setFormError('Step 4: Please select a valid current or future appointment date.');
      return;
    }
    if (!selectedSlotId) {
      setFormError('Step 5: Please select an available time slot.');
      return;
    }
    if (!patientName.trim() || !patientPhone.trim()) {
      setFormError('Step 6: Please enter the patient full name and phone number.');
      return;
    }
    if (patientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail.trim())) {
      setFormError('Step 6: Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createAppointmentInDb({
        hospitalId,
        doctorId,
        consultationMode,
        preferredDate: selectedDate,
        slotId: selectedSlotId,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        patientEmail: patientEmail.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setCreatedBooking({
        appointment: result.appointment,
        engine: result.transaction.engine,
      });
      // Refresh available slots so booked slot disappears immediately
      const refreshed = await fetchDoctorSlotsFromDb(doctorId, {
        date: selectedDate,
        mode: consultationMode,
      });
      setSlots(refreshed.slots);
      setSelectedSlotId('');
      await loadDashboardAndNotifications();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Booking could not be completed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBooking = async (appointmentId: string) => {
    setActionError('');
    setActionMessage('');
    try {
      await confirmAppointmentInDb(appointmentId);
      setActionMessage(`Appointment ${appointmentId} is now CONFIRMED by the backend.`);
      await loadDashboardAndNotifications();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to confirm appointment.');
    }
  };

  const handleCancelBooking = async (appointmentId: string) => {
    setActionError('');
    setActionMessage('');
    try {
      await cancelAppointmentInDb(appointmentId, 'Cancelled by patient from dashboard');
      setActionMessage(
        `Appointment ${appointmentId} has been CANCELLED and its slot was released.`
      );
      await loadDashboardAndNotifications();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    }
  };

  const openRescheduleModal = async (apt: AppointmentRecord) => {
    setRescheduleTarget(apt);
    setRescheduleSlotId('');
    setRescheduleSlots([]);
    if (!apt.doctorId) return;
    setRescheduleLoading(true);
    try {
      const data = await fetchDoctorSlotsFromDb(apt.doctorId);
      setRescheduleSlots(data.slots);
    } finally {
      setRescheduleLoading(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlotId) return;
    setActionError('');
    setActionMessage('');
    try {
      const updated = await rescheduleAppointmentInDb(
        rescheduleTarget.id,
        rescheduleSlotId
      );
      setActionMessage(
        `Appointment ${updated.id} RESCHEDULED to ${updated.preferredDate} at ${updated.slotTime}.`
      );
      setRescheduleTarget(null);
      setRescheduleSlotId('');
      await loadDashboardAndNotifications();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to reschedule appointment.'
      );
    }
  };

  const handleOpenNotifications = async () => {
    setNotificationsOpen(true);
    const unread = notifications.filter((n) => !n.isRead);
    for (const n of unread) {
      await markNotificationReadInDb(n.id);
    }
    if (unread.length > 0) {
      const fresh = await fetchNotificationsFromDb();
      setNotifications(fresh);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <Badge variant="coral">Doctor Appointment System</Badge>
            <div className="row-wrap">
              <Badge variant="neutral">
                Engine:{' '}
                {transactionEngine === 'firestore-transaction'
                  ? 'Firestore Transactions'
                  : 'Atomic SQLite Transactions'}
              </Badge>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleOpenNotifications}
              >
                <Bell size={14} />
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </Button>
            </div>
          </div>

          <h1 className="page-hero__title" style={{ marginTop: 0 }}>
            Book &amp; Manage Doctor Appointments
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            Follow the guided booking flow using only configured available slots. All
            bookings start as <strong>PENDING</strong> until confirmed by the backend,
            with atomic double-booking protection, rescheduling, cancellation, and full
            status history.
          </p>

          <div className="row-wrap" style={{ marginTop: 'var(--space-3)' }}>
            <Button
              variant={activeTab === 'book' ? 'primary' : 'secondary'}
              onClick={() => setActiveTab('book')}
            >
              <CalendarCheck size={16} />
              Book Appointment
            </Button>
            <Button
              variant={activeTab === 'dashboard' ? 'primary' : 'secondary'}
              onClick={() => {
                setActiveTab('dashboard');
                loadDashboardAndNotifications();
              }}
            >
              <History size={16} />
              Patient Dashboard ({appointments.length})
            </Button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {activeTab === 'book' ? (
            <div className="hospital-detail-grid">
              {/* Left: 9-Step Booking Flow */}
              <Card padded="lg" className="stack-md">
                {createdBooking ? (
                  <div className="stack-md">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <Badge variant={getStatusBadgeVariant(createdBooking.appointment.status)}>
                        Status: {createdBooking.appointment.status}
                      </Badge>
                      <Badge variant="blue">
                        ID: {createdBooking.appointment.id}
                      </Badge>
                    </div>

                    <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                      Booking Request Submitted (Pending Confirmation)
                    </h2>

                    <div className="notice-banner">
                      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>
                        Your appointment slot has been atomically reserved with unique ID{' '}
                        <strong>{createdBooking.appointment.id}</strong>. Its status is{' '}
                        <strong>PENDING</strong> until confirmed by the backend scheduling
                        service.
                      </span>
                    </div>

                    <div className="hospital-meta-grid">
                      <div>
                        <strong>Hospital:</strong>{' '}
                        {createdBooking.appointment.hospitalName || 'Information not available'}
                      </div>
                      <div>
                        <strong>Doctor:</strong>{' '}
                        {createdBooking.appointment.doctorName || 'Information not available'}
                      </div>
                      <div>
                        <strong>Consultation Type:</strong>{' '}
                        {createdBooking.appointment.consultationMode}
                      </div>
                      <div>
                        <strong>Date &amp; Slot:</strong>{' '}
                        {createdBooking.appointment.preferredDate} &middot;{' '}
                        {createdBooking.appointment.slotTime}
                      </div>
                      <div>
                        <strong>Patient:</strong> {createdBooking.appointment.patientName}
                      </div>
                      <div>
                        <strong>Phone:</strong> {createdBooking.appointment.patientPhone}
                      </div>
                    </div>

                    <div className="row-wrap">
                      <Button
                        variant="primary"
                        onClick={() => {
                          setActiveTab('dashboard');
                          loadDashboardAndNotifications();
                        }}
                      >
                        View in Patient Dashboard
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setCreatedBooking(null);
                          setPatientName('');
                          setPatientPhone('');
                          setPatientEmail('');
                          setNotes('');
                        }}
                      >
                        Book another appointment
                      </Button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitBooking} className="stack-md" noValidate>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                      Guided Appointment Booking
                    </h2>

                    {/* Step 1: Select Hospital */}
                    <Select
                      label="1. Select Hospital"
                      placeholderOption="Choose a hospital"
                      value={hospitalId}
                      onChange={(e) => {
                        setHospitalId(e.target.value);
                        setDoctorId('');
                        setConsultationMode('');
                        setSelectedDate('');
                        setSelectedSlotId('');
                      }}
                      options={hospitals.map((h) => ({
                        value: h.id,
                        label: `${h.name} (${h.city})`,
                      }))}
                      icon={<Building2 size={15} />}
                    />

                    {/* Step 2: Select Doctor */}
                    <div>
                      <Select
                        label="2. Select Doctor"
                        placeholderOption={
                          !hospitalId
                            ? 'Select a hospital first'
                            : doctors.length === 0
                            ? 'No configured doctors for this hospital'
                            : 'Choose an available doctor'
                        }
                        value={doctorId}
                        disabled={!hospitalId || doctors.length === 0}
                        onChange={(e) => {
                          setDoctorId(e.target.value);
                          setConsultationMode('');
                          setSelectedDate('');
                          setSelectedSlotId('');
                        }}
                        options={doctors.map((d) => ({
                          value: d.id,
                          label: `${d.name}${d.isDemonstration ? ' [Demo]' : ''}`,
                        }))}
                        icon={<UserRound size={15} />}
                      />

                      {hospitalId && doctors.length === 0 && (
                        <div
                          className="demo-banner"
                          style={{ marginTop: 'var(--space-3)' }}
                        >
                          <Wrench size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <div className="stack-sm">
                            <span>
                              <strong>No configured doctor schedules found</strong> for this
                              hospital in the database. JEEVAN PATH AI never invents
                              availability. To test the complete 9-step booking flow, you
                              can optionally initialize a clearly labeled Demonstration
                              Schedule.
                            </span>
                            <div>
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={settingUpDemo}
                                onClick={handleSetupDemoSchedule}
                              >
                                {settingUpDemo
                                  ? 'Configuring demo schedule...'
                                  : 'Configure Demo Test Schedule'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Step 3: Select Consultation Type */}
                    <Select
                      label="3. Select Consultation Type"
                      placeholderOption={
                        selectedDoctor
                          ? 'Choose consultation type'
                          : 'Select a doctor first'
                      }
                      value={consultationMode}
                      disabled={!selectedDoctor}
                      onChange={(e) => {
                        setConsultationMode(e.target.value);
                        setSelectedSlotId('');
                      }}
                      options={(selectedDoctor?.consultationModes || []).map((m) => ({
                        value: m,
                        label: m,
                      }))}
                      icon={<Video size={15} />}
                    />

                    {/* Step 4: Select Date */}
                    <div className="stack-sm">
                      <Input
                        label="4. Select Appointment Date"
                        type="date"
                        min={getTodayIso()}
                        disabled={!doctorId}
                        value={selectedDate}
                        onChange={(e) => {
                          setSelectedDate(e.target.value);
                          setSelectedSlotId('');
                        }}
                      />
                      {availableDates.length > 0 && (
                        <div className="row-wrap" style={{ gap: '0.4rem' }}>
                          <span
                            style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)' }}
                          >
                            Configured dates with open slots:
                          </span>
                          {availableDates.map((d) => (
                            <button
                              key={d}
                              type="button"
                              className={
                                selectedDate === d
                                  ? 'btn btn--primary btn--sm'
                                  : 'chip-btn'
                              }
                              onClick={() => {
                                setSelectedDate(d);
                                setSelectedSlotId('');
                              }}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Step 5: Select Available Time Slot */}
                    <div className="field">
                      <span className="field__label">5. Select Available Time Slot</span>
                      {!doctorId || !selectedDate || !consultationMode ? (
                        <p className="field__hint">
                          Select hospital, doctor, consultation type, and date to view
                          configured available slots.
                        </p>
                      ) : slots.length === 0 ? (
                        <div className="notice-banner">
                          <Clock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>
                            No configured open slots available for {selectedDate} (
                            {consultationMode}). Try another date or consultation type.
                          </span>
                        </div>
                      ) : (
                        <div className="row-wrap" role="radiogroup" aria-label="Available time slots">
                          {slots.map((slot) => {
                            const active = selectedSlotId === slot.id;
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                className={
                                  active
                                    ? 'btn btn--primary btn--sm'
                                    : 'btn btn--secondary btn--sm'
                                }
                                onClick={() => setSelectedSlotId(slot.id)}
                              >
                                <Clock size={13} />
                                {slot.time}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Step 6: Confirm Patient Details */}
                    <div
                      style={{
                        borderTop: '1px solid var(--color-border-subtle)',
                        paddingTop: 'var(--space-4)',
                      }}
                      className="stack-md"
                    >
                      <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
                        6. Confirm Patient Details
                      </h3>

                      <div className="grid-2">
                        <Input
                          label="Patient Full Name"
                          placeholder="Full name"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value)}
                        />
                        <Input
                          label="Phone Number"
                          placeholder="e.g. +91 98765 43210"
                          value={patientPhone}
                          onChange={(e) => setPatientPhone(e.target.value)}
                        />
                      </div>

                      <Input
                        label="Email Address (Optional)"
                        type="email"
                        placeholder="you@example.com"
                        value={patientEmail}
                        onChange={(e) => setPatientEmail(e.target.value)}
                      />

                      <div className="field">
                        <label htmlFor="booking-notes" className="field__label">
                          Reason for Visit / Notes (Optional)
                        </label>
                        <textarea
                          id="booking-notes"
                          className="field__textarea"
                          rows={3}
                          placeholder="Brief symptoms or follow-up notes..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                    </div>

                    {formError && (
                      <p className="field__error" role="alert">
                        {formError}
                      </p>
                    )}

                    {/* Step 7: Submit Booking */}
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={submitting}
                    >
                      <CalendarCheck size={17} />
                      {submitting ? 'Submitting booking...' : '7. Submit Booking'}
                    </Button>
                  </form>
                )}
              </Card>

              {/* Right: Live Booking Summary & Rules */}
              <div className="stack-md">
                <Card padded="lg" className="stack-sm">
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                    Booking Summary
                  </h3>
                  <div className="stack-sm" style={{ fontSize: '0.88rem' }}>
                    <div>
                      <strong>Hospital:</strong>{' '}
                      {selectedHospital ? selectedHospital.name : 'Not selected'}
                    </div>
                    <div>
                      <strong>Doctor:</strong>{' '}
                      {selectedDoctor ? selectedDoctor.name : 'Not selected'}
                    </div>
                    <div>
                      <strong>Consultation:</strong> {consultationMode || 'Not selected'}
                    </div>
                    <div>
                      <strong>Date:</strong> {selectedDate || 'Not selected'}
                    </div>
                    <div>
                      <strong>Time Slot:</strong>{' '}
                      {selectedSlot ? selectedSlot.time : 'Not selected'}
                    </div>
                  </div>
                </Card>

                <Card padded="lg" className="stack-sm">
                  <div className="row-wrap">
                    <ShieldCheck size={17} color="#244B68" />
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                      Booking &amp; Confirmation Rules
                    </h3>
                  </div>
                  <ul className="media-card__list">
                    <li>Only configured unbooked slots are displayed.</li>
                    <li>Atomic transactions strictly prevent double booking.</li>
                    <li>
                      New bookings start as <strong>PENDING</strong> until confirmed by the
                      backend.
                    </li>
                    <li>
                      Eligible upcoming appointments can be rescheduled up to 2 times or
                      cancelled to release the slot.
                    </li>
                    <li>
                      In-app notifications provide a reliable fallback for every status
                      change.
                    </li>
                  </ul>
                </Card>
              </div>
            </div>
          ) : (
            /* Patient Dashboard & Appointment History */
            <div className="stack-md">
              {actionMessage && (
                <div className="notice-banner notice-banner--sage" role="status">
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{actionMessage}</span>
                </div>
              )}

              {actionError && (
                <div className="demo-banner" role="alert">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{actionError}</span>
                </div>
              )}

              {appointments.length === 0 ? (
                <div className="empty-state-box">
                  <Badge variant="neutral">Patient Dashboard</Badge>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    No appointments booked yet
                  </h2>
                  <p style={{ fontSize: '0.92rem' }}>
                    Book an appointment to track its live backend status (PENDING,
                    CONFIRMED, RESCHEDULED, CANCELLED, or COMPLETED) and full status
                    history here.
                  </p>
                  <div>
                    <Button variant="primary" onClick={() => setActiveTab('book')}>
                      Book your first appointment
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="stack-md">
                  {appointments.map((apt) => (
                    <Card key={apt.id} padded="lg" className="stack-md">
                      <div
                        className="row-wrap"
                        style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                      >
                        <div className="row-wrap">
                          <Badge variant="blue">ID: {apt.id}</Badge>
                          <Badge variant={getStatusBadgeVariant(apt.status)}>
                            {apt.status}
                          </Badge>
                          <Badge variant="neutral">{apt.consultationMode}</Badge>
                        </div>
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                          Reschedules used: {apt.rescheduleCount}/{apt.maxReschedules}
                        </span>
                      </div>

                      <div className="hospital-meta-grid">
                        <div>
                          <strong>Hospital:</strong>{' '}
                          {apt.hospitalName || 'Information not available'}
                        </div>
                        <div>
                          <strong>Doctor:</strong>{' '}
                          {apt.doctorName || 'Information not available'}
                        </div>
                        <div>
                          <strong>Date &amp; Time:</strong> {apt.preferredDate}
                          {apt.slotTime ? ` · ${apt.slotTime}` : ''}
                        </div>
                        <div>
                          <strong>Patient:</strong> {apt.patientName}
                          {apt.patientPhone ? ` (${apt.patientPhone})` : ''}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="row-wrap">
                        {apt.consultationMode.toLowerCase().includes('online') &&
                          ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(apt.status) && (
                            <Link
                              to={`/consultation-room/${encodeURIComponent(apt.id)}`}
                              className="btn btn--primary btn--sm"
                            >
                              <Video size={14} />
                              Start Online Consultation
                            </Link>
                          )}
                        {(apt.status === 'PENDING' || apt.status === 'RESCHEDULED') && (
                          <Button
                            variant="sage"
                            size="sm"
                            onClick={() => handleConfirmBooking(apt.id)}
                          >
                            <CheckCircle2 size={14} />
                            Confirm via Backend
                          </Button>
                        )}
                        {apt.canReschedule && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openRescheduleModal(apt)}
                          >
                            <RefreshCw size={14} />
                            Reschedule
                          </Button>
                        )}
                        {apt.canCancel && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelBooking(apt.id)}
                            style={{ color: 'var(--color-error-text)' }}
                          >
                            <XCircle size={14} />
                            Cancel Appointment
                          </Button>
                        )}
                      </div>

                      {/* Appointment History Timeline */}
                      {apt.history.length > 0 && (
                        <div
                          style={{
                            borderTop: '1px solid var(--color-border-subtle)',
                            paddingTop: 'var(--space-3)',
                          }}
                          className="stack-sm"
                        >
                          <span
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                              color: 'var(--color-ink-muted)',
                            }}
                          >
                            Appointment History
                          </span>
                          <ul className="media-card__list" style={{ marginTop: 0 }}>
                            {apt.history.map((h) => (
                              <li key={h.id}>
                                <Badge variant={getStatusBadgeVariant(h.status)}>
                                  {h.status}
                                </Badge>
                                <span>{h.note}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Reschedule Modal */}
      <Modal
        isOpen={Boolean(rescheduleTarget)}
        title={`Reschedule Appointment ${rescheduleTarget?.id || ''}`}
        onClose={() => setRescheduleTarget(null)}
      >
        <div className="stack-md">
          <p style={{ fontSize: '0.88rem' }}>
            Select a new configured open time slot. Your previous slot will be released
            atomically once confirmed.
          </p>

          {rescheduleLoading ? (
            <p style={{ fontSize: '0.88rem' }}>Loading available slots...</p>
          ) : rescheduleSlots.length === 0 ? (
            <p style={{ fontSize: '0.88rem' }}>
              No alternate open slots are currently available for this doctor.
            </p>
          ) : (
            <div className="stack-sm">
              {rescheduleSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={
                    rescheduleSlotId === slot.id
                      ? 'btn btn--primary btn--full'
                      : 'btn btn--secondary btn--full'
                  }
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => setRescheduleSlotId(slot.id)}
                >
                  <span>
                    {slot.date} &middot; {slot.time}
                  </span>
                  <Badge variant="neutral">{slot.mode}</Badge>
                </button>
              ))}
            </div>
          )}

          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Close
            </Button>
            <Button
              variant="primary"
              disabled={!rescheduleSlotId}
              onClick={handleConfirmReschedule}
            >
              Confirm Reschedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* In-App Notifications Modal */}
      <Modal
        isOpen={notificationsOpen}
        title="In-App Notifications"
        onClose={() => setNotificationsOpen(false)}
      >
        <div className="stack-sm">
          {notifications.length === 0 ? (
            <p style={{ fontSize: '0.9rem' }}>No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border-subtle)',
                  backgroundColor: 'var(--color-bg-canvas)',
                }}
                className="stack-sm"
              >
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: '0.88rem' }}>{n.title}</strong>
                  <Badge
                    variant={
                      n.type === 'success'
                        ? 'sage'
                        : n.type === 'warning'
                        ? 'coral'
                        : 'blue'
                    }
                  >
                    {n.type}
                  </Badge>
                </div>
                <p style={{ fontSize: '0.84rem' }}>{n.message}</p>
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  );
};
