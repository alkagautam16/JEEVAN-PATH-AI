import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  GraduationCap,
  BriefcaseMedical,
  Building2,
  Clock,
  Video,
  CalendarCheck,
  UserRound,
} from 'lucide-react';
import { DoctorDetailResponse } from '../types/hospital';
import { fetchDoctorDetailFromDb } from '../services/apiClient';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ReviewSection } from '../components/reviews/ReviewSection';

export const DoctorProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<DoctorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await fetchDoctorDetailFromDb(id);
        if (active) setDetail(data);
      } catch {
        if (active) setDetail(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <p>Loading doctor profile from database...</p>
        </div>
      </section>
    );
  }

  if (!detail) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: '680px' }}>
          <div className="empty-state-box">
            <Badge variant="neutral">Doctor Profile</Badge>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>
              Information not available
            </h1>
            <p style={{ fontSize: '0.94rem' }}>
              No doctor profile matching this ID was found in the database. JEEVAN PATH AI
              only displays genuine registered provider records.
            </p>
            <div>
              <Link to="/doctors">
                <Button variant="primary">
                  <ArrowLeft size={15} />
                  Back to Doctor Directory
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const { doctor, hospital, reviews } = detail;
  const specialtyName =
    MEDICAL_SPECIALTIES.find((s) => s.id === doctor.specialization)?.name ||
    doctor.specialization;

  const bookingParams = new URLSearchParams();
  bookingParams.set('doctorId', doctor.id);
  if (doctor.hospitalId) bookingParams.set('hospitalId', doctor.hospitalId);
  if (doctor.specialization) bookingParams.set('specialty', doctor.specialization);

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div>
            <Link
              to="/doctors"
              className="btn btn--ghost btn--sm"
              style={{ paddingLeft: 0 }}
            >
              <ArrowLeft size={15} />
              Back to Doctor Directory
            </Link>
          </div>

          <div className="row-wrap" style={{ alignItems: 'center', gap: 'var(--space-5)' }}>
            {doctor.photoUrl ? (
              <img
                src={doctor.photoUrl}
                alt={`${doctor.name} professional portrait`}
                style={{
                  width: '92px',
                  height: '92px',
                  borderRadius: 'var(--radius-lg)',
                  objectFit: 'cover',
                  objectPosition: 'center 20%',
                  border: '1px solid var(--color-border-subtle)',
                }}
              />
            ) : (
              <div
                aria-hidden="true"
                style={{
                  width: '92px',
                  height: '92px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--color-brand-primary-soft)',
                  color: 'var(--color-brand-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--color-border-subtle)',
                }}
              >
                <UserRound size={36} />
              </div>
            )}

            <div className="stack-sm">
              <div className="row-wrap">
                <Badge variant="blue">{specialtyName}</Badge>
                {doctor.verifiedProvider && (
                  <Badge variant="sage">
                    <ShieldCheck size={13} />
                    Verified Provider
                  </Badge>
                )}
              </div>
              <h1 className="page-hero__title" style={{ marginTop: 0 }}>
                {doctor.name}
              </h1>
              <p className="page-hero__desc" style={{ marginTop: 0 }}>
                {doctor.qualification || 'Qualification: Information not available'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="hospital-detail-grid">
            <div className="stack-md">
              <Card padded="lg" className="stack-md">
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  Professional Information
                </h2>

                <div className="hospital-meta-grid">
                  <div className="hospital-meta-item">
                    <GraduationCap size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Qualification:</strong>{' '}
                      {doctor.qualification || 'Information not available'}
                    </span>
                  </div>
                  <div className="hospital-meta-item">
                    <BriefcaseMedical size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Experience:</strong>{' '}
                      {doctor.experienceYears !== null
                        ? `${doctor.experienceYears} years`
                        : 'Information not available'}
                    </span>
                  </div>
                  <div className="hospital-meta-item">
                    <Video size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Consultation Modes:</strong>{' '}
                      {doctor.consultationModes.length > 0
                        ? doctor.consultationModes.join(', ')
                        : 'Information not available'}
                    </span>
                  </div>
                  <div className="hospital-meta-item">
                    <Clock size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>Timings:</strong> {doctor.timings || 'Information not available'}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.4rem' }}>
                    Clinical Overview
                  </h3>
                  <p style={{ fontSize: '0.92rem', lineHeight: 1.7 }}>
                    {doctor.bio || 'Information not available'}
                  </p>
                </div>
              </Card>

              <Card padded="lg" className="stack-sm">
                <div className="row-wrap">
                  <Building2 size={18} color="#244B68" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Hospital Association
                  </h2>
                </div>
                {hospital ? (
                  <div className="stack-sm">
                    <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{hospital.name}</h3>
                    <p style={{ fontSize: '0.9rem' }}>
                      {hospital.actualAddress ||
                        `${hospital.city} — Address: Information not available`}
                    </p>
                    <div>
                      <Link
                        to={`/hospitals/${encodeURIComponent(hospital.id)}`}
                        className="btn btn--secondary btn--sm"
                      >
                        View Hospital Details
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>Information not available</p>
                )}
              </Card>

              <ReviewSection
                title="Genuine Doctor Reviews & Ratings"
                subject="doctor"
                averageRating={doctor.genuineRating}
                reviewCount={doctor.genuineRatingCount}
                reviews={reviews}
              />
            </div>

            {/* Sidebar: Available Slots & Booking */}
            <div className="stack-md">
              <Card padded="lg" className="stack-md">
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  Available Appointment Slots
                </h2>

                {doctor.availableSlots.length > 0 ? (
                  <div className="stack-sm">
                    {doctor.availableSlots.map((slot) => (
                      <Link
                        key={slot.id}
                        to={`/appointments?${bookingParams.toString()}&slotId=${encodeURIComponent(
                          slot.id
                        )}&mode=${encodeURIComponent(slot.mode)}`}
                        className="btn btn--secondary btn--full"
                        style={{ justifyContent: 'space-between' }}
                      >
                        <span>
                          {slot.date} &middot; {slot.time}
                        </span>
                        <Badge variant="sage">{slot.mode}</Badge>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.88rem' }}>
                    Information not available — Real-time appointment slots are displayed
                    only when published by the provider.
                  </p>
                )}

                <Link
                  to={`/appointments?${bookingParams.toString()}`}
                  className="btn btn--primary btn--full"
                >
                  <CalendarCheck size={16} />
                  Book Appointment
                </Link>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
