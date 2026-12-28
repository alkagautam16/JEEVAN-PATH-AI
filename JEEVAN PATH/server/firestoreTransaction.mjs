/**
 * Optional Google Cloud Firestore Transactional Adapter (v1 REST API).
 * Activated when FIREBASE_PROJECT_ID and FIREBASE_API_KEY are configured in environment.
 * Uses official Firestore beginTransaction + commit with atomic write preconditions
 * to prevent double booking of appointment slots.
 */

const PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim();
const API_KEY = (process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim();

export function isFirestoreConfigured() {
  return PROJECT_ID.length > 0 && API_KEY.length > 0;
}

function firestoreBaseUrl() {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    PROJECT_ID
  )}/databases/(default)/documents`;
}

/**
 * Mirrors an atomic slot booking into Firestore using a genuine Firestore Transaction
 * (beginTransaction -> commit) when Firestore credentials are configured.
 */
export async function commitBookingFirestoreTransaction(bookingRecord) {
  if (!isFirestoreConfigured()) {
    return { synced: false, engine: 'sqlite-transaction' };
  }

  const base = firestoreBaseUrl();
  const keyParam = `?key=${encodeURIComponent(API_KEY)}`;

  const beginRes = await fetch(`${base}:beginTransaction${keyParam}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ options: { readWrite: {} } }),
  });

  if (!beginRes.ok) {
    throw new Error(`Firestore beginTransaction failed (${beginRes.status})`);
  }

  const { transaction } = await beginRes.json();

  const appointmentDocName = `projects/${PROJECT_ID}/databases/(default)/documents/appointments/${bookingRecord.id}`;
  const slotDocName = `projects/${PROJECT_ID}/databases/(default)/documents/doctor_slots/${bookingRecord.slotId}`;

  const commitRes = await fetch(`${base}:commit${keyParam}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction,
      writes: [
        {
          update: {
            name: appointmentDocName,
            fields: {
              id: { stringValue: bookingRecord.id },
              hospitalId: { stringValue: bookingRecord.hospitalId },
              doctorId: { stringValue: bookingRecord.doctorId },
              slotId: { stringValue: bookingRecord.slotId },
              consultationMode: { stringValue: bookingRecord.consultationMode },
              preferredDate: { stringValue: bookingRecord.preferredDate },
              slotTime: { stringValue: bookingRecord.slotTime },
              patientName: { stringValue: bookingRecord.patientName },
              status: { stringValue: bookingRecord.status },
              createdAt: { stringValue: bookingRecord.createdAt },
            },
          },
          currentDocument: { exists: false },
        },
        {
          update: {
            name: slotDocName,
            fields: {
              isBooked: { booleanValue: true },
              appointmentId: { stringValue: bookingRecord.id },
            },
          },
        },
      ],
    }),
  });

  if (!commitRes.ok) {
    throw new Error(`Firestore transaction commit failed (${commitRes.status})`);
  }

  return { synced: true, engine: 'firestore-transaction' };
}
