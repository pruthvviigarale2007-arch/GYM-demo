export interface ProgramItem {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  cadence: string;
  ratio: string;
  duration: string;
  summary: string;
  protocol: string[];
  image: string;
  aspectClass: string;
  layoutVariant: "wide-left" | "tall-right" | "offset-center" | "split-left";
}

export interface MembershipOffer {
  id: string;
  code: string;
  duration: string;
  regularPrice: string;
  offerPrice: string;
  savings: string;
  perMonth: string;
  highlighted?: boolean;
  summary: string;
  allocation: string;
  features: string[];
}

export interface GymTiming {
  window: string;
  access: "MIXED" | "LADIES ONLY";
  note: string;
}

export interface FacilityItem {
  code: string;
  name: string;
  detail: string;
}

export interface TrainerProfile {
  id: string;
  name: string;
  role: string;
  specialization: string;
  experience: string;
  credentials: string;
  bio: string;
  focusAreas: string[];
  availability: string;
  image: string;
}

export interface ScheduleSession {
  id: string;
  day: string;
  time: string;
  access: "Mixed" | "Ladies Only";
  discipline: "Strength" | "Conditioning" | "Mobility" | "Olympic";
  title: string;
  coach: string;
  bay: string;
  spotsRemaining: number;
  capacity: number;
}

export const CLUB_INFO = {
  name: "KADRE",
  tagline: "Strength, Conditioning & Athletic Architecture",
  address: "418 Hudson Street, Flagship Floor",
  hours: "05:00 AM – 11:00 PM · Ladies Only 11:00 AM – 2:00 PM",
  memberCap: "Special Membership Offers Open",
  established: "Est. 2019",
  email: "admissions@kadrefitness.com",
  phone: "+91 98200 41800",
};

export const GYM_TIMINGS: GymTiming[] = [
  {
    window: "5:00 AM – 11:00 AM",
    access: "MIXED",
    note: "Morning strength, general training & cardio floor access",
  },
  {
    window: "11:00 AM – 2:00 PM",
    access: "LADIES ONLY",
    note: "Dedicated women's-only floor & coached sessions",
  },
  {
    window: "4:00 PM – 11:00 PM",
    access: "MIXED",
    note: "Evening barbell blocks, conditioning & personal training",
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    code: "01",
    name: "Personal Training",
    detail: "1:1 coaching tailored to biomechanics, strength targets, and form mastery.",
  },
  {
    code: "02",
    name: "General Training",
    detail: "Structured daily floor guidance across free weights, racks, and machines.",
  },
  {
    code: "03",
    name: "Cardio Training",
    detail: "Aerobic base, threshold intervals, sled drives, and conditioning ergometers.",
  },
  {
    code: "04",
    name: "Weight Gaining",
    detail: "Progressive hypertrophy cycles paired with caloric-surplus intake targets.",
  },
  {
    code: "05",
    name: "Weight Loss",
    detail: "Sustainable fat-loss blocks balancing metabolic output and lean mass retention.",
  },
  {
    code: "06",
    name: "Diet & Nutrition",
    detail: "Practical macronutrient and meal architecture built around your training goal.",
  },
  {
    code: "07",
    name: "Doctor Consultation",
    detail: "On-call clinical guidance for joint screening, recovery, and baseline markers.",
  },
];

