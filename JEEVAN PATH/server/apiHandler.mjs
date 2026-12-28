import crypto from 'node:crypto';
import {
  db,
  serializeHospitalRow,
  serializeDoctorRow,
} from './db.mjs';
import {
  commitBookingFirestoreTransaction,
  isFirestoreConfigured,
} from './firestoreTransaction.mjs';
import {
  clearSessionCookieHeader,
  createSessionCookieHeader,
  createSessionForUser,
  firebaseSendPasswordReset,
  firebaseSignIn,
  firebaseSignUp,
  getAuthenticatedUser,
  hashPassword,
  isFirebaseAuthConfigured,
  revokeSessionFromRequest,
  serializeUser,
  verifyPassword,
} from './auth.mjs';

const MAX_RESCHEDULES = 2;

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function getHospitalRatingSummary(hospitalId) {
  return db
    .prepare(
      "SELECT AVG(COALESCE(hospital_rating, rating)) AS avg_rating, COUNT(*) AS count FROM reviews WHERE hospital_id = ? AND verified_visit = 1 AND moderation_status != 'HIDDEN'"
    )
    .get(hospitalId);
}

function getDoctorRatingSummary(doctorId) {
  return db
    .prepare(
      "SELECT AVG(COALESCE(doctor_rating, rating)) AS avg_rating, COUNT(*) AS count FROM reviews WHERE doctor_id = ? AND verified_visit = 1 AND moderation_status != 'HIDDEN'"
    )
    .get(doctorId);
}

const PROHIBITED_ABUSE_PATTERNS = [
  /\b(idiot|moron|scammer|fraudster|bastard|bitch|fuck|shit|asshole)\b/i,
  /\b(kill|murder|bomb|die)\s+(you|them|him|her|doctor)\b/i,
  /(https?:\/\/\S+|www\.\S+)/i,
];

function containsAbusiveContent(text) {
  return PROHIBITED_ABUSE_PATTERNS.some((pattern) => pattern.test(text));
}

function getDoctorAvailableSlots(doctorId, dateFilter = '', modeFilter = '') {
  let sql =
    'SELECT id, slot_date, slot_time, mode, is_booked FROM doctor_slots WHERE doctor_id = ? AND is_booked = 0';
  const params = [doctorId];

  if (dateFilter) {
    sql += ' AND slot_date = ?';
    params.push(dateFilter);
  }
  if (modeFilter) {
    sql += ' AND LOWER(mode) = LOWER(?)';
    params.push(modeFilter);
  }
  sql += ' ORDER BY slot_date ASC, slot_time ASC';
  return db.prepare(sql).all(...params);
}

function isValidIsoDate(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function isDateInPast(dateStr) {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;
  return dateStr < todayIso;
}

function generateAppointmentId() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JP-${ymd}-${rand}`;
}

function createNotification(appointmentId, title, message, type = 'info', userId = null) {
  const id = `ntf-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    'INSERT INTO notifications (id, user_id, appointment_id, title, message, type) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, userId, appointmentId, title, message, type);
}

function addAppointmentHistory(appointmentId, status, note) {
  const id = `hst-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    'INSERT INTO appointment_history (id, appointment_id, status, note) VALUES (?, ?, ?, ?)'
  ).run(id, appointmentId, status, note);
}

function writeAuditLog(actorUserId, actorRole, action, entityType, entityId, details = '') {
  const id = `aud-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, actorUserId, actorRole, action, entityType, entityId, details);
}

function getAuditLogsForActor(actorUserId) {
  return db
    .prepare(
      'SELECT id, actor_role, action, entity_type, entity_id, details, created_at FROM audit_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 30'
    )
    .all(actorUserId)
    .map((r) => ({
      id: r.id,
      actorRole: r.actor_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      details: r.details,
      createdAt: r.created_at,
    }));
}

function serializeAppointment(row) {
  const history = db
    .prepare(
      'SELECT id, status, note, created_at FROM appointment_history WHERE appointment_id = ? ORDER BY created_at ASC'
    )
    .all(row.id)
    .map((h) => ({
      id: h.id,
      status: h.status,
      note: h.note,
      createdAt: h.created_at,
    }));

  const normalizedStatus = (row.status || 'PENDING').toUpperCase();
  const past = isValidIsoDate(row.preferred_date) && isDateInPast(row.preferred_date);
  const canCancel =
    ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(normalizedStatus) && !past;
  const canReschedule =
    ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(normalizedStatus) &&
    !past &&
    Number(row.reschedule_count || 0) < MAX_RESCHEDULES &&
    Boolean(row.doctor_id);

  return {
    id: row.id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone || '',
    patientEmail: row.patient_email || '',
    notes: row.notes || '',
    city: row.city || '',
    specialty: row.specialty || '',
    hospitalId: row.hospital_id || null,
    hospitalName: row.hospital_name || null,
    doctorId: row.doctor_id || null,
    doctorName: row.doctor_name || null,
    slotId: row.slot_id || null,
    consultationMode: row.consultation_mode,
    preferredDate: row.preferred_date,
    slotTime: row.slot_time || '',
    status: normalizedStatus,
    rescheduleCount: Number(row.reschedule_count || 0),
    maxReschedules: MAX_RESCHEDULES,
    canCancel,
    canReschedule,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    history,
  };
}

