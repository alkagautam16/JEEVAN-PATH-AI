import React, { useState } from 'react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';

export const AboutPage: React.FC = () => {
  const [orgName, setOrgName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [partnerType, setPartnerType] = useState('hospital');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!orgName.trim() || !contactEmail.trim()) {
      setError('Please enter your organization or full name and a valid email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Badge variant="blue">About Us</Badge>
          <h1 className="page-hero__title">Independent, Transparent Healthcare Navigation</h1>
          <p className="page-hero__desc">
            JEEVAN PATH AI is built to help patients and families navigate hospitals,
            specialists, and consultations with clarity and zero artificial hype.
          </p>
        </div>
      </section>

      <section id="verification" className="section">
        <div className="container">
          <div className="grid-2">
            <Card padded="lg" className="stack-sm">
              <Badge variant="sage">
                <ShieldCheck size={14} />
                Verification Standards
              </Badge>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                Our data integrity principles
              </h2>
              <p style={{ fontSize: '0.9375rem', lineHeight: 1.7 }}>
                Healthcare platforms should earn trust through restraint and accuracy.
                JEEVAN PATH AI enforces strict rules across every listing:
              </p>
              <ul className="media-card__list">
                <li>No fake patient reviews or synthetic star ratings</li>
                <li>No fabricated hospital accreditations or invented doctor credentials</li>
                <li>No guessed or placeholder appointment availability</li>
                <li>Independent platform with no misleading government branding</li>
              </ul>
            </Card>

            <Card id="contact" padded="lg">
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: 'var(--space-4)' }}>
                Hospital &amp; Doctor Onboarding Inquiry
              </h2>

              {submitted ? (
                <div className="stack-md">
                  <div className="notice-banner notice-banner--sage">
                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      Onboarding inquiry prepared for <strong>{orgName}</strong>. Our
                      verification team will follow up via <strong>{contactEmail}</strong>{' '}
                      once backend submission hooks are live.
                    </span>
                  </div>
                  <Button variant="secondary" onClick={() => setSubmitted(false)}>
                    Submit another inquiry
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="stack-md" noValidate>
                  <Select
                    label="Partner Type"
                    value={partnerType}
                    onChange={(e) => setPartnerType(e.target.value)}
                    options={[
                      { value: 'hospital', label: 'Hospital / Multi-Specialty Center' },
                      { value: 'doctor', label: 'Individual Specialist / Physician' },
                      { value: 'diagnostics', label: 'Diagnostics & Imaging Center' },
                    ]}
                  />

                  <Input
                    label="Organization or Physician Name"
                    placeholder="Enter name"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                  />

                  <Input
                    label="Official Email"
                    type="email"
                    placeholder="contact@hospital.org"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />

                  {error && (
                    <p className="field__error" role="alert">
                      {error}
                    </p>
                  )}

                  <Button type="submit" variant="primary" size="lg">
                    Request verification onboarding
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </section>
    </>
  );
};
