import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'jeevan-path.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS hospitals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    hospital_type TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL DEFAULT '',
    pin_code TEXT NOT NULL DEFAULT '',
    actual_address TEXT,
    lat REAL,
    lng REAL,
    description TEXT,
    departments_json TEXT NOT NULL DEFAULT '[]',
    specialties_json TEXT NOT NULL DEFAULT '[]',
    facilities_json TEXT NOT NULL DEFAULT '[]',
    consultation_options_json TEXT NOT NULL DEFAULT '[]',
    photos_json TEXT NOT NULL DEFAULT '[]',
    contact_phone TEXT,
    contact_email TEXT,
    website_url TEXT,
    verified_info INTEGER NOT NULL DEFAULT 0,
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS doctors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    photo_url TEXT,
    qualification TEXT,
    experience_years INTEGER,
    specialization TEXT NOT NULL,
    hospital_id TEXT REFERENCES hospitals(id) ON DELETE SET NULL,
    consultation_modes_json TEXT NOT NULL DEFAULT '[]',
    timings TEXT,
    bio TEXT,
    verified_provider INTEGER NOT NULL DEFAULT 0,
    is_demonstration INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS doctor_slots (
    id TEXT PRIMARY KEY,
    doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    slot_date TEXT NOT NULL,
    slot_time TEXT NOT NULL,
    mode TEXT NOT NULL,
    is_booked INTEGER NOT NULL DEFAULT 0,
    booked_by_appointment_id TEXT
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    appointment_id TEXT UNIQUE,
    hospital_id TEXT REFERENCES hospitals(id) ON DELETE CASCADE,
    doctor_id TEXT REFERENCES doctors(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    hospital_rating INTEGER CHECK (hospital_rating >= 1 AND hospital_rating <= 5),
    doctor_rating INTEGER CHECK (doctor_rating >= 1 AND doctor_rating <= 5),
    comment TEXT NOT NULL,
    verified_visit INTEGER NOT NULL DEFAULT 1,
    moderation_status TEXT NOT NULL DEFAULT 'APPROVED',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS review_reports (
    id TEXT PRIMARY KEY,
    review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
    reporter_user_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (review_id, reporter_user_id)
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    patient_name TEXT NOT NULL,
    patient_phone TEXT NOT NULL DEFAULT '',
    patient_email TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    specialty TEXT NOT NULL DEFAULT '',
    hospital_id TEXT REFERENCES hospitals(id) ON DELETE SET NULL,
    doctor_id TEXT REFERENCES doctors(id) ON DELETE SET NULL,
    slot_id TEXT REFERENCES doctor_slots(id) ON DELETE SET NULL,
    consultation_mode TEXT NOT NULL DEFAULT 'in-clinic',
    preferred_date TEXT NOT NULL,
    slot_time TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDING',
    reschedule_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointment_history (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    appointment_id TEXT REFERENCES appointments(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    blood_group TEXT NOT NULL DEFAULT '',
    emergency_contact TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'patient',
    auth_provider TEXT NOT NULL DEFAULT 'local-scrypt',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS saved_hospitals (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hospital_id TEXT NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, hospital_id)
  );

  CREATE TABLE IF NOT EXISTS saved_doctors (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id TEXT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, doctor_id)
  );

  CREATE TABLE IF NOT EXISTS online_consultations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    specialty TEXT NOT NULL,
    call_type TEXT NOT NULL DEFAULT 'video',
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS consultation_rooms (
    id TEXT PRIMARY KEY,
    appointment_id TEXT NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
    patient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    doctor_id TEXT REFERENCES doctors(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'WAITING',
    recording_enabled INTEGER NOT NULL DEFAULT 0,
    patient_consent_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    ended_at TEXT
  );

  CREATE TABLE IF NOT EXISTS signaling_messages (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES consultation_rooms(id) ON DELETE CASCADE,
    sender_user_id TEXT NOT NULL,
    sender_role TEXT NOT NULL,
    signal_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('hospitals', 'owner_user_id', 'TEXT');
ensureColumn('doctors', 'user_id', 'TEXT');
ensureColumn('doctors', 'online_available', 'INTEGER NOT NULL DEFAULT 1');

ensureColumn('doctor_slots', 'booked_by_appointment_id', 'TEXT');
ensureColumn('appointments', 'user_id', 'TEXT');
ensureColumn('appointments', 'patient_phone', "TEXT NOT NULL DEFAULT ''");
ensureColumn('appointments', 'patient_email', "TEXT NOT NULL DEFAULT ''");
ensureColumn('appointments', 'notes', "TEXT NOT NULL DEFAULT ''");
ensureColumn('appointments', 'slot_time', "TEXT NOT NULL DEFAULT ''");
ensureColumn('appointments', 'reschedule_count', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('appointments', 'updated_at', "TEXT NOT NULL DEFAULT ''");
ensureColumn('notifications', 'user_id', 'TEXT');
ensureColumn('reviews', 'user_id', 'TEXT');
ensureColumn('reviews', 'appointment_id', 'TEXT');
ensureColumn('reviews', 'hospital_rating', 'INTEGER');
ensureColumn('reviews', 'doctor_rating', 'INTEGER');
ensureColumn('reviews', 'moderation_status', "TEXT NOT NULL DEFAULT 'APPROVED'");

/**
 * Seeds clearly labeled demonstration hospitals only when the hospitals table is empty.
 * STRICT DATA INTEGRITY:
 * - Zero invented street addresses (actual_address = NULL)
 * - Zero invented contact phone/email (NULL)
 * - Zero invented ratings/reviews (reviews table remains empty)
 * - Zero invented doctors, degrees, experience, or appointment slots (doctors table remains empty)
 * - verified_info = 0 on all demonstration records
 */
function seedInitialDemonstrationHospitals() {
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM hospitals').get();
  if (countRow && countRow.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO hospitals (
      id, name, hospital_type, city, area, pin_code,
      actual_address, lat, lng, description,
      departments_json, specialties_json, facilities_json,
      consultation_options_json, photos_json,
      contact_phone, contact_email, website_url,
      verified_info, is_demonstration
    ) VALUES (
      @id, @name, @hospital_type, @city, @area, @pin_code,
      @actual_address, @lat, @lng, @description,
      @departments_json, @specialties_json, @facilities_json,
      @consultation_options_json, @photos_json,
      @contact_phone, @contact_email, @website_url,
      @verified_info, @is_demonstration
    )
  `);

  const demoHospitals = [
    {
      id: 'demo-blr-multispecialty-01',
      name: 'Demonstration Multi-Specialty Hospital — Bengaluru Central',
      hospital_type: 'Multi-Specialty Hospital',
      city: 'Bengaluru',
      area: 'Central Bengaluru',
      pin_code: '560001',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration hospital record illustrating multi-specialty department structure, critical care facilities, and consultation pathways. Live clinical details populate upon verified institutional onboarding.',
      departments_json: JSON.stringify([
        'Cardiac Sciences',
        'Orthopedics & Joint Care',
        'Neurosciences',
        'Internal Medicine',
        'Critical Care & Emergency',
      ]),
      specialties_json: JSON.stringify([
        'cardiology',
        'orthopedics',
        'neurology',
        'general-medicine',
        'general-physician',
        'pulmonology',
        'general-surgery',
        'nephrology',
        'urology',
      ]),
      facilities_json: JSON.stringify([
        '24/7 Emergency',
        'ICU',
        'Diagnostics Lab',
        'MRI & CT Imaging',
        'Pharmacy',
        'Ambulance',
        'Wheelchair Accessible',
        'Online Consult Desk',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic OPD Consultation',
        'Online Audio / Video Follow-Up',
        '24/7 Emergency Triage',
      ]),
      photos_json: JSON.stringify([
        '/images/hospital-multispecialty-exterior.jpg',
        '/images/hospital-modern-care-interior.jpg',
      ]),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
    {
      id: 'demo-blr-specialty-02',
      name: 'Demonstration Women, Child & Eye Care Center — Bengaluru',
      hospital_type: 'Specialty Center',
      city: 'Bengaluru',
      area: 'Indiranagar',
      pin_code: '560038',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration specialty care record illustrating focused outpatient departments for pediatrics, gynecology, ophthalmology, and preventive nutrition.',
      departments_json: JSON.stringify([
        'Pediatrics & Neonatology',
        'Obstetrics & Gynecology',
        'Ophthalmology',
        'Dermatology & Dental',
      ]),
      specialties_json: JSON.stringify([
        'pediatrics',
        'gynecology',
        'ophthalmology',
        'dermatology',
        'dentistry',
        'ent',
        'nutrition-dietetics',
      ]),
      facilities_json: JSON.stringify([
        'Diagnostics Lab',
        'Pharmacy',
        'Wheelchair Accessible',
        'Online Consult Desk',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic OPD Consultation',
        'Online Audio / Video Consultation',
      ]),
      photos_json: JSON.stringify([
        '/images/hospital-modern-care-interior.jpg',
        '/images/hospital-diagnostics-center.jpg',
      ]),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
    {
      id: 'demo-mum-multispecialty-03',
      name: 'Demonstration Tertiary & Oncology Hospital — Mumbai',
      hospital_type: 'Teaching & Research Hospital',
      city: 'Mumbai',
      area: 'South Mumbai',
      pin_code: '400001',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration tertiary care record illustrating multidisciplinary oncology, cardiology, endocrinology, and internal medicine departments.',
      departments_json: JSON.stringify([
        'Medical & Surgical Oncology',
        'Cardiology',
        'Gastroenterology',
        'Endocrinology & Diabetology',
        'General Surgery',
      ]),
      specialties_json: JSON.stringify([
        'oncology',
        'cardiology',
        'gastroenterology',
        'endocrinology',
        'diabetology',
        'general-medicine',
        'general-physician',
        'psychiatry',
        'general-surgery',
      ]),
      facilities_json: JSON.stringify([
        '24/7 Emergency',
        'ICU',
        'Diagnostics Lab',
        'MRI & CT Imaging',
        'Pharmacy',
        'Ambulance',
        'Wheelchair Accessible',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic Specialist Consultation',
        'Multidisciplinary Second Opinion',
      ]),
      photos_json: JSON.stringify(['/images/hospital-multispecialty-exterior.jpg']),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
    {
      id: 'demo-del-diagnostics-04',
      name: 'Demonstration Primary Care, Rehab & Diagnostics — New Delhi',
      hospital_type: 'Diagnostics & Clinic',
      city: 'New Delhi',
      area: 'Connaught Place',
      pin_code: '110001',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration outpatient clinic and diagnostic center record illustrating primary physician care, diabetes review, physiotherapy, and clinical nutrition.',
      departments_json: JSON.stringify([
        'Primary Care & Family Medicine',
        'Diabetology & Endocrinology',
        'Physiotherapy & Rehabilitation',
        'Diagnostics & Pathology',
      ]),
      specialties_json: JSON.stringify([
        'general-physician',
        'general-medicine',
        'diabetology',
        'endocrinology',
        'physiotherapy',
        'nutrition-dietetics',
        'dermatology',
        'psychiatry',
      ]),
      facilities_json: JSON.stringify([
        'Diagnostics Lab',
        'MRI & CT Imaging',
        'Pharmacy',
        'Wheelchair Accessible',
        'Online Consult Desk',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic Walk-In & Scheduled OPD',
        'Online Audio / Video Consultation',
      ]),
      photos_json: JSON.stringify(['/images/hospital-diagnostics-center.jpg']),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
    {
      id: 'demo-hyd-multispecialty-05',
      name: 'Demonstration Cardiac, Ortho & Neuro Institute — Hyderabad',
      hospital_type: 'Multi-Specialty Hospital',
      city: 'Hyderabad',
      area: 'Banjara Hills',
      pin_code: '500034',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration multi-specialty institute record covering cardiac sciences, orthopedics, neurology, pulmonology, and physical rehabilitation.',
      departments_json: JSON.stringify([
        'Cardiac Sciences',
        'Orthopedics & Spine',
        'Neurology',
        'Pulmonology',
        'Rehabilitation & Physiotherapy',
      ]),
      specialties_json: JSON.stringify([
        'cardiology',
        'orthopedics',
        'neurology',
        'physiotherapy',
        'pulmonology',
        'gastroenterology',
        'general-physician',
        'general-surgery',
      ]),
      facilities_json: JSON.stringify([
        '24/7 Emergency',
        'ICU',
        'Diagnostics Lab',
        'MRI & CT Imaging',
        'Pharmacy',
        'Ambulance',
        'Online Consult Desk',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic OPD Consultation',
        'Online Audio / Video Consultation',
        '24/7 Emergency Care',
      ]),
      photos_json: JSON.stringify(['/images/hospital-modern-care-interior.jpg']),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
    {
      id: 'demo-pun-specialty-06',
      name: 'Demonstration Family, Dental & ENT Hospital — Pune',
      hospital_type: 'Specialty Center',
      city: 'Pune',
      area: 'Shivajinagar',
      pin_code: '411005',
      actual_address: null,
      lat: null,
      lng: null,
      description:
        'Demonstration family and specialty center record covering general physician care, pediatrics, gynecology, dental, ENT, and urology.',
      departments_json: JSON.stringify([
        'Family Medicine',
        'Pediatrics & Gynecology',
        'Dental & ENT Care',
        'Urology & Nephrology',
      ]),
      specialties_json: JSON.stringify([
        'general-physician',
        'pediatrics',
        'gynecology',
        'dentistry',
        'ent',
        'ophthalmology',
        'urology',
        'nephrology',
      ]),
      facilities_json: JSON.stringify([
        '24/7 Emergency',
        'Diagnostics Lab',
        'Pharmacy',
        'Wheelchair Accessible',
        'Online Consult Desk',
      ]),
      consultation_options_json: JSON.stringify([
        'In-Clinic OPD Consultation',
        'Online Audio / Video Consultation',
      ]),
      photos_json: JSON.stringify(['/images/hospital-diagnostics-center.jpg']),
      contact_phone: null,
      contact_email: null,
      website_url: null,
      verified_info: 0,
      is_demonstration: 1,
    },
  ];

  for (const h of demoHospitals) {
    insert.run(h);
  }
}

seedInitialDemonstrationHospitals();

export function parseJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function serializeHospitalRow(row, ratingAgg = null) {
  const photos = parseJsonArray(row.photos_json);
  const genuineRating =
    ratingAgg && ratingAgg.count > 0
      ? Number(Number(ratingAgg.avg_rating).toFixed(1))
      : null;
  const genuineRatingCount =
    ratingAgg && ratingAgg.count > 0 ? Number(ratingAgg.count) : null;

  return {
    id: row.id,
    name: row.name,
    hospitalType: row.hospital_type,
    city: row.city,
    area: row.area,
    pinCode: row.pin_code,
    actualAddress: row.actual_address || null,
    coordinates:
      typeof row.lat === 'number' && typeof row.lng === 'number'
        ? { lat: row.lat, lng: row.lng }
        : null,
    description: row.description || null,
    departments: parseJsonArray(row.departments_json),
    specialties: parseJsonArray(row.specialties_json),
    facilities: parseJsonArray(row.facilities_json),
    consultationOptions: parseJsonArray(row.consultation_options_json),
    photos,
    photoUrl: photos[0] || '/images/hospital-multispecialty-exterior.jpg',
    photoAlt: `${row.name} photograph`,
    contactPhone: row.contact_phone || null,
    contactEmail: row.contact_email || null,
    websiteUrl: row.website_url || null,
    distanceKm: null,
    etaMinutes: null,
    routeSummary: null,
    genuineRating,
    genuineRatingCount,
    ratingSource: genuineRating !== null ? 'Verified Visits' : null,
    verifiedInfo: Boolean(row.verified_info),
    isDemonstration: Boolean(row.is_demonstration),
    dataSourceLabel: row.is_demonstration
      ? 'Demonstration Data (Database)'
      : 'JEEVAN PATH AI Verified Database',
  };
}

export function serializeDoctorRow(row, hospitalName = null, slots = [], ratingAgg = null) {
  const genuineRating =
    ratingAgg && ratingAgg.count > 0
      ? Number(Number(ratingAgg.avg_rating).toFixed(1))
      : null;
  const genuineRatingCount =
    ratingAgg && ratingAgg.count > 0 ? Number(ratingAgg.count) : null;

  return {
    id: row.id,
    name: row.name,
    photoUrl: row.photo_url || null,
    qualification: row.qualification || null,
    experienceYears:
      typeof row.experience_years === 'number' ? row.experience_years : null,
    specialization: row.specialization,
    hospitalId: row.hospital_id || null,
    hospitalName: hospitalName || null,
    consultationModes: parseJsonArray(row.consultation_modes_json),
    timings: row.timings || null,
    bio: row.bio || null,
    availableSlots: slots.map((s) => ({
      id: s.id,
      date: s.slot_date,
      time: s.slot_time,
      mode: s.mode,
    })),
    genuineRating,
    genuineRatingCount,
    verifiedProvider: Boolean(row.verified_provider),
    isDemonstration: Boolean(row.is_demonstration),
  };
}
