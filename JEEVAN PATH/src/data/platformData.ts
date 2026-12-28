export type SpecialtyCategoryGroup =
  | 'Primary & Internal'
  | 'Organ & System'
  | 'Women & Child'
  | 'Surgical & Sensory'
  | 'Mental, Rehab & Preventive';

export type SpecialtyIconName =
  | 'heart'
  | 'sparkles'
  | 'bone'
  | 'brain'
  | 'baby'
  | 'heart-handshake'
  | 'smile'
  | 'eye'
  | 'activity'
  | 'stethoscope'
  | 'thermometer'
  | 'droplet'
  | 'ear'
  | 'wind'
  | 'shield-plus'
  | 'filter'
  | 'brain-circuit'
  | 'ribbon'
  | 'sliders'
  | 'dumbbell'
  | 'apple'
  | 'scissors';

export interface MedicalSpecialty {
  id: string;
  name: string;
  shortDesc: string;
  commonConditions: string[];
  group: SpecialtyCategoryGroup;
  icon: SpecialtyIconName;
}

export interface HospitalCategoryCard {
  id: string;
  title: string;
  categoryLabel: string;
  image: string;
  imageAlt: string;
  description: string;
  verificationCriteria: string[];
  filterParam: string;
}

export interface DoctorDisciplineCard {
  id: string;
  specialty: string;
  image: string;
  imageAlt: string;
  description: string;
  credentialChecks: string[];
  consultModes: ('In-Clinic' | 'Online Audio/Video')[];
  specialtyId: string;
}

export const MAJOR_CITIES = [
  'Bengaluru',
  'Mumbai',
  'New Delhi',
  'Hyderabad',
  'Chennai',
  'Pune',
  'Kolkata',
  'Ahmedabad',
  'Jaipur',
  'Lucknow',
];

export const SPECIALTY_GROUPS: SpecialtyCategoryGroup[] = [
  'Primary & Internal',
  'Organ & System',
  'Women & Child',
  'Surgical & Sensory',
  'Mental, Rehab & Preventive',
];

