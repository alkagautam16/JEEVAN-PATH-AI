import json
import os
import re
import sqlite3
import urllib.error
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = ROOT_DIR / "server" / "data" / "jeevan-path.db"


def _load_dotenv():
    env_file = ROOT_DIR / ".env"
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_dotenv()

SPECIALTIES = [
    {"id": "cardiology", "name": "Cardiology", "hi": "हृदय रोग (Cardiology)", "keywords": ["heart", "cardio", "cardiologist", "chest", "bp", "blood pressure", "hypertension", "ecg", "palpitation", "हृदय", "दिल", "सीने", "बीपी"]},
    {"id": "dermatology", "name": "Dermatology", "hi": "त्वचा रोग (Dermatology)", "keywords": ["skin", "rash", "acne", "eczema", "psoriasis", "hair fall", "dermatologist", "त्वचा", "चर्म", "खुजली", "दाने"]},
    {"id": "orthopedics", "name": "Orthopedics", "hi": "हड्डी एवं जोड़ (Orthopedics)", "keywords": ["bone", "joint", "knee", "fracture", "spine", "back pain", "orthopedic", "orthopaedic", "arthritis", "हड्डी", "जोड़", "घुटने", "कमर दर्द"]},
    {"id": "neurology", "name": "Neurology", "hi": "न्यूरोलॉजी (Neurology)", "keywords": ["brain", "nerve", "migraine", "seizure", "headache", "neurologist", "stroke", "numbness", "सिरदर्द", "माइग्रेन", "नस", "मिर्गी"]},
    {"id": "pediatrics", "name": "Pediatrics", "hi": "बाल रोग (Pediatrics)", "keywords": ["child", "baby", "infant", "pediatric", "pediatrician", "vaccination", "बच्चा", "बच्चे", "शिशु"]},
    {"id": "gynecology", "name": "Gynecology", "hi": "स्त्री रोग (Gynecology)", "keywords": ["pregnancy", "gynecologist", "gynaecology", "pcos", "period", "menstrual", "women", "गर्भावस्था", "महिला", "पीरियड"]},
    {"id": "dentistry", "name": "Dentistry", "hi": "दंत चिकित्सा (Dentistry)", "keywords": ["tooth", "teeth", "dental", "dentist", "gum", "cavity", "दांत", "मसूड़े"]},
    {"id": "ophthalmology", "name": "Ophthalmology", "hi": "नेत्र रोग (Ophthalmology)", "keywords": ["eye", "vision", "cataract", "glaucoma", "ophthalmologist", "आंख", "आँख", "दृष्टि", "मोतियाबिंद"]},
    {"id": "gastroenterology", "name": "Gastroenterology", "hi": "पाचन एवं लिवर (Gastroenterology)", "keywords": ["stomach", "acidity", "liver", "gastric", "digestion", "abdominal", "पेट", "एसिडिटी", "लिवर", "पाचन"]},
    {"id": "general-medicine", "name": "General Medicine", "hi": "सामान्य चिकित्सा (General Medicine)", "keywords": ["internal medicine", "general medicine", "chronic", "checkup", "सामान्य चिकित्सा"]},
    {"id": "general-physician", "name": "General Physician", "hi": "सामान्य चिकित्सक (General Physician)", "keywords": ["fever", "cold", "cough", "weakness", "fatigue", "viral", "flu", "body ache", "general physician", "बुखार", "सर्दी", "जुकाम", "खांसी", "कमजोरी", "थकान"]},
    {"id": "diabetology", "name": "Diabetology", "hi": "मधुमेह (Diabetology)", "keywords": ["diabetes", "sugar", "hba1c", "insulin", "diabetologist", "शुगर", "मधुमेह", "डायबिटीज"]},
    {"id": "ent", "name": "ENT", "hi": "कान, नाक एवं गला (ENT)", "keywords": ["ear", "nose", "throat", "sinus", "hearing", "tonsil", "ent", "कान", "नाक", "गला", "साइनस"]},
    {"id": "pulmonology", "name": "Pulmonology", "hi": "फेफड़े एवं श्वसन (Pulmonology)", "keywords": ["lung", "asthma", "breathing", "respiratory", "copd", "pulmonologist", "फेफड़े", "अस्थमा", "दमा", "सांस"]},
    {"id": "urology", "name": "Urology", "hi": "मूत्र रोग (Urology)", "keywords": ["urine", "uti", "kidney stone", "prostate", "urologist", "पेशाब", "पथरी"]},
    {"id": "nephrology", "name": "Nephrology", "hi": "किडनी रोग (Nephrology)", "keywords": ["kidney", "renal", "dialysis", "creatinine", "nephrologist", "किडनी", "गुर्दा"]},
    {"id": "psychiatry", "name": "Psychiatry", "hi": "मानसिक स्वास्थ्य (Psychiatry)", "keywords": ["anxiety", "depression", "stress", "sleep", "mental health", "psychiatrist", "तनाव", "अवसाद", "चिंता", "नींद"]},
    {"id": "oncology", "name": "Oncology", "hi": "कैंसर रोग (Oncology)", "keywords": ["cancer", "tumor", "oncology", "oncologist", "chemotherapy", "कैंसर", "ट्यूमर"]},
    {"id": "endocrinology", "name": "Endocrinology", "hi": "हार्मोन एवं थायराइड (Endocrinology)", "keywords": ["thyroid", "hormone", "endocrinologist", "थायराइड", "हार्मोन"]},
    {"id": "physiotherapy", "name": "Physiotherapy", "hi": "फिजियोथेरेपी (Physiotherapy)", "keywords": ["physio", "physiotherapy", "rehab", "posture", "mobility", "फिजियोथेरेपी"]},
    {"id": "nutrition-dietetics", "name": "Nutrition & Dietetics", "hi": "पोषण एवं आहार (Nutrition & Dietetics)", "keywords": ["diet", "nutrition", "dietitian", "weight", "आहार", "पोषण", "वजन"]},
    {"id": "general-surgery", "name": "General Surgery", "hi": "सामान्य सर्जरी (General Surgery)", "keywords": ["surgery", "hernia", "appendix", "gallbladder", "surgeon", "सर्जरी", "ऑपरेशन", "हर्निया"]},
]

