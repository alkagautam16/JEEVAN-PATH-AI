import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  Building2,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  CalendarCheck,
  Users,
  FileClock,
  Trash2,
  Plus,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_HOSPITAL_FACILITIES, ALL_HOSPITAL_TYPES } from '../data/demoHospitals';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { HospitalFacility } from '../types/hospital';
import {
  addHospitalDoctorAffiliation,
  createHospitalSlot,
  deleteHospitalSlot,
  fetchHospitalAdminDashboard,
  HospitalAdminDashboardData,
  removeHospitalDoctorAffiliation,
  updateHospitalAdminProfile,
} from '../services/providerPortalClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { ReviewSection } from '../components/reviews/ReviewSection';

type HospitalTab = 'profile' | 'departments' | 'affiliations' | 'appointments' | 'feedback' | 'audit';

export const HospitalDashboardPage: React.FC = () => {
  const { user, loading: authLoading, logout } = useAuth();
  const [tab, setTab] = useState<HospitalTab>('profile');
  const [data, setData] = useState<HospitalAdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Hospital Profile Form
  const [name, setName] = useState('');
  const [hospitalType, setHospitalType] = useState('Multi-Specialty Hospital');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [actualAddress, setActualAddress] = useState('');
  const [description, setDescription] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [facilities, setFacilities] = useState<string[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [newDepartment, setNewDepartment] = useState('');
  const [specialties, setSpecialties] = useState<string[]>([]);

  // Affiliation & Slot Form
  const [selectedDoctorToAffiliate, setSelectedDoctorToAffiliate] = useState('');
  const [slotDoctorId, setSlotDoctorId] = useState('');
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('10:00 AM');
  const [slotMode, setSlotMode] = useState('In-Clinic');

  const loadDashboard = useCallback(async () => {
    try {
      const dash = await fetchHospitalAdminDashboard();
      setData(dash);
      const h = dash.hospital;
      setName(h.name);
      setHospitalType(h.hospitalType);
      setCity(h.city);
      setArea(h.area);
      setPinCode(h.pinCode);
      setActualAddress(h.actualAddress || '');
      setDescription(h.description || '');
      setContactPhone(h.contactPhone || '');
      setContactEmail(h.contactEmail || '');
      setWebsiteUrl(h.websiteUrl || '');
      setFacilities(h.facilities || []);
      setDepartments(h.departments || []);
      setSpecialties(h.specialties || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load hospital portal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role === 'hospital_admin') {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, [user, loadDashboard]);

  if (authLoading) {
    return (
      <section className="section">
        <div className="container">
          <p>Verifying hospital administrator access...</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return <Navigate to="/auth?redirect=/hospital-dashboard" replace />;
  }

  // Strict RBAC guard: Patients and Doctors cannot access Hospital Admin functions
  if (user.role !== 'hospital_admin') {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: '620px' }}>
          <div className="empty-state-box">
            <Badge variant="coral">
              <ShieldAlert size={13} />
              Access Denied (Role Restricted)
            </Badge>
            <h1 style={{ fontSize: '1.4rem', fontWeight: 700 }}>
              Hospital Administrator Access Required
            </h1>
            <p style={{ fontSize: '0.92rem' }}>
              Your account role is <strong>{user.role}</strong>. Patients and doctors cannot
              access hospital administration tools.
            </p>
            <div>
              <Link
                to={user.role === 'doctor' ? '/doctor-dashboard' : '/dashboard'}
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
      await updateHospitalAdminProfile({
        name,
        hospitalType,
        city,
        area,
        pinCode,
        actualAddress,
        description,
        contactPhone,
        contactEmail,
        websiteUrl,
        departments,
        specialties,
        facilities,
      });
      setNotice('Hospital profile, facilities, and departments updated (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const toggleFacility = (fac: HospitalFacility) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
    );
  };

  const toggleSpecialty = (specId: string) => {
    setSpecialties((prev) =>
      prev.includes(specId) ? prev.filter((s) => s !== specId) : [...prev, specId]
    );
  };

  const handleAddDepartment = () => {
    const trimmed = newDepartment.trim();
    if (!trimmed || departments.includes(trimmed)) return;
    setDepartments((prev) => [...prev, trimmed]);
    setNewDepartment('');
  };

  const handleAffiliateDoctor = async () => {
    if (!selectedDoctorToAffiliate) return;
    setNotice('');
    setError('');
    try {
      await addHospitalDoctorAffiliation(selectedDoctorToAffiliate);
      setSelectedDoctorToAffiliate('');
      setNotice('Doctor affiliated with your hospital (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to affiliate doctor.');
    }
  };

  const handleRemoveAffiliation = async (doctorId: string) => {
    setNotice('');
    setError('');
    try {
      await removeHospitalDoctorAffiliation(doctorId);
      setNotice('Doctor affiliation removed (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove affiliation.');
    }
  };

  const handleAddSlot = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice('');
    setError('');
    if (!slotDoctorId || !slotDate || !slotTime) {
      setError('Select an affiliated doctor, date, and time.');
      return;
    }
    try {
      await createHospitalSlot({
        doctorId: slotDoctorId,
        date: slotDate,
        time: slotTime,
        mode: slotMode,
      });
      setNotice('Appointment availability slot configured (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create slot.');
    }
  };

  const handleDeleteSlot = async (slotId: string) => {
    setNotice('');
    setError('');
    try {
      await deleteHospitalSlot(slotId);
      setNotice('Unbooked slot removed (logged to audit trail).');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove slot.');
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <Badge variant="blue">
                <Building2 size={13} />
                Hospital Administrator Portal
              </Badge>
              {data?.hospital.verifiedInfo ? (
                <Badge variant="sage">
                  <ShieldCheck size={13} />
                  Verified Hospital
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
            {data?.hospital.name || 'Hospital Dashboard'}
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            Manage your hospital profile, facilities, departments, doctor affiliations,
            configured appointment availability, genuine patient feedback, and audit logs.
          </p>

          <div className="row-wrap" style={{ marginTop: 'var(--space-3)' }}>
            <Button variant={tab === 'profile' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('profile')}>
              Profile &amp; Facilities
            </Button>
            <Button variant={tab === 'departments' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('departments')}>
              Departments &amp; Specialties
            </Button>
            <Button variant={tab === 'affiliations' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('affiliations')}>
              <Users size={14} />
              Doctors ({data?.affiliatedDoctors.length || 0})
            </Button>
            <Button variant={tab === 'appointments' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('appointments')}>
              <CalendarCheck size={14} />
              Appointments &amp; Slots
            </Button>
            <Button variant={tab === 'feedback' ? 'primary' : 'secondary'} size="sm" onClick={() => setTab('feedback')}>
              Patient Feedback ({data?.reviews.length || 0})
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
            <p>Loading hospital portal...</p>
          ) : (
            <>
              {tab === 'profile' && (
                <Card padded="lg">
                  <form onSubmit={handleSaveProfile} className="stack-md" noValidate>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                      Hospital Profile &amp; Facilities
                    </h2>
                    <div className="grid-2">
                      <Input label="Hospital Name" value={name} onChange={(e) => setName(e.target.value)} />
                      <Select
                        label="Hospital Type"
                        value={hospitalType}
                        onChange={(e) => setHospitalType(e.target.value)}
                        options={ALL_HOSPITAL_TYPES.map((t) => ({ value: t, label: t }))}
                      />
                    </div>
                    <div className="grid-3">
                      <Input label="City" value={city} onChange={(e) => setCity(e.target.value)} />
                      <Input label="Area / Locality" value={area} onChange={(e) => setArea(e.target.value)} />
                      <Input label="PIN Code" value={pinCode} onChange={(e) => setPinCode(e.target.value)} />
                    </div>
                    <Input label="Full Street Address" value={actualAddress} onChange={(e) => setActualAddress(e.target.value)} />
                    <div className="grid-3">
                      <Input label="Contact Phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
                      <Input label="Contact Email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                      <Input label="Official Website" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="hosp-desc" className="field__label">Hospital Description</label>
                      <textarea
                        id="hosp-desc"
                        className="field__textarea"
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>
                    <div>
                      <div className="filter-group__title">Available Facilities</div>
                      <div className="grid-4">
                        {ALL_HOSPITAL_FACILITIES.map((fac) => (
                          <label key={fac} className="facility-check">
                            <input
                              type="checkbox"
                              checked={facilities.includes(fac)}
                              onChange={() => toggleFacility(fac)}
                            />
                            <span>{fac}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Button type="submit" variant="primary">Save Hospital Profile</Button>
                    </div>
                  </form>
                </Card>
              )}

              {tab === 'departments' && (
                <Card padded="lg" className="stack-md">
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Manage Departments &amp; Specialties
                  </h2>
                  <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
                    <div style={{ flex: 1, minWidth: '220px' }}>
                      <Input
                        label="Add Clinical Department"
                        placeholder="e.g. Cardiac Sciences, Critical Care"
                        value={newDepartment}
                        onChange={(e) => setNewDepartment(e.target.value)}
                      />
                    </div>
                    <Button type="button" variant="secondary" onClick={handleAddDepartment}>
                      <Plus size={15} />
                      Add Department
                    </Button>
                  </div>
                  <div className="row-wrap">
                    {departments.map((d) => (
                      <Badge key={d} variant="blue">
                        {d}
                        <button
                          type="button"
                          onClick={() => setDepartments((prev) => prev.filter((item) => item !== d))}
                          style={{ background: 'none', border: 0, cursor: 'pointer', color: 'inherit', marginLeft: '4px' }}
                          aria-label={`Remove ${d}`}
                        >
                          &times;
                        </button>
                      </Badge>
                    ))}
                  </div>
                  <div>
                    <div className="filter-group__title">Medical Specialties Offered</div>
                    <div className="row-wrap" style={{ gap: '0.45rem' }}>
                      {MEDICAL_SPECIALTIES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={specialties.includes(s.id) ? 'btn btn--primary btn--sm' : 'btn btn--secondary btn--sm'}
                          onClick={() => toggleSpecialty(s.id)}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Button variant="primary" onClick={handleSaveProfile}>
                      Save Departments &amp; Specialties
                    </Button>
                  </div>
                </Card>
              )}

              {tab === 'affiliations' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Affiliated Doctors ({data.affiliatedDoctors.length})
                    </h2>
                    {data.affiliatedDoctors.length === 0 ? (
                      <p style={{ fontSize: '0.9rem' }}>No doctors affiliated yet.</p>
                    ) : (
                      <div className="stack-sm">
                        {data.affiliatedDoctors.map((doc) => (
                          <div
                            key={doc.id}
                            className="row-wrap"
                            style={{
                              justifyContent: 'space-between',
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                          >
                            <div>
                              <strong>{doc.name}</strong>
                              <div style={{ fontSize: '0.8rem', color: 'var(--color-ink-muted)' }}>
                                {doc.specialization}
                              </div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => handleRemoveAffiliation(doc.id)}>
                              <Trash2 size={14} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Add Doctor Affiliation</h2>
                    <Select
                      label="Registered Doctors"
                      placeholderOption="Select a registered doctor"
                      value={selectedDoctorToAffiliate}
                      onChange={(e) => setSelectedDoctorToAffiliate(e.target.value)}
                      options={data.unaffiliatedDoctors.map((d) => ({
                        value: d.id,
                        label: `${d.name} (${d.specialization})`,
                      }))}
                    />
                    <Button
                      variant="primary"
                      disabled={!selectedDoctorToAffiliate}
                      onClick={handleAffiliateDoctor}
                    >
                      Affiliate Doctor
                    </Button>
                  </Card>
                </div>
              )}

              {tab === 'appointments' && (
                <div className="grid-2">
                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Configure Appointment Availability
                    </h2>
                    <form onSubmit={handleAddSlot} className="stack-md">
                      <Select
                        label="Affiliated Doctor"
                        placeholderOption="Choose doctor"
                        value={slotDoctorId}
                        onChange={(e) => setSlotDoctorId(e.target.value)}
                        options={data.affiliatedDoctors.map((d) => ({ value: d.id, label: d.name }))}
                      />
                      <div className="grid-2">
                        <Input label="Date" type="date" value={slotDate} onChange={(e) => setSlotDate(e.target.value)} />
                        <Input label="Time" placeholder="e.g. 10:30 AM" value={slotTime} onChange={(e) => setSlotTime(e.target.value)} />
                      </div>
                      <Select
                        label="Consultation Mode"
                        value={slotMode}
                        onChange={(e) => setSlotMode(e.target.value)}
                        options={[
                          { value: 'In-Clinic', label: 'In-Clinic' },
                          { value: 'Online Audio/Video', label: 'Online Audio/Video' },
                        ]}
                      />
                      <Button type="submit" variant="primary">Add Open Slot</Button>
                    </form>

                    <div className="stack-sm">
                      {data.slots.map((s) => (
                        <div
                          key={s.id}
                          className="row-wrap"
                          style={{
                            justifyContent: 'space-between',
                            padding: '0.6rem 0.8rem',
                            border: '1px solid var(--color-border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            fontSize: '0.84rem',
                          }}
                        >
                          <span>
                            <strong>{s.doctorName}</strong> · {s.date} {s.time} ({s.mode})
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
                  </Card>

                  <Card padded="lg" className="stack-md">
                    <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                      Hospital Appointments ({data.appointments.length})
                    </h2>
                    {data.appointments.length === 0 ? (
                      <p style={{ fontSize: '0.9rem' }}>No appointments booked at this hospital yet.</p>
                    ) : (
                      <div className="stack-sm">
                        {data.appointments.map((a) => (
                          <div
                            key={a.id}
                            style={{
                              padding: 'var(--space-3)',
                              border: '1px solid var(--color-border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                            }}
                            className="stack-sm"
                          >
                            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                              <Badge variant="blue">{a.id}</Badge>
                              <Badge variant="sage">{a.status}</Badge>
                            </div>
                            <span style={{ fontSize: '0.86rem' }}>
                              {a.patientName} with {a.doctorName || 'Doctor'} · {a.preferredDate} {a.slotTime}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {tab === 'feedback' && (
                <ReviewSection
                  title="Genuine Patient Feedback"
                  subject="hospital"
                  averageRating={data.hospital.genuineRating}
                  reviewCount={data.hospital.genuineRatingCount}
                  reviews={data.reviews}
                />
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