export const MEMBERSHIP_OFFERS: MembershipOffer[] = [
  {
    id: "1-month",
    code: "PLAN 01",
    duration: "1 Month",
    regularPrice: "₹1,500",
    offerPrice: "₹1,000",
    savings: "Save ₹500",
    perMonth: "₹1,000 / mo",
    summary:
      "Full floor access across Mixed or Ladies-Only hours with general training and baseline assessment.",
    allocation: "Special Offer · Save 33%",
    features: [
      "Full gym floor & cardio training access",
      "General training guidance on the floor",
      "Choice of Mixed or 11:00–14:00 Ladies Only hours",
      "Initial weight-goal & body composition check",
    ],
  },
  {
    id: "2-months",
    code: "PLAN 02",
    duration: "2 Months",
    regularPrice: "₹2,500",
    offerPrice: "₹1,800",
    savings: "Save ₹700",
    perMonth: "₹900 / mo",
    summary:
      "Eight-week foundational block covering strength, cardio progression, and nutrition check-ins.",
    allocation: "Special Offer · Save 28%",
    features: [
      "Full gym floor & cardio training access",
      "8-week weight gain or fat-loss split",
      "Diet & nutrition orientation session",
      "General coaching support daily",
    ],
  },
  {
    id: "3-months",
    code: "PLAN 03",
    duration: "3 Months",
    regularPrice: "₹3,500",
    offerPrice: "₹2,500",
    savings: "Save ₹1,000",
    perMonth: "₹833 / mo",
    summary:
      "One full 12-week transformation cycle with structured training, diet planning, and doctor check-in.",
    allocation: "Special Offer · Save 29%",
    features: [
      "Complete 12-week progressive training plan",
      "Personalized diet & nutrition blueprint",
      "Monthly body-composition & progress audit",
      "Introductory doctor consultation included",
    ],
  },
  {
    id: "4-months",
    code: "PLAN 04",
    duration: "4 Months",
    regularPrice: "₹4,500",
    offerPrice: "₹3,000",
    savings: "Save ₹1,500",
    perMonth: "₹750 / mo",
    summary:
      "Extended multi-phase strength and conditioning commitment with continuous nutrition adjustments.",
    allocation: "Special Offer · Save 33%",
    features: [
      "All 7 club facilities & floor zones",
      "4-month weight gaining or weight loss tracking",
      "Bi-monthly diet & macro recalibration",
      "Priority personal training add-on rates",
    ],
  },
  {
    id: "6-months",
    code: "PLAN 05",
    duration: "6 Months",
    regularPrice: "₹6,500",
    offerPrice: "₹5,000",
    savings: "Save ₹1,500",
    perMonth: "₹833 / mo",
    highlighted: true,
    summary:
      "Our flagship half-year commitment engineered for measurable strength gains, body recomposition, and clinical support.",
    allocation: "Most Chosen · Save ₹1,500",
    features: [
      "Unrestricted access across Mixed & Ladies-Only windows",
      "Two 12-week strength & cardio periodization blocks",
      "Dedicated Diet & Nutrition protocol updates",
      "Quarterly Doctor Consultation & mobility review",
      "Member dashboard & lift telemetry access",
    ],
  },
  {
    id: "1-year",
    code: "PLAN 06",
    duration: "1 Year",
    regularPrice: "₹12,500",
    offerPrice: "₹8,999",
    savings: "Save ₹3,501",
    perMonth: "₹750 / mo",
    summary:
      "Full-year performance membership with the lowest effective monthly rate and complete facility privileges.",
    allocation: "Best Value · Save ₹3,501",
    features: [
      "365-day access to strength, cardio & turf bays",
      "Annual periodized programming (4 full blocks)",
      "Ongoing Diet & Nutrition + Doctor Consultations",
      "Priority slot booking for Personal Training",
      "Full Member Portal telemetry & 1RM history",
    ],
  },
];

export const FEATURED_MEMBERSHIP_IDS = ["1-month", "6-months", "1-year"];