URGENT_SYMPTOM_PATTERNS = [
    r"\b(chest pain|crushing chest|heart attack|severe chest)\b",
    r"\b(cannot breathe|can't breathe|difficulty breathing|shortness of breath|severe breathlessness)\b",
    r"\b(unconscious|fainted|fainting|seizure|stroke|slurred speech|face drooping|sudden numbness)\b",
    r"\b(severe bleeding|heavy bleeding|vomiting blood|coughing blood)\b",
    r"\b(suicid|self[- ]harm|overdose)\b",
    r"(सीने में (तेज )?दर्द|सांस लेने में (कठिनाई|दिक्कत)|बेहोश|तेज खून बहना|खून की उल्टी|दिल का दौरा)",
]


def detect_language(message: str, requested_lang: str) -> str:
    if requested_lang in ("en", "hi"):
        return requested_lang
    if re.search(r"[\u0900-\u097F]", message):
        return "hi"
    return "en"


def detect_urgent_symptoms(message: str) -> bool:
    lowered = message.lower()
    return any(re.search(pattern, lowered, re.IGNORECASE) for pattern in URGENT_SYMPTOM_PATTERNS)


def match_specialty(message: str):
    lowered = message.lower()
    for spec in SPECIALTIES:
        if spec["id"] in lowered or spec["name"].lower() in lowered:
            return spec
        for kw in spec["keywords"]:
            if kw in lowered:
                return spec
    return None


