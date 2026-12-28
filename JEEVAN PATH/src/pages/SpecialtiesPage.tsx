import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Building2, UserRoundSearch, RotateCcw } from 'lucide-react';
import {
  MEDICAL_SPECIALTIES,
  SPECIALTY_GROUPS,
  SpecialtyCategoryGroup,
} from '../data/platformData';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { SpecialtyIcon } from '../components/ui/SpecialtyIcon';

export const SpecialtiesPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<'ALL' | SpecialtyCategoryGroup>('ALL');

  const filteredSpecialties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MEDICAL_SPECIALTIES.filter((spec) => {
      const matchesGroup = selectedGroup === 'ALL' || spec.group === selectedGroup;
      if (!matchesGroup) return false;
      if (!q) return true;
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.shortDesc.toLowerCase().includes(q) ||
        spec.commonConditions.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedGroup]);

  const handleReset = () => {
    setSearchQuery('');
    setSelectedGroup('ALL');
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Badge variant="blue">Medical Specialties Directory</Badge>
          <h1 className="page-hero__title">
            All {MEDICAL_SPECIALTIES.length} Medical Specialties
          </h1>
          <p className="page-hero__desc">
            Search by specialty name or everyday symptoms (such as fever, cold, cough,
            weakness, heart care, or skin health) to connect directly with relevant doctors
            and hospitals.
          </p>

          <div
            className="hero__search-card"
            style={{ marginTop: 'var(--space-6)' }}
          >
            <div className="stack-md">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto',
                  gap: 'var(--space-3)',
                  alignItems: 'end',
                }}
              >
                <Input
                  label="Search Specialties or Symptoms"
                  placeholder="e.g. Cardiology, General Physician, fever, cough, ENT, Physiotherapy..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  icon={<Search size={16} />}
                />
                {(searchQuery || selectedGroup !== 'ALL') && (
                  <Button type="button" variant="secondary" size="lg" onClick={handleReset}>
                    <RotateCcw size={15} />
                    Reset
                  </Button>
                )}
              </div>

              <div className="row-wrap" role="group" aria-label="Filter specialties by care group">
                <button
                  type="button"
                  className={
                    selectedGroup === 'ALL'
                      ? 'btn btn--primary btn--sm'
                      : 'btn btn--secondary btn--sm'
                  }
                  onClick={() => setSelectedGroup('ALL')}
                >
                  All Specialties ({MEDICAL_SPECIALTIES.length})
                </button>
                {SPECIALTY_GROUPS.map((group) => {
                  const count = MEDICAL_SPECIALTIES.filter((s) => s.group === group).length;
                  const active = selectedGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      className={active ? 'btn btn--primary btn--sm' : 'btn btn--secondary btn--sm'}
                      onClick={() => setSelectedGroup(group)}
                    >
                      {group} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {!searchQuery && selectedGroup === 'ALL' && (
            <div className="specialty-spotlight-grid" style={{ marginBottom: 'var(--space-2)' }}>
              <div className="specialty-spotlight">
                <div className="specialty-spotlight__img">
                  <img
                    src="/images/hospital-diagnostics-lab.jpg"
                    alt="Clinical diagnostic laboratory and preventive medicine testing environment"
                    loading="lazy"
                  />
                </div>
                <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
                  <Badge variant="sage">Primary Care &amp; Fever</Badge>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                    General Physician &amp; Internal Medicine
                  </h2>
                  <p style={{ fontSize: '0.84rem' }}>
                    First-line consultations for fever, cold, cough, weakness, and chronic checkups.
                  </p>
                  <div className="row-wrap" style={{ marginTop: 'auto' }}>
                    <Link to="/doctors?specialty=general-physician" className="btn btn--primary btn--sm">
                      Find Doctors
                    </Link>
                    <Link to="/hospitals?specialty=general-physician" className="btn btn--secondary btn--sm">
                      Find Hospitals
                    </Link>
                  </div>
                </div>
              </div>

              <div className="specialty-spotlight">
                <div className="specialty-spotlight__img">
                  <img
                    src="/images/specialty-cardiology-care.jpg"
                    alt="Preventive cardiology and specialist care clinical setting"
                    loading="lazy"
                  />
                </div>
                <div style={{ padding: 'var(--space-5)' }} className="stack-sm">
                  <Badge variant="blue">Specialist Care</Badge>
                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                    Cardiology, Orthopedics &amp; 20+ Specialties
                  </h2>
                  <p style={{ fontSize: '0.84rem' }}>
                    Compare verified hospital departments and specialists across every major discipline.
                  </p>
                  <div className="row-wrap" style={{ marginTop: 'auto' }}>
                    <Link to="/doctors?specialty=cardiology" className="btn btn--primary btn--sm">
                      Cardiology Doctors
                    </Link>
                    <Link to="/hospitals?specialty=orthopedics" className="btn btn--secondary btn--sm">
                      Ortho Hospitals
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <p style={{ fontSize: '0.9rem', color: 'var(--color-ink-secondary)' }}>
              Showing <strong>{filteredSpecialties.length}</strong> of{' '}
              <strong>{MEDICAL_SPECIALTIES.length}</strong> medical specialties
              {selectedGroup !== 'ALL' ? ` in ${selectedGroup}` : ''}
              {searchQuery.trim() ? ` matching “${searchQuery.trim()}”` : ''}
            </p>
          </div>

          {filteredSpecialties.length === 0 ? (
            <div className="empty-state-box">
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                No matching specialties found
              </h2>
              <p style={{ fontSize: '0.92rem' }}>
                Try searching by a broader term like “General Physician”, “Cardiology”,
                “fever”, or clear your active filter.
              </p>
              <div>
                <Button variant="primary" onClick={handleReset}>
                  Show all {MEDICAL_SPECIALTIES.length} specialties
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid-3">
              {filteredSpecialties.map((spec) => (
                <Card
                  key={spec.id}
                  interactive
                  padded="md"
                  className="stack-sm"
                  style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                >
                  <div
                    className="row-wrap"
                    style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                  >
                    <span className="service-card__icon" aria-hidden="true">
                      <SpecialtyIcon name={spec.icon} size={20} />
                    </span>
                    <Badge variant="neutral">{spec.group}</Badge>
                  </div>

                  <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: '0.25rem' }}>
                    {spec.name}
                  </h2>

                  <p style={{ fontSize: '0.885rem', lineHeight: 1.55 }}>{spec.shortDesc}</p>

                  <div className="row-wrap" style={{ gap: '0.4rem', marginTop: '0.2rem' }}>
                    {spec.commonConditions.map((cond) => (
                      <Badge key={cond} variant="sage">
                        {cond}
                      </Badge>
                    ))}
                  </div>

                  <div
                    className="media-card__footer"
                    style={{ marginTop: 'auto', paddingTop: 'var(--space-4)' }}
                  >
                    <Link
                      to={`/doctors?specialty=${encodeURIComponent(spec.id)}`}
                      className="btn btn--primary btn--sm"
                      style={{ flex: 1 }}
                    >
                      <UserRoundSearch size={14} />
                      Find Doctors
                    </Link>
                    <Link
                      to={`/hospitals?specialty=${encodeURIComponent(spec.id)}`}
                      className="btn btn--secondary btn--sm"
                      style={{ flex: 1 }}
                    >
                      <Building2 size={14} />
                      Find Hospitals
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
};
