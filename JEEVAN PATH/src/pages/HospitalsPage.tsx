import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Stethoscope,
  Crosshair,
  Navigation,
  Phone,
  Star,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  ArrowRight,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { MAJOR_CITIES, MEDICAL_SPECIALTIES } from '../data/platformData';
import { ALL_HOSPITAL_FACILITIES, ALL_HOSPITAL_TYPES } from '../data/demoHospitals';
import {
  GeoCoordinates,
  Hospital,
  HospitalFacility,
  HospitalFilters,
  HospitalType,
} from '../types/hospital';
import {
  discoverHospitals,
  DiscoveryResult,
  isGoogleMapsConfigured,
} from '../services/hospitalDiscoveryService';
import {
  applyHospitalFilters,
  rankHospitals,
} from '../services/hospitalRecommendation';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { SkeletonCard } from '../components/ui/Skeleton';

function mapLegacyTypeParam(typeParam: string | null): HospitalType | 'ALL' {
  if (!typeParam) return 'ALL';
  const normalized = typeParam.toLowerCase();
  if (normalized === 'multispecialty') return 'Multi-Specialty Hospital';
  if (normalized === 'specialty-center') return 'Specialty Center';
  if (normalized === 'diagnostics') return 'Diagnostics & Clinic';
  const exact = ALL_HOSPITAL_TYPES.find((t) => t.toLowerCase() === normalized);
  return exact || 'ALL';
}

