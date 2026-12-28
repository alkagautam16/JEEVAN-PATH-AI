import React from 'react';
import { Link } from 'react-router-dom';
import { Video, ShieldCheck, Lock, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';

export const OnlineConsultationSection: React.FC = () => {
  return (
    <section className="navy-band" aria-labelledby="online-consult-heading">
      <div className="container">
        <div className="split-feature">
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.34rem 0.8rem',
                borderRadius: '9999px',
                backgroundColor: 'rgba(141, 170, 145, 0.2)',
                color: '#d9eadc',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              <Video size={13} />
              Online Audio &amp; Video Consultation
            </span>

            <h2
              id="online-consult-heading"
              className="section-header__title"
              style={{ marginTop: 'var(--space-4)' }}
            >
              Private consultations from home, built on real WebRTC
            </h2>
            <p className="section-header__desc">
              Review diagnostic reports, discuss follow-up care, or seek specialist
              guidance through participant-only consultation rooms — never recorded by
              default.
            </p>

            <ul className="feature-list">
              <li className="feature-list__item">
                <span
                  className="feature-list__icon"
                  style={{ backgroundColor: 'rgba(250,250,247,0.12)', color: '#FAFAF7' }}
                  aria-hidden="true"
                >
                  <Video size={17} />
                </span>
                <div>
                  <div className="feature-list__title" style={{ color: '#FAFAF7' }}>
                    Audio &amp; HD Video Modes
                  </div>
                  <p className="feature-list__desc">
                    Mute audio, toggle video, or reconnect cleanly with live connection status.
                  </p>
                </div>
              </li>
              <li className="feature-list__item">
                <span
                  className="feature-list__icon"
                  style={{ backgroundColor: 'rgba(250,250,247,0.12)', color: '#FAFAF7' }}
                  aria-hidden="true"
                >
                  <Lock size={17} />
                </span>
                <div>
                  <div className="feature-list__title" style={{ color: '#FAFAF7' }}>
                    Consent-First Privacy
                  </div>
                  <p className="feature-list__desc">
                    Restricted strictly to authenticated appointment participants with zero
                    default recording.
                  </p>
                </div>
              </li>
              <li className="feature-list__item">
                <span
                  className="feature-list__icon"
                  style={{ backgroundColor: 'rgba(250,250,247,0.12)', color: '#FAFAF7' }}
                  aria-hidden="true"
                >
                  <ShieldCheck size={17} />
                </span>
                <div>
                  <div className="feature-list__title" style={{ color: '#FAFAF7' }}>
                    Direct Path to In-Person Care
                  </div>
                  <p className="feature-list__desc">
                    Every consultation room provides immediate access to nearby hospital
                    discovery when in-person evaluation is needed.
                  </p>
                </div>
              </li>
            </ul>

            <div className="row-wrap">
              <Link to="/online-consultation">
                <Button size="lg" className="navy-band__btn">
                  Explore Online Consultation
                  <ArrowRight size={16} />
                </Button>
              </Link>
              <Link to="/appointments">
                <Button size="lg" className="navy-band__btn-outline">
                  Book an Online Slot
                </Button>
              </Link>
            </div>
          </div>

          <div className="navy-band__photo">
            <img
              src="/images/online-video-consultation.jpg"
              alt="Physician consulting a patient over a laptop video call in a calm clinical office"
              loading="lazy"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
