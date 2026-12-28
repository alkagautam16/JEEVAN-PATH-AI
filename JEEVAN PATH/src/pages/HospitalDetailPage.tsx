import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Navigation,
  Clock,
  Phone,
  Mail,
  Globe,
  ShieldCheck,
  AlertCircle,
  Check,
  CalendarCheck,
  Building2,
  Stethoscope,
  Video,
  Bookmark,
} from 'lucide-react';
import { Doctor, Hospital, PatientReview } from '../types/hospital';
import { fetchHospitalDetailFromDb } from '../services/apiClient';
import { saveHospitalForPatient } from '../services/authClient';
import { useAuth } from '../context/AuthContext';
import { findDemoHospitalById } from '../services/hospitalDiscoveryService';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DoctorCard } from '../components/doctors/DoctorCard';
import { ReviewSection } from '../components/reviews/ReviewSection';

interface LocationState {
  hospital?: Hospital;
}

export const HospitalDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const state = location.state as LocationState | null;

  const [hospital, setHospital] = useState<Hospital | null>(
    state?.hospital || (id ? findDemoHospitalById(id) || null : null)
  );
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [reviews, setReviews] = useState<PatientReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [savedNotice, setSavedNotice] = useState('');
  const { user } = useAuth();

  const handleSaveHospital = async () => {
    if (!hospital) return;
    if (!user) {
      setSavedNotice('Please sign in to save hospitals to your dashboard.');
      return;
    }
    try {
      await saveHospitalForPatient(hospital.id);
      setSavedNotice('Saved to your Patient Dashboard.');
    } catch {
      setSavedNotice('Unable to save hospital right now.');
    }
  };

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await fetchHospitalDetailFromDb(id);
        if (active && data) {
          setHospital(data.hospital);
          setDoctors(data.doctors);
          setReviews(data.reviews);
          setActivePhotoIndex(0);
        }
      } catch {
        // Retain state/fallback hospital if API unreachable
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading && !hospital) {
    return (
      <section className="section">
        <div className="container">
          <p>Loading hospital details from database...</p>
        </div>
      </section>
    );
  }

  if (!hospital) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: '680px' }}>
          <div className="empty-state-box">
            <Badge variant="neutral">Hospital Not Found</Badge>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>
              Information not available
            </h1>
            <p style={{ fontSize: '0.94rem' }}>
              We could not locate this hospital record in the database. Return to Hospital
              Discovery to search again.
            </p>
            <div>
              <Link to="/hospitals">
                <Button variant="primary">
                  <ArrowLeft size={15} />
                  Back to Hospital Discovery
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const photos =
    hospital.photos && hospital.photos.length > 0
      ? hospital.photos
      : [hospital.photoUrl];
  const activePhoto = photos[activePhotoIndex] || hospital.photoUrl;

  const mapsDirectionsUrl = hospital.coordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${hospital.coordinates.lat},${hospital.coordinates.lng}`
    : null;

  const osmEmbedUrl = hospital.coordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${
        hospital.coordinates.lng - 0.01
      }%2C${hospital.coordinates.lat - 0.01}%2C${
        hospital.coordinates.lng + 0.01
      }%2C${hospital.coordinates.lat + 0.01}&layer=mapnik&marker=${
        hospital.coordinates.lat
      }%2C${hospital.coordinates.lng}`
    : null;

  const getSpecialtyName = (specId: string) =>
    MEDICAL_SPECIALTIES.find((s) => s.id === specId)?.name || specId;

  const departments = hospital.departments || [];
  const consultationOptions = hospital.consultationOptions || [];

  return (
    <>
      <section className="page-hero">
        <div className="container stack-sm">
          <div>
            <Link
              to="/hospitals"
              className="btn btn--ghost btn--sm"
              style={{ paddingLeft: 0 }}
            >
              <ArrowLeft size={15} />
              Back to Hospital Search
            </Link>
          </div>

          <div className="row-wrap">
            <Badge variant="blue">{hospital.hospitalType}</Badge>
            {hospital.verifiedInfo && !hospital.isDemonstration && (
              <Badge variant="sage">
                <ShieldCheck size={13} />
                Verified Provider
              </Badge>
            )}
            {hospital.isDemonstration && (
              <Badge variant="coral">Demonstration Data</Badge>
            )}
          </div>

          <h1 className="page-hero__title" style={{ marginTop: 0 }}>
            {hospital.name}
          </h1>
          <p className="page-hero__desc" style={{ marginTop: 0 }}>
            {hospital.actualAddress
              ? hospital.actualAddress
              : `${hospital.area ? `${hospital.area}, ` : ''}${hospital.city}${
                  hospital.pinCode ? ` (${hospital.pinCode})` : ''
                } — Exact street address: Information not available`}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {hospital.isDemonstration && (
            <div className="demo-banner" role="note">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Demonstration Record (Connected to Database):</strong> Fields without
                verified provider data honestly display &ldquo;Information not
                available&rdquo;. Only verified providers receive a verified label.
              </span>
            </div>
          )}

          <div className="hospital-detail-grid">
            {/* Main Column */}
            <div className="stack-md">
              {/* Photographs */}
              <div className="stack-sm">
                <div className="split-feature__media" style={{ aspectRatio: '16 / 9' }}>
                  <img src={activePhoto} alt={hospital.photoAlt} />
                </div>
                {photos.length > 1 && (
                  <div className="row-wrap">
                    {photos.map((photo, idx) => (
                      <button
                        key={photo}
                        type="button"
                        onClick={() => setActivePhotoIndex(idx)}
                        aria-label={`View hospital photograph ${idx + 1}`}
                        style={{
                          padding: 0,
                          border:
                            idx === activePhotoIndex
                              ? '2px solid var(--color-brand-primary)'
                              : '1px solid var(--color-border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          overflow: 'hidden',
                          width: '92px',
                          height: '62px',
                          cursor: 'pointer',
                          background: 'none',
                        }}
                      >
                        <img
                          src={photo}
                          alt={`${hospital.name} view ${idx + 1}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              <Card padded="lg" className="stack-sm">
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>About This Hospital</h2>
                <p style={{ fontSize: '0.9375rem', lineHeight: 1.7 }}>
                  {hospital.description || 'Information not available'}
                </p>
              </Card>

              {/* Departments */}
              <Card padded="lg" className="stack-sm">
                <div className="row-wrap">
                  <Building2 size={18} color="#244B68" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Departments</h2>
                </div>
                {departments.length > 0 ? (
                  <div className="row-wrap">
                    {departments.map((dept) => (
                      <Badge key={dept} variant="neutral">
                        {dept}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>Information not available</p>
                )}
              </Card>

              {/* Specialties */}
              <Card padded="lg" className="stack-sm">
                <div className="row-wrap">
                  <Stethoscope size={18} color="#244B68" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Specialties ({hospital.specialties.length})
                  </h2>
                </div>
                {hospital.specialties.length > 0 ? (
                  <div className="row-wrap">
                    {hospital.specialties.map((specId) => (
                      <Link
                        key={specId}
                        to={`/doctors?specialty=${encodeURIComponent(specId)}`}
                        className="btn btn--sage btn--sm"
                      >
                        {getSpecialtyName(specId)}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>Information not available</p>
                )}
              </Card>

              {/* Available Facilities */}
              <Card padded="lg" className="stack-sm">
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                  Available Facilities
                </h2>
                {hospital.facilities.length > 0 ? (
                  <div className="grid-2" style={{ gap: 'var(--space-3)' }}>
                    {hospital.facilities.map((facility) => (
                      <div
                        key={facility}
                        className="row-wrap"
                        style={{
                          padding: '0.65rem 0.9rem',
                          backgroundColor: 'var(--color-bg-canvas)',
                          border: '1px solid var(--color-border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.88rem',
                        }}
                      >
                        <Check size={15} color="#4F6F54" />
                        <span>{facility}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>Information not available</p>
                )}
              </Card>

              {/* Consultation Options */}
              <Card padded="lg" className="stack-sm">
                <div className="row-wrap">
                  <Video size={18} color="#244B68" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Consultation Options
                  </h2>
                </div>
                {consultationOptions.length > 0 ? (
                  <div className="row-wrap">
                    {consultationOptions.map((option) => (
                      <Badge key={option} variant="blue">
                        {option}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '0.9rem' }}>Information not available</p>
                )}
              </Card>

              {/* Doctor Directory (Connected to Database) */}
              <Card padded="lg" className="stack-md">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                    Doctor Directory ({doctors.length})
                  </h2>
                  <Link
                    to={`/doctors?hospitalId=${encodeURIComponent(hospital.id)}`}
                    className="btn btn--secondary btn--sm"
                  >
                    Open full directory
                  </Link>
                </div>

                {doctors.length > 0 ? (
                  <div className="stack-md">
                    {doctors.map((doctor) => (
                      <DoctorCard key={doctor.id} doctor={doctor} />
                    ))}
                  </div>
                ) : (
                  <div className="empty-state-box" style={{ padding: 'var(--space-6)' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
                      Information not available
                    </h3>
                    <p style={{ fontSize: '0.88rem' }}>
                      No verified doctor profiles are currently listed for this hospital in
                      the database. JEEVAN PATH AI never invents doctor names, degrees,
                      experience, or appointment availability.
                    </p>
                  </div>
                )}
              </Card>

              {/* Genuine Reviews & Ratings */}
              <ReviewSection
                title="Genuine Hospital Reviews & Ratings"
                subject="hospital"
                averageRating={hospital.genuineRating}
                reviewCount={hospital.genuineRatingCount}
                reviews={reviews}
              />
            </div>

            {/* Sidebar: Address, Map, Contact, Booking */}
            <div className="stack-md">
              <Card padded="lg" className="stack-md">
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  Address, Map &amp; Contact Details
                </h2>

                <div className="stack-sm" style={{ fontSize: '0.9rem' }}>
                  <div className="hospital-meta-item">
                    <MapPin size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Address:</strong>{' '}
                      {hospital.actualAddress || 'Information not available'}
                    </span>
                  </div>

                  <div className="hospital-meta-item">
                    <Navigation size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Distance:</strong>{' '}
                      {hospital.distanceKm !== null
                        ? `${hospital.distanceKm.toFixed(1)} km`
                        : 'Information not available'}
                    </span>
                  </div>

                  <div className="hospital-meta-item">
                    <Clock size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Estimated Travel Time:</strong>{' '}
                      {hospital.routeSummary || 'Information not available'}
                    </span>
                  </div>

                  <div className="hospital-meta-item">
                    <Phone size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Phone:</strong>{' '}
                      {hospital.contactPhone || 'Information not available'}
                    </span>
                  </div>

                  <div className="hospital-meta-item">
                    <Mail size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Email:</strong>{' '}
                      {hospital.contactEmail || 'Information not available'}
                    </span>
                  </div>

                  <div className="hospital-meta-item">
                    <Globe size={16} color="#244B68" style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>
                      <strong>Website:</strong>{' '}
                      {hospital.websiteUrl ? (
                        <a
                          href={hospital.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--color-brand-primary)', fontWeight: 600 }}
                        >
                          Visit official website
                        </a>
                      ) : (
                        'Information not available'
                      )}
                    </span>
                  </div>
                </div>

                {/* Map Embed when real coordinates exist */}
                {osmEmbedUrl ? (
                  <div
                    style={{
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                      border: '1px solid var(--color-border-subtle)',
                      height: '210px',
                    }}
                  >
                    <iframe
                      title={`${hospital.name} location map`}
                      src={osmEmbedUrl}
                      style={{ width: '100%', height: '100%', border: 0 }}
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      padding: 'var(--space-4)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px dashed var(--color-border-default)',
                      backgroundColor: 'var(--color-bg-canvas)',
                      fontSize: '0.82rem',
                      color: 'var(--color-ink-muted)',
                    }}
                  >
                    <strong>Map:</strong> Information not available until verified hospital
                    coordinates are provided.
                  </div>
                )}

                <div className="stack-sm">
                  <Link
                    to={`/appointments?hospitalId=${encodeURIComponent(hospital.id)}`}
                    className="btn btn--primary btn--full"
                  >
                    <CalendarCheck size={16} />
                    Request Appointment
                  </Link>
                  <Button
                    variant="sage"
                    fullWidth
                    onClick={handleSaveHospital}
                  >
                    <Bookmark size={15} />
                    Save Hospital
                  </Button>
                  {savedNotice && (
                    <span className="field__hint" role="status">
                      {savedNotice}
                    </span>
                  )}
                  {mapsDirectionsUrl && (
                    <a
                      href={mapsDirectionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn--secondary btn--full"
                    >
                      <Navigation size={16} />
                      Open Directions in Google Maps
                    </a>
                  )}
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
