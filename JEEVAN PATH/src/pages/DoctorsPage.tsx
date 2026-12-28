import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, Stethoscope, Video, Info, RotateCcw } from 'lucide-react';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { Doctor } from '../types/hospital';
import { fetchDoctorsFromDb } from '../services/apiClient';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { DoctorCard } from '../components/doctors/DoctorCard';
import { SkeletonGrid } from '../components/ui/Skeleton';

export const DoctorsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [doctorQuery, setDoctorQuery] = useState(searchParams.get('q') || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || '');
  const [mode, setMode] = useState(searchParams.get('mode') || '');
  const [error, setError] = useState('');

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  const activeQuery = searchParams.get('q') || '';
  const activeSpecialty = searchParams.get('specialty') || '';
  const activeHospitalId = searchParams.get('hospitalId') || '';
  const activeMode = searchParams.get('mode') || '';

  const specialtyOptions = MEDICAL_SPECIALTIES.map((s) => ({
    value: s.id,
    label: s.name,
  }));

  const modeOptions = [
    { value: 'in-clinic', label: 'In-Clinic Visit' },
    { value: 'online', label: 'Online Audio/Video' },
  ];

  useEffect(() => {
    let active = true;
    const loadDoctors = async () => {
      setLoading(true);
      setApiError('');
      try {
        const list = await fetchDoctorsFromDb({
          q: activeQuery,
          specialty: activeSpecialty,
          hospitalId: activeHospitalId,
          mode: activeMode,
        });
        if (active) setDoctors(list);
      } catch {
        if (active) {
          setDoctors([]);
          setApiError('Unable to reach the doctor directory database service.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDoctors();
    return () => {
      active = false;
    };
  }, [activeQuery, activeSpecialty, activeHospitalId, activeMode]);

  const handleFilter = (event: React.FormEvent) => {
    event.preventDefault();
    if (!doctorQuery.trim() && !specialty && !mode) {
      setError('Enter a doctor name, choose a specialty, or select a consultation mode.');
      return;
    }
    setError('');
    const next = new URLSearchParams();
    if (doctorQuery.trim()) next.set('q', doctorQuery.trim());
    if (specialty) next.set('specialty', specialty);
    if (mode) next.set('mode', mode);
    if (activeHospitalId) next.set('hospitalId', activeHospitalId);
    setSearchParams(next);
  };

  const handleReset = () => {
    setDoctorQuery('');
    setSpecialty('');
    setMode('');
    setError('');
    setSearchParams({});
  };

  const activeSpecialtyLabel =
    MEDICAL_SPECIALTIES.find((s) => s.id === activeSpecialty)?.name || activeSpecialty;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Badge variant="sage">Doctor Discovery</Badge>
          <h1 className="page-hero__title">Explore Verified Medical Specialists</h1>
          <p className="page-hero__desc">
            Connected directly to the JEEVAN PATH AI provider database. Only verified
            doctors with confirmed qualifications, hospital affiliations, and schedules
            receive a verified label.
          </p>

          <form
            onSubmit={handleFilter}
            className="hero__search-card"
            style={{ marginTop: 'var(--space-6)' }}
            noValidate
          >
            <div className="hero__search-grid">
              <Input
                label="Doctor Name, Qualification or Hospital"
                placeholder="Search verified doctor profiles"
                value={doctorQuery}
                onChange={(e) => setDoctorQuery(e.target.value)}
                icon={<Search size={16} />}
              />
              <Select
                label="Specialization"
                placeholderOption="All 22 Specialties"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                options={specialtyOptions}
                icon={<Stethoscope size={16} />}
              />
              <Select
                label="Consultation Mode"
                placeholderOption="Any Mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                options={modeOptions}
                icon={<Video size={16} />}
              />
              <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
                <Button type="submit" variant="primary" size="lg" style={{ flex: 1 }}>
                  Filter Doctors
                </Button>
                {(activeSpecialty || activeMode || activeQuery || activeHospitalId) && (
                  <Button type="button" variant="secondary" size="lg" onClick={handleReset}>
                    <RotateCcw size={15} />
                    Clear
                  </Button>
                )}
              </div>
            </div>
            {error && (
              <p className="field__error" role="alert" style={{ marginTop: '0.75rem' }}>
                {error}
              </p>
            )}
          </form>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {(activeQuery || activeSpecialty || activeMode || activeHospitalId) && (
            <div className="row-wrap">
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>Active filters:</span>
              {activeQuery && <Badge variant="blue">Query: {activeQuery}</Badge>}
              {activeSpecialty && <Badge variant="sage">Specialty: {activeSpecialtyLabel}</Badge>}
              {activeHospitalId && <Badge variant="neutral">Hospital ID: {activeHospitalId}</Badge>}
              {activeMode && (
                <Badge variant="neutral">
                  Mode: {activeMode === 'online' ? 'Online Audio/Video' : 'In-Clinic Visit'}
                </Badge>
              )}
            </div>
          )}

          <div className="notice-banner notice-banner--sage">
            <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              <strong>Data Integrity Guarantee:</strong> JEEVAN PATH AI does not invent
              doctor names, degrees, years of experience, hospital affiliations, or
              consultation slots. Only records stored in the database are displayed here.
            </span>
          </div>

          {loading ? (
            <SkeletonGrid count={4} columns={2} />
          ) : apiError ? (
            <div className="empty-state-box">
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                Information not available
              </h2>
              <p style={{ fontSize: '0.92rem' }}>{apiError}</p>
            </div>
          ) : doctors.length === 0 ? (
            <div className="empty-state-box">
              <Badge variant="neutral">Database Directory</Badge>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>
                Information not available
              </h2>
              <p style={{ fontSize: '0.93rem' }}>
                No verified doctor profiles match your current filters in the JEEVAN PATH AI
                database yet. Once physicians complete credential and hospital affiliation
                verification, their profiles, timings, and available slots will appear here.
              </p>
              <div className="row-wrap">
                {(activeQuery || activeSpecialty || activeMode || activeHospitalId) && (
                  <Button variant="primary" onClick={handleReset}>
                    Clear filters
                  </Button>
                )}
                <Link to="/about#contact" className="btn btn--secondary">
                  Register as a verified doctor
                </Link>
                <Link to="/hospitals" className="btn btn--ghost">
                  Explore hospitals
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid-2">
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
};
