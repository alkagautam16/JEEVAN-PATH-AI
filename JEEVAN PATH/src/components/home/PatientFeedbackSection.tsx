import React, { useState } from 'react';
import { MessageSquarePlus, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { SectionHeader } from '../ui/SectionHeader';
import { Modal } from '../ui/Modal';

export const PatientFeedbackSection: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !feedback.trim()) {
      setError('Please complete your name, email, and feedback message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setModalOpen(false);
    setSubmitted(false);
    setName('');
    setEmail('');
    setFeedback('');
    setError('');
  };

  return (
    <section className="section section--surface" aria-labelledby="feedback-heading">
      <div className="container">
        <SectionHeader
          eyebrow="Genuine Patient Feedback"
          title="Verified reviews only — zero fabricated testimonials"
          description="On JEEVAN PATH AI, patient reviews are strictly tied to completed appointments so every rating reflects a real visit."
        />

        <div className="feedback-panel">
          <Card padded="lg" className="stack-md">
            <Badge variant="sage">
              <ShieldCheck size={14} />
              Review Integrity Standard
            </Badge>
            <h3 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
              How we keep patient feedback trustworthy
            </h3>
            <ul className="feature-list" style={{ margin: 0 }}>
              <li className="feature-list__item">
                <span className="feature-list__icon" aria-hidden="true">
                  <CheckCircle2 size={16} />
                </span>
                <div>
                  <div className="feature-list__title">Linked to Completed Appointments</div>
                  <p className="feature-list__desc">
                    Only patients who complete a verified in-clinic or online consultation
                    receive an invitation to review their care experience.
                  </p>
                </div>
              </li>
              <li className="feature-list__item">
                <span className="feature-list__icon" aria-hidden="true">
                  <CheckCircle2 size={16} />
                </span>
                <div>
                  <div className="feature-list__title">No Paid Removals or Synthetic Quotes</div>
                  <p className="feature-list__desc">
                    We do not publish placeholder testimonials or allow hospitals to pay for
                    higher star scores.
                  </p>
                </div>
              </li>
              <li className="feature-list__item">
                <span className="feature-list__icon" aria-hidden="true">
                  <CheckCircle2 size={16} />
                </span>
                <div>
                  <div className="feature-list__title">Structured Clinical Clarity</div>
                  <p className="feature-list__desc">
                    Feedback focuses on wait times, communication clarity, and facility hygiene
                    to help other patients choose wisely.
                  </p>
                </div>
              </li>
            </ul>
          </Card>

          <div className="empty-state-box">
            <Badge variant="neutral">Verified Reviews Feed</Badge>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
              No patient reviews yet.
            </h3>
            <p style={{ fontSize: '0.92rem' }}>
              Because JEEVAN PATH AI refuses to display fake testimonials or default 5.0
              ratings, reviews appear only after authenticated patients complete a verified
              appointment.
            </p>
            <div style={{ marginTop: 'var(--space-2)' }}>
              <Button variant="primary" onClick={() => setModalOpen(true)}>
                <MessageSquarePlus size={16} />
                Share platform feedback
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={modalOpen}
        title="Share Platform Feedback"
        onClose={resetAndClose}
      >
        {submitted ? (
          <div className="stack-md">
            <div className="notice-banner notice-banner--sage">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                Thank you, <strong>{name}</strong>. Your feedback has been recorded locally for
                this session and will be routed to the product team once the backend API is
                connected.
              </span>
            </div>
            <Button variant="primary" onClick={resetAndClose}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="stack-md" noValidate>
            <p style={{ fontSize: '0.875rem' }}>
              Tell us which cities, hospitals, or specialties you would like prioritized on
              JEEVAN PATH AI.
            </p>

            <Input
              label="Full Name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <div className="field">
              <label htmlFor="platform-feedback-text" className="field__label">
                Feedback or Suggestion
              </label>
              <textarea
                id="platform-feedback-text"
                className="field__textarea"
                rows={4}
                placeholder="Share what would make finding hospitals or doctors easier for you..."
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              />
            </div>

            {error && (
              <p className="field__error" role="alert">
                {error}
              </p>
            )}

            <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={resetAndClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Submit feedback
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
};
