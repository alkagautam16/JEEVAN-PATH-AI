import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  UserRound,
  CalendarCheck,
  History,
  Bookmark,
  Video,
  Star,
  Bell,
  CheckCircle2,
  XCircle,
  LogOut,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PatientDashboardData } from '../types/auth';
import { AppointmentStatus } from '../types/hospital';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import {
  createOnlineConsultationForPatient,
  fetchPatientDashboard,
  markAppointmentCompletedInDb,
  removeSavedDoctorForPatient,
  removeSavedHospitalForPatient,
  submitVerifiedReviewForPatient,
  updatePatientProfile,
} from '../services/authClient';
import {
  cancelAppointmentInDb,
  confirmAppointmentInDb,
  markNotificationReadInDb,
} from '../services/apiClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { SkeletonGrid } from '../components/ui/Skeleton';

type DashboardTab =
  | 'overview'
  | 'profile'
  | 'saved'
  | 'consultations'
  | 'reviews'
  | 'notifications';

function statusBadgeVariant(
  status: AppointmentStatus
): 'blue' | 'sage' | 'coral' | 'neutral' {
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'sage';
  if (status === 'CANCELLED') return 'coral';
  if (status === 'RESCHEDULED') return 'blue';
  return 'neutral';
}

export const PatientDashboardPage: React.FC = () => {
  const { user, loading: authLoading, logout, refreshUser } = useAuth();
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [data, setData] = useState<PatientDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Profile Form
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Online Consultation Quick Form
  const [consultSpecialty, setConsultSpecialty] = useState('');
  const [consultType, setConsultType] = useState('video');
  const [consultReason, setConsultReason] = useState('');

  // Genuine Review Form (no default 5.0 rating!)
  const [reviewAptId, setReviewAptId] = useState('');
  const [hospitalRating, setHospitalRating] = useState('');
  const [doctorRating, setDoctorRating] = useState('');
  const [reviewComment, setReviewComment] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const dash = await fetchPatientDashboard();
      setData(dash);
      setFullName(dash.profile.fullName);
      setPhone(dash.profile.phone);
      setCity(dash.profile.city);
      setBloodGroup(dash.profile.bloodGroup);
      setEmergencyContact(dash.profile.emergencyContact);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load patient dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadDashboard();
    }
  }, [user, loadDashboard]);

  if (authLoading) {
    return (
      <section className="section">
        <div className="container">
          <p>Verifying secure session...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/auth?redirect=/dashboard" replace />;
  }

  const unreadNotifications = (data?.notifications || []).filter((n) => !n.isRead).length;

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    setSavingProfile(true);
    try {
      await updatePatientProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        bloodGroup: bloodGroup.trim(),
        emergencyContact: emergencyContact.trim(),
      });
      await refreshUser();
      await loadDashboard();
      setFeedbackMsg('Profile information saved securely.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateConsultation = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    if (!consultSpecialty || !consultReason.trim()) {
      setErrorMsg('Select a specialty and enter your consultation reason.');
      return;
    }
    try {
      await createOnlineConsultationForPatient({
        specialty: consultSpecialty,
        callType: consultType,
        reason: consultReason.trim(),
      });
      setConsultSpecialty('');
      setConsultReason('');
      setFeedbackMsg('Online consultation request saved to your dashboard.');
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to request consultation.');
    }
  };

  const handleSubmitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    if (!reviewAptId || !hospitalRating || !doctorRating || reviewComment.trim().length < 10) {
      setErrorMsg(
        'Select a completed appointment, choose both Hospital and Doctor ratings (1–5), and write at least 10 characters of original feedback.'
      );
      return;
    }
    try {
      await submitVerifiedReviewForPatient({
        appointmentId: reviewAptId,
        hospitalRating: Number(hospitalRating),
        doctorRating: Number(doctorRating),
        comment: reviewComment.trim(),
      });
      setReviewAptId('');
      setHospitalRating('');
      setDoctorRating('');
      setReviewComment('');
      setFeedbackMsg('Verified review submitted successfully.');
      await loadDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit review.');
    }
  };

  const handleConfirmApt = async (id: string) => {
    setErrorMsg('');
    await confirmAppointmentInDb(id);
    setFeedbackMsg(`Appointment ${id} confirmed.`);
    await loadDashboard();
  };

  const handleCompleteApt = async (id: string) => {
    setErrorMsg('');
    await markAppointmentCompletedInDb(id);
    setFeedbackMsg(`Appointment ${id} marked COMPLETED — eligible for genuine review.`);
    await loadDashboard();
  };

  const handleCancelApt = async (id: string) => {
    setErrorMsg('');
    await cancelAppointmentInDb(id, 'Cancelled from Patient Dashboard');
    setFeedbackMsg(`Appointment ${id} cancelled.`);
    await loadDashboard();
  };

  const handleRemoveHospital = async (hospitalId: string) => {
    await removeSavedHospitalForPatient(hospitalId);
    await loadDashboard();
  };

  const handleRemoveDoctor = async (doctorId: string) => {
    await removeSavedDoctorForPatient(doctorId);
    await loadDashboard();
  };

  const handleMarkNotificationRead = async (id: string) => {
    await markNotificationReadInDb(id);
    await loadDashboard();
  };

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <Badge variant="sage">
              <ShieldCheck size={13} />
              Private Patient Portal
            </Badge>
            <Button variant="secondary" size="sm" onClick={() => logout()}>
              <LogOut size={14} />
              Logout
            </Button>
          </div>

          <h1 className="page-hero__title" style={{ marginTop: 0 }}>
            Welcome, {data?.profile.fullName || user.fullName}
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            Manage your profile, upcoming and past appointments, saved hospitals and
            doctors, online consultations, verified reviews, and notifications. You can
            only access your own records.
          </p>

          <div className="row-wrap" style={{ marginTop: 'var(--space-3)' }}>
            <Button
              variant={tab === 'overview' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('overview')}
            >
              <CalendarCheck size={14} />
              Appointments &amp; Status
            </Button>
            <Button
              variant={tab === 'profile' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('profile')}
            >
              <UserRound size={14} />
              Profile
            </Button>
            <Button
              variant={tab === 'saved' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('saved')}
            >
              <Bookmark size={14} />
              Saved ({(data?.savedHospitals.length || 0) + (data?.savedDoctors.length || 0)})
            </Button>
            <Button
              variant={tab === 'consultations' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('consultations')}
            >
              <Video size={14} />
              Online Consultations ({data?.onlineConsultations.length || 0})
            </Button>
            <Button
              variant={tab === 'reviews' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('reviews')}
            >
              <Star size={14} />
              Verified Reviews
            </Button>
            <Button
              variant={tab === 'notifications' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTab('notifications')}
            >
              <Bell size={14} />
              Notifications {unreadNotifications > 0 ? `(${unreadNotifications})` : ''}
            </Button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {feedbackMsg && (
            <div className="notice-banner notice-banner--sage" role="status">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="demo-banner" role="alert">
              <span>{errorMsg}</span>
            </div>
          )}

          {loading || !data ? (
            <SkeletonGrid count={3} columns={3} />
          ) : (
            <>
              {/* 4. Appointment Status Summary */}
              {tab === 'overview' && (
                <div className="stack-md">
                  <div className="grid-4">
                    <Card padded="md" className="stack-sm">
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                        PENDING
                      </span>
                      <strong style={{ fontSize: '1.75rem' }}>{data.statusCounts.PENDING}</strong>
                    </Card>
                    <Card padded="md" className="stack-sm">
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-accent-sage-dark)' }}>
                        CONFIRMED
                      </span>
                      <strong style={{ fontSize: '1.75rem' }}>{data.statusCounts.CONFIRMED}</strong>
                    </Card>
                    <Card padded="md" className="stack-sm">
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-brand-primary)' }}>
                        RESCHEDULED / COMPLETED
                      </span>
                      <strong style={{ fontSize: '1.75rem' }}>
                        {data.statusCounts.RESCHEDULED + data.statusCounts.COMPLETED}
                      </strong>
                    </Card>
                    <Card padded="md" className="stack-sm">
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-accent-coral-dark)' }}>
                        CANCELLED
                      </span>
                      <strong style={{ fontSize: '1.75rem' }}>{data.statusCounts.CANCELLED}</strong>
                    </Card>
                  </div>

                  {/* 2. Upcoming Appointments */}
                  <Card padded="lg" className="stack-md">
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                        Upcoming Appointments ({data.upcomingAppointments.length})
                      </h2>
                      <Link to="/appointments" className="btn btn--primary btn--sm">
                        Book New Appointment
                      </Link>
                    </div>

                    {data.upcomingAppointments.length === 0 ? (
                      <p style={{ fontSize: '0.92rem' }}>
                        You have no upcoming appointments scheduled yet.
                      </p>
                    ) : (
                      <div className="stack-sm">
                        {data.upcomingAppointments.map((apt) => (
                          <div
                            key={apt.id}
                            style={{
                              padding: 'var(--space-4)',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--color-border-subtle)',
                              backgroundColor: 'var(--color-bg-canvas)',
                            }}
                            className="stack-sm"
                          >
                            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                              <div className="row-wrap">
                                <Badge variant="blue">{apt.id}</Badge>
                                <Badge variant={statusBadgeVariant(apt.status)}>
                                  {apt.status}
                                </Badge>
                                <Badge variant="neutral">{apt.consultationMode}</Badge>
                              </div>
                              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                {apt.preferredDate}
                                {apt.slotTime ? ` · ${apt.slotTime}` : ''}
                              </span>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>
                              <strong>{apt.doctorName || 'Doctor'}</strong> at{' '}
                              {apt.hospitalName || 'Hospital'}
                            </p>
                            <div className="row-wrap">
                              {apt.consultationMode.toLowerCase().includes('online') && (
                                <Link
                                  to={`/consultation-room/${encodeURIComponent(apt.id)}`}
                                  className="btn btn--primary btn--sm"
                                >
                                  <Video size={13} />
                                  Start Online Consultation
                                </Link>
                              )}
                              {(apt.status === 'PENDING' || apt.status === 'RESCHEDULED') && (
                                <Button
                                  variant="sage"
                                  size="sm"
                                  onClick={() => handleConfirmApt(apt.id)}
                                >
                                  <CheckCircle2 size={13} />
                                  Confirm
                                </Button>
                              )}
                              {apt.status === 'CONFIRMED' && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleCompleteApt(apt.id)}
                                >
                                  Mark Completed
                                </Button>
                              )}
                              {apt.canCancel && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleCancelApt(apt.id)}
                                  style={{ color: 'var(--color-error-text)' }}
                                >
                                  <XCircle size={13} />
                                  Cancel
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  {/* 3. Past Appointments */}
                  <Card padded="lg" className="stack-md">
                    <div className="row-wrap">
                      <History size={18} color="#244B68" />
                      <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                        Past Appointments ({data.pastAppointments.length})
                      </h2>
                    </div>

                    {data.pastAppointments.length === 0 ? (
                      <p style={{ fontSize: '0.92rem' }}>No past appointments recorded yet.</p>
                    ) : (
                      <div className="stack-sm">
                        {data.pastAppointments.map((apt) => (
                          <div
                            key={apt.id}
                            style={{
                              padding: 'var(--space-4)',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--color-border-subtle)',
                            }}
                            className="row-wrap"
                          >
                            <Badge variant="blue">{apt.id}</Badge>
                            <Badge variant={statusBadgeVariant(apt.status)}>
                              {apt.status}
                            </Badge>
                            <span style={{ fontSize: '0.88rem' }}>
                              {apt.doctorName || 'Doctor'} &middot; {apt.preferredDate}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* 1. Profile Information */}
              {tab === 'profile' && (
                <Card padded="lg" style={{ maxWidth: '640px' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: 'var(--space-4)' }}>
                    Profile Information
                  </h2>
                  <form onSubmit={handleSaveProfile} className="stack-md" noValidate>
                    <Input
                      label="Full Name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <Input label="Email Address" value={data.profile.email} disabled />
                    <div className="grid-2">
                      <Input
                        label="Phone Number"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                      <Input
                        label="City"
                        placeholder="e.g. Bengaluru"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                      />
                    </div>
                    <div className="grid-2">
                      <Input
                        label="Blood Group (Optional)"
                        placeholder="e.g. O+"
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                      />
                      <Input
                        label="Emergency Contact (Optional)"
                        placeholder="Name & phone"
                        value={emergencyContact}
                        onChange={(e) => setEmergencyContact(e.target.value)}
                      />
                    </div>
                    <Button type="submit" variant="primary" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                    </Button>
                  </form>
                </Card>
              )}

              {/* 5 & 6. Saved Hospitals & Saved Doctors */}
              {tab === 'saved' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Saved Hospitals ({data.savedHospitals.length})
                    </h2>
                    {data.savedHospitals.length === 0 ? (
                      <div className="stack-sm">
                        <p style={{ fontSize: '0.9rem' }}>No saved hospitals yet.</p>
                        <div>
                          <Link to="/hospitals" className="btn btn--secondary btn--sm">
                            Browse Hospitals
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <div className="stack-sm">
                        {data.savedHospitals.map((h) => (
                          <div
                            key={h.id}
                            className="row-wrap"
                            style={{
                              justifyContent: 'space-between',
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            <div>
                              <Link
                                to={`/hospitals/${encodeURIComponent(h.id)}`}
                                style={{ fontWeight: 600, color: 'var(--color-brand-primary)' }}
                              >
                                {h.name}
                              </Link>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                                {h.city}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveHospital(h.id)}
                              aria-label={`Remove ${h.name}`}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Saved Doctors ({data.savedDoctors.length})
                    </h2>
                    {data.savedDoctors.length === 0 ? (
                      <div className="stack-sm">
                        <p style={{ fontSize: '0.9rem' }}>No saved doctors yet.</p>
                        <div>
                          <Link to="/doctors" className="btn btn--secondary btn--sm">
                            Browse Doctors
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <div className="stack-sm">
                        {data.savedDoctors.map((d) => (
                          <div
                            key={d.id}
                            className="row-wrap"
                            style={{
                              justifyContent: 'space-between',
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            <div>
                              <Link
                                to={`/doctors/${encodeURIComponent(d.id)}`}
                                style={{ fontWeight: 600, color: 'var(--color-brand-primary)' }}
                              >
                                {d.name}
                              </Link>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                                {d.specialization}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRemoveDoctor(d.id)}
                              aria-label={`Remove ${d.name}`}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* 7. Online Consultations */}
              {tab === 'consultations' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Request Online Consultation
                    </h2>
                    <form onSubmit={handleCreateConsultation} className="stack-md" noValidate>
                      <Select
                        label="Specialty"
                        placeholderOption="Choose specialty"
                        value={consultSpecialty}
                        onChange={(e) => setConsultSpecialty(e.target.value)}
                        options={MEDICAL_SPECIALTIES.map((s) => ({
                          value: s.id,
                          label: s.name,
                        }))}
                      />
                      <Select
                        label="Call Format"
                        value={consultType}
                        onChange={(e) => setConsultType(e.target.value)}
                        options={[
                          { value: 'video', label: 'HD Video Call' },
                          { value: 'audio', label: 'Audio Only' },
                        ]}
                      />
                      <div className="field">
                        <label htmlFor="dash-consult-reason" className="field__label">
                          Reason for Consultation
                        </label>
                        <textarea
                          id="dash-consult-reason"
                          className="field__textarea"
                          rows={3}
                          placeholder="Symptoms, follow-up question, or report review..."
                          value={consultReason}
                          onChange={(e) => setConsultReason(e.target.value)}
                        />
                      </div>
                      <Button type="submit" variant="primary">
                        Submit Online Consultation Request
                      </Button>
                    </form>
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Your Online Consultations ({data.onlineConsultations.length})
                    </h2>
                    {data.onlineConsultations.length === 0 ? (
                      <p style={{ fontSize: '0.9rem' }}>
                        No online consultation requests yet.
                      </p>
                    ) : (
                      <div className="stack-sm">
                        {data.onlineConsultations.map((c) => (
                          <div
                            key={c.id}
                            style={{
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            className="stack-sm"
                          >
                            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                              <Badge variant="blue">{c.callType.toUpperCase()}</Badge>
                              <Badge variant="neutral">{c.status}</Badge>
                            </div>
                            <strong style={{ fontSize: '0.92rem' }}>{c.specialty}</strong>
                            <p style={{ fontSize: '0.85rem' }}>{c.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* 8. Genuine Review Submission */}
              {tab === 'reviews' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Submit Genuine Patient Review
                    </h2>
                    {data.reviewableAppointments.length === 0 ? (
                      <div className="empty-state-box" style={{ padding: 'var(--space-5)' }}>
                        <p style={{ fontSize: '0.9rem' }}>
                          Reviews are strictly tied to your own <strong>COMPLETED</strong>{' '}
                          appointments. Once you complete an appointment, it will appear
                          here for genuine feedback.
                        </p>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitReview} className="stack-md" noValidate>
                        <Select
                          label="Completed Appointment (Linked Appointment ID)"
                          placeholderOption="Choose a completed visit"
                          value={reviewAptId}
                          onChange={(e) => setReviewAptId(e.target.value)}
                          options={data.reviewableAppointments.map((a) => ({
                            value: a.id,
                            label: `${a.id} — ${a.doctorName || 'Doctor'} (${a.preferredDate})`,
                          }))}
                        />
                        <div className="grid-2">
                          <Select
                            label="Hospital Rating (1–5)"
                            placeholderOption="Select hospital rating"
                            value={hospitalRating}
                            onChange={(e) => setHospitalRating(e.target.value)}
                            options={[
                              { value: '5', label: '5 — Excellent' },
                              { value: '4', label: '4 — Good' },
                              { value: '3', label: '3 — Average' },
                              { value: '2', label: '2 — Below expectations' },
                              { value: '1', label: '1 — Poor' },
                            ]}
                          />
                          <Select
                            label="Doctor Rating (1–5)"
                            placeholderOption="Select doctor rating"
                            value={doctorRating}
                            onChange={(e) => setDoctorRating(e.target.value)}
                            options={[
                              { value: '5', label: '5 — Excellent' },
                              { value: '4', label: '4 — Good' },
                              { value: '3', label: '3 — Average' },
                              { value: '2', label: '2 — Below expectations' },
                              { value: '1', label: '1 — Poor' },
                            ]}
                          />
                        </div>
                        <div className="field">
                          <label htmlFor="verified-review-comment" className="field__label">
                            Your Original Written Feedback
                          </label>
                          <textarea
                            id="verified-review-comment"
                            className="field__textarea"
                            rows={3}
                            placeholder="Share clear, honest feedback in your own words (min 10 characters)..."
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                          />
                        </div>
                        <span style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                          Submission Date: {new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                        </span>
                        <Button type="submit" variant="primary">
                          Publish Verified Review
                        </Button>
                      </form>
                    )}
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Your Submitted Reviews ({data.submittedReviews.length})
                    </h2>
                    {data.submittedReviews.length === 0 ? (
                      <p style={{ fontSize: '0.9rem' }}>No patient reviews yet.</p>
                    ) : (
                      <div className="stack-sm">
                        {data.submittedReviews.map((r) => (
                          <div
                            key={r.id}
                            style={{
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            className="stack-sm"
                          >
                            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                              <div className="row-wrap" style={{ gap: '0.4rem' }}>
                                <Badge variant="sage">Verified Patient</Badge>
                                <Badge variant="blue">
                                  Hospital: {r.hospitalRating ?? r.rating}/5
                                </Badge>
                                <Badge variant="neutral">
                                  Doctor: {r.doctorRating ?? r.rating}/5
                                </Badge>
                              </div>
                              <span style={{ fontSize: '0.78rem', color: 'var(--color-ink-muted)' }}>
                                {r.appointmentId}
                              </span>
                            </div>
                            <p style={{ fontSize: '0.88rem' }}>{r.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* 9. Notifications */}
              {tab === 'notifications' && (
                <Card padded="lg" className="stack-md">
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    Notifications ({data.notifications.length})
                  </h2>
                  {data.notifications.length === 0 ? (
                    <p style={{ fontSize: '0.9rem' }}>No notifications yet.</p>
                  ) : (
                    <div className="stack-sm">
                      {data.notifications.map((n) => (
                        <div
                          key={n.id}
                          style={{
                            padding: 'var(--space-4)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--color-border-subtle)',
                            backgroundColor: n.isRead
                              ? 'var(--color-bg-surface)'
                              : 'var(--color-brand-primary-soft)',
                          }}
                          className="row-wrap"
                        >
                          <div style={{ flex: 1 }}>
                            <strong style={{ fontSize: '0.92rem' }}>{n.title}</strong>
                            <p style={{ fontSize: '0.85rem', marginTop: '2px' }}>{n.message}</p>
                          </div>
                          {!n.isRead && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleMarkNotificationRead(n.id)}
                            >
                              Mark read
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
};
