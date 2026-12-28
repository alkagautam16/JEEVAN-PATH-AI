# JEEVAN PATH AI — Smart Healthcare Navigation Platform

JEEVAN PATH AI is an independent healthcare platform built to help patients discover suitable hospitals, explore 22 medical specialties, find verified specialists, book appointments with atomic double-booking protection, attend private WebRTC online consultations, and read or submit verified patient reviews.

> **Data Integrity Standard:** JEEVAN PATH AI never fabricates hospital addresses, distances, ETAs, doctor credentials, appointment availability, or patient reviews. Demonstration records are explicitly labeled, unverified providers cannot self-verify, and empty states are shown honestly when live data is not yet available.

---

## Key Features

### Patient-Facing Features
- **Design System & Responsive Homepage:** Warm white (`#FAFAF7`), deep blue (`#244B68`), sage green (`#8DAA91`), muted coral (`#E89A83`), and charcoal (`#252B30`) visual identity using `Manrope` and `Inter` typography across desktop, tablet, and mobile.
- **22-Category Medical Specialties Directory (`/specialties`):** Searchable and filterable directory covering all 22 specialties (including **General Physician** for fever, cold, cough, and weakness) with direct **Find Doctors** and **Find Hospitals** navigation.
- **Hospital Discovery & Recommendation (`/hospitals`, `/hospitals/:id`):** Search by city, area, PIN code, optional browser GPS, and specialty; filter by specialty, hospital type, facilities, distance (when live GPS/Routes data exists), and genuine ratings (only when genuine rating data exists); 4-factor recommendation ranking (1. Specialty match → 2. Required facilities → 3. Distance → 4. Verified info).
- **Doctor Discovery & Profiles (`/doctors`, `/doctors/:id`):** Database-backed directory displaying actual doctor information, qualifications, experience, hospital affiliation, consultation modes, timings, and configured slots — honestly showing `"Information not available"` for missing fields.
- **Transactional Doctor Appointment System (`/appointments`):** 9-step guided booking flow using only configured open slots, atomic double-booking prevention, unique appointment IDs (`JP-YYYYMMDD-XXXXXX`), backend-enforced statuses (`PENDING`, `CONFIRMED`, `RESCHEDULED`, `CANCELLED`, `COMPLETED`), rule-based rescheduling & cancellation, full status history, and in-app notification fallback.
- **Secure Online Consultation (`/consultation-room/:appointmentId`):** WebRTC audio/video consultation with authenticated participant-only backend signaling, explicit non-recording privacy consent, mute/unmute, video on/off, reconnect, end call, honest waiting state, and direct **Seek In-Person Care** navigation.
- **Verified Hospital & Doctor Review System:** Strictly limited to authenticated patients with `COMPLETED` appointments (one review per appointment), separate dynamic Hospital & Doctor 1–5 ratings (never defaulting to `5.0`), abusive content moderation preserving original meaning, duplicate prevention, and review reporting.
- **Care Guide Healthcare Navigation Assistant:** Calm bilingual (**English & हिन्दी**) assistant backed by Flask, grounded strictly in verified database records, with urgent-symptom emergency triage (`112 / 108` / ER) and graceful fallback.

