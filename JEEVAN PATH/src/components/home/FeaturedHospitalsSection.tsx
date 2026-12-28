import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight, Info } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SectionHeader } from '../ui/SectionHeader';

export const FeaturedHospitalsSection: React.FC = () => {
  return (
    <section className="section" aria-labelledby="hospitals-heading">
      <div className="container">
        <SectionHeader
          eyebrow="Recommended Hospitals"
          title="Compare hospitals by real facilities, never fabricated ratings"
          description="Evaluate multi-specialty hospitals, focused specialty centers, and diagnostic labs by departments, critical care readiness, and verified details."
          action={
            <Link to="/hospitals">
              <Button variant="primary">
                Explore hospitals
                <ArrowRight size={16} />
              </Button>
            </Link>
          }
        />

        <div className="notice-banner" style={{ marginBottom: 'var(--space-6)' }}>
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Strict Transparency:</strong> Hospital ratings appear only when genuine
            verified patient reviews exist. Demonstration listings are clearly labeled.
          </span>
        </div>

        {/* Asymmetric Editorial Magazine Layout */}
        <div className="magazine-grid">
          {/* Primary Tall Feature */}
          <article className="magazine-feature">
            <div className="magazine-feature__img">
              <img
                src="/images/hospital-multispecialty-exterior.jpg"
                alt="Modern multi-specialty hospital building architecture in natural daylight"
                loading="lazy"
              />
            </div>
            <div style={{ padding: 'var(--space-6)' }} className="stack-sm">
              <div className="row-wrap">
                <Badge variant="blue">Multi-Specialty Care</Badge>
                <Badge variant="neutral">Directory Onboarding</Badge>
              </div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                Multi-Specialty &amp; Critical Care Hospitals
              </h3>
              <p style={{ fontSize: '0.92rem', lineHeight: 1.65 }}>
                Compare accredited hospitals side by side across 24/7 emergency departments,
                ICU capacity, imaging suites, and specialist coverage before you travel.
              </p>
              <ul className="media-card__list">
                <li>
                  <Check size={14} color="#4F6F54" />
                  <span>Structured facility &amp; emergency readiness checklist</span>
                </li>
                <li>
                  <Check size={14} color="#4F6F54" />
                  <span>Department and specialty coverage across 22 disciplines</span>
                </li>
                <li>
                  <Check size={14} color="#4F6F54" />
                  <span>Live distance &amp; route ETA when Google Maps API is connected</span>
                </li>
              </ul>
              <div style={{ paddingTop: 'var(--space-3)' }}>
                <Link to="/hospitals?type=multispecialty" className="btn btn--primary btn--sm">
                  Explore Multi-Specialty Hospitals
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </article>

          {/* Stacked Horizontal Editorial Rows */}
          <div className="magazine-stack">
            <article className="magazine-row">
              <div className="magazine-row__img">
                <img
                  src="/images/hospital-modern-care-interior.jpg"
                  alt="Clean, sunlit modern hospital reception and outpatient care corridor"
                  loading="lazy"
                />
              </div>
              <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
                <Badge variant="sage">Outpatient &amp; Specialty</Badge>
                <h3 style={{ fontSize: '1.12rem', fontWeight: 700 }}>
                  Focused Specialty Centers
                </h3>
                <p style={{ fontSize: '0.86rem' }}>
                  Dedicated cardiac, eye care, women &amp; child, dental, and orthopedic
                  clinics with calm outpatient workflows.
                </p>
                <div style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
                  <Link
                    to="/hospitals?type=specialty-center"
                    className="btn btn--secondary btn--sm"
                  >
                    View Specialty Centers
                  </Link>
                </div>
              </div>
            </article>

            <article className="magazine-row">
              <div className="magazine-row__img">
                <img
                  src="/images/hospital-patient-room.jpg"
                  alt="Clean, comfortable modern hospital patient recovery room with natural light"
                  loading="lazy"
                />
              </div>
              <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
                <Badge variant="neutral">Diagnostics &amp; Inpatient</Badge>
                <h3 style={{ fontSize: '1.12rem', fontWeight: 700 }}>
                  Diagnostics &amp; Coordinated Care
                </h3>
                <p style={{ fontSize: '0.86rem' }}>
                  Locate MRI, CT, and pathology labs connected directly with your specialist
                  follow-up and inpatient care needs.
                </p>
                <div style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
                  <Link
                    to="/hospitals?type=diagnostics"
                    className="btn btn--secondary btn--sm"
                  >
                    Search Diagnostic Centers
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
};
