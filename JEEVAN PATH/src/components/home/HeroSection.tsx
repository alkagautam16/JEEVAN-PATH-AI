import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Stethoscope, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Badge } from '../ui/Badge';
import { MAJOR_CITIES, MEDICAL_SPECIALTIES } from '../../data/platformData';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const [searchMode, setSearchMode] = useState<'hospitals' | 'doctors'>('hospitals');
  const [queryText, setQueryText] = useState('');
  const [location, setLocation] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [validationError, setValidationError] = useState('');

  const specialtyOptions = MEDICAL_SPECIALTIES.map((item) => ({
    value: item.id,
    label: item.name,
  }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedQuery = queryText.trim();
    const trimmedLocation = location.trim();

    if (!trimmedQuery && !trimmedLocation && !specialty) {
      setValidationError(
        'Please enter a hospital or doctor name, select a city, or choose a medical specialty to search.'
      );
      return;
    }

    setValidationError('');
    const params = new URLSearchParams();
    if (trimmedQuery) params.set('q', trimmedQuery);
    if (trimmedLocation) params.set('city', trimmedLocation);
    if (specialty) params.set('specialty', specialty);

    navigate(`/${searchMode}?${params.toString()}`);
  };

  return (
    <section className="editorial-hero" aria-labelledby="hero-heading">
      <div className="container">
        <div className="editorial-hero__grid">
          <div>
            <Badge variant="sage">
              <ShieldCheck size={14} />
              Independent, Verified Healthcare Navigation
            </Badge>

            <h1 id="hero-heading" className="editorial-hero__title">
              Better Healthcare Starts With The Right Choice.
            </h1>

            <p className="editorial-hero__desc">
              Discover trusted hospitals, find the right specialists and book
              consultations with confidence.
            </p>

            <form
              className="hero__search-card"
              onSubmit={handleSubmit}
              noValidate
              aria-label="Search hospitals and doctors"
            >
              <div className="row-wrap" style={{ marginBottom: 'var(--space-4)', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={searchMode === 'hospitals' ? 'btn btn--primary btn--sm' : 'btn btn--ghost btn--sm'}
                  onClick={() => setSearchMode('hospitals')}
                >
                  Find Hospitals
                </button>
                <button
                  type="button"
                  className={searchMode === 'doctors' ? 'btn btn--primary btn--sm' : 'btn btn--ghost btn--sm'}
                  onClick={() => setSearchMode('doctors')}
                >
                  Find Doctors
                </button>
              </div>

              <div className="hero__search-grid">
                <Input
                  label={searchMode === 'hospitals' ? 'Hospital or Care Center' : 'Doctor or Condition'}
                  placeholder={
                    searchMode === 'hospitals'
                      ? 'e.g. Multi-specialty, Cardiac care'
                      : 'e.g. Fever, Cardiology, Spine'
                  }
                  value={queryText}
                  onChange={(e) => {
                    setQueryText(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  icon={<Search size={16} />}
                />

                <Input
                  label="City, Area or PIN Code"
                  placeholder="e.g. Bengaluru, Mumbai, 560001"
                  list="indian-cities-list"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  icon={<MapPin size={16} />}
                />
                <datalist id="indian-cities-list">
                  {MAJOR_CITIES.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>

                <Select
                  label="Treatment / Specialty"
                  placeholderOption="All 22 Specialties"
                  value={specialty}
                  onChange={(e) => {
                    setSpecialty(e.target.value);
                    if (validationError) setValidationError('');
                  }}
                  options={specialtyOptions}
                  icon={<Stethoscope size={16} />}
                />

                <div>
                  <Button type="submit" variant="primary" size="lg" fullWidth>
                    <Search size={17} />
                    Search
                  </Button>
                </div>
              </div>

              {validationError && (
                <p className="field__error" role="alert" style={{ marginTop: '0.75rem' }}>
                  {validationError}
                </p>
              )}

              <div className="hero__search-footer">
                <div className="hero__quick-chips">
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-ink-muted)' }}>
                    Common searches:
                  </span>
                  {['general-physician', 'cardiology', 'orthopedics', 'pediatrics'].map((id) => {
                    const spec = MEDICAL_SPECIALTIES.find((s) => s.id === id);
                    if (!spec) return null;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        className="chip-btn"
                        onClick={() =>
                          navigate(`/${searchMode}?specialty=${encodeURIComponent(spec.id)}`)
                        }
                      >
                        {spec.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </form>

            <div className="hero__trust-row">
              <span className="hero__trust-item">
                <CheckCircle2 size={15} color="#4F6F54" />
                Zero fake reviews or ratings
              </span>
              <span className="hero__trust-item">
                <CheckCircle2 size={15} color="#4F6F54" />
                22 clinical specialties
              </span>
              <span className="hero__trust-item">
                <Lock size={15} color="#244B68" />
                Private WebRTC consultations
              </span>
            </div>
          </div>

          <div className="editorial-hero__media-wrap">
            <div className="editorial-hero__photo">
              <img
                src="/images/hero-doctor-patient-consultation.jpg"
                alt="Doctor interacting naturally with a patient in a bright modern Indian hospital consultation room"
              />
            </div>
            <div className="editorial-hero__photo-caption">
              <span>Calm, verified healthcare guidance — in-clinic and online.</span>
              <Badge variant="blue">In-Clinic &amp; Telehealth</Badge>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
