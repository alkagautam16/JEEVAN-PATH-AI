import { Hospital, HospitalFilters, RankedHospital } from '../types/hospital';
import { MEDICAL_SPECIALTIES } from '../data/platformData';

/**
 * Ranks hospitals deterministically using the 4 required criteria in priority order:
 * 1. Specialty match
 * 2. Availability of required facilities
 * 3. Distance (only when genuine distance data exists)
 * 4. Verified information
 */
export function rankHospitals(
  hospitals: Hospital[],
  filters: HospitalFilters
): RankedHospital[] {
  const requestedSpecialty = filters.specialty.trim().toLowerCase();
  const requestedFacilities = filters.facilities;

  const specialtyLabel =
    MEDICAL_SPECIALTIES.find((s) => s.id === requestedSpecialty)?.name ||
    requestedSpecialty;

  const ranked = hospitals.map((hospital): RankedHospital => {
    let score = 0;
    const reasons: string[] = [];

    // 1. Specialty match (Primary priority: +100)
    const specialtyMatched =
      Boolean(requestedSpecialty) &&
      hospital.specialties.includes(requestedSpecialty);

    if (specialtyMatched) {
      score += 100;
      reasons.push(`Offers ${specialtyLabel}`);
    }

    // 2. Availability of required facilities (Secondary priority: up to +60)
    const matchedFacilitiesCount = requestedFacilities.filter((fac) =>
      hospital.facilities.includes(fac)
    ).length;

    if (requestedFacilities.length > 0) {
      const ratio = matchedFacilitiesCount / requestedFacilities.length;
      score += Math.round(ratio * 60);
      if (matchedFacilitiesCount > 0) {
        reasons.push(
          `${matchedFacilitiesCount}/${requestedFacilities.length} requested facilities`
        );
      }
    } else {
      // Gentle tie-breaker based on facility coverage without outweighing specialty
      score += Math.min(hospital.facilities.length * 2, 16);
    }

    // 3. Distance (Tertiary priority: up to +40, only when genuine distance exists)
    if (hospital.distanceKm !== null && Number.isFinite(hospital.distanceKm)) {
      const distanceScore = Math.max(0, 40 - Math.round(hospital.distanceKm * 1.5));
      score += distanceScore;
      reasons.push(`${hospital.distanceKm.toFixed(1)} km away`);
    }

    // 4. Verified information (Fourth priority: +20)
    if (hospital.verifiedInfo) {
      score += 20;
      reasons.push(
        hospital.isDemonstration ? 'Complete demo profile' : 'Verified information'
      );
    }

    if (reasons.length === 0) {
      reasons.push(hospital.hospitalType);
    }

    return {
      hospital,
      score,
      specialtyMatched,
      matchedFacilitiesCount,
      requestedFacilitiesCount: requestedFacilities.length,
      reasons,
    };
  });

  return ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Tie-breaker: closer genuine distance first if both have distance
    if (a.hospital.distanceKm !== null && b.hospital.distanceKm !== null) {
      return a.hospital.distanceKm - b.hospital.distanceKm;
    }
    return a.hospital.name.localeCompare(b.hospital.name);
  });
}

export function applyHospitalFilters(
  hospitals: Hospital[],
  filters: HospitalFilters
): Hospital[] {
  return hospitals.filter((hospital) => {
    if (filters.specialty && !hospital.specialties.includes(filters.specialty)) {
      return false;
    }

    if (filters.hospitalType !== 'ALL' && hospital.hospitalType !== filters.hospitalType) {
      return false;
    }

    if (filters.facilities.length > 0) {
      const hasAll = filters.facilities.every((f) => hospital.facilities.includes(f));
      if (!hasAll) return false;
    }

    // Distance filter only applies when genuine distance exists
    if (filters.maxDistanceKm !== null) {
      if (hospital.distanceKm === null || hospital.distanceKm > filters.maxDistanceKm) {
        return false;
      }
    }

    // Rating filter only applies when genuine rating data exists
    if (filters.minRating !== null) {
      if (hospital.genuineRating === null || hospital.genuineRating < filters.minRating) {
        return false;
      }
    }

    return true;
  });
}
