import React from 'react';
import { WHY_CHOOSE_PILLARS } from '../../data/platformData';
import { SectionHeader } from '../ui/SectionHeader';

export const WhyChooseSection: React.FC = () => {
  return (
    <section className="section" aria-labelledby="why-choose-heading">
      <div className="container">
        <div className="editorial-split">
          <div className="stack-md">
            <SectionHeader
              eyebrow="Why Choose JEEVAN PATH AI"
              title="Healthcare technology built on clinical honesty"
              description="Every design decision puts patient clarity, verified facts, and privacy ahead of artificial urgency."
            />
            <div className="editorial-split__photo" style={{ aspectRatio: '16 / 11' }}>
              <img
                src="/images/healthcare-team-corridor.jpg"
                alt="Doctors and nurses collaborating calmly in a modern hospital corridor"
                loading="lazy"
              />
            </div>
          </div>

          <div className="editorial-list">
            {WHY_CHOOSE_PILLARS.map((pillar, idx) => (
              <div key={pillar.title} className="editorial-list__row">
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: 'var(--color-accent-sage-dark)',
                  }}
                >
                  0{idx + 1}
                </span>
                <h3 style={{ fontSize: '1.18rem', fontWeight: 700 }}>{pillar.title}</h3>
                <p style={{ fontSize: '0.92rem', lineHeight: 1.68 }}>{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