def query_verified_providers(specialty_id: str | None, city: str | None):
    """
    Strictly queries ONLY verified hospital (verified_info = 1) and verified doctor
    (verified_provider = 1) records from the SQLite database. Never invents providers.
    """
    if not DB_PATH.exists():
        return [], []

    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        h_rows = conn.execute(
            "SELECT id, name, hospital_type, city, area, specialties_json FROM hospitals WHERE verified_info = 1 AND is_demonstration = 0"
        ).fetchall()

        verified_hospitals = []
        city_lower = (city or "").strip().lower()
        for row in h_rows:
            specs = json.loads(row["specialties_json"] or "[]")
            if specialty_id and specialty_id not in specs:
                continue
            if city_lower and city_lower not in (row["city"] or "").lower() and city_lower not in (row["area"] or "").lower():
                continue
            verified_hospitals.append({
                "id": row["id"],
                "name": row["name"],
                "city": row["city"],
                "hospitalType": row["hospital_type"],
            })

        d_rows = conn.execute(
            """
            SELECT d.id, d.name, d.specialization, d.qualification, h.name AS hospital_name, h.city AS city
            FROM doctors d
            LEFT JOIN hospitals h ON d.hospital_id = h.id
            WHERE d.verified_provider = 1 AND d.is_demonstration = 0
            """
        ).fetchall()

        verified_doctors = []
        for row in d_rows:
            if specialty_id and (row["specialization"] or "").lower() != specialty_id:
                continue
            if city_lower and city_lower not in (row["city"] or "").lower():
                continue
            verified_doctors.append({
                "id": row["id"],
                "name": row["name"],
                "specialization": row["specialization"],
                "qualification": row["qualification"],
                "hospitalName": row["hospital_name"],
            })

        return verified_hospitals[:5], verified_doctors[:5]
    finally:
        conn.close()