export const MEDICAL_SPECIALTIES: MedicalSpecialty[] = [
  {
    id: 'cardiology',
    name: 'Cardiology',
    shortDesc: 'Preventive heart care, ECG/Echo diagnostics, hypertension, and cardiac care.',
    commonConditions: ['Hypertension', 'Chest Pain Evaluation', 'Arrhythmia', 'Heart Health'],
    group: 'Organ & System',
    icon: 'heart',
  },
  {
    id: 'dermatology',
    name: 'Dermatology',
    shortDesc: 'Clinical diagnosis and treatment for skin, hair, nail, and allergy conditions.',
    commonConditions: ['Acne & Rashes', 'Eczema & Psoriasis', 'Skin Allergies', 'Hair Fall'],
    group: 'Organ & System',
    icon: 'sparkles',
  },
  {
    id: 'orthopedics',
    name: 'Orthopedics',
    shortDesc: 'Bone, joint, ligament, spine care, sports injuries, and fracture recovery.',
    commonConditions: ['Knee & Joint Pain', 'Back & Spine Care', 'Fractures', 'Sports Injuries'],
    group: 'Surgical & Sensory',
    icon: 'bone',
  },
  {
    id: 'neurology',
    name: 'Neurology',
    shortDesc: 'Evaluation and management of brain, nerve, migraine, and neurological disorders.',
    commonConditions: ['Migraine', 'Neuropathy', 'Seizure Care', 'Stroke Follow-Up'],
    group: 'Organ & System',
    icon: 'brain',
  },
  {
    id: 'pediatrics',
    name: 'Pediatrics',
    shortDesc: 'Comprehensive healthcare for infants, children, and adolescents.',
    commonConditions: ['Child Wellness', 'Immunizations', 'Pediatric Fever', 'Growth Milestones'],
    group: 'Women & Child',
    icon: 'baby',
  },
  {
    id: 'gynecology',
    name: 'Gynecology',
    shortDesc: 'Women’s reproductive health, maternity care, PCOS, and preventive screenings.',
    commonConditions: ['Prenatal Care', 'PCOS', 'Menstrual Health', 'Preventive Screening'],
    group: 'Women & Child',
    icon: 'heart-handshake',
  },
  {
    id: 'dentistry',
    name: 'Dentistry',
    shortDesc: 'Preventive dental care, restorative procedures, orthodontics, and oral surgery.',
    commonConditions: ['Toothache & Cavities', 'Gum Care', 'Root Canal', 'Dental Checkups'],
    group: 'Surgical & Sensory',
    icon: 'smile',
  },
  {
    id: 'ophthalmology',
    name: 'Ophthalmology',
    shortDesc: 'Medical and surgical eye care including vision exams, cataract, and retina care.',
    commonConditions: ['Vision Screening', 'Cataract Evaluation', 'Dry Eyes', 'Glaucoma'],
    group: 'Surgical & Sensory',
    icon: 'eye',
  },
  {
    id: 'gastroenterology',
    name: 'Gastroenterology',
    shortDesc: 'Digestive, liver, stomach, and intestinal health diagnosis and management.',
    commonConditions: ['Acidity & GERD', 'IBS', 'Liver Health', 'Abdominal Pain'],
    group: 'Organ & System',
    icon: 'activity',
  },
  {
    id: 'general-medicine',
    name: 'General Medicine',
    shortDesc: 'Internal medicine for complex adult conditions, chronic care, and health reviews.',
    commonConditions: ['Chronic Care', 'Blood Pressure', 'Infectious Illness', 'Health Checkups'],
    group: 'Primary & Internal',
    icon: 'stethoscope',
  },
  {
    id: 'general-physician',
    name: 'General Physician',
    shortDesc: 'First-line primary care for fever, cold, cough, weakness, and everyday illnesses.',
    commonConditions: ['Fever', 'Cold & Cough', 'Weakness & Fatigue', 'Body Ache'],
    group: 'Primary & Internal',
    icon: 'thermometer',
  },
  {
    id: 'diabetology',
    name: 'Diabetology',
    shortDesc: 'Focused care for Type 1, Type 2, and gestational diabetes monitoring and control.',
    commonConditions: ['Blood Sugar Control', 'HbA1c Review', 'Insulin Guidance', 'Metabolic Care'],
    group: 'Primary & Internal',
    icon: 'droplet',
  },
  {
    id: 'ent',
    name: 'ENT',
    shortDesc: 'Ear, nose, throat, sinus, hearing, and voice disorder evaluation and treatment.',
    commonConditions: ['Sinusitis', 'Ear Infections', 'Sore Throat', 'Hearing Evaluation'],
    group: 'Surgical & Sensory',
    icon: 'ear',
  },
  {
    id: 'pulmonology',
    name: 'Pulmonology',
    shortDesc: 'Respiratory and lung care for asthma, COPD, sleep apnea, and chronic cough.',
    commonConditions: ['Asthma', 'Breathing Difficulty', 'Persistent Cough', 'Sleep Apnea'],
    group: 'Organ & System',
    icon: 'wind',
  },
  {
    id: 'urology',
    name: 'Urology',
    shortDesc: 'Urinary tract, kidney stone, prostate, and urological surgical care.',
    commonConditions: ['Kidney Stones', 'UTI Evaluation', 'Prostate Care', 'Bladder Health'],
    group: 'Surgical & Sensory',
    icon: 'shield-plus',
  },
  {
    id: 'nephrology',
    name: 'Nephrology',
    shortDesc: 'Specialized kidney care, renal function monitoring, and dialysis coordination.',
    commonConditions: ['Kidney Function', 'Chronic Kidney Care', 'Electrolyte Balance', 'Hypertension'],
    group: 'Organ & System',
    icon: 'filter',
  },
  {
    id: 'psychiatry',
    name: 'Psychiatry',
    shortDesc: 'Confidential mental health evaluation, therapy guidance, and psychiatric care.',
    commonConditions: ['Anxiety & Stress', 'Depression', 'Sleep Disorders', 'Mood Health'],
    group: 'Mental, Rehab & Preventive',
    icon: 'brain-circuit',
  },
  {
    id: 'oncology',
    name: 'Oncology',
    shortDesc: 'Cancer screening, multidisciplinary diagnosis, treatment planning, and follow-up.',
    commonConditions: ['Cancer Screening', 'Second Opinions', 'Medical Oncology', 'Follow-Up Care'],
    group: 'Organ & System',
    icon: 'ribbon',
  },
  {
    id: 'endocrinology',
    name: 'Endocrinology',
    shortDesc: 'Hormonal and metabolic care for thyroid, adrenal, pituitary, and bone health.',
    commonConditions: ['Thyroid Disorders', 'Hormonal Imbalance', 'Osteoporosis', 'PCOS Metabolism'],
    group: 'Primary & Internal',
    icon: 'sliders',
  },
  {
    id: 'physiotherapy',
    name: 'Physiotherapy',
    shortDesc: 'Physical rehabilitation for posture, post-surgical recovery, and mobility.',
    commonConditions: ['Post-Surgery Rehab', 'Back & Neck Relief', 'Joint Mobility', 'Sports Recovery'],
    group: 'Mental, Rehab & Preventive',
    icon: 'dumbbell',
  },
  {
    id: 'nutrition-dietetics',
    name: 'Nutrition & Dietetics',
    shortDesc: 'Evidence-based clinical nutrition plans for weight, diabetes, and recovery.',
    commonConditions: ['Therapeutic Diets', 'Diabetes Nutrition', 'Weight Management', 'Deficiencies'],
    group: 'Mental, Rehab & Preventive',
    icon: 'apple',
  },
  {
    id: 'general-surgery',
    name: 'General Surgery',
    shortDesc: 'Surgical evaluation and minimally invasive procedures for abdominal and soft-tissue care.',
    commonConditions: ['Hernia Care', 'Gallbladder Evaluation', 'Appendicitis', 'Laparoscopic Consult'],
    group: 'Surgical & Sensory',
    icon: 'scissors',
  },
];