export const PROGRAMS: ProgramItem[] = [
  {
    id: "foundational-strength",
    index: "01",
    title: "Personal & General Strength",
    subtitle: "Weight gaining & progressive barbell work",
    cadence: "4–5 Days / Week",
    ratio: "1:1 or Guided Floor",
    duration: "75 Min",
    summary:
      "Structured hypertrophy and foundational barbell blocks built for both muscle weight gaining and raw structural strength. Every session runs with floor supervision.",
    protocol: [
      "Calibrated lifting platforms & free-weight bays",
      "Dedicated Weight Gaining & hypertrophy progression",
      "Personal Training 1:1 form and load calibration",
    ],
    image: "/images/program-strength.jpg",
    aspectClass: "aspect-[16/9]",
    layoutVariant: "wide-left",
  },
  {
    id: "metabolic-output",
    index: "02",
    title: "Cardio & Weight Loss",
    subtitle: "Metabolic conditioning & sustainable fat loss",
    cadence: "3–5 Days / Week",
    ratio: "Mixed & Ladies Only",
    duration: "60 Min",
    summary:
      "Purposeful cardio training pairing sled work, ergometers, and threshold intervals to drive steady weight loss without burning out joints or lean muscle.",
    protocol: [
      "Heart-rate guided Zone 2 & interval conditioning",
      "Targeted Weight Loss & body-recomposition protocols",
      "Available during both Mixed and 11:00–14:00 Ladies Only hours",
    ],
    image: "/images/program-conditioning.jpg",
    aspectClass: "aspect-[3/4]",
    layoutVariant: "tall-right",
  },
  {
    id: "diet-doctor-recovery",
    index: "03",
    title: "Diet, Nutrition & Clinical",
    subtitle: "Doctor consultation & mobility architecture",
    cadence: "Bi-Weekly Review",
    ratio: "1:1 Specialist",
    duration: "45 Min",
    summary:
      "Training only compounds when recovery and fuel align. Members pair floor work with structured Diet & Nutrition plans and on-site Doctor Consultation.",
    protocol: [
      "Custom Diet & Nutrition protocols for gain or loss",
      "On-call Doctor Consultation for injury & metabolic health",
      "Joint mobility and recovery bay conditioning",
    ],
    image: "/images/program-mobility.jpg",
    aspectClass: "aspect-[4/5]",
    layoutVariant: "offset-center",
  },
  {
    id: "private-coaching",
    index: "04",
    title: "1:1 Personal Training",
    subtitle: "Dedicated coaching & technique mastery",
    cadence: "Custom Schedule",
    ratio: "1:1 Coaching",
    duration: "60 Min",
    summary:
      "Direct coaching inside Mixed (5:00 AM–11:00 AM, 4:00 PM–11:00 PM) or Ladies Only (11:00 AM–2:00 PM) windows built around your exact schedule and targets.",
    protocol: [
      "Individualized movement & strength screening",
      "Dedicated coach oversight every repetition",
      "Integrated progress log in the Member Portal",
    ],
    image: "/images/program-coaching.jpg",
    aspectClass: "aspect-[3/2]",
    layoutVariant: "split-left",
  },
];

export const TRAINERS: TrainerProfile[] = [
  {
    id: "marcus-vance",
    name: "Marcus Vance",
    role: "Head of Strength & Weight Gaining",
    specialization: "Personal Training & Structural Hypertrophy",
    experience: "14 Years Coaching",
    credentials: "CSCS · Strength & Conditioning Specialist",
    bio: "Marcus directs KADRE's general training and weight-gaining curriculum, overseeing multi-month strength cycles for beginners and advanced lifters alike. His methodology prioritizes clean bar paths, joint longevity, and measurable progression.",
    focusAreas: ["Weight Gaining & Hypertrophy", "Personal Training 1:1", "Barbell Mechanics"],
    availability: "5:00 AM – 11:00 AM · 4:00 PM – 11:00 PM (Mixed)",
    image: "/images/trainer-1.jpg",
  },
  {
    id: "elena-rostova",
    name: "Elena Rostova",
    role: "Director of Cardio & Ladies Floor",
    specialization: "Weight Loss, Conditioning & Women's Training",
    experience: "11 Years Coaching",
    credentials: "USAW-L2 · MSc Exercise Physiology",
    bio: "Elena leads both the morning Mixed conditioning blocks and the dedicated 11:00 AM – 2:00 PM Ladies Only training window. She specializes in sustainable weight loss, athletic conditioning, and confidence under the barbell.",
    focusAreas: ["Ladies Only 11:00–14:00 Coaching", "Weight Loss Conditioning", "Cardio Output"],
    availability: "6:00 AM – 11:00 AM (Mixed) · 11:00 AM – 2:00 PM (Ladies Only)",
    image: "/images/trainer-2.jpg",
  },
  {
    id: "david-keller",
    name: "David Keller",
    role: "Lead Nutrition & Clinical Specialist",
    specialization: "Doctor Consultation, Diet & Joint Recovery",
    experience: "16 Years Clinical & Athletic",
    credentials: "DPT · Clinical Sports Nutrition & Rehab",
    bio: "Bridging clinical consultation and strength floors, David coordinates KADRE's Diet & Nutrition planning and Doctor Consultation reviews so members gain muscle or drop body fat safely without joint wear.",
    focusAreas: ["Diet & Nutrition Architecture", "Doctor Consultation & Screening", "Mobility & Rehab"],
    availability: "11:00 AM – 2:00 PM · 4:00 PM – 9:00 PM",
    image: "/images/trainer-3.jpg",
  },
];