def build_fallback_response(message: str, lang: str, urgent: bool, spec, verified_hospitals, verified_doctors):
    lowered = message.lower()
    is_booking_q = any(w in lowered for w in ["book", "appointment", "slot", "schedule", "अपॉइंटमेंट", "बुक"])
    is_online_q = any(w in lowered for w in ["online", "video", "audio", "telemedicine", "ऑनलाइन", "वीडियो"])

    links = []
    if spec:
        links.append({
            "label": f"Find {spec['name']} Hospitals" if lang == "en" else f"{spec['hi']} अस्पताल खोजें",
            "to": f"/hospitals?specialty={spec['id']}",
        })
        links.append({
            "label": f"Find {spec['name']} Doctors" if lang == "en" else f"{spec['hi']} डॉक्टर खोजें",
            "to": f"/doctors?specialty={spec['id']}",
        })
    elif is_booking_q:
        links.append({"label": "Book Appointment" if lang == "en" else "अपॉइंटमेंट बुक करें", "to": "/appointments"})
    elif is_online_q:
        links.append({"label": "Online Consultation" if lang == "en" else "ऑनलाइन परामर्श", "to": "/online-consultation"})
    else:
        links.append({"label": "Explore All 22 Specialties" if lang == "en" else "सभी 22 विशेषज्ञताएँ देखें", "to": "/specialties"})
        links.append({"label": "Find Hospitals" if lang == "en" else "अस्पताल खोजें", "to": "/hospitals"})

    if urgent:
        if lang == "hi":
            reply = (
                "आपने जिन लक्षणों का उल्लेख किया है वे गंभीर हो सकते हैं। कृपया तुरंत नजदीकी अस्पताल के "
                "आपातकालीन (Emergency) विभाग में जाएँ या आपातकालीन सेवा (112 / 108) पर कॉल करें। "
                "यह सहायता मंच आपातकालीन चिकित्सा सेवा का विकल्प नहीं है।"
            )
        else:
            reply = (
                "The symptoms you described may require urgent medical evaluation. Please visit the "
                "nearest hospital emergency department immediately or call local emergency services (112 / 108). "
                "Do not wait for an online consultation for potentially urgent symptoms."
            )
        links.insert(0, {"label": "Find Nearby Hospitals" if lang == "en" else "नजदीकी अस्पताल खोजें", "to": "/hospitals"})
        return reply, links

    if is_booking_q:
        if lang == "hi":
            reply = (
                "JEEVAN PATH AI पर अपॉइंटमेंट बुक करने के लिए 'Appointments' पेज पर जाएँ: "
                "1) अस्पताल चुनें, 2) उपलब्ध डॉक्टर चुनें, 3) परामर्श प्रकार (In-Clinic या Online) चुनें, "
                "4) तारीख और उपलब्ध समय स्लॉट चुनें, और 5) मरीज का विवरण भरकर सबमिट करें। "
                "बुक करने पर एक यूनिक अपॉइंटमेंट ID मिलती है और स्टेटस बैकएंड कन्फर्मेशन तक PENDING रहता है।"
            )
        else:
            reply = (
                "To book an appointment on JEEVAN PATH AI, open the Appointments page and follow the guided steps: "
                "1) Select a hospital, 2) Choose an available doctor, 3) Pick In-Clinic or Online consultation, "
                "4) Choose a date and configured open time slot, and 5) Confirm patient details. "
                "You will receive a unique appointment ID with status PENDING until confirmed by the backend."
            )
        return reply, links

    if is_online_q:
        if lang == "hi":
            reply = (
                "ऑनलाइन परामर्श के लिए पहले एक योग्य Online Audio/Video अपॉइंटमेंट बुक करें। "
                "फिर अपने Patient Dashboard से निजी WebRTC परामर्श कक्ष (Consultation Room) में शामिल हों। "
                "कॉल डिफ़ॉल्ट रूप से रिकॉर्ड नहीं होती और केवल अपॉइंटमेंट के मरीज व डॉक्टर के लिए सुरक्षित रहती है।"
            )
        else:
            reply = (
                "To use Online Consultation, book an eligible Online Audio/Video appointment and join your "
                "private WebRTC consultation room from the Patient Dashboard. Calls require explicit consent, "
                "are not recorded by default, and are restricted strictly to appointment participants."
            )
        return reply, links

    if spec:
        prov_note_en = (
            f"We found {len(verified_hospitals)} verified hospital(s) and {len(verified_doctors)} verified doctor(s) in our database for {spec['name']}."
            if (verified_hospitals or verified_doctors)
            else f"No verified live providers are currently registered in the database for {spec['name']} yet — you can still browse our Hospital Discovery and Specialties directory without fabricated listings."
        )
        prov_note_hi = (
            f"हमारे डेटाबेस में {spec['hi']} के लिए {len(verified_hospitals)} सत्यापित अस्पताल और {len(verified_doctors)} सत्यापित डॉक्टर उपलब्ध हैं।"
            if (verified_hospitals or verified_doctors)
            else f"अभी डेटाबेस में {spec['hi']} के लिए कोई सत्यापित लाइव प्रदाता पंजीकृत नहीं है — आप बिना किसी नकली सूची के हमारी अस्पताल और डॉक्टर डायरेक्टरी देख सकते हैं।"
        )
        if lang == "hi":
            reply = (
                f"आपके प्रश्न के आधार पर {spec['hi']} विशेषज्ञ से परामर्श करना उपयुक्त हो सकता है। "
                f"{prov_note_hi} कृपया ध्यान दें कि यह केवल मार्गदर्शन है, चिकित्सा निदान नहीं।"
            )
        else:
            reply = (
                f"Based on your query, consulting a {spec['name']} specialist may be appropriate. "
                f"{prov_note_en} Please note that this is healthcare navigation guidance only, not a medical diagnosis."
            )
        return reply, links

    if lang == "hi":
        reply = (
            "मैं आपको सही चिकित्सा विशेषज्ञता, सत्यापित अस्पताल, डॉक्टर खोजने, अपॉइंटमेंट बुक करने "
            "और ऑनलाइन परामर्श समझने में मदद कर सकता हूँ। कृपया अपने लक्षण, शहर या आवश्यक विभाग बताएं।"
        )
    else:
        reply = (
            "I can help you identify which medical specialty may fit your concern, explore verified hospitals "
            "and doctors in our database, book an appointment, or understand how online consultations work. "
            "Tell me your concern, preferred specialty, or city."
        )
    return reply, links