export const FEATURED_HOSPITAL_CATEGORIES: HospitalCategoryCard[] = [
  {
    id: 'multispecialty',
    title: 'Multi-Specialty Care Hospitals',
    categoryLabel: 'Directory Onboarding',
    image: '/images/hospital-multispecialty-exterior.jpg',
    imageAlt: 'Modern multi-specialty hospital building exterior in India',
    description:
      'Compare accredited multi-specialty hospitals by department availability, emergency readiness, ICU infrastructure, and transparent fee disclosures.',
    verificationCriteria: [
      'Accreditation & clinical license verification',
      '24/7 emergency & critical care capability details',
      'Department & diagnostic equipment overview',
    ],
    filterParam: 'multispecialty',
  },
  {
    id: 'specialty-clinics',
    title: 'Focused Specialty Centers',
    categoryLabel: 'Directory Onboarding',
    image: '/images/hospital-modern-care-interior.jpg',
    imageAlt: 'Clean, sunlit hospital reception and outpatient care corridor',
    description:
      'Find dedicated cardiac, orthopedic, maternity, and eye care centers with structured facility comparisons before you visit.',
    verificationCriteria: [
      'Verified clinical scope & surgical capabilities',
      'Outpatient consultation & day-care workflows',
      'Clear location, accessibility & contact details',
    ],
    filterParam: 'specialty-center',
  },
  {
    id: 'diagnostics',
    title: 'Diagnostics & Preventive Care',
    categoryLabel: 'Directory Onboarding',
    image: '/images/hospital-diagnostics-center.jpg',
    imageAlt: 'Clinical diagnostic and medical examination environment',
    description:
      'Locate reliable diagnostic imaging and pathology centers connected with hospital care pathways for coordinated follow-up.',
    verificationCriteria: [
      'NABL / quality standards documentation',
      'Imaging (MRI, CT, Ultrasound) & lab availability',
      'Digital report readiness for doctor consultations',
    ],
    filterParam: 'diagnostics',
  },
];

