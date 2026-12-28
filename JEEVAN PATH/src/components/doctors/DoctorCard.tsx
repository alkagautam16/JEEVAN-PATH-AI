import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  GraduationCap,
  BriefcaseMedical,
  Building2,
  Clock,
  CalendarCheck,
  Video,
  UserRound,
  Bookmark,
} from 'lucide-react';
import { Doctor } from '../../types/hospital';
import { MEDICAL_SPECIALTIES } from '../../data/platformData';
import { saveDoctorForPatient } from '../../services/authClient';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface DoctorCardProps {
  doctor: Doctor;
}

export const DoctorCard: React.FC<DoctorCardProps> = ({ doctor }) => {
  const { user } = useAuth();
  const [savedLabel, setSavedLabel] = useState('Save');

  const handleSaveDoctor = async () => {
    if (!user) {
      setSavedLabel('Sign in to save');
      return;
    }
    try {
      await saveDoctorForPatient(doctor.id);
      setSavedLabel('Saved');
    } catch {
      setSavedLabel('Save');
    }
  };
  const specialtyName =
    MEDICAL_SPECIALTIES.find((s) => s.id === doctor.specialization)?.name ||
    doctor.specialization;

  const bookingParams = new URLSearchParams();
  bookingParams.set('doctorId', doctor.id);
  if (doctor.hospitalId) bookingParams.set('hospitalId', doctor.hospitalId);
  if (doctor.specialization) bookingParams.set('specialty', doctor.specialization);

  return (
    <Card interactive padded="md" className="stack-sm">
      <div className="row-wrap" style={{ alignItems: 'flex-start', gap: 'var(--space-4)' }}>
        {/* Professional Photograph if available; otherwise clean neutral avatar */}
        {doctor.photoUrl ? (
          <img
            src={doctor.photoUrl}
            alt={`${doctor.name} professional portrait`}
            style={{
              width: '72px',
              height: '72px',
              borderRadius: 'var(--radius-md)',
              objectFit: 'cover',
              objectPosition: 'center 20%',
              border: '1px solid var(--color-border-subtle)',
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              width: '72px',
              height: '72px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-brand-primary-soft)',
              color: 'var(--color-brand-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--color-border-subtle)',
              flexShrink: 0,
            }}
          >
            <UserRound size={28} />
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0 }} className="stack-sm">
          <div className="row-wrap" style={{ gap: '0.45rem' }}>
            <Badge variant="blue">{specialtyName}</Badge>
            {doctor.verifiedProvider && (
              <Badge variant="sage">
                <ShieldCheck size={13} />
                Verified Provider
              </Badge>
            )}
            {doctor.isDemonstration && <Badge variant="coral">Demonstration Data</Badge>}
          </div>

          <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>{doctor.name}</h3>
        </div>
      </div>

      <div className="hospital-meta-grid">
        <div className="hospital-meta-item">
          <GraduationCap size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Qualification:</strong>{' '}
            {doctor.qualification || 'Information not available'}
          </span>
        </div>

        <div className="hospital-meta-item">
          <BriefcaseMedical size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Experience:</strong>{' '}
            {doctor.experienceYears !== null
              ? `${doctor.experienceYears} years`
              : 'Information not available'}
          </span>
        </div>

        <div className="hospital-meta-item">
          <Building2 size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Hospital:</strong>{' '}
            {doctor.hospitalId && doctor.hospitalName ? (
              <Link
                to={`/hospitals/${encodeURIComponent(doctor.hospitalId)}`}
                style={{ color: 'var(--color-brand-primary)', fontWeight: 600 }}
              >
                {doctor.hospitalName}
              </Link>
            ) : (
              'Information not available'
            )}
          </span>
        </div>

        <div className="hospital-meta-item">
          <Video size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Consultation Mode:</strong>{' '}
            {doctor.consultationModes.length > 0
              ? doctor.consultationModes.join(', ')
              : 'Information not available'}
          </span>
        </div>

        <div className="hospital-meta-item">
          <Clock size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Timings:</strong> {doctor.timings || 'Information not available'}
          </span>
        </div>

        <div className="hospital-meta-item">
          <CalendarCheck size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Available Slots:</strong>{' '}
            {doctor.availableSlots.length > 0
              ? `${doctor.availableSlots.length} open slot(s)`
              : 'Information not available'}
          </span>
        </div>
      </div>

      {doctor.availableSlots.length > 0 && (
        <div className="row-wrap" style={{ gap: '0.4rem' }}>
          {doctor.availableSlots.slice(0, 4).map((slot) => (
            <Badge key={slot.id} variant="sage">
              {slot.date} &middot; {slot.time}
            </Badge>
          ))}
        </div>
      )}

      <div className="media-card__footer">
        <Link
          to={`/appointments?${bookingParams.toString()}`}
          className="btn btn--primary btn--sm"
        >
          <CalendarCheck size={14} />
          Book Appointment
        </Link>
        <div className="row-wrap" style={{ gap: '0.4rem' }}>
          <Button variant="sage" size="sm" onClick={handleSaveDoctor}>
            <Bookmark size={13} />
            {savedLabel}
          </Button>
          <Link
            to={`/doctors/${encodeURIComponent(doctor.id)}`}
            className="btn btn--secondary btn--sm"
          >
            View Profile
          </Link>
        </div>
      </div>
    </Card>
  );
};