def call_gemini_api(message: str, lang: str, urgent: bool, spec, verified_hospitals, verified_doctors):
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"

    system_rules = (
        "You are the JEEVAN PATH AI Healthcare Navigation Assistant. "
        "STRICT RULES:\n"
        "1. NEVER diagnose diseases, NEVER prescribe medication, NEVER replace professional medical advice.\n"
        "2. NEVER invent doctor names, hospital names, ratings, or appointment slots.\n"
        "3. ONLY mention hospitals or doctors explicitly provided in VERIFIED_DATABASE_CONTEXT below. "
        "If the lists are empty, honestly state that no verified live providers are currently registered in the database.\n"
        "4. If URGENT_SYMPTOMS_DETECTED is true, clearly advise immediate in-person emergency medical assessment (112/108 or nearest ER).\n"
        f"5. Respond strictly in {'Hindi (Devanagari script)' if lang == 'hi' else 'clear, calm English'}.\n"
        "6. Keep your response concise (2–4 sentences), calm, and helpful.\n"
        "Return ONLY valid JSON with key: {\"reply\": \"...\"}."
    )

    context_payload = {
        "userMessage": message,
        "language": lang,
        "URGENT_SYMPTOMS_DETECTED": urgent,
        "matchedSpecialty": spec["name"] if spec else None,
        "VERIFIED_DATABASE_CONTEXT": {
            "verifiedHospitals": verified_hospitals,
            "verifiedDoctors": verified_doctors,
        },
    }

    req_body = json.dumps({
        "systemInstruction": {"parts": [{"text": system_rules}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(context_payload, ensure_ascii=False)}]}],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 320,
            "responseMimeType": "application/json",
        },
    }).encode("utf-8")

    request = urllib.request.Request(
        endpoint,
        data=req_body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        with urllib.request.urlopen(request, timeout=12) as resp:
            raw = json.loads(resp.read().decode("utf-8"))
        text = (
            raw.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
            .strip()
        )
        if not text:
            return None
        parsed = json.loads(text)
        reply = str(parsed.get("reply", "")).strip()
        if len(reply) < 10:
            return None
        return reply
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, IndexError):
        return None


def handle_assistant_query(payload: dict) -> dict:
    message = str(payload.get("message") or "").strip()
    requested_lang = str(payload.get("language") or "auto").strip().lower()
    city = str(payload.get("city") or "").strip()

    if not message:
        return {
            "error": "Please enter a question or health navigation topic.",
            "statusCode": 400,
        }
    if len(message) > 800:
        return {
            "error": "Message is too long. Please keep your question under 800 characters.",
            "statusCode": 400,
        }

    lang = detect_language(message, requested_lang)
    urgent = detect_urgent_symptoms(message)
    spec = match_specialty(message)
    verified_hospitals, verified_doctors = query_verified_providers(
        spec["id"] if spec else None,
        city or None,
    )

    fallback_reply, suggested_links = build_fallback_response(
        message, lang, urgent, spec, verified_hospitals, verified_doctors
    )

    gemini_reply = call_gemini_api(
        message, lang, urgent, spec, verified_hospitals, verified_doctors
    )

    reply = gemini_reply if gemini_reply else fallback_reply
    mode = "gemini-api" if gemini_reply else "verified-fallback"

    disclaimer = (
        "यह केवल स्वास्थ्य नेविगेशन मार्गदर्शन है — चिकित्सा निदान या दवा का नुस्खा नहीं।"
        if lang == "hi"
        else "Healthcare navigation guidance only — not a medical diagnosis, prescription, or substitute for professional medical care."
    )

    return {
        "statusCode": 200,
        "reply": reply,
        "language": lang,
        "mode": mode,
        "urgentAlert": urgent,
        "recommendedSpecialty": (
            {"id": spec["id"], "name": spec["name"], "hi": spec["hi"]} if spec else None
        ),
        "verifiedHospitals": verified_hospitals,
        "verifiedDoctors": verified_doctors,
        "suggestedLinks": suggested_links,
        "disclaimer": disclaimer,
    }