### Role-Based Portals & Security
- **Authentication (`/auth`):** Patient, Doctor, and Hospital Administrator registration, login, logout, and forgot/reset password with `HttpOnly; SameSite=Lax` session cookies and `scrypt` salted password hashing (or Firebase Authentication when configured).
- **Patient Dashboard (`/dashboard`):** Profile management, upcoming & past appointments, status overview, saved hospitals & doctors, online consultations, verified review submission, and notifications.
- **Hospital Administrator Dashboard (`/hospital-dashboard`):** Role-restricted (`hospital_admin` owner only) management of hospital profile, facilities, departments, specialties, doctor affiliations, availability slots, appointments, genuine feedback, and immutable audit logs.
- **Doctor Dashboard (`/doctor-dashboard`):** Role-restricted (`doctor` owner only) management of professional profile, qualifications, specialization, hospital affiliation, consultation timings, online availability, appointment slots, authorized appointment statuses, and immutable audit logs.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite 5, React Router 6, Lucide Icons, custom CSS token design system.
- **Core API & Database:** Node.js 24 (`node:http`, built-in `node:sqlite` persistent SQLite database at `server/data/jeevan-path.db`, `crypto.scryptSync` password hashing, `HttpOnly` cookie sessions).
- **AI Navigation Backend:** Python 3 + Flask 3 (`backend_flask/app.py`) with Gemini API integration and bilingual fallback.
- **Optional Cloud Integrations:** Firebase Authentication, Cloud Firestore (`firestore.rules` + transactional REST adapter), Google Maps Places API (New) & Routes API, WebRTC STUN/TURN.

---

## macOS Installation Steps

### Prerequisites
- **Node.js 24+** (includes built-in `node:sqlite`)
- **Python 3.10+** and `pip3`

```bash
# 1. Verify runtimes
node -v
npm -v
python3 --version

# 2. Install frontend dependencies
npm install

# 3. Install Flask backend dependencies
pip3 install -r backend_flask/requirements.txt
```

> **macOS Homebrew Note:** If your default `node` in `/opt/homebrew/bin/node` has a broken dylib link and `/usr/local/bin/node` (v24+) is installed, prefix commands with `PATH="/usr/local/bin:$PATH"`.

---

## Environment Variable Setup

Copy `.env.example` to `.env` in the project root and populate only the integrations you intend to activate:

```bash
cp .env.example .env
```

| Variable | Scope | Purpose |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Frontend | Enables live Google Maps Places API (New) & Routes API for real hospital addresses, distances, ETAs, and Google ratings |
| `FIREBASE_PROJECT_ID` | Backend only | Enables Cloud Firestore transactional booking mirroring |
| `FIREBASE_API_KEY` | Backend only | Enables Firebase Authentication (`signUp`, `signInWithPassword`, `sendOobCode`) and Firestore REST transactions |
| `GEMINI_API_KEY` | Flask backend only | Enables Google Gemini API responses in the Care Guide assistant (never prefix with `VITE_`) |
| `GEMINI_MODEL` | Flask backend only | Optional Gemini model override (default: `gemini-2.5-flash`) |

> **Security Rule:** Never expose private server keys (`FIREBASE_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`) in frontend code or `VITE_*` variables.

---

## Integration Setup Guides

