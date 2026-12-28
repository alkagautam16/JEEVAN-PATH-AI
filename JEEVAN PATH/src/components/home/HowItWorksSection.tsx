import React from 'react';
import { HOW_IT_WORKS_STEPS } from '../../data/platformData';
import { SectionHeader } from '../ui/SectionHeader';

export const HowItWorksSection: React.FC = () => {
  return (
    <section className="section section--surface" aria-labelledby="how-it-works-heading">
      <div className="container">
        <SectionHeader
          eyebrow="How It Works"
          title="Four calm steps from search to confirmed care"
          description="Structured around clarity and real availability so patients and families can act with confidence."
        />

        <div className="timeline-grid">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div key={item.step} className="timeline-item">
              <span className="timeline-item__num">{item.step}</span>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>{item.title}</h3>
              <p style={{ fontSize: '0.9rem', lineHeight: 1.6 }}>{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
