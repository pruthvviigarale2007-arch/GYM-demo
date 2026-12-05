import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DB_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), "kadre.db")
  : path.join(__dirname, "kadre.db");

export interface StatementLike {
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
  run: (...params: unknown[]) => { lastInsertRowid: number | bigint; changes?: number };
}

export interface DbLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => StatementLike;
}

let activeBackend: DbLike | null = null;
let readyPromise: Promise<void> | null = null;

function createSqlJsWrapper(sqlDb: {
  exec: (sql: string) => Array<{ values: unknown[][] }>;
  run: (sql: string, params?: unknown[]) => void;
  prepare: (sql: string) => {
    bind: (params?: unknown[]) => boolean;
    step: () => boolean;
    getAsObject: () => Record<string, unknown>;
    free: () => boolean;
  };
  export: () => Uint8Array;
  getRowsModified: () => number;
}): DbLike {
  const persist = () => {
    try {
      fs.writeFileSync(DB_PATH, Buffer.from(sqlDb.export()));
    } catch {
      // Ignore ephemeral persistence failure if /tmp is unavailable
    }
  };

  return {
    exec(sql: string) {
      sqlDb.exec(sql);
      persist();
    },
    prepare(sql: string): StatementLike {
      return {
        get(...params: unknown[]) {
          const stmt = sqlDb.prepare(sql);
          try {
            if (params.length > 0) stmt.bind(params);
            if (!stmt.step()) return undefined;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },
        all(...params: unknown[]) {
          const stmt = sqlDb.prepare(sql);
          const rows: Record<string, unknown>[] = [];
          try {
            if (params.length > 0) stmt.bind(params);
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        },
        run(...params: unknown[]) {
          sqlDb.run(sql, params);
          const rowRes = sqlDb.exec("SELECT last_insert_rowid()");
          const lastId = Number(rowRes[0]?.values?.[0]?.[0] ?? 0);
          const changes = sqlDb.getRowsModified();
          persist();
          return { lastInsertRowid: lastId, changes };
        },
      };
    },
  };
}

export const db: DbLike = {
  exec(sql: string) {
    if (!activeBackend) throw new Error("Database not initialized");
    activeBackend.exec(sql);
  },
  prepare(sql: string) {
    if (!activeBackend) throw new Error("Database not initialized");
    return activeBackend.prepare(sql);
  },
};

export function hashPassword(password: string, existingSalt?: string) {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string) {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'gym_manager', 'staff')),
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
      token TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS membership_plans (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      duration_label TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      regular_price INTEGER NOT NULL,
      offer_price INTEGER NOT NULL,
      description TEXT NOT NULL,
      features_json TEXT NOT NULL,
      pt_sessions INTEGER NOT NULL DEFAULT 0,
      access_restrictions TEXT NOT NULL DEFAULT 'Mixed & Ladies Only Windows',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'archived')),
      is_highlighted INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS trainers (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      specialization TEXT NOT NULL,
      experience TEXT NOT NULL,
      credentials TEXT NOT NULL,
      bio TEXT NOT NULL,
      focus_areas_json TEXT NOT NULL,
      availability TEXT NOT NULL,
      photo_url TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      index_code TEXT NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      duration TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      trainer_id TEXT REFERENCES trainers(id) ON DELETE SET NULL,
      schedule_summary TEXT NOT NULL,
      cadence TEXT NOT NULL,
      ratio TEXT NOT NULL,
      protocol_json TEXT NOT NULL,
      availability TEXT NOT NULL DEFAULT 'Open',
      is_published INTEGER NOT NULL DEFAULT 1,
      aspect_class TEXT NOT NULL DEFAULT 'aspect-[16/9]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weekly_sessions (
      id TEXT PRIMARY KEY,
      program_id TEXT REFERENCES programs(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      time TEXT NOT NULL,
      access TEXT NOT NULL,
      discipline TEXT NOT NULL,
      title TEXT NOT NULL,
      coach_name TEXT NOT NULL,
      bay TEXT NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 6,
      spots_remaining INTEGER NOT NULL DEFAULT 2
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      photo_url TEXT NOT NULL DEFAULT '/images/trainer-1.jpg',
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      emergency_contact TEXT NOT NULL,
      registration_date TEXT NOT NULL,
      plan_id TEXT REFERENCES membership_plans(id),
      membership_start TEXT NOT NULL,
      membership_expiry TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Active', 'Expired', 'Pending', 'Suspended')),
      timing_window TEXT NOT NULL DEFAULT '5:00 AM – 11:00 AM (Mixed)',
      enrolled_program_id TEXT REFERENCES programs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS membership_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      plan_id TEXT REFERENCES membership_plans(id),
      plan_name_snapshot TEXT NOT NULL,
      price_paid INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      action TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      plan_id TEXT REFERENCES membership_plans(id),
      plan_name_snapshot TEXT NOT NULL,
      amount INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Paid', 'Pending', 'Refunded')),
      method TEXT NOT NULL,
      paid_at TEXT NOT NULL,
      reference_code TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      check_in_time TEXT NOT NULL,
      check_out_time TEXT,
      timing_window TEXT NOT NULL,
      status_snapshot TEXT NOT NULL,
      overridden_by TEXT,
      note TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('membership', 'consult')),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      target_selection TEXT NOT NULL,
      timing_window TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'New' CHECK(status IN ('New', 'Contacted', 'Converted')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export function seedDatabase() {
  initSchema();

  db.exec(
    "UPDATE admins SET email = REPLACE(email, '@kadre.club', '@kadrefitness.com') WHERE email LIKE '%@kadre.club';"
  );

  const existingAdmins = db
    .prepare("SELECT COUNT(*) as count FROM admins")
    .get() as { count: number };

  if (existingAdmins.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const today = isoDateOffset(0);

  const adminSeeds = [
    {
      email: "admin@kadrefitness.com",
      name: "Arjun Kulkarni",
      role: "super_admin",
      password: process.env.KADRE_ADMIN_PASS || "KadreAdmin!2026",
    },
    {
      email: "manager@kadrefitness.com",
      name: "Meera Deshmukh",
      role: "gym_manager",
      password: process.env.KADRE_MANAGER_PASS || "KadreManager!2026",
    },
    {
      email: "staff@kadrefitness.com",
      name: "Rohan Verma",
      role: "staff",
      password: process.env.KADRE_STAFF_PASS || "KadreStaff!2026",
    },
  ];

  const insertAdmin = db.prepare(
    "INSERT INTO admins (email, name, role, password_hash, password_salt, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)"
  );
  for (const a of adminSeeds) {
    const { salt, hash } = hashPassword(a.password);
    insertAdmin.run(a.email, a.name, a.role, hash, salt, now);
  }

  const plans = [
    {
      id: "1-month",
      code: "PLAN 01",
      name: "1 Month",
      duration_label: "1 Month",
      duration_days: 30,
      regular_price: 1500,
      offer_price: 1000,
      description:
        "Full floor access across Mixed or Ladies-Only hours with general training and baseline assessment.",
      features: [
        "Full gym floor & cardio training access",
        "General training guidance on the floor",
        "Choice of Mixed or 11:00–14:00 Ladies Only hours",
        "Initial weight-goal & body composition check",
      ],
      pt_sessions: 0,
      access_restrictions: "Mixed or Ladies Only Window",
      is_highlighted: 0,
      sort_order: 1,
    },
    {
      id: "2-months",
      code: "PLAN 02",
      name: "2 Months",
      duration_label: "2 Months",
      duration_days: 60,
      regular_price: 2500,
      offer_price: 1800,
      description:
        "Eight-week foundational block covering strength, cardio progression, and nutrition check-ins.",
      features: [
        "Full gym floor & cardio training access",
        "8-week weight gain or fat-loss split",
        "Diet & nutrition orientation session",
        "General coaching support daily",
      ],
      pt_sessions: 1,
      access_restrictions: "Mixed & Ladies Only Windows",
      is_highlighted: 0,
      sort_order: 2,
    },
    {
      id: "3-months",
      code: "PLAN 03",
      name: "3 Months",
      duration_label: "3 Months",
      duration_days: 90,
      regular_price: 3500,
      offer_price: 2500,
      description:
        "One full 12-week transformation cycle with structured training, diet planning, and doctor check-in.",
      features: [
        "Complete 12-week progressive training plan",
        "Personalized diet & nutrition blueprint",
        "Monthly body-composition & progress audit",
        "Introductory doctor consultation included",
      ],
      pt_sessions: 2,
      access_restrictions: "All Floor Hours",
      is_highlighted: 0,
      sort_order: 3,
    },
    {
      id: "4-months",
      code: "PLAN 04",
      name: "4 Months",
      duration_label: "4 Months",
      duration_days: 120,
      regular_price: 4500,
      offer_price: 3000,
      description:
        "Extended multi-phase strength and conditioning commitment with continuous nutrition adjustments.",
      features: [
        "All 7 club facilities & floor zones",
        "4-month weight gaining or weight loss tracking",
        "Bi-monthly diet & macro recalibration",
        "Priority personal training add-on rates",
      ],
      pt_sessions: 2,
      access_restrictions: "All Floor Hours",
      is_highlighted: 0,
      sort_order: 4,
    },
    {
      id: "6-months",
      code: "PLAN 05",
      name: "6 Months",
      duration_label: "6 Months",
      duration_days: 180,
      regular_price: 6500,
      offer_price: 5000,
      description:
        "Our flagship half-year commitment engineered for measurable strength gains, body recomposition, and clinical support.",
      features: [
        "Unrestricted access across Mixed & Ladies-Only windows",
        "Two 12-week strength & cardio periodization blocks",
        "Dedicated Diet & Nutrition protocol updates",
        "Quarterly Doctor Consultation & mobility review",
        "User Panel access",
      ],
      pt_sessions: 4,
      access_restrictions: "Unrestricted Mixed & Ladies Hours",
      is_highlighted: 1,
      sort_order: 5,
    },
    {
      id: "1-year",
      code: "PLAN 06",
      name: "1 Year",
      duration_label: "1 Year",
      duration_days: 365,
      regular_price: 12500,
      offer_price: 8999,
      description:
        "Full-year performance membership with the lowest effective monthly rate and complete facility privileges.",
      features: [
        "365-day access to strength, cardio & turf bays",
        "Annual periodized programming (4 full blocks)",
        "Ongoing Diet & Nutrition + Doctor Consultations",
        "Priority slot booking for Personal Training",
        "Full User Panel attendance & plan record",
      ],
      pt_sessions: 8,
      access_restrictions: "Unrestricted VIP Access",
      is_highlighted: 0,
      sort_order: 6,
    },
  ];

  const insertPlan = db.prepare(`
    INSERT INTO membership_plans (
      id, code, name, duration_label, duration_days, regular_price, offer_price,
      description, features_json, pt_sessions, access_restrictions, status, is_highlighted, sort_order, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
  `);
  for (const p of plans) {
    insertPlan.run(
      p.id,
      p.code,
      p.name,
      p.duration_label,
      p.duration_days,
      p.regular_price,
      p.offer_price,
      p.description,
      JSON.stringify(p.features),
      p.pt_sessions,
      p.access_restrictions,
      p.is_highlighted,
      p.sort_order,
      now
    );
  }

  const trainers = [
    {
      id: "marcus-vance",
      slug: "marcus-vance",
      name: "Marcus Vance",
      role: "Head of Strength & Weight Gaining",
      specialization: "Personal Training & Structural Hypertrophy",
      experience: "14 Years Coaching",
      credentials: "CSCS · Strength & Conditioning Specialist",
      bio: "Marcus directs KADRE's general training and weight-gaining curriculum, overseeing multi-month strength cycles for beginners and advanced lifters alike.",
      focus_areas: ["Weight Gaining & Hypertrophy", "Personal Training 1:1", "Barbell Mechanics"],
      availability: "5:00 AM – 11:00 AM · 4:00 PM – 11:00 PM (Mixed)",
      photo_url: "/images/trainer-1.jpg",
    },
    {
      id: "elena-rostova",
      slug: "elena-rostova",
      name: "Elena Rostova",
      role: "Director of Cardio & Ladies Floor",
      specialization: "Weight Loss, Conditioning & Women's Training",
      experience: "11 Years Coaching",
      credentials: "USAW-L2 · MSc Exercise Physiology",
      bio: "Elena leads both the morning Mixed conditioning blocks and the dedicated 11:00 AM – 2:00 PM Ladies Only training window.",
      focus_areas: ["Ladies Only 11:00–14:00 Coaching", "Weight Loss Conditioning", "Cardio Output"],
      availability: "6:00 AM – 11:00 AM (Mixed) · 11:00 AM – 2:00 PM (Ladies Only)",
      photo_url: "/images/trainer-2.jpg",
    },
    {
      id: "david-keller",
      slug: "david-keller",
      name: "David Keller",
      role: "Lead Nutrition & Clinical Specialist",
      specialization: "Doctor Consultation, Diet & Joint Recovery",
      experience: "16 Years Clinical & Athletic",
      credentials: "DPT · Clinical Sports Nutrition & Rehab",
      bio: "Bridging clinical consultation and strength floors, David coordinates KADRE's Diet & Nutrition planning and Doctor Consultation reviews.",
      focus_areas: ["Diet & Nutrition Architecture", "Doctor Consultation & Screening", "Mobility & Rehab"],
      availability: "11:00 AM – 2:00 PM · 4:00 PM – 9:00 PM",
      photo_url: "/images/trainer-3.jpg",
    },
  ];

  const insertTrainer = db.prepare(`
    INSERT INTO trainers (
      id, slug, name, role, specialization, experience, credentials, bio,
      focus_areas_json, availability, photo_url, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `);
  for (const t of trainers) {
    insertTrainer.run(
      t.id,
      t.slug,
      t.name,
      t.role,
      t.specialization,
      t.experience,
      t.credentials,
      t.bio,
      JSON.stringify(t.focus_areas),
      t.availability,
      t.photo_url,
      now
    );
  }

  const programs = [
    {
      id: "strength-training",
      slug: "strength-training",
      index_code: "01",
      name: "Strength Training & Weight Gaining",
      subtitle: "Muscle building & progressive barbell work",
      description:
        "Structured hypertrophy and foundational barbell blocks built for both muscle weight gaining and raw structural strength. Every session runs with floor supervision.",
      image_url: "/images/program-strength.jpg",
      duration: "75 Min",
      difficulty: "All Levels",
      trainer_id: "marcus-vance",
      schedule_summary: "Mon / Wed / Fri · 06:00 AM & 06:30 PM",
      cadence: "4–5 Days / Week",
      ratio: "1:1 or Guided Floor",
      protocol: [
        "Calibrated lifting platforms & free-weight bays",
        "Dedicated Weight Gaining & hypertrophy progression",
        "Personal Training 1:1 form and load calibration",
      ],
      availability: "Open · Mixed & Ladies Hours",
      aspect_class: "aspect-[16/9]",
    },
    {
      id: "cardio-weight-loss",
      slug: "cardio-weight-loss",
      index_code: "02",
      name: "Weight Loss & HIIT Conditioning",
      subtitle: "Metabolic conditioning & sustainable fat loss",
      description:
        "Purposeful cardio training pairing sled work, HIIT intervals, and ergometers to drive steady weight loss without burning out joints or lean muscle.",
      image_url: "/images/program-conditioning.jpg",
      duration: "60 Min",
      difficulty: "Intermediate",
      trainer_id: "elena-rostova",
      schedule_summary: "Mon / Wed / Fri · 11:30 AM (Ladies) & 06:30 PM",
      cadence: "3–5 Days / Week",
      ratio: "Mixed & Ladies Only",
      protocol: [
        "Heart-rate guided Zone 2 & HIIT conditioning",
        "Targeted Weight Loss & body-recomposition protocols",
        "Available during Mixed and 11:00–14:00 Ladies Only hours",
      ],
      availability: "Open · 12 Spots / Session",
      aspect_class: "aspect-[3/4]",
    },
    {
      id: "functional-mobility",
      slug: "functional-mobility",
      index_code: "03",
      name: "Functional Training & Clinical Care",
      subtitle: "Doctor consultation, yoga mobility & nutrition",
      description:
        "Training only compounds when recovery and fuel align. Members pair functional mobility and yoga-inspired joint control with structured Diet & Nutrition plans and Doctor Consultation.",
      image_url: "/images/program-mobility.jpg",
      duration: "55 Min",
      difficulty: "Beginner",
      trainer_id: "david-keller",
      schedule_summary: "Tue / Thu · 12:15 PM & 05:30 PM",
      cadence: "Bi-Weekly Review",
      ratio: "1:1 Specialist",
      protocol: [
        "Custom Diet & Nutrition protocols for gain or loss",
        "On-call Doctor Consultation for injury & metabolic health",
        "Functional training & yoga-based mobility bay",
      ],
      availability: "Open · By Slot",
      aspect_class: "aspect-[4/5]",
    },
    {
      id: "personal-training",
      slug: "personal-training",
      index_code: "04",
      name: "Personal Training & CrossFit Prep",
      subtitle: "Dedicated 1:1 coaching & athletic conditioning",
      description:
        "Direct coaching inside Mixed (5:00 AM–11:00 AM, 4:00 PM–11:00 PM) or Ladies Only (11:00 AM–2:00 PM) windows built around your exact schedule and targets.",
      image_url: "/images/program-coaching.jpg",
      duration: "60 Min",
      difficulty: "Advanced",
      trainer_id: "marcus-vance",
      schedule_summary: "Daily · Custom 1:1 Appointment",
      cadence: "Custom Schedule",
      ratio: "1:1 Coaching",
      protocol: [
        "Individualized movement & strength screening",
        "Dedicated coach oversight every repetition",
        "Integrated attendance & program record in User Panel",
      ],
      availability: "Limited · 4 Coach Slots",
      aspect_class: "aspect-[3/2]",
    },
  ];

  const insertProgram = db.prepare(`
    INSERT INTO programs (
      id, slug, index_code, name, subtitle, description, image_url, duration, difficulty,
      trainer_id, schedule_summary, cadence, ratio, protocol_json, availability, is_published, aspect_class, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const pr of programs) {
    insertProgram.run(
      pr.id,
      pr.slug,
      pr.index_code,
      pr.name,
      pr.subtitle,
      pr.description,
      pr.image_url,
      pr.duration,
      pr.difficulty,
      pr.trainer_id,
      pr.schedule_summary,
      pr.cadence,
      pr.ratio,
      JSON.stringify(pr.protocol),
      pr.availability,
      pr.aspect_class,
      now
    );
  }

  const sessions = [
    ["s1", "strength-training", "Monday", "06:00 AM", "Mixed", "Strength", "General & Structural Strength — Lower", "Marcus Vance", "Platform Bay 01", 6, 2],
    ["s2", "cardio-weight-loss", "Monday", "11:30 AM", "Ladies Only", "Conditioning", "Ladies Only — Strength & Weight Loss", "Elena Rostova", "Main Floor (Ladies Window)", 8, 3],
    ["s3", "cardio-weight-loss", "Monday", "06:30 PM", "Mixed", "Conditioning", "Cardio Training — Sled & Erg Threshold", "Elena Rostova", "Turf Track", 8, 1],
    ["s4", "personal-training", "Tuesday", "07:00 AM", "Mixed", "Olympic", "Barbell Speed & Power Development", "Marcus Vance", "Platform Bay 02", 6, 2],
    ["s5", "functional-mobility", "Tuesday", "12:15 PM", "Ladies Only", "Mobility", "Ladies Only — Core, Posture & Mobility", "Elena Rostova", "Recovery Studio", 6, 4],
    ["s6", "strength-training", "Wednesday", "07:30 PM", "Mixed", "Strength", "Weight Gaining — Upper Hypertrophy", "Marcus Vance", "Platform Bay 01", 6, 3],
    ["s7", "strength-training", "Thursday", "11:30 AM", "Ladies Only", "Strength", "Ladies Only — Guided Barbell Foundations", "Elena Rostova", "Platform Bay 01", 6, 2],
    ["s8", "functional-mobility", "Thursday", "05:30 PM", "Mixed", "Mobility", "Doctor Consult & Joint Resilience Clinic", "David Keller", "Consult & Recovery Bay", 6, 2],
    ["s9", "cardio-weight-loss", "Friday", "08:00 AM", "Mixed", "Conditioning", "Cardio Engine — Fat Loss & Zone 2/4", "Elena Rostova", "Turf & Erg Bay", 8, 3],
    ["s10", "strength-training", "Saturday", "09:00 AM", "Mixed", "Strength", "Weekend Full-Body General Training", "Marcus Vance", "Main Lifting Floor", 8, 4],
  ];
  const insertSession = db.prepare(`
    INSERT INTO weekly_sessions (id, program_id, day, time, access, discipline, title, coach_name, bay, capacity, spots_remaining)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of sessions) {
    insertSession.run(...(s as [string, string, string, string, string, string, string, string, string, number, number]));
  }

  const memberSeeds = [
    {
      code: "KDR-0184",
      name: "Julian Mercer",
      photo: "/images/trainer-1.jpg",
      email: "julian.mercer@example.com",
      phone: "+91 98200 11840",
      age: 31,
      gender: "Male",
      emergency: "Claire Mercer · +91 98200 11841",
      regOffset: -120,
      planId: "1-year",
      startOffset: -5,
      expiryOffset: 360,
      status: "Active",
      timing: "5:00 AM – 11:00 AM (Mixed)",
      programId: "strength-training",
      amount: 8999,
      payStatus: "Paid",
    },
    {
      code: "KDR-0185",
      name: "Ananya Sharma",
      photo: "/images/trainer-2.jpg",
      email: "ananya.sharma@example.com",
      phone: "+91 98201 22410",
      age: 27,
      gender: "Female",
      emergency: "Vikram Sharma · +91 98201 22411",
      regOffset: -60,
      planId: "6-months",
      startOffset: -60,
      expiryOffset: 120,
      status: "Active",
      timing: "11:00 AM – 2:00 PM (Ladies Only)",
      programId: "cardio-weight-loss",
      amount: 5000,
      payStatus: "Paid",
    },
    {
      code: "KDR-0186",
      name: "Kabir Malhotra",
      photo: "/images/trainer-3.jpg",
      email: "kabir.m@example.com",
      phone: "+91 98202 33190",
      age: 35,
      gender: "Male",
      emergency: "Neha Malhotra · +91 98202 33191",
      regOffset: -85,
      planId: "3-months",
      startOffset: -85,
      expiryOffset: 5,
      status: "Active",
      timing: "4:00 PM – 11:00 PM (Mixed)",
      programId: "strength-training",
      amount: 2500,
      payStatus: "Paid",
    },
    {
      code: "KDR-0187",
      name: "Priya Nair",
      photo: "/images/trainer-2.jpg",
      email: "priya.nair@example.com",
      phone: "+91 98203 44120",
      age: 29,
      gender: "Female",
      emergency: "Suresh Nair · +91 98203 44121",
      regOffset: -45,
      planId: "6-months",
      startOffset: -45,
      expiryOffset: 135,
      status: "Active",
      timing: "11:00 AM – 2:00 PM (Ladies Only)",
      programId: "functional-mobility",
      amount: 5000,
      payStatus: "Paid",
    },
    {
      code: "KDR-0188",
      name: "Siddharth Rao",
      photo: "/images/trainer-1.jpg",
      email: "siddharth.rao@example.com",
      phone: "+91 98204 55100",
      age: 24,
      gender: "Male",
      emergency: "Meena Rao · +91 98204 55101",
      regOffset: -38,
      planId: "1-month",
      startOffset: -38,
      expiryOffset: -8,
      status: "Expired",
      timing: "4:00 PM – 11:00 PM (Mixed)",
      programId: "cardio-weight-loss",
      amount: 1000,
      payStatus: "Paid",
    },
    {
      code: "KDR-0189",
      name: "Devika Menon",
      photo: "/images/trainer-2.jpg",
      email: "devika.menon@example.com",
      phone: "+91 98205 66230",
      age: 33,
      gender: "Female",
      emergency: "Rajesh Menon · +91 98205 66231",
      regOffset: -2,
      planId: "4-months",
      startOffset: -2,
      expiryOffset: 118,
      status: "Pending",
      timing: "11:00 AM – 2:00 PM (Ladies Only)",
      programId: "cardio-weight-loss",
      amount: 3000,
      payStatus: "Pending",
    },
    {
      code: "KDR-0190",
      name: "Vikramaditya Joshi",
      photo: "/images/trainer-3.jpg",
      email: "vikram.j@example.com",
      phone: "+91 98206 77110",
      age: 40,
      gender: "Male",
      emergency: "Aditi Joshi · +91 98206 77111",
      regOffset: -18,
      planId: "1-year",
      startOffset: -18,
      expiryOffset: 347,
      status: "Active",
      timing: "5:00 AM – 11:00 AM (Mixed)",
      programId: "personal-training",
      amount: 8999,
      payStatus: "Paid",
    },
    {
      code: "KDR-0191",
      name: "Nandini Patel",
      photo: "/images/trainer-2.jpg",
      email: "nandini.patel@example.com",
      phone: "+91 98207 88900",
      age: 26,
      gender: "Female",
      emergency: "Kiran Patel · +91 98207 88901",
      regOffset: -52,
      planId: "2-months",
      startOffset: -52,
      expiryOffset: 8,
      status: "Active",
      timing: "11:00 AM – 2:00 PM (Ladies Only)",
      programId: "functional-mobility",
      amount: 1800,
      payStatus: "Paid",
    },
    {
      code: "KDR-0192",
      name: "Raghavendra Iyer",
      photo: "/images/trainer-1.jpg",
      email: "raghav.iyer@example.com",
      phone: "+91 98208 99450",
      age: 37,
      gender: "Male",
      emergency: "Lakshmi Iyer · +91 98208 99451",
      regOffset: -90,
      planId: "3-months",
      startOffset: -90,
      expiryOffset: 0,
      status: "Suspended",
      timing: "4:00 PM – 11:00 PM (Mixed)",
      programId: "strength-training",
      amount: 2500,
      payStatus: "Pending",
    },
    {
      code: "KDR-0193",
      name: "Zoya Khan",
      photo: "/images/trainer-2.jpg",
      email: "zoya.khan@example.com",
      phone: "+91 98209 10220",
      age: 28,
      gender: "Female",
      emergency: "Imran Khan · +91 98209 10221",
      regOffset: -1,
      planId: "6-months",
      startOffset: -1,
      expiryOffset: 179,
      status: "Active",
      timing: "11:00 AM – 2:00 PM (Ladies Only)",
      programId: "personal-training",
      amount: 5000,
      payStatus: "Paid",
    },
  ];

  const insertMember = db.prepare(`
    INSERT INTO members (
      member_code, full_name, photo_url, email, phone, age, gender, emergency_contact,
      registration_date, plan_id, membership_start, membership_expiry, status, timing_window, enrolled_program_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertHistory = db.prepare(`
    INSERT INTO membership_history (
      member_id, plan_id, plan_name_snapshot, price_paid, start_date, expiry_date, action, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'assigned', 'Initial membership enrollment', ?)
  `);
  const insertPayment = db.prepare(`
    INSERT INTO payments (
      member_id, plan_id, plan_name_snapshot, amount, status, method, paid_at, reference_code
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const planMap = new Map(plans.map((p) => [p.id, p]));

  memberSeeds.forEach((m, index) => {
    const regDate = isoDateOffset(m.regOffset);
    const startDate = isoDateOffset(m.startOffset);
    const expiryDate = isoDateOffset(m.expiryOffset);
    const res = insertMember.run(
      m.code,
      m.name,
      m.photo,
      m.email,
      m.phone,
      m.age,
      m.gender,
      m.emergency,
      regDate,
      m.planId,
      startDate,
      expiryDate,
      m.status,
      m.timing,
      m.programId
    );
    const memberId = Number(res.lastInsertRowid);
    const planObj = planMap.get(m.planId)!;

    insertHistory.run(
      memberId,
      m.planId,
      `${planObj.name} Special Offer`,
      m.amount,
      startDate,
      expiryDate,
      regDate
    );
    insertPayment.run(
      memberId,
      m.planId,
      `${planObj.name} Special Offer`,
      m.amount,
      m.payStatus,
      index % 2 === 0 ? "UPI" : "Card",
      startDate,
      `KDR-INV-2026-${184 + index}`
    );
  });

  const historicalPayments = [
    [1, "6-months", "6 Months Special Offer", 5000, "Paid", "UPI", isoDateOffset(-115), "KDR-INV-2026-091"],
    [2, "3-months", "3 Months Special Offer", 2500, "Paid", "Card", isoDateOffset(-88), "KDR-INV-2026-102"],
    [3, "1-month", "1 Month Special Offer", 1000, "Paid", "Cash", isoDateOffset(-110), "KDR-INV-2026-108"],
    [4, "3-months", "3 Months Special Offer", 2500, "Paid", "UPI", isoDateOffset(-72), "KDR-INV-2026-114"],
    [7, "6-months", "6 Months Special Offer", 5000, "Paid", "Card", isoDateOffset(-64), "KDR-INV-2026-129"],
    [8, "2-months", "2 Months Special Offer", 1800, "Paid", "UPI", isoDateOffset(-95), "KDR-INV-2026-135"],
  ];
  for (const hp of historicalPayments) {
    insertPayment.run(...(hp as [number, string, string, number, string, string, string, string]));
  }

  const insertAttendance = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, timing_window, status_snapshot, overridden_by, note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const attendanceEntries = [
    [1, today, "06:12 AM", "07:28 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [2, today, "11:18 AM", "12:25 PM", "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, ""],
    [4, today, "11:24 AM", null, "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, "Currently on floor"],
    [7, today, "06:40 AM", "07:55 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [10, today, "11:45 AM", null, "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, "1:1 PT Session"],
    [1, isoDateOffset(-1), "06:08 AM", "07:22 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [2, isoDateOffset(-1), "11:15 AM", "12:30 PM", "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, ""],
    [3, isoDateOffset(-1), "06:15 PM", "07:30 PM", "4:00 PM – 11:00 PM (Mixed)", "Active", null, ""],
    [8, isoDateOffset(-1), "11:40 AM", "12:45 PM", "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, ""],
    [1, isoDateOffset(-2), "06:20 AM", "07:35 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [1, isoDateOffset(-3), "05:45 PM", "07:05 PM", "4:00 PM – 11:00 PM (Mixed)", "Active", null, ""],
    [7, isoDateOffset(-3), "06:30 AM", "07:45 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [3, isoDateOffset(-4), "06:00 PM", "07:15 PM", "4:00 PM – 11:00 PM (Mixed)", "Active", null, ""],
    [4, isoDateOffset(-4), "11:30 AM", "12:35 PM", "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, ""],
    [1, isoDateOffset(-5), "06:10 AM", "07:20 AM", "5:00 AM – 11:00 AM (Mixed)", "Active", null, ""],
    [2, isoDateOffset(-6), "11:20 AM", "12:25 PM", "11:00 AM – 2:00 PM (Ladies Only)", "Active", null, ""],
  ];
  for (const a of attendanceEntries) {
    insertAttendance.run(...(a as [number, string, string, string | null, string, string, string | null, string]));
  }

  db.prepare(`
    INSERT INTO inquiries (type, name, email, phone, target_selection, timing_window, notes, status, created_at)
    VALUES
      ('membership', 'Tanvi Kulkarni', 'tanvi.k@example.com', '+91 98211 33400', '6-months', '11:00 AM – 2:00 PM (Ladies Only)', 'Looking to join weight loss & ladies floor sessions.', 'New', ?),
      ('consult', 'Aarav Mehta', 'aarav.m@example.com', '+91 98211 44900', 'Marcus Vance', '5:00 AM – 11:00 AM (Mixed)', 'Interested in 1:1 personal training for strength.', 'Contacted', ?)
  `).run(now, now);

  db.prepare(`
    INSERT INTO audit_logs (actor_email, actor_role, action, entity_type, entity_id, summary, created_at)
    VALUES
      ('admin@kadrefitness.com', 'super_admin', 'SEED', 'system', 'init', 'Initialized KADRE club database & seasonal INR plans', ?),
      ('manager@kadrefitness.com', 'gym_manager', 'ENROLL', 'member', 'KDR-0193', 'Enrolled Zoya Khan on 6 Months Special Offer (₹5,000)', ?),
      ('staff@kadrefitness.com', 'staff', 'CHECK_IN', 'attendance', 'KDR-0184', 'Checked in Julian Mercer for Morning Mixed window', ?)
  `).run(isoDateOffset(-2) + "T09:00:00Z", isoDateOffset(-1) + "T11:30:00Z", today + "T06:12:00Z");
}

export async function ensureDbReady(): Promise<void> {
  if (activeBackend) return;
  if (readyPromise) return readyPromise;

  readyPromise = (async () => {
    // Use native node:sqlite locally when available, and pure-JS sql-wasm-inline on Vercel / older Node
    if (!process.env.VERCEL) {
      try {
        const builtinName = "node:" + "sqlite";
        const mod = (await import(/* @vite-ignore */ builtinName)) as {
          DatabaseSync: new (p: string) => DbLike;
        };
        const nativeDb = new mod.DatabaseSync(DB_PATH);
        nativeDb.exec("PRAGMA journal_mode = WAL;");
        nativeDb.exec("PRAGMA foreign_keys = ON;");
        activeBackend = nativeDb;
        seedDatabase();
        return;
      } catch {
        // Fall through to sql-wasm-inline
      }
    }

    const sqlMod = await import("sql.js/dist/sql-wasm-inline.js");
    const initSqlJs = (sqlMod.default || sqlMod) as () => Promise<{
      Database: new (data?: Uint8Array) => {
        exec: (sql: string) => Array<{ values: unknown[][] }>;
        run: (sql: string, params?: unknown[]) => void;
        prepare: (sql: string) => {
          bind: (params?: unknown[]) => boolean;
          step: () => boolean;
          getAsObject: () => Record<string, unknown>;
          free: () => boolean;
        };
        export: () => Uint8Array;
        getRowsModified: () => number;
      };
    }>;

    const SQL = await initSqlJs();
    let existingBytes: Uint8Array | undefined;
    if (fs.existsSync(DB_PATH)) {
      existingBytes = new Uint8Array(fs.readFileSync(DB_PATH));
    }
    const sqlDb = new SQL.Database(existingBytes);
    sqlDb.exec("PRAGMA foreign_keys = ON;");
    activeBackend = createSqlJsWrapper(sqlDb);
    seedDatabase();
  })();

  return readyPromise;
}