### 1. Firebase Setup (Authentication & Firestore)
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Email/Password**.
3. Create a **Cloud Firestore** database in production mode.
4. Deploy the included security rules from [firestore.rules](file:///Users/himanshudixit/Downloads/JEEVAN%20PATH/firestore.rules):
   ```bash
   firebase deploy --only firestore:rules
   ```
5. Set `FIREBASE_PROJECT_ID` and `FIREBASE_API_KEY` in your backend `.env`. When unset, the app uses local `scrypt` + `HttpOnly` cookie sessions and atomic SQLite transactions.

### 2. AI Assistant Setup (Gemini API / Optional Claude API)
- **Gemini API (currently wired in `backend_flask/assistant_engine.py`):**
  1. Create an API key in [Google AI Studio](https://aistudio.google.com/).
  2. Export `GEMINI_API_KEY=<your-key>` in your Flask backend environment.
  3. Restart `npm run flask`.
- **Optional Claude API (Anthropic):**
  - The current Flask engine calls the Gemini API (`GEMINI_API_KEY`) and falls back to the verified bilingual database engine when unset. If you prefer Anthropic's Claude API, add `ANTHROPIC_API_KEY` to your Flask backend environment and swap `call_gemini_api()` in `backend_flask/assistant_engine.py` to POST to `https://api.anthropic.com/v1/messages` using the same strict system rules and JSON validation.

### 3. Google Maps APIs Setup
1. In Google Cloud Console, enable **Places API (New)** and **Routes API**.
2. Create an HTTP-referrer-restricted API key for your domain.
3. Set `VITE_GOOGLE_MAPS_API_KEY=<your-key>` in `.env`.
4. Without this key, `/hospitals` operates transparently in clearly labeled **Demonstration Data Mode** with zero invented addresses, distances, ETAs, or ratings.

### 4. WebRTC Setup
- Real WebRTC peer connections (`RTCPeerConnection` + `getUserMedia`) and authenticated backend signaling (`/api/consultations/rooms/*`) are implemented and active.
- By default, `stun:stun.l.google.com:19302` is configured for NAT traversal.
- **Production Requirements:**
  - Serve the site over **HTTPS** (browsers require a secure context for camera/microphone access outside `localhost`).
  - Configure a **TURN server** (e.g. coturn or managed TURN) in `server/apiHandler.mjs` for reliable connections behind restrictive corporate/mobile NATs.

---

## Local Development Commands

```bash
# Start frontend + integrated SQLite & Python assistant dev middleware (http://127.0.0.1:5173)
npm run dev

# Optional: run standalone Node SQLite API server (http://127.0.0.1:4000)
npm run server

# Optional: run standalone Flask Care Guide server (http://127.0.0.1:5001)
npm run flask

# TypeScript check + production frontend bundle
npm run build

# Preview production build
npm run preview
```

---

## Testing Instructions

1. **TypeScript & Production Bundle:**
   ```bash
   npm run build
   ```
2. **Flask Assistant & Safety Tests:**
   ```bash
   python3 -c '
   import sys; sys.path.insert(0, "backend_flask")
   from app import app
   c = app.test_client()
   assert c.get("/api/assistant/health").status_code == 200
   assert c.post("/api/assistant/chat", json={"message": "severe chest pain"}).json["urgentAlert"] is True
   assert c.post("/api/assistant/chat", json={"message": "बुखार और खांसी", "language": "hi"}).json["language"] == "hi"
   print("Flask tests passed")
   '
   ```
3. **End-to-End Browser Verification:**
   - Start `npm run dev` and open `http://127.0.0.1:5173`.
   - Test homepage search validation, all 22 specialties at `/specialties`, hospital filters & detail views at `/hospitals`, 9-step appointment booking + double-booking prevention at `/appointments`, role-based registration & RBAC guards at `/auth`, `/dashboard`, `/hospital-dashboard`, and `/doctor-dashboard`, WebRTC consent & signaling at `/consultation-room/:appointmentId`, and Care Guide English/Hindi queries.

---

## Deployment Instructions

1. **Frontend (Static Hosting — Vercel, Netlify, or Cloud Run/Nginx):**
   - Build with `npm run build` and deploy the `dist/` directory.
   - Configure reverse proxy rules routing `/api/assistant/*` to the Flask service and `/api/*` to the Node API service.
2. **Node API (`server/index.mjs`):**
   - Run behind HTTPS (e.g., Render, Fly.io, Cloud Run, or Nginx + systemd) with `API_PORT=4000`, `FIREBASE_PROJECT_ID`, and `FIREBASE_API_KEY` configured as server secrets.
   - Mount persistent storage for `server/data/jeevan-path.db` (or enable Firestore).
3. **Flask Care Guide (`backend_flask/app.py`):**
   - Run with a production WSGI server such as Gunicorn:
     ```bash
     pip3 install gunicorn
     gunicorn -w 2 -b 127.0.0.1:5001 --chdir backend_flask app:app
     ```
   - Set `GEMINI_API_KEY` strictly as a server environment variable.
4. **Post-Deployment Checklist:**
   - Enable HTTPS/TLS and add `Secure` flag to session cookies in `server/auth.mjs`.
   - Restrict CORS `Access-Control-Allow-Origin` to your production domain.
   - Deploy `firestore.rules` to your Firebase project.
   - Configure a TURN server for production WebRTC calls.