export const HospitalsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Patient Input State
  const [hospitalQuery, setHospitalQuery] = useState(searchParams.get('q') || '');
  const [locationQuery, setLocationQuery] = useState(searchParams.get('city') || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || '');
  const [userCoords, setUserCoords] = useState<GeoCoordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle');
  const [gpsMessage, setGpsMessage] = useState('');

  // Filter State
  const [hospitalType, setHospitalType] = useState<HospitalType | 'ALL'>(
    mapLegacyTypeParam(searchParams.get('type'))
  );
  const [selectedFacilities, setSelectedFacilities] = useState<HospitalFacility[]>([]);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);

  // Discovery Results State
  const [loading, setLoading] = useState(false);
  const [discovery, setDiscovery] = useState<DiscoveryResult | null>(null);

  const specialtyOptions = useMemo(
    () => MEDICAL_SPECIALTIES.map((s) => ({ value: s.id, label: s.name })),
    []
  );

  const specialtyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    MEDICAL_SPECIALTIES.forEach((s) => map.set(s.id, s.name));
    return map;
  }, []);

  // Sync URL params into discovery search
  useEffect(() => {
    let active = true;
    const runSearch = async () => {
      setLoading(true);
      const result = await discoverHospitals({
        hospitalQuery: searchParams.get('q') || '',
        locationQuery: searchParams.get('city') || '',
        specialty: searchParams.get('specialty') || '',
        userCoords,
      });
      if (active) {
        setDiscovery(result);
        setLoading(false);
      }
    };
    runSearch();
    return () => {
      active = false;
    };
  }, [searchParams, userCoords]);

  const rawHospitals: Hospital[] = discovery?.hospitals || [];

  const hasGenuineRatings = useMemo(
    () => rawHospitals.some((h) => h.genuineRating !== null),
    [rawHospitals]
  );

  const hasGenuineDistances = useMemo(
    () => rawHospitals.some((h) => h.distanceKm !== null),
    [rawHospitals]
  );

  const activeFilters: HospitalFilters = useMemo(
    () => ({
      specialty,
      maxDistanceKm: hasGenuineDistances ? maxDistanceKm : null,
      hospitalType,
      facilities: selectedFacilities,
      minRating: hasGenuineRatings ? minRating : null,
    }),
    [
      specialty,
      maxDistanceKm,
      hospitalType,
      selectedFacilities,
      minRating,
      hasGenuineDistances,
      hasGenuineRatings,
    ]
  );

  const rankedResults = useMemo(() => {
    const filtered = applyHospitalFilters(rawHospitals, activeFilters);
    return rankHospitals(filtered, activeFilters);
  }, [rawHospitals, activeFilters]);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const next = new URLSearchParams();
    if (hospitalQuery.trim()) next.set('q', hospitalQuery.trim());
    if (locationQuery.trim()) next.set('city', locationQuery.trim());
    if (specialty) next.set('specialty', specialty);
    if (hospitalType !== 'ALL') next.set('type', hospitalType);
    setSearchParams(next);
  };

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('denied');
      setGpsMessage('Geolocation is not supported by your browser.');
      return;
    }

    setGpsStatus('requesting');
    setGpsMessage('Requesting current location permission...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: GeoCoordinates = {
          lat: Number(position.coords.latitude.toFixed(5)),
          lng: Number(position.coords.longitude.toFixed(5)),
        };
        setUserCoords(coords);
        setGpsStatus('granted');
        setGpsMessage(
          isGoogleMapsConfigured()
            ? `GPS active (${coords.lat}, ${coords.lng}) — computing live distances & ETAs.`
            : `GPS active (${coords.lat}, ${coords.lng}). Connect Google Maps Routes API for live travel distances & ETAs.`
        );
      },
      () => {
        setGpsStatus('denied');
        setGpsMessage(
          'Location permission was declined or unavailable. You can still search by city, area, or PIN code.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleClearGps = () => {
    setUserCoords(null);
    setGpsStatus('idle');
    setGpsMessage('');
    setMaxDistanceKm(null);
  };

  const toggleFacility = (facility: HospitalFacility) => {
    setSelectedFacilities((prev) =>
      prev.includes(facility)
        ? prev.filter((item) => item !== facility)
        : [...prev, facility]
    );
  };

  const handleResetAll = () => {
    setHospitalQuery('');
    setLocationQuery('');
    setSpecialty('');
    setHospitalType('ALL');
    setSelectedFacilities([]);
    setMaxDistanceKm(null);
    setMinRating(null);
    setSearchParams({});
  };

  const activeFilterCount =
    (specialty ? 1 : 0) +
    (hospitalType !== 'ALL' ? 1 : 0) +
    selectedFacilities.length +
    (maxDistanceKm !== null && hasGenuineDistances ? 1 : 0) +
    (minRating !== null && hasGenuineRatings ? 1 : 0);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <Badge variant="blue">Hospital Discovery &amp; Recommendation</Badge>
            <Badge variant={discovery?.mode === 'live-google-maps' ? 'sage' : 'coral'}>
              {discovery?.mode === 'live-google-maps'
                ? 'Live Google Maps Places & Routes'
                : 'Demonstration Data Mode'}
            </Badge>
          </div>

          <h1 className="page-hero__title">Find &amp; Compare Suitable Hospitals</h1>
          <p className="page-hero__desc">
            Search by city, area, or PIN code, optionally share your GPS location, and
            select a required treatment or specialty. Results are ranked by specialty
            match, facilities, distance, and verified information.
          </p>

          <form
            onSubmit={handleSearchSubmit}
            className="hero__search-card"
            style={{ marginTop: 'var(--space-6)' }}
            noValidate
          >
            <div className="hero__search-grid">
              <Input
                label="City, Area, or PIN Code"
                placeholder="e.g. Bengaluru, Indiranagar, 560001, Mumbai"
                list="discovery-cities"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                icon={<MapPin size={16} />}
              />
              <datalist id="discovery-cities">
                {MAJOR_CITIES.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>

              <Select
                label="Required Treatment or Specialty"
                placeholderOption="All 22 Specialties"
                value={specialty}
                onChange={(e) => {
                  const val = e.target.value;
                  setSpecialty(val);
                  const next = new URLSearchParams(searchParams);
                  if (val) next.set('specialty', val);
                  else next.delete('specialty');
                  setSearchParams(next);
                }}
                options={specialtyOptions}
                icon={<Stethoscope size={16} />}
              />

              <Input
                label="Hospital Name or Keyword (Optional)"
                placeholder="e.g. Multi-specialty, Cardiac, Oncology"
                value={hospitalQuery}
                onChange={(e) => setHospitalQuery(e.target.value)}
                icon={<Search size={16} />}
              />

              <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
                <Button type="submit" variant="primary" size="lg" style={{ flex: 1 }}>
                  <Search size={16} />
                  Search Hospitals
                </Button>
                {userCoords ? (
                  <Button
                    type="button"
                    variant="sage"
                    size="lg"
                    onClick={handleClearGps}
                    title="Clear current GPS location"
                  >
                    <Crosshair size={16} />
                    GPS Active
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={handleRequestGps}
                    disabled={gpsStatus === 'requesting'}
                  >
                    <Crosshair size={16} />
                    {gpsStatus === 'requesting' ? 'Locating...' : 'Use Current Location'}
                  </Button>
                )}
              </div>
            </div>

            {gpsMessage && (
              <p
                className={gpsStatus === 'denied' ? 'field__error' : 'field__hint'}
                style={{ marginTop: '0.75rem' }}
                role="status"
              >
                {gpsMessage}
              </p>
            )}
          </form>
        </div>
      </section>

      <section className="section">
        <div className="container stack-md">
          {discovery?.mode === 'demonstration' && (
            <div className="demo-banner" role="note">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Demonstration Data:</strong> {discovery.notice} Addresses,
                distances, ETAs, and ratings are never invented.
              </span>
            </div>
          )}

          <div className="discovery-layout">
            {/* Filter Sidebar */}
            <aside aria-label="Hospital Filters">
              <Card padded="md" className="filter-panel">
                <div
                  className="row-wrap"
                  style={{
                    justifyContent: 'space-between',
                    marginBottom: 'var(--space-4)',
                  }}
                >
                  <span
                    className="row-wrap"
                    style={{ fontWeight: 700, fontSize: '0.95rem', gap: '0.45rem' }}
                  >
                    <SlidersHorizontal size={16} color="#244B68" />
                    Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                  </span>
                  {(activeFilterCount > 0 || locationQuery || hospitalQuery) && (
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="btn btn--ghost btn--sm"
                      style={{ padding: '0.3rem 0.5rem' }}
                    >
                      <RotateCcw size={13} />
                      Reset
                    </button>
                  )}
                </div>

                {/* 1. Specialty */}
                <div className="filter-group">
                  <div className="filter-group__title">Specialty</div>
                  <Select
                    aria-label="Filter by specialty"
                    placeholderOption="All Specialties"
                    value={specialty}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSpecialty(val);
                      const next = new URLSearchParams(searchParams);
                      if (val) next.set('specialty', val);
                      else next.delete('specialty');
                      setSearchParams(next);
                    }}
                    options={specialtyOptions}
                  />
                </div>

                {/* 2. Hospital Type */}
                <div className="filter-group">
                  <div className="filter-group__title">Hospital Type</div>
                  <Select
                    aria-label="Filter by hospital type"
                    value={hospitalType}
                    onChange={(e) =>
                      setHospitalType(e.target.value as HospitalType | 'ALL')
                    }
                    options={[
                      { value: 'ALL', label: 'All Hospital Types' },
                      ...ALL_HOSPITAL_TYPES.map((t) => ({ value: t, label: t })),
                    ]}
                  />
                </div>

                {/* 3. Distance */}
                <div className="filter-group">
                  <div className="filter-group__title">Distance</div>
                  <Select
                    aria-label="Filter by maximum distance"
                    value={maxDistanceKm === null ? '' : String(maxDistanceKm)}
                    disabled={!hasGenuineDistances}
                    onChange={(e) =>
                      setMaxDistanceKm(e.target.value ? Number(e.target.value) : null)
                    }
                    options={[
                      { value: '', label: 'Any Distance' },
                      { value: '5', label: 'Within 5 km' },
                      { value: '10', label: 'Within 10 km' },
                      { value: '25', label: 'Within 25 km' },
                    ]}
                  />
                  {!hasGenuineDistances && (
                    <p className="field__hint" style={{ marginTop: '0.45rem' }}>
                      Enable GPS with Google Maps Routes API to filter by real travel
                      distance.
                    </p>
                  )}
                </div>

                {/* 4. Available Facilities */}
                <div className="filter-group">
                  <div className="filter-group__title">Available Facilities</div>
                  <div className="facility-check-list">
                    {ALL_HOSPITAL_FACILITIES.map((facility) => (
                      <label key={facility} className="facility-check">
                        <input
                          type="checkbox"
                          checked={selectedFacilities.includes(facility)}
                          onChange={() => toggleFacility(facility)}
                        />
                        <span>{facility}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 5. Rating (only if genuine rating data exists) */}
                <div className="filter-group">
                  <div className="filter-group__title">Genuine Patient Rating</div>
                  {hasGenuineRatings ? (
                    <Select
                      aria-label="Filter by minimum genuine rating"
                      value={minRating === null ? '' : String(minRating)}
                      onChange={(e) =>
                        setMinRating(e.target.value ? Number(e.target.value) : null)
                      }
                      options={[
                        { value: '', label: 'Any Rating' },
                        { value: '4.5', label: '4.5+ stars' },
                        { value: '4.0', label: '4.0+ stars' },
                        { value: '3.5', label: '3.5+ stars' },
                      ]}
                    />
                  ) : (
                    <p className="field__hint">
                      Rating filter activates automatically when genuine Google Places or
                      verified visit ratings are available.
                    </p>
                  )}
                </div>
              </Card>
            </aside>

            {/* Results Column */}
            <div className="stack-md">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    {loading
                      ? 'Searching hospitals...'
                      : `${rankedResults.length} ${
                          rankedResults.length === 1 ? 'Hospital' : 'Hospitals'
                        } Found`}
                  </h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--color-ink-muted)' }}>
                    Ranked by: 1. Specialty match &rarr; 2. Required facilities &rarr; 3.
                    Distance &rarr; 4. Verified info
                  </p>
                </div>

                <div className="row-wrap">
                  {locationQuery.trim() && (
                    <Badge variant="blue">Location: {locationQuery.trim()}</Badge>
                  )}
                  {specialty && (
                    <Badge variant="sage">
                      Specialty: {specialtyNameMap.get(specialty) || specialty}
                    </Badge>
                  )}
                </div>
              </div>

              {loading ? (
                <div className="stack-md">
                  <SkeletonCard lines={4} />
                  <SkeletonCard lines={4} />
                </div>
              ) : rankedResults.length === 0 ? (
                <div className="empty-state-box">
                  <Badge variant="neutral">No Matching Hospitals</Badge>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                    No hospitals matched your current location and filter criteria
                  </h3>
                  <p style={{ fontSize: '0.92rem' }}>
                    JEEVAN PATH AI does not fabricate results when no verified or
                    demonstration records match. Try clearing a facility filter, searching
                    another city (e.g. Bengaluru, Mumbai, New Delhi, Hyderabad, Pune), or
                    connecting the Google Maps Places API for live nationwide coverage.
                  </p>
                  <div className="row-wrap">
                    <Button variant="primary" onClick={handleResetAll}>
                      <RotateCcw size={15} />
                      Clear all filters
                    </Button>
                    <Link to="/about#contact" className="btn btn--secondary">
                      Suggest a hospital
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="stack-md">
                  {rankedResults.map((entry, index) => {
                    const { hospital, reasons } = entry;
                    const mapsDirectionsUrl = hospital.coordinates
                      ? `https://www.google.com/maps/dir/?api=1&destination=${hospital.coordinates.lat},${hospital.coordinates.lng}`
                      : null;

                    return (
                      <Card
                        key={hospital.id}
                        interactive
                        className="hospital-result-card"
                      >
                        <div className="hospital-result-card__media">
                          <img
                            src={hospital.photoUrl}
                            alt={hospital.photoAlt}
                            className="hospital-result-card__img"
                            loading="lazy"
                          />
                        </div>

                        <div className="hospital-result-card__body">
                          <div
                            className="row-wrap"
                            style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                          >
                            <div className="row-wrap" style={{ gap: '0.45rem' }}>
                              <Badge variant="blue">#{index + 1} Recommended</Badge>
                              <Badge variant="neutral">{hospital.hospitalType}</Badge>
                              {hospital.isDemonstration && (
                                <Badge variant="coral">Demonstration Data</Badge>
                              )}
                              {!hospital.isDemonstration && hospital.verifiedInfo && (
                                <Badge variant="sage">
                                  <ShieldCheck size={13} />
                                  Verified
                                </Badge>
                              )}
                            </div>

                            {/* Genuine Patient Rating (if available) */}
                            {hospital.genuineRating !== null ? (
                              <Badge variant="sage">
                                <Star size={13} />
                                {hospital.genuineRating.toFixed(1)}
                                {hospital.genuineRatingCount !== null
                                  ? ` (${hospital.genuineRatingCount})`
                                  : ''}
                              </Badge>
                            ) : (
                              <span
                                style={{
                                  fontSize: '0.75rem',
                                  color: 'var(--color-ink-muted)',
                                }}
                              >
                                No genuine rating yet
                              </span>
                            )}
                          </div>

                          <h3 style={{ fontSize: '1.22rem', fontWeight: 700 }}>
                            {hospital.name}
                          </h3>

                          {/* Recommendation Reasons */}
                          <div className="row-wrap" style={{ gap: '0.4rem' }}>
                            {reasons.map((reason) => (
                              <span
                                key={reason}
                                style={{
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  color: 'var(--color-accent-sage-dark)',
                                  backgroundColor: 'var(--color-accent-sage-soft)',
                                  padding: '0.2rem 0.55rem',
                                  borderRadius: '9999px',
                                }}
                              >
                                {reason}
                              </span>
                            ))}
                          </div>

                          {/* Actual Address, Distance, Route/ETA, Contact */}
                          <div className="hospital-meta-grid">
                            <div className="hospital-meta-item">
                              <MapPin size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span>
                                {hospital.actualAddress
                                  ? hospital.actualAddress
                                  : `${hospital.area}, ${hospital.city} (${hospital.pinCode}) — Live street address via Google Places API`}
                              </span>
                            </div>

                            <div className="hospital-meta-item">
                              <Navigation size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span>
                                {hospital.distanceKm !== null
                                  ? `${hospital.distanceKm.toFixed(1)} km away`
                                  : 'Distance: Requires GPS & Routes API'}
                              </span>
                            </div>

                            <div className="hospital-meta-item">
                              <Clock size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span>
                                {hospital.routeSummary
                                  ? hospital.routeSummary
                                  : 'Route / ETA: Available with live Routes API'}
                              </span>
                            </div>

                            <div className="hospital-meta-item">
                              <Phone size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                              <span>
                                {hospital.contactPhone
                                  ? hospital.contactPhone
                                  : 'Contact: Verified upon live API / onboarding'}
                              </span>
                            </div>
                          </div>

                          {/* Specialties */}
                          <div>
                            <div
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                color: 'var(--color-ink-muted)',
                                marginBottom: '0.35rem',
                              }}
                            >
                              Available Specialties
                            </div>
                            <div className="row-wrap" style={{ gap: '0.35rem' }}>
                              {hospital.specialties.slice(0, 6).map((specId) => (
                                <Badge
                                  key={specId}
                                  variant={specId === specialty ? 'sage' : 'neutral'}
                                >
                                  {specialtyNameMap.get(specId) || specId}
                                </Badge>
                              ))}
                              {hospital.specialties.length > 6 && (
                                <Badge variant="neutral">
                                  +{hospital.specialties.length - 6} more
                                </Badge>
                              )}
                            </div>
                          </div>

                          {/* Facilities */}
                          {hospital.facilities.length > 0 && (
                            <div>
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.05em',
                                  color: 'var(--color-ink-muted)',
                                  marginBottom: '0.35rem',
                                }}
                              >
                                Facilities
                              </div>
                              <div className="row-wrap" style={{ gap: '0.35rem' }}>
                                {hospital.facilities.map((fac) => (
                                  <Badge
                                    key={fac}
                                    variant={
                                      selectedFacilities.includes(fac) ? 'blue' : 'neutral'
                                    }
                                  >
                                    {fac}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Actions */}
                          <div
                            className="media-card__footer"
                            style={{ marginTop: '0.25rem' }}
                          >
                              <Link
                                to={`/hospitals/${encodeURIComponent(hospital.id)}`}
                                state={{ hospital }}
                                className="btn btn--primary btn--sm"
                              >
                                View Hospital
                                <ArrowRight size={14} />
                              </Link>

                            {mapsDirectionsUrl && (
                              <a
                                href={mapsDirectionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn--secondary btn--sm"
                              >
                                <Navigation size={14} />
                                Open Route
                              </a>
                            )}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