export const DOCTOR_DISCIPLINES: DoctorDisciplineCard[] = [
  {
    id: 'disc-cardiology',
    specialty: 'Cardiology & Internal Medicine',
    image: '/images/doctor-consultation-clinic.jpg',
    imageAlt: 'Doctor reviewing clinical notes during a patient consultation in a clinic',
    description:
      'Verified specialist profiles appear here once physicians complete National Medical Commission (NMC) registration and hospital affiliation checks.',
    credentialChecks: [
      'Verified medical registration & degree check',
      'Confirmed hospital or clinic affiliation',
      'No paid rankings or invented slot counts',
    ],
    consultModes: ['In-Clinic', 'Online Audio/Video'],
    specialtyId: 'cardiology',
  },
  {
    id: 'disc-primary',
    specialty: 'General Physician & Family Care',
    image: '/images/hero-indian-clinical-consultation.jpg',
    imageAlt: 'Physician speaking attentively with a patient during an Indian clinical consultation',
    description:
      'Connect with primary care physicians for fever, cold, cough, weakness, chronic follow-ups, and clear referrals when specialist care is needed.',
    credentialChecks: [
      'Transparent consultation fee disclosure',
      'Verified language & clinic location info',
      'Direct appointment confirmation workflow',
    ],
    consultModes: ['In-Clinic', 'Online Audio/Video'],
    specialtyId: 'general-physician',
  },
  {
    id: 'disc-telehealth',
    specialty: 'Remote & Follow-Up Specialists',
    image: '/images/online-telemedicine-consultation.jpg',
    imageAlt: 'Patient speaking with a physician over a laptop video consultation at home',
    description:
      'Review lab reports, discuss second opinions, and handle routine follow-ups through private online audio and video consultations.',
    credentialChecks: [
      'Private encrypted audio/video consultation room',
      'Pre-visit symptom & report sharing support',
      'Written post-consultation care summary',
    ],
    consultModes: ['Online Audio/Video'],
    specialtyId: 'pediatrics',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Search by Need & City',
    description:
      'Enter a hospital name, city, or medical specialty to narrow down relevant care options without cluttered ads.',
  },
  {
    step: '02',
    title: 'Compare Verified Details',
    description:
      'Review hospital facilities, clinical departments, and verified specialist profiles side by side.',
  },
  {
    step: '03',
    title: 'Book In-Clinic or Online',
    description:
      'Request an in-person hospital visit or schedule a secure audio/video consultation directly from the platform.',
  },
  {
    step: '04',
    title: 'Receive Clear Confirmations',
    description:
      'Get timely appointment confirmations, visit preparation notes, and post-visit feedback prompts.',
  },
];

export const WHY_CHOOSE_PILLARS = [
  {
    title: 'Verified Information Only',
    description:
      'We never publish fabricated ratings, invented doctor credentials, or placeholder availability. Every listing undergoes structured verification.',
  },
  {
    title: 'No Sponsored Rankings',
    description:
      'Hospitals and specialists are organized by clinical relevance, location, and patient need — never by hidden advertising placements.',
  },
  {
    title: 'In-Clinic & Online Care Together',
    description:
      'Move smoothly between hospital visits, specialist second opinions, and follow-up video consultations from one calm interface.',
  },
  {
    title: 'Patient-First Privacy',
    description:
      'Your search queries, appointment records, and consultation sessions are designed around strict confidentiality and clear consent.',
  },
];
