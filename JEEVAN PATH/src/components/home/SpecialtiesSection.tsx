import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MEDICAL_SPECIALTIES } from '../../data/platformData';
import { SectionHeader } from '../ui/SectionHeader';
import { Button } from '../ui/Button';
import { SpecialtyIcon } from '../ui/SpecialtyIcon';

const POPULAR_INDEX_IDS = [
  'general-physician',
  'pediatrics',
  'gynecology',
  'dermatology',
  'neurology',
  'diabetology',
  'ophthalmology',
  'general-medicine',
];

export const SpecialtiesSection: React.FC = () => {
  const navigate = useNavigate();
  const popularItems = POPULAR_INDEX_IDS.map((id) =>
    MEDICAL_SPECIALTIES.find((s) => s.id === id)
  ).filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <section className="section section--surface" aria-labelledby="specialties-heading">
      <div className="container">
        <SectionHeader
          eyebrow="Popular Specialties"
          title="Care organized around your symptoms and treatment needs"
          description="Explore 22 medical specialties — from first-line General Physician visits to Cardiology, Orthopedics, and Physiotherapy."
          action={
            <Link to="/specialties">
              <Button variant="secondary">
                All {MEDICAL_SPECIALTIES.length} specialties
                <ArrowRight size={15} />
              </Button>
            </Link>
          }
        />

        {/* Editorial Photographic Spotlights */}
        <div className="specialty-spotlight-grid">
          <div className="specialty-spotlight">
            <div className="specialty-spotlight__img">
              <img
                src="/images/specialty-cardiology-care.jpg"
                alt="Clinical cardiology examination and preventive heart care environment"
                loading="lazy"
              />
            </div>
            <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
              <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-brand-primary)' }}>
                Cardiac Sciences
              </span>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Cardiology</h3>
              <p style={{ fontSize: '0.84rem' }}>
                Preventive heart evaluations, hypertension care, and ECG/Echo diagnostics.
              </p>
              <div className="row-wrap" style={{ marginTop: 'auto', paddingTop: '0.35rem' }}>
                <Link to="/doctors?specialty=cardiology" className="btn btn--primary btn--sm">
                  Find Doctors
                </Link>
                <Link to="/hospitals?specialty=cardiology" className="btn btn--secondary btn--sm">
                  Hospitals
                </Link>
              </div>
            </div>
          </div>

          <div className="specialty-spotlight">
            <div className="specialty-spotlight__img">
              <img
                src="/images/specialty-orthopedics-rehab.jpg"
                alt="Orthopedic joint care and guided physical rehabilitation session"
                loading="lazy"
              />
            </div>
            <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
              <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--color-accent-sage-dark)' }}>
                Joints &amp; Mobility
              </span>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Orthopedics &amp; Rehab</h3>
              <p style={{ fontSize: '0.84rem' }}>
                Knee, spine, sports injury care, and structured post-surgical physiotherapy.
              </p>
              <div className="row-wrap" style={{ marginTop: 'auto', paddingTop: '0.35rem' }}>
                <Link to="/doctors?specialty=orthopedics" className="btn btn--primary btn--sm">
                  Find Doctors
                </Link>
                <Link to="/hospitals?specialty=orthopedics" className="btn btn--secondary btn--sm">
                  Hospitals
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Typographic Index */}
        <div className="grid-4">
          {popularItems.map((specialty) => (
            <button
              key={specialty.id}
              type="button"
              className="card card--interactive specialty-card"
              onClick={() => navigate(`/doctors?specialty=${encodeURIComponent(specialty.id)}`)}
            >
              <div className="specialty-card__head">
                <span className="specialty-card__icon" aria-hidden="true">
                  <SpecialtyIcon name={specialty.icon} size={19} />
                </span>
                <ArrowUpRight size={15} color="var(--color-ink-muted)" aria-hidden="true" />
              </div>
              <span className="specialty-card__title">{specialty.name}</span>
              <span className="specialty-card__desc">{specialty.shortDesc}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