export const WEEKLY_SCHEDULE: ScheduleSession[] = [
  {
    id: "s1",
    day: "Monday",
    time: "06:00 AM",
    access: "Mixed",
    discipline: "Strength",
    title: "General & Structural Strength — Lower",
    coach: "Marcus Vance",
    bay: "Platform Bay 01",
    spotsRemaining: 2,
    capacity: 6,
  },
  {
    id: "s2",
    day: "Monday",
    time: "11:30 AM",
    access: "Ladies Only",
    discipline: "Conditioning",
    title: "Ladies Only — Strength & Weight Loss",
    coach: "Elena Rostova",
    bay: "Main Floor (Ladies Window)",
    spotsRemaining: 3,
    capacity: 8,
  },
  {
    id: "s3",
    day: "Monday",
    time: "06:30 PM",
    access: "Mixed",
    discipline: "Conditioning",
    title: "Cardio Training — Sled & Erg Threshold",
    coach: "Elena Rostova",
    bay: "Turf Track",
    spotsRemaining: 1,
    capacity: 8,
  },
  {
    id: "s4",
    day: "Tuesday",
    time: "07:00 AM",
    access: "Mixed",
    discipline: "Olympic",
    title: "Barbell Speed & Power Development",
    coach: "Marcus Vance",
    bay: "Platform Bay 02",
    spotsRemaining: 2,
    capacity: 6,
  },
  {
    id: "s5",
    day: "Tuesday",
    time: "12:15 PM",
    access: "Ladies Only",
    discipline: "Mobility",
    title: "Ladies Only — Core, Posture & Mobility",
    coach: "Elena Rostova",
    bay: "Recovery Studio",
    spotsRemaining: 4,
    capacity: 6,
  },
  {
    id: "s6",
    day: "Wednesday",
    time: "07:30 PM",
    access: "Mixed",
    discipline: "Strength",
    title: "Weight Gaining — Upper Hypertrophy",
    coach: "Marcus Vance",
    bay: "Platform Bay 01",
    spotsRemaining: 3,
    capacity: 6,
  },
  {
    id: "s7",
    day: "Thursday",
    time: "11:30 AM",
    access: "Ladies Only",
    discipline: "Strength",
    title: "Ladies Only — Guided Barbell Foundations",
    coach: "Elena Rostova",
    bay: "Platform Bay 01",
    spotsRemaining: 2,
    capacity: 6,
  },
  {
    id: "s8",
    day: "Thursday",
    time: "05:30 PM",
    access: "Mixed",
    discipline: "Mobility",
    title: "Doctor Consult & Joint Resilience Clinic",
    coach: "David Keller",
    bay: "Consult & Recovery Bay",
    spotsRemaining: 2,
    capacity: 6,
  },
  {
    id: "s9",
    day: "Friday",
    time: "08:00 AM",
    access: "Mixed",
    discipline: "Conditioning",
    title: "Cardio Engine — Fat Loss & Zone 2/4",
    coach: "Elena Rostova",
    bay: "Turf & Erg Bay",
    spotsRemaining: 3,
    capacity: 8,
  },
  {
    id: "s10",
    day: "Saturday",
    time: "09:00 AM",
    access: "Mixed",
    discipline: "Strength",
    title: "Weekend Full-Body General Training",
    coach: "Marcus Vance",
    bay: "Main Lifting Floor",
    spotsRemaining: 4,
    capacity: 8,
  },
];

