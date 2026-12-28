import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Video, Mic, CheckCircle2, Lock, Building2 } from 'lucide-react';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { useAuth } from '../context/AuthContext';
import { createOnlineConsultationForPatient } from '../services/authClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';

export const OnlineConsultationPage: React.FC = () => {
  const { user } = useAuth();
  const [name, setName] = useState(user?.fullName || '');
  const [specialty, setSpecialty] = useState('');
  const [callType, setCallType] = useState('video');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !specialty || !reason.trim()) {
      setError('Please enter your name, choose a specialty, and describe your consultation reason.');
      return;
    }
    setError('');
    if (user) {
      try {
        await createOnlineConsultationForPatient({
          specialty,
          callType,
          reason: reason.trim(),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save consultation request.');
        return;
      }
    }
    setSubmitted(true);
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Badge variant="sage">Online Consultation</Badge>
          <h1 className="page-hero__title">Private Audio &amp; Video Doctor Consultations</h1>
          <p className="page-hero__desc">
            Prepare your consultation details for remote specialist advice, report reviews,
            and follow-up guidance.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="grid-2">
            <Card padded="lg">
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 'var(--space-4)' }}>
                Request an Online Consultation
              </h2>

              {submitted ? (
                <div className="stack-md">
                  <div className="notice-banner notice-banner--sage">
                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      Your <strong>{callType === 'video' ? 'Video' : 'Audio'}</strong>{' '}
                      consultation request has been prepared for <strong>{name}</strong>.
                      Live call rooms connect once telemedicine video services are configured
                      in the backend.
                    </span>
                  </div>
                  <Button variant="secondary" onClick={() => setSubmitted(false)}>
                    Edit request
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="stack-md" noValidate>
                  <Input
                    label="Patient Name"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />

                  <Select
                    label="Specialty"
                    placeholderOption="Select clinical specialty"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    options={MEDICAL_SPECIALTIES.map((s) => ({ value: s.id, label: s.name }))}
                  />

                  <div className="field">
                    <span className="field__label">Call Format</span>
                    <div className="row-wrap">
                      <Button
                        type="button"
                        variant={callType === 'video' ? 'primary' : 'secondary'}
                        onClick={() => setCallType('video')}
                      >
                        <Video size={15} />
                        Video Call
                      </Button>
                      <Button
                        type="button"
                        variant={callType === 'audio' ? 'primary' : 'secondary'}
                        onClick={() => setCallType('audio')}
                      >
                        <Mic size={15} />
                        Audio Only
                      </Button>
                    </div>
                  </div>

                  <div className="field">
                    <label htmlFor="consult-reason" className="field__label">
                      Brief Reason for Consultation
                    </label>
                    <textarea
                      id="consult-reason"
                      className="field__textarea"
                      rows={4}
                      placeholder="Describe symptoms, duration, or lab reports you want to discuss..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </div>

                  {error && (
                    <p className="field__error" role="alert">
                      {error}
                    </p>
                  )}

                  <Button type="submit" variant="primary" size="lg">
                    Continue to scheduling
                  </Button>
                </form>
              )}
            </Card>

            <div className="stack-md">
              <div className="split-feature__media">
                <img
                  src="/images/online-telemedicine-consultation.jpg"
                  alt="Patient attending an online doctor video consultation from home"
                />
              </div>

              <Card padded="md" className="stack-sm">
                <div className="row-wrap">
                  <Lock size={17} color="#244B68" />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                    Before your online consultation
                  </h3>
                </div>
                <ul className="media-card__list">
                  <li>Find a quiet, well-lit room with stable internet</li>
                  <li>Keep recent prescriptions and lab reports ready to share</li>
                  <li>Calls are never recorded by default on JEEVAN PATH AI</li>
                  <li>Note that emergencies require immediate in-person hospital care</li>
                </ul>
                <div className="row-wrap" style={{ marginTop: 'var(--space-2)' }}>
                  <Link to="/appointments" className="btn btn--primary btn--sm">
                    Book Online Appointment
                  </Link>
                  <Link to="/hospitals" className="btn btn--secondary btn--sm">
                    <Building2 size={14} />
                    Seek In-Person Care
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