function getFutureDateIso(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export async function handleApiRequest(req, res) {
  if (!req.url || !req.method) {
    sendJson(res, 400, { error: 'Invalid request' });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const url = new URL(req.url, 'http://127.0.0.1');
  const pathname = url.pathname;
  const currentUser = getAuthenticatedUser(req);

  try {
    // =========================================================================
    // AUTHENTICATION ROUTES (Firebase Auth + scrypt Secure Session Fallback)
    // =========================================================================
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      sendJson(res, 200, {
        user: currentUser,
        firebaseAuthConfigured: isFirebaseAuthConfigured(),
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();
      const city = String(body.city || '').trim();
      const requestedRole = String(body.role || 'patient').trim().toLowerCase();
      const organizationName = String(body.organizationName || '').trim();
      const specialization = String(body.specialization || 'general-physician').trim().toLowerCase();

      const allowedRoles = ['patient', 'doctor', 'hospital_admin'];
      const role = allowedRoles.includes(requestedRole) ? requestedRole : 'patient';

      if (!fullName || fullName.length < 2) {
        sendJson(res, 400, { error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (role === 'hospital_admin' && organizationName.length < 3) {
        sendJson(res, 400, {
          error: 'Please enter your hospital name (at least 3 characters).',
        });
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8) {
        sendJson(res, 400, { error: 'Password must be at least 8 characters long.' });
        return;
      }

      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existing) {
        sendJson(res, 409, { error: 'An account with this email already exists.' });
        return;
      }

      let userId = `usr-${crypto.randomUUID().slice(0, 12)}`;
      let authProvider = 'local-scrypt';

      if (isFirebaseAuthConfigured()) {
        const fb = await firebaseSignUp(email, password);
        if (fb?.uid) {
          userId = fb.uid;
          authProvider = 'firebase';
        }
      }

      const passwordHash = hashPassword(password);
      db.prepare(`
        INSERT INTO users (id, full_name, email, password_hash, phone, city, role, auth_provider)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(userId, fullName, email, passwordHash, phone, city, role, authProvider);

      // Provision unverified provider record owned strictly by this account (NEVER self-verified)
      if (role === 'hospital_admin') {
        const hospitalId = `hosp-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(`
          INSERT INTO hospitals (
            id, owner_user_id, name, hospital_type, city, area, pin_code,
            departments_json, specialties_json, facilities_json,
            consultation_options_json, photos_json, verified_info, is_demonstration
          ) VALUES (?, ?, ?, 'Multi-Specialty Hospital', ?, '', '', '[]', '[]', '[]', '["In-Clinic OPD Consultation"]', '["/images/hospital-multispecialty-exterior.jpg"]', 0, 0)
        `).run(hospitalId, userId, organizationName, city || 'Unspecified');
        writeAuditLog(
          userId,
          role,
          'HOSPITAL_ACCOUNT_CREATED',
          'hospital',
          hospitalId,
          `Created unverified hospital profile "${organizationName}".`
        );
      } else if (role === 'doctor') {
        const doctorId = `doc-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(`
          INSERT INTO doctors (
            id, user_id, name, specialization, consultation_modes_json,
            online_available, verified_provider, is_demonstration
          ) VALUES (?, ?, ?, ?, '["In-Clinic","Online Audio/Video"]', 1, 0, 0)
        `).run(doctorId, userId, fullName, specialization);
        writeAuditLog(
          userId,
          role,
          'DOCTOR_PROFILE_CREATED',
          'doctor',
          doctorId,
          `Created unverified doctor profile for "${fullName}" (${specialization}).`
        );
      }

      const sessionToken = createSessionForUser(userId);
      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      sendJson(
        res,
        201,
        { user: serializeUser(userRow) },
        { 'Set-Cookie': createSessionCookieHeader(sessionToken) }
      );
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        sendJson(res, 400, { error: 'Email and password are required.' });
        return;
      }

      const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!userRow) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }

      if (userRow.auth_provider === 'firebase' && isFirebaseAuthConfigured()) {
        await firebaseSignIn(email, password);
      } else if (!verifyPassword(password, userRow.password_hash)) {
        sendJson(res, 401, { error: 'Invalid email or password.' });
        return;
      }

      const sessionToken = createSessionForUser(userRow.id);
      sendJson(
        res,
        200,
        { user: serializeUser(userRow) },
        { 'Set-Cookie': createSessionCookieHeader(sessionToken) }
      );
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      revokeSessionFromRequest(req);
      sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookieHeader() });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/forgot-password') {
      const body = await readJsonBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        sendJson(res, 400, { error: 'Please enter a valid email address.' });
        return;
      }

      const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (!userRow) {
        // Do not leak whether an email exists
        sendJson(res, 200, {
          ok: true,
          message:
            'If an account exists for that email, password reset instructions have been prepared.',
        });
        return;
      }

      if (isFirebaseAuthConfigured()) {
        await firebaseSendPasswordReset(email);
        sendJson(res, 200, {
          ok: true,
          message: 'Password reset link sent via Firebase Authentication.',
        });
        return;
      }

      const rawResetToken = crypto.randomBytes(16).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawResetToken).digest('hex');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)'
      ).run(tokenHash, userRow.id, expiresAt);

      sendJson(res, 200, {
        ok: true,
        message:
          'Local development mode: password reset token generated (valid for 30 minutes).',
        devResetToken: rawResetToken,
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/reset-password') {
      const body = await readJsonBody(req);
      const token = String(body.token || '').trim();
      const newPassword = String(body.newPassword || '');
      if (!token || newPassword.length < 8) {
        sendJson(res, 400, {
          error: 'A valid reset token and a new password (min 8 characters) are required.',
        });
        return;
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const resetRow = db
        .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0')
        .get(tokenHash);

      if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
        sendJson(res, 400, { error: 'Invalid or expired password reset token.' });
        return;
      }

      const newHash = hashPassword(newPassword);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
        newHash,
        resetRow.user_id
      );
      db.prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ?').run(tokenHash);
      // Invalidate existing sessions for security
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(resetRow.user_id);

      sendJson(res, 200, {
        ok: true,
        message: 'Password updated securely. You can now sign in with your new password.',
      });
      return;
    }

    // =========================================================================
    // PATIENT DASHBOARD & OWNER-SCOPED ROUTES (Requires Authentication)
    // =========================================================================
    if (pathname.startsWith('/api/patient/')) {
      if (!currentUser) {
        sendJson(res, 401, { error: 'Authentication required. Please sign in.' });
        return;
      }

      // GET /api/patient/dashboard
      if (req.method === 'GET' && pathname === '/api/patient/dashboard') {
        const todayIso = getFutureDateIso(0);
        const aptRows = db
          .prepare(`
            SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
            FROM appointments a
            LEFT JOIN hospitals h ON a.hospital_id = h.id
            LEFT JOIN doctors d ON a.doctor_id = d.id
            WHERE a.user_id = ?
            ORDER BY a.preferred_date ASC, a.created_at DESC
          `)
          .all(currentUser.id);

        const allAppointments = aptRows.map(serializeAppointment);
        const upcomingAppointments = allAppointments.filter(
          (a) =>
            a.preferredDate >= todayIso &&
            ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status)
        );
        const pastAppointments = allAppointments.filter(
          (a) =>
            a.preferredDate < todayIso ||
            ['COMPLETED', 'CANCELLED'].includes(a.status)
        );

        const statusCounts = {
          PENDING: 0,
          CONFIRMED: 0,
          RESCHEDULED: 0,
          COMPLETED: 0,
          CANCELLED: 0,
        };
        for (const a of allAppointments) {
          if (a.status in statusCounts) statusCounts[a.status] += 1;
        }

        const savedHospitals = db
          .prepare(`
            SELECT h.*
            FROM saved_hospitals sh
            JOIN hospitals h ON h.id = sh.hospital_id
            WHERE sh.user_id = ?
            ORDER BY sh.created_at DESC
          `)
          .all(currentUser.id)
          .map((row) => serializeHospitalRow(row, getHospitalRatingSummary(row.id)));

        const savedDoctors = db
          .prepare(`
            SELECT d.*, h.name AS hospital_name
            FROM saved_doctors sd
            JOIN doctors d ON d.id = sd.doctor_id
            LEFT JOIN hospitals h ON d.hospital_id = h.id
            WHERE sd.user_id = ?
            ORDER BY sd.created_at DESC
          `)
          .all(currentUser.id)
          .map((r) => serializeDoctorRow(r, r.hospital_name, getDoctorAvailableSlots(r.id)));

        const onlineConsultations = db
          .prepare(
            'SELECT id, specialty, call_type, reason, status, created_at FROM online_consultations WHERE user_id = ? ORDER BY created_at DESC'
          )
          .all(currentUser.id)
          .map((c) => ({
            id: c.id,
            specialty: c.specialty,
            callType: c.call_type,
            reason: c.reason,
            status: c.status,
            createdAt: c.created_at,
          }));

        const submittedReviews = db
          .prepare(`
            SELECT r.id, r.hospital_id, r.doctor_id, r.appointment_id, r.rating,
                   COALESCE(r.hospital_rating, r.rating) AS hospital_rating,
                   COALESCE(r.doctor_rating, r.rating) AS doctor_rating,
                   r.comment, r.moderation_status, r.created_at,
                   h.name AS hospital_name, d.name AS doctor_name
            FROM reviews r
            LEFT JOIN hospitals h ON r.hospital_id = h.id
            LEFT JOIN doctors d ON r.doctor_id = d.id
            WHERE r.user_id = ?
            ORDER BY r.created_at DESC
          `)
          .all(currentUser.id)
          .map((r) => ({
            id: r.id,
            hospitalId: r.hospital_id,
            doctorId: r.doctor_id,
            appointmentId: r.appointment_id,
            hospitalName: r.hospital_name || null,
            doctorName: r.doctor_name || null,
            rating: r.rating,
            hospitalRating: r.hospital_rating,
            doctorRating: r.doctor_rating,
            comment: r.comment,
            moderationStatus: r.moderation_status || 'APPROVED',
            createdAt: r.created_at,
          }));

        const reviewedAptIds = new Set(
          submittedReviews.map((r) => r.appointmentId).filter(Boolean)
        );
        const reviewableAppointments = allAppointments.filter(
          (a) => a.status === 'COMPLETED' && !reviewedAptIds.has(a.id)
        );

        const notifications = db
          .prepare(
            'SELECT id, appointment_id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30'
          )
          .all(currentUser.id)
          .map((n) => ({
            id: n.id,
            appointmentId: n.appointment_id,
            title: n.title,
            message: n.message,
            type: n.type,
            isRead: Boolean(n.is_read),
            createdAt: n.created_at,
          }));

        sendJson(res, 200, {
          profile: currentUser,
          upcomingAppointments,
          pastAppointments,
          statusCounts,
          savedHospitals,
          savedDoctors,
          onlineConsultations,
          reviewableAppointments,
          submittedReviews,
          notifications,
        });
        return;
      }

      // PATCH /api/patient/profile
      if (req.method === 'PATCH' && pathname === '/api/patient/profile') {
        const body = await readJsonBody(req);
        const fullName = String(body.fullName || '').trim();
        const phone = String(body.phone || '').trim();
        const city = String(body.city || '').trim();
        const bloodGroup = String(body.bloodGroup || '').trim();
        const emergencyContact = String(body.emergencyContact || '').trim();

        if (!fullName || fullName.length < 2) {
          sendJson(res, 400, { error: 'Full name must be at least 2 characters.' });
          return;
        }

        db.prepare(`
          UPDATE users
          SET full_name = ?, phone = ?, city = ?, blood_group = ?, emergency_contact = ?
          WHERE id = ?
        `).run(fullName, phone, city, bloodGroup, emergencyContact, currentUser.id);

        const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUser.id);
        sendJson(res, 200, { profile: serializeUser(updated) });
        return;
      }

      // POST /api/patient/saved-hospitals
      if (req.method === 'POST' && pathname === '/api/patient/saved-hospitals') {
        const body = await readJsonBody(req);
        const hospitalId = String(body.hospitalId || '').trim();
        if (!hospitalId) {
          sendJson(res, 400, { error: 'hospitalId is required.' });
          return;
        }
        const exists = db.prepare('SELECT id FROM hospitals WHERE id = ?').get(hospitalId);
        if (!exists) {
          sendJson(res, 404, { error: 'Hospital not found.' });
          return;
        }
        db.prepare(
          'INSERT OR IGNORE INTO saved_hospitals (user_id, hospital_id) VALUES (?, ?)'
        ).run(currentUser.id, hospitalId);
        sendJson(res, 200, { ok: true, saved: true });
        return;
      }

      // DELETE /api/patient/saved-hospitals/:hospitalId
      const delHospitalMatch = pathname.match(/^\/api\/patient\/saved-hospitals\/([^/]+)$/);
      if (req.method === 'DELETE' && delHospitalMatch) {
        const hospitalId = decodeURIComponent(delHospitalMatch[1]);
        db.prepare(
          'DELETE FROM saved_hospitals WHERE user_id = ? AND hospital_id = ?'
        ).run(currentUser.id, hospitalId);
        sendJson(res, 200, { ok: true, saved: false });
        return;
      }

      // POST /api/patient/saved-doctors
      if (req.method === 'POST' && pathname === '/api/patient/saved-doctors') {
        const body = await readJsonBody(req);
        const doctorId = String(body.doctorId || '').trim();
        if (!doctorId) {
          sendJson(res, 400, { error: 'doctorId is required.' });
          return;
        }
        const exists = db.prepare('SELECT id FROM doctors WHERE id = ?').get(doctorId);
        if (!exists) {
          sendJson(res, 404, { error: 'Doctor not found.' });
          return;
        }
        db.prepare(
          'INSERT OR IGNORE INTO saved_doctors (user_id, doctor_id) VALUES (?, ?)'
        ).run(currentUser.id, doctorId);
        sendJson(res, 200, { ok: true, saved: true });
        return;
      }

      // DELETE /api/patient/saved-doctors/:doctorId
      const delDoctorMatch = pathname.match(/^\/api\/patient\/saved-doctors\/([^/]+)$/);
      if (req.method === 'DELETE' && delDoctorMatch) {
        const doctorId = decodeURIComponent(delDoctorMatch[1]);
        db.prepare(
          'DELETE FROM saved_doctors WHERE user_id = ? AND doctor_id = ?'
        ).run(currentUser.id, doctorId);
        sendJson(res, 200, { ok: true, saved: false });
        return;
      }

      // POST /api/patient/consultations
      if (req.method === 'POST' && pathname === '/api/patient/consultations') {
        const body = await readJsonBody(req);
        const specialty = String(body.specialty || '').trim();
        const callType = String(body.callType || 'video').trim();
        const reason = String(body.reason || '').trim();

        if (!specialty || !reason) {
          sendJson(res, 400, { error: 'Specialty and consultation reason are required.' });
          return;
        }

        const id = `cns-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(`
          INSERT INTO online_consultations (id, user_id, specialty, call_type, reason, status)
          VALUES (?, ?, ?, ?, ?, 'PENDING')
        `).run(id, currentUser.id, specialty, callType, reason);

        createNotification(
          null,
          'Online Consultation Requested',
          `Your ${callType} consultation request (${specialty}) is PENDING specialist assignment.`,
          'info',
          currentUser.id
        );

        sendJson(res, 201, {
          consultation: { id, specialty, callType, reason, status: 'PENDING' },
        });
        return;
      }

      // POST /api/patient/reviews (Strictly verified completed visits owned by currentUser)
      if (req.method === 'POST' && pathname === '/api/patient/reviews') {
        const body = await readJsonBody(req);
        const appointmentId = String(body.appointmentId || '').trim();
        const hospitalRating = Number(body.hospitalRating);
        const doctorRating = Number(body.doctorRating);
        const comment = String(body.comment || '').trim();

        if (
          !appointmentId ||
          !Number.isInteger(hospitalRating) ||
          hospitalRating < 1 ||
          hospitalRating > 5 ||
          !Number.isInteger(doctorRating) ||
          doctorRating < 1 ||
          doctorRating > 5 ||
          comment.length < 10
        ) {
          sendJson(res, 400, {
            error:
              'A completed appointment, separate Hospital Rating (1–5), Doctor Rating (1–5), and written feedback (at least 10 characters) are required.',
          });
          return;
        }

        // Abusive content moderation without altering original meaning
        if (containsAbusiveContent(comment)) {
          sendJson(res, 400, {
            error:
              'Your review could not be published because it contains abusive language or spam links. Please revise respectfully while keeping your honest experience.',
          });
          return;
        }

        const apt = db
          .prepare('SELECT * FROM appointments WHERE id = ?')
          .get(appointmentId);
        if (!apt) {
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }
        if (apt.user_id !== currentUser.id) {
          sendJson(res, 403, { error: 'You may only review your own appointments.' });
          return;
        }
        if (apt.status !== 'COMPLETED') {
          sendJson(res, 400, {
            error: 'Reviews can only be submitted after an appointment is COMPLETED.',
          });
          return;
        }

        const alreadyReviewed = db
          .prepare('SELECT id FROM reviews WHERE appointment_id = ?')
          .get(appointmentId);
        if (alreadyReviewed) {
          sendJson(res, 409, {
            error: 'A verified review has already been submitted for this appointment.',
          });
          return;
        }

        const reviewId = `rev-${crypto.randomUUID().slice(0, 8)}`;
        const submittedAt = new Date().toISOString();
        db.prepare(`
          INSERT INTO reviews (
            id, user_id, appointment_id, hospital_id, doctor_id,
            patient_name, rating, hospital_rating, doctor_rating,
            comment, verified_visit, moderation_status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'APPROVED', ?)
        `).run(
          reviewId,
          currentUser.id,
          appointmentId,
          apt.hospital_id,
          apt.doctor_id,
          currentUser.fullName,
          hospitalRating,
          hospitalRating,
          doctorRating,
          comment,
          submittedAt
        );

        createNotification(
          appointmentId,
          'Verified Review Published',
          `Thank you! Your verified review (Hospital ${hospitalRating}/5, Doctor ${doctorRating}/5) for appointment ${appointmentId} has been published.`,
          'success',
          currentUser.id
        );

        sendJson(res, 201, {
          review: {
            id: reviewId,
            appointmentId,
            hospitalRating,
            doctorRating,
            comment,
            verifiedVisit: true,
            createdAt: submittedAt,
          },
        });
        return;
      }
    }

    // POST /api/reviews/:id/report (Authenticated Abuse/Spam Reporting)
    const reportReviewMatch = pathname.match(/^\/api\/reviews\/([^/]+)\/report$/);
    if (req.method === 'POST' && reportReviewMatch) {
      if (!currentUser) {
        sendJson(res, 401, { error: 'Please sign in to report a review.' });
        return;
      }
      const reviewId = decodeURIComponent(reportReviewMatch[1]);
      const body = await readJsonBody(req);
      const reason = String(body.reason || '').trim();
      if (!reason) {
        sendJson(res, 400, { error: 'Please select a reason for reporting this review.' });
        return;
      }

      const reviewRow = db.prepare('SELECT id FROM reviews WHERE id = ?').get(reviewId);
      if (!reviewRow) {
        sendJson(res, 404, { error: 'Review not found.' });
        return;
      }

      const dup = db
        .prepare(
          'SELECT id FROM review_reports WHERE review_id = ? AND reporter_user_id = ?'
        )
        .get(reviewId, currentUser.id);
      if (dup) {
        sendJson(res, 409, { error: 'You have already reported this review.' });
        return;
      }

      const reportId = `rpt-${crypto.randomUUID().slice(0, 8)}`;
      db.prepare(
        'INSERT INTO review_reports (id, review_id, reporter_user_id, reason) VALUES (?, ?, ?, ?)'
      ).run(reportId, reviewId, currentUser.id, reason);

      const reportCountRow = db
        .prepare('SELECT COUNT(*) AS count FROM review_reports WHERE review_id = ?')
        .get(reviewId);

      const nextStatus = reportCountRow.count >= 3 ? 'HIDDEN' : 'FLAGGED';
      db.prepare('UPDATE reviews SET moderation_status = ? WHERE id = ?').run(
        nextStatus,
        reviewId
      );

      sendJson(res, 201, {
        ok: true,
        reportId,
        moderationStatus: nextStatus,
        message: 'Review reported for moderation. Original patient meaning is preserved during review.',
      });
      return;
    }

    // =========================================================================
    // HOSPITAL ADMIN PORTAL (Strict RBAC: role === 'hospital_admin' & owner only)
    // =========================================================================
    if (pathname.startsWith('/api/hospital-admin/')) {
      if (!currentUser) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }
      if (currentUser.role !== 'hospital_admin') {
        sendJson(res, 403, {
          error: 'Forbidden: only hospital administrator accounts may access this portal.',
        });
        return;
      }

      const ownedHospital = db
        .prepare('SELECT * FROM hospitals WHERE owner_user_id = ?')
        .get(currentUser.id);
      if (!ownedHospital) {
        sendJson(res, 404, { error: 'No hospital record is linked to your account.' });
        return;
      }

      // GET /api/hospital-admin/dashboard
      if (req.method === 'GET' && pathname === '/api/hospital-admin/dashboard') {
        const hospital = serializeHospitalRow(
          ownedHospital,
          getHospitalRatingSummary(ownedHospital.id)
        );

        const affiliatedDoctors = db
          .prepare('SELECT * FROM doctors WHERE hospital_id = ? ORDER BY name ASC')
          .all(ownedHospital.id)
          .map((d) =>
            serializeDoctorRow(
              d,
              ownedHospital.name,
              getDoctorAvailableSlots(d.id),
              getDoctorRatingSummary(d.id)
            )
          );

        const unaffiliatedDoctors = db
          .prepare(
            'SELECT id, name, specialization, qualification, verified_provider FROM doctors WHERE (hospital_id IS NULL OR hospital_id != ?) AND is_demonstration = 0 ORDER BY name ASC'
          )
          .all(ownedHospital.id)
          .map((d) => ({
            id: d.id,
            name: d.name,
            specialization: d.specialization,
            qualification: d.qualification || null,
            verifiedProvider: Boolean(d.verified_provider),
          }));

        const appointments = db
          .prepare(`
            SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
            FROM appointments a
            LEFT JOIN hospitals h ON a.hospital_id = h.id
            LEFT JOIN doctors d ON a.doctor_id = d.id
            WHERE a.hospital_id = ?
            ORDER BY a.preferred_date DESC, a.created_at DESC
          `)
          .all(ownedHospital.id)
          .map(serializeAppointment);

        const slots = db
          .prepare(`
            SELECT s.id, s.doctor_id, s.slot_date, s.slot_time, s.mode, s.is_booked, d.name AS doctor_name
            FROM doctor_slots s
            JOIN doctors d ON d.id = s.doctor_id
            WHERE d.hospital_id = ?
            ORDER BY s.slot_date ASC, s.slot_time ASC
          `)
          .all(ownedHospital.id)
          .map((s) => ({
            id: s.id,
            doctorId: s.doctor_id,
            doctorName: s.doctor_name,
            date: s.slot_date,
            time: s.slot_time,
            mode: s.mode,
            isBooked: Boolean(s.is_booked),
          }));

        const reviews = db
          .prepare(
            "SELECT id, patient_name, COALESCE(hospital_rating, rating) AS hospital_rating, COALESCE(doctor_rating, rating) AS doctor_rating, comment, verified_visit, moderation_status, created_at FROM reviews WHERE hospital_id = ? AND verified_visit = 1 AND moderation_status != 'HIDDEN' ORDER BY created_at DESC"
          )
          .all(ownedHospital.id)
          .map((r) => ({
            id: r.id,
            patientName: r.patient_name,
            rating: r.hospital_rating,
            hospitalRating: r.hospital_rating,
            doctorRating: r.doctor_rating,
            comment: r.comment,
            verifiedVisit: Boolean(r.verified_visit),
            moderationStatus: r.moderation_status || 'APPROVED',
            createdAt: r.created_at,
          }));

        sendJson(res, 200, {
          hospital,
          affiliatedDoctors,
          unaffiliatedDoctors,
          appointments,
          slots,
          reviews,
          auditLogs: getAuditLogsForActor(currentUser.id),
        });
        return;
      }

      // PATCH /api/hospital-admin/profile (Never allows self-claiming verified_info)
      if (req.method === 'PATCH' && pathname === '/api/hospital-admin/profile') {
        const body = await readJsonBody(req);
        const name = String(body.name || ownedHospital.name).trim();
        const hospitalType = String(body.hospitalType || ownedHospital.hospital_type).trim();
        const city = String(body.city || ownedHospital.city).trim();
        const area = String(body.area ?? ownedHospital.area).trim();
        const pinCode = String(body.pinCode ?? ownedHospital.pin_code).trim();
        const actualAddress =
          body.actualAddress !== undefined
            ? String(body.actualAddress || '').trim() || null
            : ownedHospital.actual_address;
        const description =
          body.description !== undefined
            ? String(body.description || '').trim() || null
            : ownedHospital.description;
        const contactPhone =
          body.contactPhone !== undefined
            ? String(body.contactPhone || '').trim() || null
            : ownedHospital.contact_phone;
        const contactEmail =
          body.contactEmail !== undefined
            ? String(body.contactEmail || '').trim() || null
            : ownedHospital.contact_email;
        const websiteUrl =
          body.websiteUrl !== undefined
            ? String(body.websiteUrl || '').trim() || null
            : ownedHospital.website_url;
        const departments = Array.isArray(body.departments)
          ? JSON.stringify(body.departments.map((d) => String(d).trim()).filter(Boolean))
          : ownedHospital.departments_json;
        const specialties = Array.isArray(body.specialties)
          ? JSON.stringify(body.specialties.map((s) => String(s).trim()).filter(Boolean))
          : ownedHospital.specialties_json;
        const facilities = Array.isArray(body.facilities)
          ? JSON.stringify(body.facilities.map((f) => String(f).trim()).filter(Boolean))
          : ownedHospital.facilities_json;

        if (!name || name.length < 3) {
          sendJson(res, 400, { error: 'Hospital name must be at least 3 characters.' });
          return;
        }

        db.prepare(`
          UPDATE hospitals
          SET name = ?, hospital_type = ?, city = ?, area = ?, pin_code = ?,
              actual_address = ?, description = ?, contact_phone = ?, contact_email = ?,
              website_url = ?, departments_json = ?, specialties_json = ?, facilities_json = ?
          WHERE id = ? AND owner_user_id = ?
        `).run(
          name,
          hospitalType,
          city,
          area,
          pinCode,
          actualAddress,
          description,
          contactPhone,
          contactEmail,
          websiteUrl,
          departments,
          specialties,
          facilities,
          ownedHospital.id,
          currentUser.id
        );

        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'HOSPITAL_PROFILE_UPDATED',
          'hospital',
          ownedHospital.id,
          `Updated profile/facilities/departments for "${name}".`
        );

        const refreshed = db
          .prepare('SELECT * FROM hospitals WHERE id = ?')
          .get(ownedHospital.id);
        sendJson(res, 200, {
          hospital: serializeHospitalRow(
            refreshed,
            getHospitalRatingSummary(ownedHospital.id)
          ),
        });
        return;
      }

      // POST /api/hospital-admin/affiliations
      if (req.method === 'POST' && pathname === '/api/hospital-admin/affiliations') {
        const body = await readJsonBody(req);
        const doctorId = String(body.doctorId || '').trim();
        const doc = db.prepare('SELECT id, name FROM doctors WHERE id = ?').get(doctorId);
        if (!doc) {
          sendJson(res, 404, { error: 'Doctor profile not found.' });
          return;
        }
        db.prepare('UPDATE doctors SET hospital_id = ? WHERE id = ?').run(
          ownedHospital.id,
          doctorId
        );
        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'DOCTOR_AFFILIATION_ADDED',
          'affiliation',
          doctorId,
          `Affiliated doctor "${doc.name}" with "${ownedHospital.name}".`
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // DELETE /api/hospital-admin/affiliations/:doctorId
      const delAffMatch = pathname.match(/^\/api\/hospital-admin\/affiliations\/([^/]+)$/);
      if (req.method === 'DELETE' && delAffMatch) {
        const doctorId = decodeURIComponent(delAffMatch[1]);
        const doc = db
          .prepare('SELECT id, name FROM doctors WHERE id = ? AND hospital_id = ?')
          .get(doctorId, ownedHospital.id);
        if (!doc) {
          sendJson(res, 404, { error: 'Affiliated doctor not found for your hospital.' });
          return;
        }
        db.prepare('UPDATE doctors SET hospital_id = NULL WHERE id = ? AND hospital_id = ?').run(
          doctorId,
          ownedHospital.id
        );
        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'DOCTOR_AFFILIATION_REMOVED',
          'affiliation',
          doctorId,
          `Removed doctor "${doc.name}" affiliation from "${ownedHospital.name}".`
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/hospital-admin/slots
      if (req.method === 'POST' && pathname === '/api/hospital-admin/slots') {
        const body = await readJsonBody(req);
        const doctorId = String(body.doctorId || '').trim();
        const slotDate = String(body.date || '').trim();
        const slotTime = String(body.time || '').trim();
        const mode = String(body.mode || 'In-Clinic').trim();

        if (!doctorId || !isValidIsoDate(slotDate) || isDateInPast(slotDate) || !slotTime) {
          sendJson(res, 400, {
            error: 'An affiliated doctor, future date, and time are required.',
          });
          return;
        }
        const doc = db
          .prepare('SELECT id, name FROM doctors WHERE id = ? AND hospital_id = ?')
          .get(doctorId, ownedHospital.id);
        if (!doc) {
          sendJson(res, 403, {
            error: 'You may only configure slots for doctors affiliated with your hospital.',
          });
          return;
        }

        const slotId = `slot-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          'INSERT INTO doctor_slots (id, doctor_id, slot_date, slot_time, mode, is_booked) VALUES (?, ?, ?, ?, ?, 0)'
        ).run(slotId, doctorId, slotDate, slotTime, mode);

        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'AVAILABILITY_SLOT_CREATED',
          'slot',
          slotId,
          `Configured ${slotDate} ${slotTime} (${mode}) for ${doc.name}.`
        );
        sendJson(res, 201, { ok: true, id: slotId });
        return;
      }

      // DELETE /api/hospital-admin/slots/:slotId
      const delHospSlotMatch = pathname.match(/^\/api\/hospital-admin\/slots\/([^/]+)$/);
      if (req.method === 'DELETE' && delHospSlotMatch) {
        const slotId = decodeURIComponent(delHospSlotMatch[1]);
        const slot = db
          .prepare(`
            SELECT s.id, s.is_booked, s.slot_date, s.slot_time
            FROM doctor_slots s
            JOIN doctors d ON d.id = s.doctor_id
            WHERE s.id = ? AND d.hospital_id = ?
          `)
          .get(slotId, ownedHospital.id);
        if (!slot) {
          sendJson(res, 404, { error: 'Slot not found for your hospital.' });
          return;
        }
        if (slot.is_booked) {
          sendJson(res, 400, { error: 'Booked slots cannot be deleted.' });
          return;
        }
        db.prepare('DELETE FROM doctor_slots WHERE id = ?').run(slotId);
        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'AVAILABILITY_SLOT_REMOVED',
          'slot',
          slotId,
          `Removed unbooked slot ${slot.slot_date} ${slot.slot_time}.`
        );
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    // =========================================================================
    // DOCTOR PORTAL (Strict RBAC: role === 'doctor' & own profile/appointments only)
    // =========================================================================
    if (pathname.startsWith('/api/doctor-portal/')) {
      if (!currentUser) {
        sendJson(res, 401, { error: 'Authentication required.' });
        return;
      }
      if (currentUser.role !== 'doctor') {
        sendJson(res, 403, {
          error: 'Forbidden: only doctor accounts may access the doctor portal.',
        });
        return;
      }

      const ownDoctor = db
        .prepare('SELECT * FROM doctors WHERE user_id = ?')
        .get(currentUser.id);
      if (!ownDoctor) {
        sendJson(res, 404, { error: 'No doctor profile is linked to your account.' });
        return;
      }

      // GET /api/doctor-portal/dashboard
      if (req.method === 'GET' && pathname === '/api/doctor-portal/dashboard') {
        const hosp = ownDoctor.hospital_id
          ? db.prepare('SELECT id, name FROM hospitals WHERE id = ?').get(ownDoctor.hospital_id)
          : null;
        const doctor = {
          ...serializeDoctorRow(
            ownDoctor,
            hosp?.name || null,
            getDoctorAvailableSlots(ownDoctor.id),
            getDoctorRatingSummary(ownDoctor.id)
          ),
          onlineAvailable: Boolean(ownDoctor.online_available),
        };

        const hospitals = db
          .prepare('SELECT id, name, city FROM hospitals ORDER BY name ASC')
          .all();

        const slots = db
          .prepare(
            'SELECT id, slot_date, slot_time, mode, is_booked FROM doctor_slots WHERE doctor_id = ? ORDER BY slot_date ASC, slot_time ASC'
          )
          .all(ownDoctor.id)
          .map((s) => ({
            id: s.id,
            date: s.slot_date,
            time: s.slot_time,
            mode: s.mode,
            isBooked: Boolean(s.is_booked),
          }));

        const appointments = db
          .prepare(`
            SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
            FROM appointments a
            LEFT JOIN hospitals h ON a.hospital_id = h.id
            LEFT JOIN doctors d ON a.doctor_id = d.id
            WHERE a.doctor_id = ?
            ORDER BY a.preferred_date DESC, a.created_at DESC
          `)
          .all(ownDoctor.id)
          .map(serializeAppointment);

        sendJson(res, 200, {
          doctor,
          hospitals,
          slots,
          appointments,
          auditLogs: getAuditLogsForActor(currentUser.id),
        });
        return;
      }

      // PATCH /api/doctor-portal/profile (Never allows self-claiming verified_provider)
      if (req.method === 'PATCH' && pathname === '/api/doctor-portal/profile') {
        const body = await readJsonBody(req);
        const name = String(body.name || ownDoctor.name).trim();
        const qualification =
          body.qualification !== undefined
            ? String(body.qualification || '').trim() || null
            : ownDoctor.qualification;
        const experienceYears =
          body.experienceYears !== undefined && body.experienceYears !== ''
            ? Number(body.experienceYears)
            : ownDoctor.experience_years;
        const specialization = String(
          body.specialization || ownDoctor.specialization
        ).trim();
        const hospitalId =
          body.hospitalId !== undefined
            ? String(body.hospitalId || '').trim() || null
            : ownDoctor.hospital_id;
        const timings =
          body.timings !== undefined
            ? String(body.timings || '').trim() || null
            : ownDoctor.timings;
        const bio =
          body.bio !== undefined
            ? String(body.bio || '').trim() || null
            : ownDoctor.bio;
        const onlineAvailable =
          body.onlineAvailable !== undefined
            ? body.onlineAvailable
              ? 1
              : 0
            : ownDoctor.online_available;

        const modes = onlineAvailable ? ['In-Clinic', 'Online Audio/Video'] : ['In-Clinic'];

        if (!name || name.length < 2) {
          sendJson(res, 400, { error: 'Doctor name must be at least 2 characters.' });
          return;
        }
        if (
          experienceYears !== null &&
          (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 70)
        ) {
          sendJson(res, 400, { error: 'Experience must be between 0 and 70 years.' });
          return;
        }

        db.prepare(`
          UPDATE doctors
          SET name = ?, qualification = ?, experience_years = ?, specialization = ?,
              hospital_id = ?, timings = ?, bio = ?, online_available = ?,
              consultation_modes_json = ?
          WHERE id = ? AND user_id = ?
        `).run(
          name,
          qualification,
          experienceYears,
          specialization,
          hospitalId,
          timings,
          bio,
          onlineAvailable,
          JSON.stringify(modes),
          ownDoctor.id,
          currentUser.id
        );

        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'DOCTOR_PROFILE_UPDATED',
          'doctor',
          ownDoctor.id,
          `Updated professional profile (${specialization}, online=${Boolean(onlineAvailable)}).`
        );

        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/doctor-portal/slots
      if (req.method === 'POST' && pathname === '/api/doctor-portal/slots') {
        const body = await readJsonBody(req);
        const slotDate = String(body.date || '').trim();
        const slotTime = String(body.time || '').trim();
        const mode = String(body.mode || 'In-Clinic').trim();

        if (!isValidIsoDate(slotDate) || isDateInPast(slotDate) || !slotTime) {
          sendJson(res, 400, { error: 'A valid future date and time are required.' });
          return;
        }

        const slotId = `slot-${crypto.randomUUID().slice(0, 8)}`;
        db.prepare(
          'INSERT INTO doctor_slots (id, doctor_id, slot_date, slot_time, mode, is_booked) VALUES (?, ?, ?, ?, ?, 0)'
        ).run(slotId, ownDoctor.id, slotDate, slotTime, mode);

        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'DOCTOR_SLOT_ADDED',
          'slot',
          slotId,
          `Added slot ${slotDate} ${slotTime} (${mode}).`
        );
        sendJson(res, 201, { ok: true, id: slotId });
        return;
      }

      // DELETE /api/doctor-portal/slots/:slotId
      const delDocSlotMatch = pathname.match(/^\/api\/doctor-portal\/slots\/([^/]+)$/);
      if (req.method === 'DELETE' && delDocSlotMatch) {
        const slotId = decodeURIComponent(delDocSlotMatch[1]);
        const slot = db
          .prepare('SELECT id, is_booked, slot_date, slot_time FROM doctor_slots WHERE id = ? AND doctor_id = ?')
          .get(slotId, ownDoctor.id);
        if (!slot) {
          sendJson(res, 404, { error: 'Slot not found.' });
          return;
        }
        if (slot.is_booked) {
          sendJson(res, 400, { error: 'Booked slots cannot be removed.' });
          return;
        }
        db.prepare('DELETE FROM doctor_slots WHERE id = ? AND doctor_id = ?').run(
          slotId,
          ownDoctor.id
        );
        writeAuditLog(
          currentUser.id,
          currentUser.role,
          'DOCTOR_SLOT_REMOVED',
          'slot',
          slotId,
          `Removed unbooked slot ${slot.slot_date} ${slot.slot_time}.`
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // POST /api/doctor-portal/appointments/:id/status
      const docAptMatch = pathname.match(
        /^\/api\/doctor-portal\/appointments\/([^/]+)\/status$/
      );
      if (req.method === 'POST' && docAptMatch) {
        const aptId = decodeURIComponent(docAptMatch[1]);
        const body = await readJsonBody(req);
        const nextStatus = String(body.status || '').trim().toUpperCase();
        if (!['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(nextStatus)) {
          sendJson(res, 400, {
            error: 'Status must be CONFIRMED, COMPLETED, or CANCELLED.',
          });
          return;
        }

        const apt = db
          .prepare('SELECT * FROM appointments WHERE id = ? AND doctor_id = ?')
          .get(aptId, ownDoctor.id);
        if (!apt) {
          sendJson(res, 403, {
            error: 'Forbidden: you can only update appointments assigned to you.',
          });
          return;
        }

        const nowIso = new Date().toISOString();
        db.exec('BEGIN IMMEDIATE');
        try {
          db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
            nextStatus,
            nowIso,
            aptId
          );
          if (nextStatus === 'CANCELLED' && apt.slot_id) {
            db.prepare(
              'UPDATE doctor_slots SET is_booked = 0, booked_by_appointment_id = NULL WHERE id = ?'
            ).run(apt.slot_id);
          }
          addAppointmentHistory(
            aptId,
            nextStatus,
            `Updated to ${nextStatus} by doctor ${ownDoctor.name}.`
          );
          createNotification(
            aptId,
            `Appointment ${nextStatus}`,
            `Dr. ${ownDoctor.name} updated appointment ${aptId} to ${nextStatus}.`,
            nextStatus === 'CANCELLED' ? 'warning' : 'success',
            apt.user_id || null
          );
          writeAuditLog(
            currentUser.id,
            currentUser.role,
            `APPOINTMENT_${nextStatus}`,
            'appointment',
            aptId,
            `Changed appointment ${aptId} status to ${nextStatus}.`
          );
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }

        sendJson(res, 200, { ok: true, status: nextStatus });
        return;
      }
    }

    // =========================================================================
    // SECURE WEBRTC CONSULTATION ROOMS & AUTHENTICATED SIGNALING
    // =========================================================================
    if (pathname.startsWith('/api/consultations/rooms')) {
      if (!currentUser) {
        sendJson(res, 401, {
          error: 'Authentication required to access private consultation rooms.',
        });
        return;
      }

      // POST /api/consultations/rooms/start
      if (req.method === 'POST' && pathname === '/api/consultations/rooms/start') {
        const body = await readJsonBody(req);
        const appointmentId = String(body.appointmentId || '').trim();
        const consentAccepted = Boolean(body.consentAccepted);

        if (!appointmentId) {
          sendJson(res, 400, { error: 'appointmentId is required.' });
          return;
        }
        if (!consentAccepted) {
          sendJson(res, 400, {
            error:
              'Explicit patient consent is required before starting an online consultation.',
          });
          return;
        }

        const apt = db
          .prepare(`
            SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
            FROM appointments a
            LEFT JOIN hospitals h ON a.hospital_id = h.id
            LEFT JOIN doctors d ON a.doctor_id = d.id
            WHERE a.id = ?
          `)
          .get(appointmentId);

        if (!apt) {
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }

        // Strict participant access control
        if (apt.user_id !== currentUser.id && currentUser.role !== 'doctor') {
          sendJson(res, 403, {
            error:
              'Access denied: consultation rooms are strictly restricted to appointment participants.',
          });
          return;
        }

        const isOnline = String(apt.consultation_mode || '')
          .toLowerCase()
          .includes('online');
        if (!isOnline) {
          sendJson(res, 400, {
            error:
              'This appointment is scheduled for an In-Clinic visit and is not eligible for online video consultation.',
          });
          return;
        }

        if (!['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(String(apt.status).toUpperCase())) {
          sendJson(res, 400, {
            error: `Appointments with status ${apt.status} are not eligible to start a consultation.`,
          });
          return;
        }

        let room = db
          .prepare('SELECT * FROM consultation_rooms WHERE appointment_id = ?')
          .get(appointmentId);

        const nowIso = new Date().toISOString();
        if (!room) {
          const roomId = `rm-${crypto.randomBytes(8).toString('hex')}`;
          db.prepare(`
            INSERT INTO consultation_rooms (
              id, appointment_id, patient_user_id, doctor_id, status,
              recording_enabled, patient_consent_at
            ) VALUES (?, ?, ?, ?, 'WAITING', 0, ?)
          `).run(roomId, appointmentId, apt.user_id, apt.doctor_id || null, nowIso);
          room = db.prepare('SELECT * FROM consultation_rooms WHERE id = ?').get(roomId);
        } else if (room.status === 'ENDED') {
          db.prepare(
            'UPDATE consultation_rooms SET status = ?, patient_consent_at = ?, ended_at = NULL WHERE id = ?'
          ).run('WAITING', nowIso, room.id);
          room = db.prepare('SELECT * FROM consultation_rooms WHERE id = ?').get(room.id);
        }

        sendJson(res, 200, {
          room: {
            id: room.id,
            appointmentId: room.appointment_id,
            status: room.status,
            recordingEnabled: Boolean(room.recording_enabled),
            patientConsentAt: room.patient_consent_at,
            hospitalName: apt.hospital_name || 'Information not available',
            doctorName: apt.doctor_name || 'Assigned Specialist',
            preferredDate: apt.preferred_date,
            slotTime: apt.slot_time || '',
            consultationMode: apt.consultation_mode,
          },
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
          signalingMode: 'authenticated-http-signaling',
        });
        return;
      }

      // POST /api/consultations/rooms/:roomId/signal
      const signalPostMatch = pathname.match(
        /^\/api\/consultations\/rooms\/([^/]+)\/signal$/
      );
      if (req.method === 'POST' && signalPostMatch) {
        const roomId = decodeURIComponent(signalPostMatch[1]);
        const room = db.prepare('SELECT * FROM consultation_rooms WHERE id = ?').get(roomId);
        if (!room) {
          sendJson(res, 404, { error: 'Consultation room not found.' });
          return;
        }
        if (room.patient_user_id !== currentUser.id && currentUser.role !== 'doctor') {
          sendJson(res, 403, { error: 'Forbidden: not a participant of this consultation room.' });
          return;
        }

        const body = await readJsonBody(req);
        const signalType = String(body.signalType || '').trim();
        if (!['offer', 'answer', 'ice-candidate', 'hangup'].includes(signalType)) {
          sendJson(res, 400, { error: 'Invalid WebRTC signal type.' });
          return;
        }

        const sigId = `sig-${crypto.randomUUID().slice(0, 10)}`;
        db.prepare(`
          INSERT INTO signaling_messages (id, room_id, sender_user_id, sender_role, signal_type, payload_json)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          sigId,
          roomId,
          currentUser.id,
          currentUser.role || 'patient',
          signalType,
          JSON.stringify(body.payload || {})
        );

        sendJson(res, 201, { ok: true, id: sigId });
        return;
      }

      // GET /api/consultations/rooms/:roomId/signals
      const signalGetMatch = pathname.match(
        /^\/api\/consultations\/rooms\/([^/]+)\/signals$/
      );
      if (req.method === 'GET' && signalGetMatch) {
        const roomId = decodeURIComponent(signalGetMatch[1]);
        const room = db.prepare('SELECT * FROM consultation_rooms WHERE id = ?').get(roomId);
        if (!room) {
          sendJson(res, 404, { error: 'Consultation room not found.' });
          return;
        }
        if (room.patient_user_id !== currentUser.id && currentUser.role !== 'doctor') {
          sendJson(res, 403, { error: 'Forbidden: not a participant of this consultation room.' });
          return;
        }

        const messages = db
          .prepare(`
            SELECT id, sender_user_id, sender_role, signal_type, payload_json, created_at
            FROM signaling_messages
            WHERE room_id = ? AND sender_user_id != ?
            ORDER BY created_at ASC
          `)
          .all(roomId, currentUser.id)
          .map((m) => ({
            id: m.id,
            senderRole: m.sender_role,
            signalType: m.signal_type,
            payload: JSON.parse(m.payload_json || '{}'),
            createdAt: m.created_at,
          }));

        sendJson(res, 200, { roomStatus: room.status, signals: messages });
        return;
      }

      // POST /api/consultations/rooms/:roomId/end
      const endMatch = pathname.match(/^\/api\/consultations\/rooms\/([^/]+)\/end$/);
      if (req.method === 'POST' && endMatch) {
        const roomId = decodeURIComponent(endMatch[1]);
        const room = db.prepare('SELECT * FROM consultation_rooms WHERE id = ?').get(roomId);
        if (!room) {
          sendJson(res, 404, { error: 'Consultation room not found.' });
          return;
        }
        if (room.patient_user_id !== currentUser.id && currentUser.role !== 'doctor') {
          sendJson(res, 403, { error: 'Forbidden: not a participant of this consultation room.' });
          return;
        }

        const nowIso = new Date().toISOString();
        db.prepare(
          'UPDATE consultation_rooms SET status = ?, ended_at = ? WHERE id = ?'
        ).run('ENDED', nowIso, roomId);

        createNotification(
          room.appointment_id,
          'Online Consultation Ended',
          `Your private consultation session for appointment ${room.appointment_id} has ended.`,
          'info',
          room.patient_user_id
        );

        sendJson(res, 200, { ok: true, status: 'ENDED' });
        return;
      }
    }
    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      const hospitalCount = db.prepare('SELECT COUNT(*) AS count FROM hospitals').get();
      const doctorCount = db.prepare('SELECT COUNT(*) AS count FROM doctors').get();
      sendJson(res, 200, {
        status: 'ok',
        database: 'sqlite',
        firestoreConfigured: isFirestoreConfigured(),
        hospitals: hospitalCount.count,
        doctors: doctorCount.count,
      });
      return;
    }

    // Opt-in Demo Sandbox Schedule Configurator (explicitly marked Demonstration Data)
    if (req.method === 'POST' && pathname === '/api/providers/setup-demo-schedule') {
      const demoHospitalId = 'demo-blr-multispecialty-01';
      const demoDoctorId = 'demo-doc-cardiology-01';

      db.exec('BEGIN IMMEDIATE');
      try {
        const existingDoc = db
          .prepare('SELECT id FROM doctors WHERE id = ?')
          .get(demoDoctorId);

        if (!existingDoc) {
          db.prepare(`
            INSERT INTO doctors (
              id, name, photo_url, qualification, experience_years,
              specialization, hospital_id, consultation_modes_json,
              timings, bio, verified_provider, is_demonstration
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
          `).run(
            demoDoctorId,
            'Demonstration Physician (Sample Schedule)',
            null,
            null,
            null,
            'cardiology',
            demoHospitalId,
            JSON.stringify(['In-Clinic', 'Online Audio/Video']),
            '10:00 AM – 01:00 PM & 04:00 PM – 06:00 PM (Demo Schedule)',
            'Clearly labeled demonstration physician record created solely to test the 9-step appointment booking, double-booking prevention, confirmation, rescheduling, and cancellation workflow.',
          );
        }

        const day1 = getFutureDateIso(1);
        const day2 = getFutureDateIso(2);
        const seedSlots = [
          { id: `demo-slot-${day1}-1000-clinic`, date: day1, time: '10:00 AM', mode: 'In-Clinic' },
          { id: `demo-slot-${day1}-1030-clinic`, date: day1, time: '10:30 AM', mode: 'In-Clinic' },
          { id: `demo-slot-${day1}-1100-clinic`, date: day1, time: '11:00 AM', mode: 'In-Clinic' },
          { id: `demo-slot-${day1}-1600-online`, date: day1, time: '04:00 PM', mode: 'Online Audio/Video' },
          { id: `demo-slot-${day1}-1630-online`, date: day1, time: '04:30 PM', mode: 'Online Audio/Video' },
          { id: `demo-slot-${day2}-1000-clinic`, date: day2, time: '10:00 AM', mode: 'In-Clinic' },
          { id: `demo-slot-${day2}-1100-clinic`, date: day2, time: '11:00 AM', mode: 'In-Clinic' },
          { id: `demo-slot-${day2}-1600-online`, date: day2, time: '04:00 PM', mode: 'Online Audio/Video' },
        ];

        const insertSlot = db.prepare(`
          INSERT OR IGNORE INTO doctor_slots (id, doctor_id, slot_date, slot_time, mode, is_booked)
          VALUES (?, ?, ?, ?, ?, 0)
        `);
        for (const s of seedSlots) {
          insertSlot.run(s.id, demoDoctorId, s.date, s.time, s.mode);
        }

        db.exec('COMMIT');
        sendJson(res, 200, {
          ok: true,
          hospitalId: demoHospitalId,
          doctorId: demoDoctorId,
          dates: [day1, day2],
        });
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return;
    }

    // GET /api/hospitals
    if (req.method === 'GET' && pathname === '/api/hospitals') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const city = (url.searchParams.get('city') || '').trim().toLowerCase();
      const specialty = (url.searchParams.get('specialty') || '').trim().toLowerCase();
      const type = (url.searchParams.get('type') || '').trim().toLowerCase();

      const rows = db
        .prepare('SELECT * FROM hospitals ORDER BY verified_info DESC, name ASC')
        .all();
      const hospitals = rows
        .map((row) => serializeHospitalRow(row, getHospitalRatingSummary(row.id)))
        .filter((h) => {
          const matchesCity =
            !city ||
            h.city.toLowerCase().includes(city) ||
            h.area.toLowerCase().includes(city) ||
            h.pinCode.includes(city);
          const matchesQuery =
            !q ||
            h.name.toLowerCase().includes(q) ||
            h.hospitalType.toLowerCase().includes(q) ||
            h.city.toLowerCase().includes(q) ||
            h.area.toLowerCase().includes(q);
          const matchesSpecialty = !specialty || h.specialties.includes(specialty);
          const matchesType = !type || h.hospitalType.toLowerCase() === type;
          return matchesCity && matchesQuery && matchesSpecialty && matchesType;
        });

      sendJson(res, 200, { hospitals });
      return;
    }

    // GET /api/hospitals/:id
    const hospitalMatch = pathname.match(/^\/api\/hospitals\/([^/]+)$/);
    if (req.method === 'GET' && hospitalMatch) {
      const hospitalId = decodeURIComponent(hospitalMatch[1]);
      const row = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId);
      if (!row) {
        sendJson(res, 404, { error: 'Hospital not found' });
        return;
      }

      const hospital = serializeHospitalRow(row, getHospitalRatingSummary(row.id));

      const doctorRows = db
        .prepare(
          'SELECT * FROM doctors WHERE hospital_id = ? ORDER BY verified_provider DESC, name ASC'
        )
        .all(hospitalId);

      const doctors = doctorRows.map((d) =>
        serializeDoctorRow(
          d,
          row.name,
          getDoctorAvailableSlots(d.id),
          getDoctorRatingSummary(d.id)
        )
      );

      const reviews = db
        .prepare(
          "SELECT id, patient_name, rating, COALESCE(hospital_rating, rating) AS hospital_rating, COALESCE(doctor_rating, rating) AS doctor_rating, comment, verified_visit, moderation_status, created_at FROM reviews WHERE hospital_id = ? AND verified_visit = 1 AND moderation_status != 'HIDDEN' ORDER BY created_at DESC"
        )
        .all(hospitalId)
        .map((r) => ({
          id: r.id,
          patientName: r.patient_name,
          rating: r.hospital_rating,
          hospitalRating: r.hospital_rating,
          doctorRating: r.doctor_rating,
          comment: r.comment,
          verifiedVisit: Boolean(r.verified_visit),
          moderationStatus: r.moderation_status || 'APPROVED',
          createdAt: r.created_at,
        }));

      sendJson(res, 200, { hospital, doctors, reviews });
      return;
    }

    // GET /api/doctors/:id/slots
    const doctorSlotsMatch = pathname.match(/^\/api\/doctors\/([^/]+)\/slots$/);
    if (req.method === 'GET' && doctorSlotsMatch) {
      const doctorId = decodeURIComponent(doctorSlotsMatch[1]);
      const date = (url.searchParams.get('date') || '').trim();
      const mode = (url.searchParams.get('mode') || '').trim();

      const slots = getDoctorAvailableSlots(doctorId, date, mode).map((s) => ({
        id: s.id,
        date: s.slot_date,
        time: s.slot_time,
        mode: s.mode,
      }));

      const availableDates = db
        .prepare(
          'SELECT DISTINCT slot_date FROM doctor_slots WHERE doctor_id = ? AND is_booked = 0 ORDER BY slot_date ASC'
        )
        .all(doctorId)
        .map((r) => r.slot_date);

      sendJson(res, 200, { slots, availableDates });
      return;
    }

    // GET /api/doctors
    if (req.method === 'GET' && pathname === '/api/doctors') {
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const specialty = (url.searchParams.get('specialty') || '').trim().toLowerCase();
      const hospitalId = (url.searchParams.get('hospitalId') || '').trim();
      const mode = (url.searchParams.get('mode') || '').trim().toLowerCase();

      const rows = db
        .prepare(`
          SELECT d.*, h.name AS hospital_name
          FROM doctors d
          LEFT JOIN hospitals h ON d.hospital_id = h.id
          ORDER BY d.verified_provider DESC, d.name ASC
        `)
        .all();

      const doctors = rows
        .map((r) => serializeDoctorRow(r, r.hospital_name, getDoctorAvailableSlots(r.id)))
        .filter((d) => {
          const matchesQuery =
            !q ||
            d.name.toLowerCase().includes(q) ||
            d.specialization.toLowerCase().includes(q) ||
            (d.qualification && d.qualification.toLowerCase().includes(q)) ||
            (d.hospitalName && d.hospitalName.toLowerCase().includes(q));
          const matchesSpecialty = !specialty || d.specialization.toLowerCase() === specialty;
          const matchesHospital = !hospitalId || d.hospitalId === hospitalId;
          const matchesMode =
            !mode ||
            d.consultationModes.some((m) => m.toLowerCase().includes(mode));
          return matchesQuery && matchesSpecialty && matchesHospital && matchesMode;
        });

      sendJson(res, 200, { doctors });
      return;
    }

    // GET /api/doctors/:id
    const doctorMatch = pathname.match(/^\/api\/doctors\/([^/]+)$/);
    if (req.method === 'GET' && doctorMatch) {
      const doctorId = decodeURIComponent(doctorMatch[1]);
      const row = db
        .prepare(`
          SELECT d.*, h.name AS hospital_name
          FROM doctors d
          LEFT JOIN hospitals h ON d.hospital_id = h.id
          WHERE d.id = ?
        `)
        .get(doctorId);

      if (!row) {
        sendJson(res, 404, { error: 'Doctor not found' });
        return;
      }

      const doctor = serializeDoctorRow(
        row,
        row.hospital_name,
        getDoctorAvailableSlots(row.id),
        getDoctorRatingSummary(row.id)
      );

      let hospital = null;
      if (row.hospital_id) {
        const hRow = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(row.hospital_id);
        if (hRow) {
          hospital = serializeHospitalRow(hRow, getHospitalRatingSummary(hRow.id));
        }
      }

      const reviews = db
        .prepare(
          "SELECT id, patient_name, rating, COALESCE(hospital_rating, rating) AS hospital_rating, COALESCE(doctor_rating, rating) AS doctor_rating, comment, verified_visit, moderation_status, created_at FROM reviews WHERE doctor_id = ? AND verified_visit = 1 AND moderation_status != 'HIDDEN' ORDER BY created_at DESC"
        )
        .all(doctorId)
        .map((r) => ({
          id: r.id,
          patientName: r.patient_name,
          rating: r.doctor_rating,
          hospitalRating: r.hospital_rating,
          doctorRating: r.doctor_rating,
          comment: r.comment,
          verifiedVisit: Boolean(r.verified_visit),
          moderationStatus: r.moderation_status || 'APPROVED',
          createdAt: r.created_at,
        }));

      sendJson(res, 200, { doctor, hospital, reviews });
      return;
    }

    // GET /api/appointments (Patient-Scoped Dashboard & History)
    if (req.method === 'GET' && pathname === '/api/appointments') {
      const rows = currentUser
        ? db
            .prepare(`
              SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
              FROM appointments a
              LEFT JOIN hospitals h ON a.hospital_id = h.id
              LEFT JOIN doctors d ON a.doctor_id = d.id
              WHERE a.user_id = ?
              ORDER BY a.created_at DESC
            `)
            .all(currentUser.id)
        : db
            .prepare(`
              SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
              FROM appointments a
              LEFT JOIN hospitals h ON a.hospital_id = h.id
              LEFT JOIN doctors d ON a.doctor_id = d.id
              WHERE a.user_id IS NULL
              ORDER BY a.created_at DESC
            `)
            .all();

      sendJson(res, 200, {
        appointments: rows.map(serializeAppointment),
        transactionEngine: isFirestoreConfigured()
          ? 'firestore-transaction'
          : 'sqlite-transaction',
      });
      return;
    }

    // POST /api/appointments (Atomic Booking + Double-Booking Prevention)
    if (req.method === 'POST' && pathname === '/api/appointments') {
      const body = await readJsonBody(req);
      const patientName = String(body.patientName || '').trim();
      const patientPhone = String(body.patientPhone || '').trim();
      const patientEmail = String(body.patientEmail || '').trim();
      const notes = String(body.notes || '').trim();
      const hospitalId = String(body.hospitalId || '').trim();
      const doctorId = String(body.doctorId || '').trim();
      const consultationMode = String(body.consultationMode || '').trim();
      const preferredDate = String(body.preferredDate || '').trim();
      const slotId = String(body.slotId || '').trim();

      if (
        !patientName ||
        !patientPhone ||
        !hospitalId ||
        !doctorId ||
        !consultationMode ||
        !preferredDate ||
        !slotId
      ) {
        sendJson(res, 400, {
          error:
            'Hospital, doctor, consultation type, date, available time slot, patient name, and phone number are all required.',
        });
        return;
      }

      if (!isValidIsoDate(preferredDate) || isDateInPast(preferredDate)) {
        sendJson(res, 400, {
          error: 'Please select a valid current or future appointment date.',
        });
        return;
      }

      if (patientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail)) {
        sendJson(res, 400, { error: 'Please provide a valid email address.' });
        return;
      }

      const appointmentId = generateAppointmentId();
      const nowIso = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');
      let bookedSlot;
      let doctorRow;
      let hospitalRow;

      try {
        hospitalRow = db.prepare('SELECT id, name, city FROM hospitals WHERE id = ?').get(hospitalId);
        if (!hospitalRow) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Selected hospital not found.' });
          return;
        }

        doctorRow = db
          .prepare('SELECT id, name, specialization, hospital_id FROM doctors WHERE id = ?')
          .get(doctorId);
        if (!doctorRow || doctorRow.hospital_id !== hospitalId) {
          db.exec('ROLLBACK');
          sendJson(res, 404, {
            error: 'Selected doctor is not configured for this hospital.',
          });
          return;
        }

        const slot = db
          .prepare('SELECT * FROM doctor_slots WHERE id = ? AND doctor_id = ?')
          .get(slotId, doctorId);

        if (!slot) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Selected time slot does not exist.' });
          return;
        }

        if (slot.slot_date !== preferredDate) {
          db.exec('ROLLBACK');
          sendJson(res, 400, { error: 'Selected slot does not match the chosen date.' });
          return;
        }

        if (slot.is_booked) {
          db.exec('ROLLBACK');
          sendJson(res, 409, {
            error:
              'This time slot has already been booked. Please select another available slot.',
          });
          return;
        }

        // Atomically lock the slot to prevent double booking
        const updateRes = db
          .prepare(
            'UPDATE doctor_slots SET is_booked = 1, booked_by_appointment_id = ? WHERE id = ? AND is_booked = 0'
          )
          .run(appointmentId, slotId);

        if (updateRes.changes === 0) {
          db.exec('ROLLBACK');
          sendJson(res, 409, {
            error: 'Slot was just booked by another patient. Please pick another slot.',
          });
          return;
        }

        bookedSlot = slot;

        // Initial status is strictly PENDING until backend/provider confirms
        db.prepare(`
          INSERT INTO appointments (
            id, user_id, patient_name, patient_phone, patient_email, notes,
            city, specialty, hospital_id, doctor_id, slot_id,
            consultation_mode, preferred_date, slot_time, status,
            reschedule_count, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', 0, ?, ?)
        `).run(
          appointmentId,
          currentUser ? currentUser.id : null,
          patientName,
          patientPhone,
          patientEmail,
          notes,
          hospitalRow.city,
          doctorRow.specialization,
          hospitalId,
          doctorId,
          slotId,
          consultationMode,
          preferredDate,
          slot.slot_time,
          nowIso,
          nowIso
        );

        addAppointmentHistory(
          appointmentId,
          'PENDING',
          `Booking submitted for ${preferredDate} at ${slot.slot_time} (${consultationMode}). Awaiting backend confirmation.`
        );

        createNotification(
          appointmentId,
          'Appointment Submitted (Pending)',
          `Booking ${appointmentId} with ${doctorRow.name} on ${preferredDate} at ${slot.slot_time} is PENDING confirmation.`,
          'info',
          currentUser ? currentUser.id : null
        );

        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }

      // Mirror into Firestore Transaction if configured
      let txInfo = { synced: false, engine: 'sqlite-transaction' };
      try {
        txInfo = await commitBookingFirestoreTransaction({
          id: appointmentId,
          hospitalId,
          doctorId,
          slotId,
          consultationMode,
          preferredDate,
          slotTime: bookedSlot.slot_time,
          patientName,
          status: 'PENDING',
          createdAt: nowIso,
        });
      } catch {
        // SQLite transaction already succeeded atomically
      }

      const fullRow = db
        .prepare(`
          SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
          FROM appointments a
          LEFT JOIN hospitals h ON a.hospital_id = h.id
          LEFT JOIN doctors d ON a.doctor_id = d.id
          WHERE a.id = ?
        `)
        .get(appointmentId);

      sendJson(res, 201, {
        appointment: serializeAppointment(fullRow),
        transaction: txInfo,
      });
      return;
    }

    // POST /api/appointments/:id/confirm (Backend Confirmation PENDING -> CONFIRMED)
    const confirmMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/confirm$/);
    if (req.method === 'POST' && confirmMatch) {
      const id = decodeURIComponent(confirmMatch[1]);
      const nowIso = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
        if (!existing) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }
        if (existing.user_id && (!currentUser || existing.user_id !== currentUser.id)) {
          db.exec('ROLLBACK');
          sendJson(res, 403, { error: 'Forbidden: you can only access your own appointments.' });
          return;
        }
        if (existing.status !== 'PENDING' && existing.status !== 'RESCHEDULED') {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: `Cannot confirm appointment in status ${existing.status}.`,
          });
          return;
        }

        db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
          'CONFIRMED',
          nowIso,
          id
        );
        addAppointmentHistory(
          id,
          'CONFIRMED',
          'Confirmed by backend scheduling service.'
        );
        createNotification(
          id,
          'Appointment Confirmed',
          `Your appointment ${id} on ${existing.preferred_date} at ${existing.slot_time} has been CONFIRMED.`,
          'success',
          existing.user_id || null
        );
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }

      const updated = db
        .prepare(`
          SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
          FROM appointments a
          LEFT JOIN hospitals h ON a.hospital_id = h.id
          LEFT JOIN doctors d ON a.doctor_id = d.id
          WHERE a.id = ?
        `)
        .get(id);
      sendJson(res, 200, { appointment: serializeAppointment(updated) });
      return;
    }

    // POST /api/appointments/:id/complete (Marks confirmed appointment COMPLETED)
    const completeMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/complete$/);
    if (req.method === 'POST' && completeMatch) {
      const id = decodeURIComponent(completeMatch[1]);
      const nowIso = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
        if (!existing) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }
        if (existing.user_id && (!currentUser || existing.user_id !== currentUser.id)) {
          db.exec('ROLLBACK');
          sendJson(res, 403, { error: 'Forbidden: you can only access your own appointments.' });
          return;
        }
        if (existing.status !== 'CONFIRMED') {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: 'Only CONFIRMED appointments can be marked COMPLETED.',
          });
          return;
        }
        db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
          'COMPLETED',
          nowIso,
          id
        );
        addAppointmentHistory(
          id,
          'COMPLETED',
          'Appointment marked COMPLETED. Eligible for verified patient review.'
        );
        createNotification(
          id,
          'Appointment Completed',
          `Your appointment ${id} is COMPLETED. You can now submit a verified review in your Patient Dashboard.`,
          'success',
          existing.user_id || null
        );
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }

      const updated = db
        .prepare(`
          SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
          FROM appointments a
          LEFT JOIN hospitals h ON a.hospital_id = h.id
          LEFT JOIN doctors d ON a.doctor_id = d.id
          WHERE a.id = ?
        `)
        .get(id);
      sendJson(res, 200, { appointment: serializeAppointment(updated) });
      return;
    }

    // POST /api/appointments/:id/cancel (Rule-enforced Cancellation + Slot Release)
    const cancelMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/cancel$/);
    if (req.method === 'POST' && cancelMatch) {
      const id = decodeURIComponent(cancelMatch[1]);
      const body = await readJsonBody(req);
      const reason = String(body.reason || 'Cancelled by patient').trim();
      const nowIso = new Date().toISOString();

      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
        if (!existing) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }
        if (existing.user_id && (!currentUser || existing.user_id !== currentUser.id)) {
          db.exec('ROLLBACK');
          sendJson(res, 403, { error: 'Forbidden: you can only cancel your own appointments.' });
          return;
        }
        if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: `Appointments with status ${existing.status} cannot be cancelled.`,
          });
          return;
        }
        if (isDateInPast(existing.preferred_date)) {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: 'Past appointments cannot be cancelled.',
          });
          return;
        }

        db.prepare('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?').run(
          'CANCELLED',
          nowIso,
          id
        );

        if (existing.slot_id) {
          db.prepare(
            'UPDATE doctor_slots SET is_booked = 0, booked_by_appointment_id = NULL WHERE id = ?'
          ).run(existing.slot_id);
        }

        addAppointmentHistory(id, 'CANCELLED', reason);
        createNotification(
          id,
          'Appointment Cancelled',
          `Appointment ${id} has been CANCELLED and the time slot was released.`,
          'warning',
          existing.user_id || null
        );
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }

      const updated = db
        .prepare(`
          SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
          FROM appointments a
          LEFT JOIN hospitals h ON a.hospital_id = h.id
          LEFT JOIN doctors d ON a.doctor_id = d.id
          WHERE a.id = ?
        `)
        .get(id);
      sendJson(res, 200, { appointment: serializeAppointment(updated) });
      return;
    }

    // POST /api/appointments/:id/reschedule (Atomic Slot Swap + Eligibility Check)
    const rescheduleMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/reschedule$/);
    if (req.method === 'POST' && rescheduleMatch) {
      const id = decodeURIComponent(rescheduleMatch[1]);
      const body = await readJsonBody(req);
      const newSlotId = String(body.newSlotId || '').trim();
      const nowIso = new Date().toISOString();

      if (!newSlotId) {
        sendJson(res, 400, { error: 'Please select a new available time slot.' });
        return;
      }

      db.exec('BEGIN IMMEDIATE');
      try {
        const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
        if (!existing) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Appointment not found.' });
          return;
        }
        if (existing.user_id && (!currentUser || existing.user_id !== currentUser.id)) {
          db.exec('ROLLBACK');
          sendJson(res, 403, {
            error: 'Forbidden: you can only reschedule your own appointments.',
          });
          return;
        }
        if (!['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(existing.status)) {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: `Cannot reschedule appointment with status ${existing.status}.`,
          });
          return;
        }
        if (Number(existing.reschedule_count || 0) >= MAX_RESCHEDULES) {
          db.exec('ROLLBACK');
          sendJson(res, 400, {
            error: `Maximum of ${MAX_RESCHEDULES} reschedules reached for this appointment.`,
          });
          return;
        }

        const newSlot = db
          .prepare('SELECT * FROM doctor_slots WHERE id = ? AND doctor_id = ?')
          .get(newSlotId, existing.doctor_id);

        if (!newSlot) {
          db.exec('ROLLBACK');
          sendJson(res, 404, { error: 'Selected replacement slot was not found.' });
          return;
        }
        if (newSlot.is_booked) {
          db.exec('ROLLBACK');
          sendJson(res, 409, {
            error: 'Selected replacement slot is already booked. Choose another slot.',
          });
          return;
        }

        // Release old slot and atomically claim new slot
        if (existing.slot_id) {
          db.prepare(
            'UPDATE doctor_slots SET is_booked = 0, booked_by_appointment_id = NULL WHERE id = ?'
          ).run(existing.slot_id);
        }

        db.prepare(
          'UPDATE doctor_slots SET is_booked = 1, booked_by_appointment_id = ? WHERE id = ?'
        ).run(id, newSlotId);

        db.prepare(`
          UPDATE appointments
          SET slot_id = ?, preferred_date = ?, slot_time = ?, consultation_mode = ?,
              status = 'RESCHEDULED', reschedule_count = reschedule_count + 1, updated_at = ?
          WHERE id = ?
        `).run(
          newSlotId,
          newSlot.slot_date,
          newSlot.slot_time,
          newSlot.mode,
          nowIso,
          id
        );

        addAppointmentHistory(
          id,
          'RESCHEDULED',
          `Rescheduled to ${newSlot.slot_date} at ${newSlot.slot_time} (${newSlot.mode}).`
        );
        createNotification(
          id,
          'Appointment Rescheduled',
          `Appointment ${id} moved to ${newSlot.slot_date} at ${newSlot.slot_time} (${newSlot.mode}).`,
          'info',
          existing.user_id || null
        );

        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }

      const updated = db
        .prepare(`
          SELECT a.*, h.name AS hospital_name, d.name AS doctor_name
          FROM appointments a
          LEFT JOIN hospitals h ON a.hospital_id = h.id
          LEFT JOIN doctors d ON a.doctor_id = d.id
          WHERE a.id = ?
        `)
        .get(id);
      sendJson(res, 200, { appointment: serializeAppointment(updated) });
      return;
    }

    // GET /api/notifications (In-App Notification Fallback — Patient-Scoped)
    if (req.method === 'GET' && pathname === '/api/notifications') {
      const rows = currentUser
        ? db
            .prepare(
              'SELECT id, appointment_id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25'
            )
            .all(currentUser.id)
        : db
            .prepare(
              'SELECT id, appointment_id, title, message, type, is_read, created_at FROM notifications WHERE user_id IS NULL ORDER BY created_at DESC LIMIT 25'
            )
            .all();
      sendJson(res, 200, {
        notifications: rows.map((n) => ({
          id: n.id,
          appointmentId: n.appointment_id,
          title: n.title,
          message: n.message,
          type: n.type,
          isRead: Boolean(n.is_read),
          createdAt: n.created_at,
        })),
      });
      return;
    }

    // POST /api/notifications/:id/read (Ownership-checked)
    const readMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (req.method === 'POST' && readMatch) {
      const id = decodeURIComponent(readMatch[1]);
      if (currentUser) {
        db.prepare(
          'UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR user_id IS NULL)'
        ).run(id, currentUser.id);
      } else {
        db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id IS NULL').run(
          id
        );
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 404, { error: 'API route not found' });
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}
