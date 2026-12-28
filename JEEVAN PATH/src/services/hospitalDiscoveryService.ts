import {
  GeoCoordinates,
  Hospital,
  HospitalSearchInput,
} from '../types/hospital';
import { DEMO_HOSPITALS } from '../data/demoHospitals';
import { MEDICAL_SPECIALTIES } from '../data/platformData';
import { fetchHospitalsFromDb } from './apiClient';

export interface DiscoveryResult {
  hospitals: Hospital[];
  mode: 'live-google-maps' | 'demonstration';
  apiConfigured: boolean;
  notice?: string;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export function isGoogleMapsConfigured(): boolean {
  return GOOGLE_MAPS_API_KEY.length > 0;
}

interface GooglePlaceItem {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  photos?: { name?: string }[];
  types?: string[];
}

async function computeRouteDistanceAndEta(
  origin: GeoCoordinates,
  destination: GeoCoordinates
): Promise<{ distanceKm: number; etaMinutes: number } | null> {
  try {
    const response = await fetch(
      'https://routes.googleapis.com/directions/v2:computeRoutes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
          'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
        },
        body: JSON.stringify({
          origin: {
            location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
          },
          destination: {
            location: { latLng: { latitude: destination.lat, longitude: destination.lng } },
          },
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_AWARE',
        }),
      }
    );

    if (!response.ok) return null;
    const data = (await response.json()) as {
      routes?: { distanceMeters?: number; duration?: string }[];
    };
    const route = data.routes?.[0];
    if (!route || typeof route.distanceMeters !== 'number' || !route.duration) {
      return null;
    }

    const seconds = Number.parseInt(route.duration.replace('s', ''), 10);
    if (!Number.isFinite(seconds)) return null;

    return {
      distanceKm: Number((route.distanceMeters / 1000).toFixed(1)),
      etaMinutes: Math.max(1, Math.round(seconds / 60)),
    };
  } catch {
    return null;
  }
}

async function searchLiveGooglePlaces(
  input: HospitalSearchInput
): Promise<DiscoveryResult> {
  const specialtyName =
    MEDICAL_SPECIALTIES.find((s) => s.id === input.specialty)?.name || '';

  const textQueryParts = [
    input.hospitalQuery.trim(),
    specialtyName ? `${specialtyName} hospital` : 'hospital',
    input.locationQuery.trim() ? `in ${input.locationQuery.trim()}` : '',
  ].filter(Boolean);

  const body: Record<string, unknown> = {
    textQuery: textQueryParts.join(' '),
    includedType: 'hospital',
    maxResultCount: 12,
  };

  if (input.userCoords) {
    body.locationBias = {
      circle: {
        center: {
          latitude: input.userCoords.lat,
          longitude: input.userCoords.lng,
        },
        radius: 15000,
      },
    };
  }

  const response = await fetch(
    'https://places.googleapis.com/v1/places:searchText',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.photos,places.types',
      },
      body: JSON.stringify(body),
    }
  );

  if (!response.ok) {
    throw new Error(`Google Places API returned status ${response.status}`);
  }

  const data = (await response.json()) as { places?: GooglePlaceItem[] };
  const places = data.places || [];

  const hospitals = await Promise.all(
    places.map(async (place): Promise<Hospital> => {
      const coords =
        typeof place.location?.latitude === 'number' &&
        typeof place.location?.longitude === 'number'
          ? { lat: place.location.latitude, lng: place.location.longitude }
          : null;

      let distanceKm: number | null = null;
      let etaMinutes: number | null = null;
      let routeSummary: string | null = null;

      if (input.userCoords && coords) {
        const route = await computeRouteDistanceAndEta(input.userCoords, coords);
        if (route) {
          distanceKm = route.distanceKm;
          etaMinutes = route.etaMinutes;
          routeSummary = `Est. ${route.etaMinutes} min drive (${route.distanceKm} km)`;
        }
      }

      const photoName = place.photos?.[0]?.name;
      const photoUrl = photoName
        ? `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=900&key=${encodeURIComponent(
            GOOGLE_MAPS_API_KEY
          )}`
        : '/images/hospital-multispecialty-exterior.jpg';

      return {
        id: place.id,
        name: place.displayName?.text || 'Unnamed Hospital',
        hospitalType: 'Multi-Specialty Hospital',
        city: input.locationQuery.trim() || 'Nearby',
        area: '',
        pinCode: '',
        actualAddress: place.formattedAddress || null,
        coordinates: coords,
        distanceKm,
        etaMinutes,
        routeSummary,
        specialties: input.specialty ? [input.specialty] : [],
        facilities: [],
        photoUrl,
        photoAlt: `${place.displayName?.text || 'Hospital'} facility photograph`,
        contactPhone: place.nationalPhoneNumber || null,
        websiteUrl: place.websiteUri || null,
        genuineRating: typeof place.rating === 'number' ? place.rating : null,
        genuineRatingCount:
          typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
        ratingSource: typeof place.rating === 'number' ? 'Google Places' : null,
        verifiedInfo: Boolean(place.formattedAddress),
        isDemonstration: false,
        dataSourceLabel: 'Google Maps Places & Routes API (Live)',
      };
    })
  );

  return {
    hospitals,
    mode: 'live-google-maps',
    apiConfigured: true,
  };
}

function searchDemoHospitals(input: HospitalSearchInput): DiscoveryResult {
  const loc = input.locationQuery.trim().toLowerCase();
  const q = input.hospitalQuery.trim().toLowerCase();

  const matched = DEMO_HOSPITALS.filter((hospital) => {
    const matchesLoc =
      !loc ||
      hospital.city.toLowerCase().includes(loc) ||
      hospital.area.toLowerCase().includes(loc) ||
      hospital.pinCode.includes(loc);

    const matchesQuery =
      !q ||
      hospital.name.toLowerCase().includes(q) ||
      hospital.hospitalType.toLowerCase().includes(q) ||
      hospital.city.toLowerCase().includes(q) ||
      hospital.area.toLowerCase().includes(q);

    return matchesLoc && matchesQuery;
  });

  return {
    hospitals: matched,
    mode: 'demonstration',
    apiConfigured: false,
    notice:
      'Showing clearly labeled Demonstration Data. Configure VITE_GOOGLE_MAPS_API_KEY to fetch live hospital addresses, distances, routes, and genuine Google ratings.',
  };
}

export async function discoverHospitals(
  input: HospitalSearchInput
): Promise<DiscoveryResult> {
  if (isGoogleMapsConfigured()) {
    try {
      return await searchLiveGooglePlaces(input);
    } catch {
      // Fall through to database
    }
  }

  try {
    const dbHospitals = await fetchHospitalsFromDb({
      q: input.hospitalQuery,
      city: input.locationQuery,
      specialty: input.specialty,
    });
    const hasOnlyDemo =
      dbHospitals.length > 0 && dbHospitals.every((h) => h.isDemonstration);

    return {
      hospitals: dbHospitals,
      mode: hasOnlyDemo || dbHospitals.length === 0 ? 'demonstration' : 'live-google-maps',
      apiConfigured: isGoogleMapsConfigured(),
      notice:
        'Connected to JEEVAN PATH AI SQLite database. Demonstration records are clearly labeled; configure VITE_GOOGLE_MAPS_API_KEY or onboard verified providers for live addresses, distances, and ratings.',
    };
  } catch {
    return searchDemoHospitals(input);
  }
}

export function findDemoHospitalById(id: string): Hospital | undefined {
  return DEMO_HOSPITALS.find((h) => h.id === id);
}