export const DASHBOARD_DATA = {
  member: {
    name: "Julian Mercer",
    id: "KDR-0184",
    tier: "1 Year Plan (₹8,999)",
    coach: "Marcus Vance",
  },
  attendance: {
    rate: "92%",
    sessionsThisMonth: 22,
    scheduledThisMonth: 24,
    currentStreak: "11 Days",
    preferredWindow: "5:00 AM – 11:00 AM (Mixed)",
    weeklyBars: [
      { week: "W1", attended: 5, target: 6 },
      { week: "W2", attended: 6, target: 6 },
      { week: "W3", attended: 5, target: 6 },
      { week: "W4", attended: 6, target: 6 },
    ],
    records: [
      {
        date: "Dec 05",
        checkIn: "06:12 AM",
        window: "Mixed (5:00 AM – 11:00 AM)",
        program: "General & Personal Training",
        status: "Present",
      },
      {
        date: "Dec 04",
        checkIn: "06:08 AM",
        window: "Mixed (5:00 AM – 11:00 AM)",
        program: "Weight Gaining — Lower",
        status: "Present",
      },
      {
        date: "Dec 03",
        checkIn: "06:20 AM",
        window: "Mixed (5:00 AM – 11:00 AM)",
        program: "Cardio Training",
        status: "Present",
      },
      {
        date: "Dec 02",
        checkIn: "05:45 PM",
        window: "Mixed (4:00 PM – 11:00 PM)",
        program: "Weight Gaining — Upper",
        status: "Present",
      },
      {
        date: "Dec 01",
        checkIn: "—",
        window: "Rest Day",
        program: "Scheduled Recovery",
        status: "Rest",
      },
    ],
  },
  enrolledProgram: {
    name: "Weight Gaining & Structural Strength",
    trackCode: "PROGRAM 01",
    cadence: "5 Days / Week",
    coach: "Marcus Vance",
    goal: "Lean Muscle Gain + Strength Progression",
    supportIncluded: ["Personal Training (2×/wk)", "Diet & Nutrition", "Doctor Consultation"],
    weeklySplit: [
      { day: "Mon", focus: "Lower Body Strength", time: "06:00 AM", coach: "Marcus Vance" },
      { day: "Tue", focus: "Upper Hypertrophy", time: "06:00 AM", coach: "Marcus Vance" },
      { day: "Wed", focus: "Cardio Training & Core", time: "06:30 AM", coach: "Elena Rostova" },
      { day: "Thu", focus: "Posterior Chain & Hinge", time: "06:00 AM", coach: "Marcus Vance" },
      { day: "Fri", focus: "Full-Body Conditioning", time: "06:30 AM", coach: "Elena Rostova" },
    ],
  },
  membershipAvailed: {
    planName: "1 Year Special Offer",
    planCode: "PLAN 06",
    status: "Active",
    offerPaid: "₹8,999",
    regularPrice: "₹12,500",
    savings: "₹3,501 Saved",
    startDate: "Dec 01, 2025",
    validUntil: "Nov 30, 2026",
    daysRemaining: 360,
    timingAccess: "5:00 AM – 11:00 AM & 4:00 PM – 11:00 PM (Mixed)",
    facilitiesAvailed: [
      "General Training",
      "Cardio Training",
      "Weight Gaining",
      "Diet & Nutrition",
      "Doctor Consultation",
    ],
    receiptId: "KDR-INV-2025-184",
  },
};
