import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { SectionHeader } from '../ui/SectionHeader';

const SPECIALIST_PATHWAYS = [
  {
    title: 'General Physicians & Primary Care',
    desc: 'First-line evaluation for fever, cold, cough, weakness, chronic follow-ups, and clear specialist referrals.',
    to: '/doctors?specialty=general-physician',
    badge: 'In-Clinic & Online',
  },
  {
    title: 'Cardiology, Neurology & Internal Specialists',
    desc: 'Every published specialist undergoes qualification and hospital affiliation verification before receiving a verified badge.',
    to: '/doctors?specialty=cardiology',
    badge: 'Credential Verified',
  },
  {
    title: 'Women, Child & Preventive Specialists',
    desc: 'Browse Pediatrics, Gynecology, Dermatology, Nutrition, and Physiotherapy with transparent consultation timings.',
    to: '/doctors?specialty=pediatrics',
    badge: 'Transparent Schedules',
  },
];

export const RecommendedDoctorsSection: React.FC = () => {
  return (
    <section className="section section--subtle" aria-labelledby="doctors-heading">
      <div className="container">
        <SectionHeader
          eyebrow="Featured Doctors"
          title="Verified specialists, never invented profiles"
          description="We display real registered physicians with confirmed qualifications, hospital affiliations, and configured open slots — never placeholder credentials."
          action={
            <Link to="/doctors">
              <Button variant="secondary">
                Browse doctor directory
                <ArrowRight size={16} />
              </Button>
            </Link>
          }
        />

        <div className="editorial-split">
          <div className="editorial-split__photo">
            <img
              src="/images/doctor-cardiology-portrait.jpg"
              alt="Smiling medical specialist wearing a white coat and stethoscope in a bright clinic"
              loading="lazy"
            />
          </div>

          <div className="editorial-list">
            {SPECIALIST_PATHWAYS.map((pathway) => (
              <div key={pathway.title} className="editorial-list__row">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <Badge variant="sage">
                    <ShieldCheck size={12} />
                    {pathway.badge}
                  </Badge>
                  <Link
                    to={pathway.to}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      color: 'var(--color-brand-primary)',
                    }}
                  >
                    Explore
                    <ArrowRight size={14} />
                  </Link>
                </div>
                <h3 style={{ fontSize: '1.22rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {pathway.title}
                </h3>
                <p style={{ fontSize: '0.92rem', lineHeight: 1.65 }}>{pathway.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
