import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Stethoscope,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  CalendarCheck,
  Clock,
  FileClock,
  Trash2,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import {
  createDoctorSlot,
  deleteDoctorSlot,
  DoctorPortalDashboardData,
  fetchDoctorPortalDashboard,
  updateDoctorAppointmentStatus,
  updateDoctorPortalProfile,
} from '../services/providerPortalClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';

type DoctorTab = 'profile' | 'slots' | 'appointments' | 'audit';

export const DoctorDashboardPage: React.FC = () => {
  const { user, loading: authLoading, logout } = useAuth();
  const [tab, setTab] = useState<DoctorTab>('profile');
  const [data, setData] = useState<DoctorPortalDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Profile fields
  const [name, setName] = useState('');
  const [qualification, setQualification] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [specialization, setSpecialization] = useState('general-physician');
  const [hospitalId, setHospitalId] = useState('');
  const [timings, setTimings] = useState('');
  const [bio, setBio] = useState('');
  const [onlineAvailable, setOnlineAvailable] = useState(true);

  // Slot fields
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('10:00 AM');
  const [slotMode, setSlotMode] = useState('In-Clinic');

  const loadDashboard = useCallback(async () => {
    try {
      const dash = await fetchDoctorPortalDashboard();
      setData(dash);
      setName(dash.doctor.name);
      setQualification(dash.doctor.qualification || '');
      setExperienceYears(
        dash.doctor.experienceYears !== null ? String(dash.doctor.experienceYears) : ''
      );
      setSpecialization(dash.doctor.specialization);
      setHospitalId(dash.doctor.hospitalId || '');
      setTimings(dash.doctor.timings || '');
      setBio(dash.doctor.bio || '');
      setOnlineAvailable(dash.doctor.onlineAvailable);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load doctor dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role === 'doctor') {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, [user, loadDashboard]);

  if (authLoading) {
    return (
      <section className="section">
        <div className="container">
          <p>Verifying doctor account access...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/auth?redirect=/doctor-dashboard" replace />;
  }

  // Strict RBAC guard
  if (user.role !== 'doctor') {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: '620px' }}>
          <div className="empty-state-box">
            <Badge variant="coral">
              <ShieldAlert size={13} />
              Access Denied (Role Restricted)
            </Badge>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>
              Doctor Account Access Required
            </h1>
            <p style={{ fontSize: '0.92rem' }}>
              Your account role is <strong>{user.role}</strong>. Only authenticated doctor
              accounts can access the doctor portal.
            </p>
            <div>
              <Link
                to={user.role === 'hospital_admin' ? '/hospital-dashboard' : '/dashboard'}
                className="btn btn--primary"
              >
                Go to Your Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice('');
    setError('');
    try {
      await updateDoctorPortalProfile({
        name,
        qualification,
        experienceYears,
        specialization,
        hospitalId,
        timings,
        bio,
        onlineAvailable,
      });
      setNotice('Professional profile updated securely (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    }
  };

  const handleAddSlot = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice('');
    setError('');
    if (!slotDate || !slotTime) {
      setError('Please select a future date and time.');
      return;
    }
    try {
      await createDoctorSlot({ date: slotDate, time: slotTime, mode: slotMode });
      setNotice('Appointment slot published (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add slot.');
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    setNotice('');
    setError('');
    try {
      await deleteDoctorSlot(slotId);
      setNotice('Unbooked slot removed (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove slot.');
    }
  };

  const handleUpdateStatus = async (
    aptId: string,
    status: 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'
  ) => {
    setNotice('');
    setError('');
    try {
      await updateDoctorAppointmentStatus(aptId, status);
      setNotice(`Appointment ${aptId} updated to ${status} (logged to audit trail).`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Badge variant="sage">
                <Stethoscope size={13} />
                Doctor Portal
              </Badge>
              {data?.doctor.verifiedProvider ? (
                <Badge variant="sage">
                  <ShieldCheck size={13} />
                  Verified Provider
                </Badge>
              ) : (
                <Badge variant="coral">Verification Pending (Cannot Self-Verify)</Badge>
              )}
            </div>
            <Button variant="secondary" size="sm" onClick={() => logout()}>
              <LogOut size={14} />
              Logout
            </Button>
          </div>

          <h1 className="page-hero__title" style={{ marginTop: 0 }}>
            {data?.doctor.name || 'Doctor Dashboard'}
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            Manage your professional credentials, hospital affiliation, consultation
            timings, online availability, appointment slots, authorized appointments, and
            audit logs.
          </p>

          <div className="row-wrap" style={{ marginTop: 'var(--space-3)' }}>
            <Button variant={tab === 'profile' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('profile')}>
              Professional Profile
            </Button>
            <Button variant={tab === 'slots' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('slots')}>
              <Clock size={14} />
              Appointment Slots ({data?.slots.length || 0})
            </Button>
            <Button variant={tab === 'appointments' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('appointments')}>
              <CalendarCheck size={14} />
              Appointments ({data?.appointments.length || 0})
            </Button>
            <Button variant={tab === 'audit' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('audit')}>
              <FileClock size={14} />
              Audit Logs ({data?.auditLogs.length || 0})
            </Button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {notice && (
            <div className="notice-banner notice-banner--sage" role="status">
              <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="demo-banner" role="alert">
              <span>{error}</span>
            </div>
          )}

          {loading || !data ? (
            <p>Loading doctor portal...</p>
          ) : (
            <>
              {tab === 'profile' && (
                <Card padded="lg">
                  <form onSubmit={handleSaveProfile} className="stack-md" noValidate>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                      Professional Profile &amp; Consultation Settings
                    </h2>
                    <div className="grid-2">
                      <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
                      <Input
                        label="Qualifications"
                        placeholder="e.g. MBBS, MD (Internal Medicine)"
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                      />
                    </div>
                    <div className="grid-3">
                      <Select
                        label="Specialization"
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        options={MEDICAL_SPECIALTIES.map((s) => ({ value: s.id, label: s.name }))}
                      />
                      <Input
                        label="Years of Experience"
                        type="number"
                        min={0}
                        max={70}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(e.target.value)}
                      />
                      <Select
                        label="Hospital Affiliation"
                        placeholderOption="Independent / Unaffiliated"
                        value={hospitalId}
                        onChange={(e) => setHospitalId(e.target.value)}
                        options={data.hospitals.map((h) => ({
                          value: h.id,
                          label: `${h.name} (${h.city})`,
                        }))}
                      />
                    </div>
                    <Input
                      label="Consultation Timings"
                      placeholder="e.g. Mon–Sat, 10:00 AM – 01:00 PM"
                      value={timings}
                      onChange={(e) => setTimings(e.target.value)}
                    />
                    <div className="field">
                      <label htmlFor="doc-bio" className="field__label">Clinical Bio</label>
                      <textarea
                        id="doc-bio"
                        className="field__textarea"
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                      />
                    </div>
                    <label className="facility-check">
                      <input
                        type="checkbox"
                        checked={onlineAvailable}
                        onChange={(e) => setOnlineAvailable(e.target.checked)}
                      />
                      <span>Enable Online Audio / Video Consultation Availability</span>
                    </label>
                    <div>
                      <Button type="submit" variant="primary">Save Professional Profile</Button>
                    </div>
                  </form>
                </Card>
              )}

              {tab === 'slots' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Add Appointment Slot
                    </h2>
                    <form onSubmit={handleAddSlot} className="stack-md">
                      <Input label="Date" type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} />
                      <Input label="Time" placeholder="e.g. 11:30 AM" value={slotTime} onChange={(e) => setSlotTime(e.target.value)} />
                      <Select
                        label="Mode"
                        value={slotMode}
                        onChange={(e) => setSlotMode(e.target.value)}
                        options={
                          onlineAvailable
                            ? [
                                { value: 'In-Clinic', label: 'In-Clinic' },
                                { value: 'Online Audio/Video', label: 'Online Audio/Video' },
                              ]
                            : [{ value: 'In-Clinic', label: 'In-Clinic' }]
                        }
                      />
                      <Button type="submit" variant="primary">Publish Open Slot</Button>
                    </form>
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Configured Slots ({data.slots.length})
                    </h2>
                    {data.slots.length === 0 ? (
                      <p style={{ fontSize: '0.9rem' }}>No slots configured yet.</p>
                    ) : (
                      <div className="stack-sm">
                        {data.slots.map((s) => (
                          <div
                            key={s.id}
                            className="row-wrap"
                            style={{
                              justifyContent: 'space-between',
                              padding: '0.6rem 0.85rem',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: '0.86rem',
                            }}
                          >
                            <span>
                              {s.date} · {s.time} ({s.mode})
                            </span>
                            {s.isBooked ? (
                              <Badge variant="blue">Booked</Badge>
                            ) : (
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteSlot(s.id)}>
                                <Trash2 size={13} />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {tab === 'appointments' && (
                <Card padded="lg" className="stack-md">
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    Authorized Appointments ({data.appointments.length})
                  </h2>
                  {data.appointments.length === 0 ? (
                    <p style={{ fontSize: '0.9rem' }}>No appointments assigned to you yet.</p>
                  ) : (
                    <div className="stack-sm">
                      {data.appointments.map((apt) => (
                        <div
                          key={apt.id}
                          style={{
                            padding: 'var(--space-4)',
                            border: '1px solid var(--color-border-subtle)',
                            borderRadius: 'var(--radius-md)',
                          }}
                          className="stack-sm"
                        >
                          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                            <div className="row-wrap">
                              <Badge variant="blue">{apt.id}</Badge>
                              <Badge variant="sage">{apt.status}</Badge>
                              <Badge variant="neutral">{apt.consultationMode}</Badge>
                            </div>
                            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                              {apt.preferredDate} · {apt.slotTime}
                            </span>
                          </div>
                          <p style={{ fontSize: '0.88rem' }}>
                            Patient: <strong>{apt.patientName}</strong> ({apt.patientPhone})
                          </p>
                          <div className="row-wrap">
                            {apt.status === 'PENDING' && (
                              <Button size="sm" variant="sage" onClick={() => handleUpdateStatus(apt.id, 'CONFIRMED')}>
                                Confirm
                              </Button>
                            )}
                            {apt.status === 'CONFIRMED' && (
                              <Button size="sm" variant="primary" onClick={() => handleUpdateStatus(apt.id, 'COMPLETED')}>
                                Mark Completed
                              </Button>
                            )}
                            {['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(apt.status) && (
                              <Button size="sm" variant="ghost" onClick={() => handleUpdateStatus(apt.id, 'CANCELLED')}>
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {tab === 'audit' && (
                <Card padded="lg" className="stack-md">
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    Audit Logs ({data.auditLogs.length})
                  </h2>
                  <div className="stack-sm">
                    {data.auditLogs.map((log) => (
                      <div
                        key={log.id}
                        style={{
                          padding: 'var(--space-3)',
                          border: '1px solid var(--color-border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.84rem',
                        }}
                        className="row-wrap"
                      >
                        <Badge variant="neutral">{log.action}</Badge>
                        <span>{log.details}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
};
