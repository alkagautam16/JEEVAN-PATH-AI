import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, UserRoundSearch, CalendarCheck, Video, ArrowRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { SectionHeader } from '../ui/SectionHeader';

const SERVICES = [
  {
    title: 'Find & Compare Hospitals',
    description:
      'Search hospitals by city, department, and clinical facilities so you can make an informed choice before visiting.',
    to: '/hospitals',
    cta: 'Search hospitals',
    icon: Building2,
    tone: 'blue' as const,
  },
  {
    title: 'Explore Specialists',
    description:
      'Browse doctors by medical specialty, verified hospital affiliation, and consultation preference.',
    to: '/doctors',
    cta: 'Find doctors',
    icon: UserRoundSearch,
    tone: 'sage' as const,
  },
  {
    title: 'Book Appointments',
    description:
      'Submit structured appointment requests with clear confirmation updates and pre-visit preparation checklists.',
    to: '/appointments',
    cta: 'Manage appointments',
    icon: CalendarCheck,
    tone: 'coral' as const,
  },
  {
    title: 'Online Consultation',
    description:
      'Connect with specialists over secure audio or video calls for follow-ups, report reviews, and primary advice.',
    to: '/online-consultation',
    cta: 'Start consultation',
    icon: Video,
    tone: 'blue' as const,
  },
];

export const ServiceSearchSection: React.FC = () => {
  return (
    <section className="section section--surface" aria-labelledby="services-heading">
      <div className="container">
        <SectionHeader
          eyebrow="Search Healthcare Services"
          title="Everything you need to navigate care calmly"
          description="Choose a care pathway below to search hospitals, discover specialists, schedule visits, or consult online."
        />

        <div className="grid-4">
          {SERVICES.map((service) => {
            const Icon = service.icon;
            const iconClass =
              service.tone === 'sage'
                ? 'service-card__icon service-card__icon--sage'
                : service.tone === 'coral'
                ? 'service-card__icon service-card__icon--coral'
                : 'service-card__icon';

            return (
              <Link key={service.title} to={service.to} style={{ display: 'block', height: '100%' }}>
                <Card interactive className="service-card">
                  <span className={iconClass} aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <h3 className="service-card__title">{service.title}</h3>
                  <p className="service-card__desc">{service.description}</p>
                  <span className="service-card__action">
                    {service.cta}
                    <ArrowRight size={15} />
                  </span>
                </Card>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};
