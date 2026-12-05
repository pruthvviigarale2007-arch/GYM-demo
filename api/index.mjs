// server/app.ts
import crypto4 from "node:crypto";
import express from "express";

// server/auth.ts
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// server/db.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var DB_PATH = process.env.VERCEL ? path.join(os.tmpdir(), "kadre.db") : path.join(__dirname, "kadre.db");
var activeBackend = null;
var readyPromise = null;
function createSqlJsWrapper(sqlDb) {
  const persist = () => {
    try {
      fs.writeFileSync(DB_PATH, Buffer.from(sqlDb.export()));
    } catch {
    }
  };
  return {
    exec(sql) {
      sqlDb.exec(sql);
      persist();
    },
    prepare(sql) {
      return {
        get(...params) {
          const stmt = sqlDb.prepare(sql);
          try {
            if (params.length > 0) stmt.bind(params);
            if (!stmt.step()) return void 0;
            return stmt.getAsObject();
          } finally {
            stmt.free();
          }
        },
        all(...params) {
          const stmt = sqlDb.prepare(sql);
          const rows = [];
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
        run(...params) {
          sqlDb.run(sql, params);
          const rowRes = sqlDb.exec("SELECT last_insert_rowid()");
          const lastId = Number(rowRes[0]?.values?.[0]?.[0] ?? 0);
          const changes = sqlDb.getRowsModified();
          persist();
          return { lastInsertRowid: lastId, changes };
        }
      };
    }
  };
}
var db = {
  exec(sql) {
    if (!activeBackend) throw new Error("Database not initialized");
    activeBackend.exec(sql);
  },
  prepare(sql) {
    if (!activeBackend) throw new Error("Database not initialized");
    return activeBackend.prepare(sql);
  }
};
function hashPassword(password, existingSalt) {
  const salt = existingSalt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}
function verifyPassword(password, salt, expectedHash) {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}
function initSchema() {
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
      timing_window TEXT NOT NULL DEFAULT '5:00 AM \u2013 11:00 AM (Mixed)',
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
function isoDateOffset(daysOffset) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}
function seedDatabase() {
  initSchema();
  db.exec(
    "UPDATE admins SET email = REPLACE(email, '@kadre.club', '@kadrefitness.com') WHERE email LIKE '%@kadre.club';"
  );
  const existingAdmins = db.prepare("SELECT COUNT(*) as count FROM admins").get();
  if (existingAdmins.count > 0) {
    return;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const today = isoDateOffset(0);
  const adminSeeds = [
    {
      email: "admin@kadrefitness.com",
      name: "Arjun Kulkarni",
      role: "super_admin",
      password: process.env.KADRE_ADMIN_PASS || "KadreAdmin!2026"
    },
    {
      email: "manager@kadrefitness.com",
      name: "Meera Deshmukh",
      role: "gym_manager",
      password: process.env.KADRE_MANAGER_PASS || "KadreManager!2026"
    },
    {
      email: "staff@kadrefitness.com",
      name: "Rohan Verma",
      role: "staff",
      password: process.env.KADRE_STAFF_PASS || "KadreStaff!2026"
    }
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
      offer_price: 1e3,
      description: "Full floor access across Mixed or Ladies-Only hours with general training and baseline assessment.",
      features: [
        "Full gym floor & cardio training access",
        "General training guidance on the floor",
        "Choice of Mixed or 11:00\u201314:00 Ladies Only hours",
        "Initial weight-goal & body composition check"
      ],
      pt_sessions: 0,
      access_restrictions: "Mixed or Ladies Only Window",
      is_highlighted: 0,
      sort_order: 1
    },
    {
      id: "2-months",
      code: "PLAN 02",
      name: "2 Months",
      duration_label: "2 Months",
      duration_days: 60,
      regular_price: 2500,
      offer_price: 1800,
      description: "Eight-week foundational block covering strength, cardio progression, and nutrition check-ins.",
      features: [
        "Full gym floor & cardio training access",
        "8-week weight gain or fat-loss split",
        "Diet & nutrition orientation session",
        "General coaching support daily"
      ],
      pt_sessions: 1,
      access_restrictions: "Mixed & Ladies Only Windows",
      is_highlighted: 0,
      sort_order: 2
    },
    {
      id: "3-months",
      code: "PLAN 03",
      name: "3 Months",
      duration_label: "3 Months",
      duration_days: 90,
      regular_price: 3500,
      offer_price: 2500,
      description: "One full 12-week transformation cycle with structured training, diet planning, and doctor check-in.",
      features: [
        "Complete 12-week progressive training plan",
        "Personalized diet & nutrition blueprint",
        "Monthly body-composition & progress audit",
        "Introductory doctor consultation included"
      ],
      pt_sessions: 2,
      access_restrictions: "All Floor Hours",
      is_highlighted: 0,
      sort_order: 3
    },
    {
      id: "4-months",
      code: "PLAN 04",
      name: "4 Months",
      duration_label: "4 Months",
      duration_days: 120,
      regular_price: 4500,
      offer_price: 3e3,
      description: "Extended multi-phase strength and conditioning commitment with continuous nutrition adjustments.",
      features: [
        "All 7 club facilities & floor zones",
        "4-month weight gaining or weight loss tracking",
        "Bi-monthly diet & macro recalibration",
        "Priority personal training add-on rates"
      ],
      pt_sessions: 2,
      access_restrictions: "All Floor Hours",
      is_highlighted: 0,
      sort_order: 4
    },
    {
      id: "6-months",
      code: "PLAN 05",
      name: "6 Months",
      duration_label: "6 Months",
      duration_days: 180,
      regular_price: 6500,
      offer_price: 5e3,
      description: "Our flagship half-year commitment engineered for measurable strength gains, body recomposition, and clinical support.",
      features: [
        "Unrestricted access across Mixed & Ladies-Only windows",
        "Two 12-week strength & cardio periodization blocks",
        "Dedicated Diet & Nutrition protocol updates",
        "Quarterly Doctor Consultation & mobility review",
        "User Panel access"
      ],
      pt_sessions: 4,
      access_restrictions: "Unrestricted Mixed & Ladies Hours",
      is_highlighted: 1,
      sort_order: 5
    },
    {
      id: "1-year",
      code: "PLAN 06",
      name: "1 Year",
      duration_label: "1 Year",
      duration_days: 365,
      regular_price: 12500,
      offer_price: 8999,
      description: "Full-year performance membership with the lowest effective monthly rate and complete facility privileges.",
      features: [
        "365-day access to strength, cardio & turf bays",
        "Annual periodized programming (4 full blocks)",
        "Ongoing Diet & Nutrition + Doctor Consultations",
        "Priority slot booking for Personal Training",
        "Full User Panel attendance & plan record"
      ],
      pt_sessions: 8,
      access_restrictions: "Unrestricted VIP Access",
      is_highlighted: 0,
      sort_order: 6
    }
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
      credentials: "CSCS \xB7 Strength & Conditioning Specialist",
      bio: "Marcus directs KADRE's general training and weight-gaining curriculum, overseeing multi-month strength cycles for beginners and advanced lifters alike.",
      focus_areas: ["Weight Gaining & Hypertrophy", "Personal Training 1:1", "Barbell Mechanics"],
      availability: "5:00 AM \u2013 11:00 AM \xB7 4:00 PM \u2013 11:00 PM (Mixed)",
      photo_url: "/images/trainer-1.jpg"
    },
    {
      id: "elena-rostova",
      slug: "elena-rostova",
      name: "Elena Rostova",
      role: "Director of Cardio & Ladies Floor",
      specialization: "Weight Loss, Conditioning & Women's Training",
      experience: "11 Years Coaching",
      credentials: "USAW-L2 \xB7 MSc Exercise Physiology",
      bio: "Elena leads both the morning Mixed conditioning blocks and the dedicated 11:00 AM \u2013 2:00 PM Ladies Only training window.",
      focus_areas: ["Ladies Only 11:00\u201314:00 Coaching", "Weight Loss Conditioning", "Cardio Output"],
      availability: "6:00 AM \u2013 11:00 AM (Mixed) \xB7 11:00 AM \u2013 2:00 PM (Ladies Only)",
      photo_url: "/images/trainer-2.jpg"
    },
    {
      id: "david-keller",
      slug: "david-keller",
      name: "David Keller",
      role: "Lead Nutrition & Clinical Specialist",
      specialization: "Doctor Consultation, Diet & Joint Recovery",
      experience: "16 Years Clinical & Athletic",
      credentials: "DPT \xB7 Clinical Sports Nutrition & Rehab",
      bio: "Bridging clinical consultation and strength floors, David coordinates KADRE's Diet & Nutrition planning and Doctor Consultation reviews.",
      focus_areas: ["Diet & Nutrition Architecture", "Doctor Consultation & Screening", "Mobility & Rehab"],
      availability: "11:00 AM \u2013 2:00 PM \xB7 4:00 PM \u2013 9:00 PM",
      photo_url: "/images/trainer-3.jpg"
    }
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
      description: "Structured hypertrophy and foundational barbell blocks built for both muscle weight gaining and raw structural strength. Every session runs with floor supervision.",
      image_url: "/images/program-strength.jpg",
      duration: "75 Min",
      difficulty: "All Levels",
      trainer_id: "marcus-vance",
      schedule_summary: "Mon / Wed / Fri \xB7 06:00 AM & 06:30 PM",
      cadence: "4\u20135 Days / Week",
      ratio: "1:1 or Guided Floor",
      protocol: [
        "Calibrated lifting platforms & free-weight bays",
        "Dedicated Weight Gaining & hypertrophy progression",
        "Personal Training 1:1 form and load calibration"
      ],
      availability: "Open \xB7 Mixed & Ladies Hours",
      aspect_class: "aspect-[16/9]"
    },
    {
      id: "cardio-weight-loss",
      slug: "cardio-weight-loss",
      index_code: "02",
      name: "Weight Loss & HIIT Conditioning",
      subtitle: "Metabolic conditioning & sustainable fat loss",
      description: "Purposeful cardio training pairing sled work, HIIT intervals, and ergometers to drive steady weight loss without burning out joints or lean muscle.",
      image_url: "/images/program-conditioning.jpg",
      duration: "60 Min",
      difficulty: "Intermediate",
      trainer_id: "elena-rostova",
      schedule_summary: "Mon / Wed / Fri \xB7 11:30 AM (Ladies) & 06:30 PM",
      cadence: "3\u20135 Days / Week",
      ratio: "Mixed & Ladies Only",
      protocol: [
        "Heart-rate guided Zone 2 & HIIT conditioning",
        "Targeted Weight Loss & body-recomposition protocols",
        "Available during Mixed and 11:00\u201314:00 Ladies Only hours"
      ],
      availability: "Open \xB7 12 Spots / Session",
      aspect_class: "aspect-[3/4]"
    },
    {
      id: "functional-mobility",
      slug: "functional-mobility",
      index_code: "03",
      name: "Functional Training & Clinical Care",
      subtitle: "Doctor consultation, yoga mobility & nutrition",
      description: "Training only compounds when recovery and fuel align. Members pair functional mobility and yoga-inspired joint control with structured Diet & Nutrition plans and Doctor Consultation.",
      image_url: "/images/program-mobility.jpg",
      duration: "55 Min",
      difficulty: "Beginner",
      trainer_id: "david-keller",
      schedule_summary: "Tue / Thu \xB7 12:15 PM & 05:30 PM",
      cadence: "Bi-Weekly Review",
      ratio: "1:1 Specialist",
      protocol: [
        "Custom Diet & Nutrition protocols for gain or loss",
        "On-call Doctor Consultation for injury & metabolic health",
        "Functional training & yoga-based mobility bay"
      ],
      availability: "Open \xB7 By Slot",
      aspect_class: "aspect-[4/5]"
    },
    {
      id: "personal-training",
      slug: "personal-training",
      index_code: "04",
      name: "Personal Training & CrossFit Prep",
      subtitle: "Dedicated 1:1 coaching & athletic conditioning",
      description: "Direct coaching inside Mixed (5:00 AM\u201311:00 AM, 4:00 PM\u201311:00 PM) or Ladies Only (11:00 AM\u20132:00 PM) windows built around your exact schedule and targets.",
      image_url: "/images/program-coaching.jpg",
      duration: "60 Min",
      difficulty: "Advanced",
      trainer_id: "marcus-vance",
      schedule_summary: "Daily \xB7 Custom 1:1 Appointment",
      cadence: "Custom Schedule",
      ratio: "1:1 Coaching",
      protocol: [
        "Individualized movement & strength screening",
        "Dedicated coach oversight every repetition",
        "Integrated attendance & program record in User Panel"
      ],
      availability: "Limited \xB7 4 Coach Slots",
      aspect_class: "aspect-[3/2]"
    }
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
    ["s1", "strength-training", "Monday", "06:00 AM", "Mixed", "Strength", "General & Structural Strength \u2014 Lower", "Marcus Vance", "Platform Bay 01", 6, 2],
    ["s2", "cardio-weight-loss", "Monday", "11:30 AM", "Ladies Only", "Conditioning", "Ladies Only \u2014 Strength & Weight Loss", "Elena Rostova", "Main Floor (Ladies Window)", 8, 3],
    ["s3", "cardio-weight-loss", "Monday", "06:30 PM", "Mixed", "Conditioning", "Cardio Training \u2014 Sled & Erg Threshold", "Elena Rostova", "Turf Track", 8, 1],
    ["s4", "personal-training", "Tuesday", "07:00 AM", "Mixed", "Olympic", "Barbell Speed & Power Development", "Marcus Vance", "Platform Bay 02", 6, 2],
    ["s5", "functional-mobility", "Tuesday", "12:15 PM", "Ladies Only", "Mobility", "Ladies Only \u2014 Core, Posture & Mobility", "Elena Rostova", "Recovery Studio", 6, 4],
    ["s6", "strength-training", "Wednesday", "07:30 PM", "Mixed", "Strength", "Weight Gaining \u2014 Upper Hypertrophy", "Marcus Vance", "Platform Bay 01", 6, 3],
    ["s7", "strength-training", "Thursday", "11:30 AM", "Ladies Only", "Strength", "Ladies Only \u2014 Guided Barbell Foundations", "Elena Rostova", "Platform Bay 01", 6, 2],
    ["s8", "functional-mobility", "Thursday", "05:30 PM", "Mixed", "Mobility", "Doctor Consult & Joint Resilience Clinic", "David Keller", "Consult & Recovery Bay", 6, 2],
    ["s9", "cardio-weight-loss", "Friday", "08:00 AM", "Mixed", "Conditioning", "Cardio Engine \u2014 Fat Loss & Zone 2/4", "Elena Rostova", "Turf & Erg Bay", 8, 3],
    ["s10", "strength-training", "Saturday", "09:00 AM", "Mixed", "Strength", "Weekend Full-Body General Training", "Marcus Vance", "Main Lifting Floor", 8, 4]
  ];
  const insertSession = db.prepare(`
    INSERT INTO weekly_sessions (id, program_id, day, time, access, discipline, title, coach_name, bay, capacity, spots_remaining)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of sessions) {
    insertSession.run(...s);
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
      emergency: "Claire Mercer \xB7 +91 98200 11841",
      regOffset: -120,
      planId: "1-year",
      startOffset: -5,
      expiryOffset: 360,
      status: "Active",
      timing: "5:00 AM \u2013 11:00 AM (Mixed)",
      programId: "strength-training",
      amount: 8999,
      payStatus: "Paid"
    },
    {
      code: "KDR-0185",
      name: "Ananya Sharma",
      photo: "/images/trainer-2.jpg",
      email: "ananya.sharma@example.com",
      phone: "+91 98201 22410",
      age: 27,
      gender: "Female",
      emergency: "Vikram Sharma \xB7 +91 98201 22411",
      regOffset: -60,
      planId: "6-months",
      startOffset: -60,
      expiryOffset: 120,
      status: "Active",
      timing: "11:00 AM \u2013 2:00 PM (Ladies Only)",
      programId: "cardio-weight-loss",
      amount: 5e3,
      payStatus: "Paid"
    },
    {
      code: "KDR-0186",
      name: "Kabir Malhotra",
      photo: "/images/trainer-3.jpg",
      email: "kabir.m@example.com",
      phone: "+91 98202 33190",
      age: 35,
      gender: "Male",
      emergency: "Neha Malhotra \xB7 +91 98202 33191",
      regOffset: -85,
      planId: "3-months",
      startOffset: -85,
      expiryOffset: 5,
      status: "Active",
      timing: "4:00 PM \u2013 11:00 PM (Mixed)",
      programId: "strength-training",
      amount: 2500,
      payStatus: "Paid"
    },
    {
      code: "KDR-0187",
      name: "Priya Nair",
      photo: "/images/trainer-2.jpg",
      email: "priya.nair@example.com",
      phone: "+91 98203 44120",
      age: 29,
      gender: "Female",
      emergency: "Suresh Nair \xB7 +91 98203 44121",
      regOffset: -45,
      planId: "6-months",
      startOffset: -45,
      expiryOffset: 135,
      status: "Active",
      timing: "11:00 AM \u2013 2:00 PM (Ladies Only)",
      programId: "functional-mobility",
      amount: 5e3,
      payStatus: "Paid"
    },
    {
      code: "KDR-0188",
      name: "Siddharth Rao",
      photo: "/images/trainer-1.jpg",
      email: "siddharth.rao@example.com",
      phone: "+91 98204 55100",
      age: 24,
      gender: "Male",
      emergency: "Meena Rao \xB7 +91 98204 55101",
      regOffset: -38,
      planId: "1-month",
      startOffset: -38,
      expiryOffset: -8,
      status: "Expired",
      timing: "4:00 PM \u2013 11:00 PM (Mixed)",
      programId: "cardio-weight-loss",
      amount: 1e3,
      payStatus: "Paid"
    },
    {
      code: "KDR-0189",
      name: "Devika Menon",
      photo: "/images/trainer-2.jpg",
      email: "devika.menon@example.com",
      phone: "+91 98205 66230",
      age: 33,
      gender: "Female",
      emergency: "Rajesh Menon \xB7 +91 98205 66231",
      regOffset: -2,
      planId: "4-months",
      startOffset: -2,
      expiryOffset: 118,
      status: "Pending",
      timing: "11:00 AM \u2013 2:00 PM (Ladies Only)",
      programId: "cardio-weight-loss",
      amount: 3e3,
      payStatus: "Pending"
    },
    {
      code: "KDR-0190",
      name: "Vikramaditya Joshi",
      photo: "/images/trainer-3.jpg",
      email: "vikram.j@example.com",
      phone: "+91 98206 77110",
      age: 40,
      gender: "Male",
      emergency: "Aditi Joshi \xB7 +91 98206 77111",
      regOffset: -18,
      planId: "1-year",
      startOffset: -18,
      expiryOffset: 347,
      status: "Active",
      timing: "5:00 AM \u2013 11:00 AM (Mixed)",
      programId: "personal-training",
      amount: 8999,
      payStatus: "Paid"
    },
    {
      code: "KDR-0191",
      name: "Nandini Patel",
      photo: "/images/trainer-2.jpg",
      email: "nandini.patel@example.com",
      phone: "+91 98207 88900",
      age: 26,
      gender: "Female",
      emergency: "Kiran Patel \xB7 +91 98207 88901",
      regOffset: -52,
      planId: "2-months",
      startOffset: -52,
      expiryOffset: 8,
      status: "Active",
      timing: "11:00 AM \u2013 2:00 PM (Ladies Only)",
      programId: "functional-mobility",
      amount: 1800,
      payStatus: "Paid"
    },
    {
      code: "KDR-0192",
      name: "Raghavendra Iyer",
      photo: "/images/trainer-1.jpg",
      email: "raghav.iyer@example.com",
      phone: "+91 98208 99450",
      age: 37,
      gender: "Male",
      emergency: "Lakshmi Iyer \xB7 +91 98208 99451",
      regOffset: -90,
      planId: "3-months",
      startOffset: -90,
      expiryOffset: 0,
      status: "Suspended",
      timing: "4:00 PM \u2013 11:00 PM (Mixed)",
      programId: "strength-training",
      amount: 2500,
      payStatus: "Pending"
    },
    {
      code: "KDR-0193",
      name: "Zoya Khan",
      photo: "/images/trainer-2.jpg",
      email: "zoya.khan@example.com",
      phone: "+91 98209 10220",
      age: 28,
      gender: "Female",
      emergency: "Imran Khan \xB7 +91 98209 10221",
      regOffset: -1,
      planId: "6-months",
      startOffset: -1,
      expiryOffset: 179,
      status: "Active",
      timing: "11:00 AM \u2013 2:00 PM (Ladies Only)",
      programId: "personal-training",
      amount: 5e3,
      payStatus: "Paid"
    }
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
    const planObj = planMap.get(m.planId);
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
    [1, "6-months", "6 Months Special Offer", 5e3, "Paid", "UPI", isoDateOffset(-115), "KDR-INV-2026-091"],
    [2, "3-months", "3 Months Special Offer", 2500, "Paid", "Card", isoDateOffset(-88), "KDR-INV-2026-102"],
    [3, "1-month", "1 Month Special Offer", 1e3, "Paid", "Cash", isoDateOffset(-110), "KDR-INV-2026-108"],
    [4, "3-months", "3 Months Special Offer", 2500, "Paid", "UPI", isoDateOffset(-72), "KDR-INV-2026-114"],
    [7, "6-months", "6 Months Special Offer", 5e3, "Paid", "Card", isoDateOffset(-64), "KDR-INV-2026-129"],
    [8, "2-months", "2 Months Special Offer", 1800, "Paid", "UPI", isoDateOffset(-95), "KDR-INV-2026-135"]
  ];
  for (const hp of historicalPayments) {
    insertPayment.run(...hp);
  }
  const insertAttendance = db.prepare(`
    INSERT INTO attendance (member_id, date, check_in_time, check_out_time, timing_window, status_snapshot, overridden_by, note)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const attendanceEntries = [
    [1, today, "06:12 AM", "07:28 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [2, today, "11:18 AM", "12:25 PM", "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, ""],
    [4, today, "11:24 AM", null, "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, "Currently on floor"],
    [7, today, "06:40 AM", "07:55 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [10, today, "11:45 AM", null, "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, "1:1 PT Session"],
    [1, isoDateOffset(-1), "06:08 AM", "07:22 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [2, isoDateOffset(-1), "11:15 AM", "12:30 PM", "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, ""],
    [3, isoDateOffset(-1), "06:15 PM", "07:30 PM", "4:00 PM \u2013 11:00 PM (Mixed)", "Active", null, ""],
    [8, isoDateOffset(-1), "11:40 AM", "12:45 PM", "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, ""],
    [1, isoDateOffset(-2), "06:20 AM", "07:35 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [1, isoDateOffset(-3), "05:45 PM", "07:05 PM", "4:00 PM \u2013 11:00 PM (Mixed)", "Active", null, ""],
    [7, isoDateOffset(-3), "06:30 AM", "07:45 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [3, isoDateOffset(-4), "06:00 PM", "07:15 PM", "4:00 PM \u2013 11:00 PM (Mixed)", "Active", null, ""],
    [4, isoDateOffset(-4), "11:30 AM", "12:35 PM", "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, ""],
    [1, isoDateOffset(-5), "06:10 AM", "07:20 AM", "5:00 AM \u2013 11:00 AM (Mixed)", "Active", null, ""],
    [2, isoDateOffset(-6), "11:20 AM", "12:25 PM", "11:00 AM \u2013 2:00 PM (Ladies Only)", "Active", null, ""]
  ];
  for (const a of attendanceEntries) {
    insertAttendance.run(...a);
  }
  db.prepare(`
    INSERT INTO inquiries (type, name, email, phone, target_selection, timing_window, notes, status, created_at)
    VALUES
      ('membership', 'Tanvi Kulkarni', 'tanvi.k@example.com', '+91 98211 33400', '6-months', '11:00 AM \u2013 2:00 PM (Ladies Only)', 'Looking to join weight loss & ladies floor sessions.', 'New', ?),
      ('consult', 'Aarav Mehta', 'aarav.m@example.com', '+91 98211 44900', 'Marcus Vance', '5:00 AM \u2013 11:00 AM (Mixed)', 'Interested in 1:1 personal training for strength.', 'Contacted', ?)
  `).run(now, now);
  db.prepare(`
    INSERT INTO audit_logs (actor_email, actor_role, action, entity_type, entity_id, summary, created_at)
    VALUES
      ('admin@kadrefitness.com', 'super_admin', 'SEED', 'system', 'init', 'Initialized KADRE club database & seasonal INR plans', ?),
      ('manager@kadrefitness.com', 'gym_manager', 'ENROLL', 'member', 'KDR-0193', 'Enrolled Zoya Khan on 6 Months Special Offer (\u20B95,000)', ?),
      ('staff@kadrefitness.com', 'staff', 'CHECK_IN', 'attendance', 'KDR-0184', 'Checked in Julian Mercer for Morning Mixed window', ?)
  `).run(isoDateOffset(-2) + "T09:00:00Z", isoDateOffset(-1) + "T11:30:00Z", today + "T06:12:00Z");
}
async function ensureDbReady() {
  if (activeBackend) return;
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    if (!process.env.VERCEL) {
      try {
        const builtinName = "node:sqlite";
        const mod = await import(
          /* @vite-ignore */
          builtinName
        );
        const nativeDb = new mod.DatabaseSync(DB_PATH);
        nativeDb.exec("PRAGMA journal_mode = WAL;");
        nativeDb.exec("PRAGMA foreign_keys = ON;");
        activeBackend = nativeDb;
        seedDatabase();
        return;
      } catch {
      }
    }
    const sqlMod = await import("sql.js/dist/sql-wasm-inline.js");
    const initSqlJs = sqlMod.default || sqlMod;
    const SQL = await initSqlJs();
    let existingBytes;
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

// server/auth.ts
var __dirname2 = path2.dirname(fileURLToPath2(import.meta.url));
var SECRET_FILE = path2.join(__dirname2, ".session_secret");
function getSessionSecret() {
  if (process.env.KADRE_SESSION_SECRET) {
    return process.env.KADRE_SESSION_SECRET;
  }
  if (process.env.VERCEL) {
    return crypto2.createHash("sha256").update(process.env.VERCEL_PROJECT_ID || process.env.VERCEL_GIT_REPO_SLUG || "kadre-vercel-session").digest("hex");
  }
  if (fs2.existsSync(SECRET_FILE)) {
    return fs2.readFileSync(SECRET_FILE, "utf-8").trim();
  }
  const secret = crypto2.randomBytes(32).toString("hex");
  fs2.writeFileSync(SECRET_FILE, secret, { mode: 384 });
  return secret;
}
var SESSION_SECRET = getSessionSecret();
var COOKIE_NAME = "kadre_admin_session";
function signSessionToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto2.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto2.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto2.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8"));
    if (!parsed?.adminId || !parsed?.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function parseCookies(req) {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result = {};
  for (const pair of raw.split(";")) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}
function requireAuth(req, res, next) {
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: "Invalid or expired session" });
    return;
  }
  const admin = db.prepare("SELECT id, email, name, role, status FROM admins WHERE id = ?").get(verified.adminId);
  if (!admin || admin.status !== "active") {
    res.status(401).json({ error: "Admin account inactive" });
    return;
  }
  req.admin = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role
  };
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.admin) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!roles.includes(req.admin.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${roles.join(" or ")}.`
      });
      return;
    }
    next();
  };
}
function logAudit(actor, action, entityType, entityId, summary) {
  db.prepare(
    "INSERT INTO audit_logs (actor_email, actor_role, action, entity_type, entity_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    actor.email,
    actor.role,
    action,
    entityType,
    String(entityId),
    summary,
    (/* @__PURE__ */ new Date()).toISOString()
  );
}

// server/routes/admin.ts
import crypto3 from "node:crypto";
import fs3 from "node:fs";
import os2 from "node:os";
import path3 from "node:path";
import { fileURLToPath as fileURLToPath3 } from "node:url";
import { Router } from "express";
import QRCode from "qrcode";
var __dirname3 = path3.dirname(fileURLToPath3(import.meta.url));
var UPLOADS_DIR = process.env.VERCEL ? path3.join(os2.tmpdir(), "uploads") : path3.join(__dirname3, "..", "uploads");
if (!fs3.existsSync(UPLOADS_DIR)) {
  fs3.mkdirSync(UPLOADS_DIR, { recursive: true });
}
var adminRouter = Router();
adminRouter.use(requireAuth);
function getDateFilterStart(range) {
  const d = /* @__PURE__ */ new Date();
  if (range === "today") {
    return d.toISOString().slice(0, 10);
  }
  if (range === "7d") {
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  }
  if (range === "year") {
    return `${d.getFullYear()}-01-01`;
  }
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}
adminRouter.get("/dashboard", (req, res) => {
  const range = String(req.query.range || "30d");
  const startDate = getDateFilterStart(range);
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const in14Days = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const totalMembers = db.prepare("SELECT COUNT(*) as c FROM members").get().c;
  const activeMembers = db.prepare("SELECT COUNT(*) as c FROM members WHERE status = 'Active'").get().c;
  const expiredMemberships = db.prepare("SELECT COUNT(*) as c FROM members WHERE status = 'Expired' OR membership_expiry < ?").get(today).c;
  const newRegistrations = db.prepare("SELECT COUNT(*) as c FROM members WHERE registration_date >= ?").get(startDate).c;
  const todayAttendance = db.prepare("SELECT COUNT(*) as c FROM attendance WHERE date = ?").get(today).c;
  const totalTrainers = db.prepare("SELECT COUNT(*) as c FROM trainers WHERE status = 'active'").get().c;
  const monthlyRevenue = db.prepare(
    "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'Paid' AND paid_at >= ?"
  ).get(startDate).total;
  const pendingPayments = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'Pending'").get().total;
  const growthRaw = db.prepare(
    `SELECT strftime('%Y-%m', registration_date) as month, COUNT(*) as count
       FROM members
       GROUP BY month
       ORDER BY month ASC
       LIMIT 6`
  ).all();
  const revenueRaw = db.prepare(
    `SELECT strftime('%Y-%m', paid_at) as month, SUM(amount) as revenue
       FROM payments
       WHERE status = 'Paid'
       GROUP BY month
       ORDER BY month ASC
       LIMIT 6`
  ).all();
  const attendanceAnalytics = db.prepare(
    `SELECT date, COUNT(*) as checkIns
       FROM attendance
       GROUP BY date
       ORDER BY date DESC
       LIMIT 7`
  ).all().reverse();
  const recentRegistrations = db.prepare(
    `SELECT m.id, m.member_code, m.full_name, m.email, m.registration_date, m.status, p.name as plan_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       ORDER BY m.registration_date DESC, m.id DESC
       LIMIT 5`
  ).all();
  const upcomingExpirations = db.prepare(
    `SELECT m.id, m.member_code, m.full_name, m.membership_expiry, m.status, p.name as plan_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       WHERE m.membership_expiry BETWEEN ? AND ?
       ORDER BY m.membership_expiry ASC
       LIMIT 6`
  ).all(today, in14Days);
  const recentActivities = db.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 8").all();
  const openInquiriesCount = db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'").get().c;
  res.json({
    range,
    kpis: {
      totalMembers,
      activeMembers,
      expiredMemberships,
      newRegistrations,
      todayAttendance,
      totalTrainers,
      monthlyRevenue,
      pendingPayments,
      openInquiriesCount
    },
    charts: {
      membershipGrowth: growthRaw,
      monthlyRevenue: revenueRaw,
      attendanceAnalytics
    },
    recentRegistrations,
    upcomingExpirations,
    recentActivities
  });
});
adminRouter.get("/members", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const status = String(req.query.status || "All");
  const planId = String(req.query.planId || "All");
  let sql = `
    SELECT m.*, p.name as plan_name, p.offer_price as plan_price, pr.name as program_name
    FROM members m
    LEFT JOIN membership_plans p ON p.id = m.plan_id
    LEFT JOIN programs pr ON pr.id = m.enrolled_program_id
    WHERE 1 = 1
  `;
  const params = [];
  if (q) {
    sql += " AND (LOWER(m.full_name) LIKE ? OR LOWER(m.member_code) LIKE ? OR LOWER(m.email) LIKE ? OR LOWER(m.phone) LIKE ?)";
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern);
  }
  if (status !== "All") {
    sql += " AND m.status = ?";
    params.push(status);
  }
  if (planId !== "All") {
    sql += " AND m.plan_id = ?";
    params.push(planId);
  }
  sql += " ORDER BY m.id DESC";
  const members = db.prepare(sql).all(...params);
  res.json({ members });
});
adminRouter.get("/members/:id", async (req, res) => {
  const member = db.prepare(
    `SELECT m.*, p.name as plan_name, p.offer_price as plan_price, pr.name as program_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       LEFT JOIN programs pr ON pr.id = m.enrolled_program_id
       WHERE m.id = ?`
  ).get(Number(req.params.id));
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  const membershipHistory = db.prepare("SELECT * FROM membership_history WHERE member_id = ? ORDER BY id DESC").all(Number(member.id));
  const payments = db.prepare("SELECT * FROM payments WHERE member_id = ? ORDER BY id DESC").all(Number(member.id));
  const attendanceHistory = db.prepare("SELECT * FROM attendance WHERE member_id = ? ORDER BY date DESC, id DESC").all(Number(member.id));
  const qrDataUrl = await QRCode.toDataURL(`KADRE:${member.member_code}`, {
    margin: 1,
    width: 180,
    color: { dark: "#0B0B0A", light: "#F2EFE9" }
  });
  res.json({
    member,
    membershipHistory,
    payments,
    attendanceHistory,
    qrDataUrl
  });
});
adminRouter.post(
  "/members",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const {
      fullName,
      email,
      phone,
      age,
      gender,
      emergencyContact,
      photoUrl,
      planId,
      timingWindow,
      enrolledProgramId,
      paymentStatus,
      paymentMethod,
      status
    } = req.body || {};
    if (!fullName || !email || !phone || !planId) {
      res.status(400).json({ error: "Full name, email, phone, and plan are required." });
      return;
    }
    const plan = db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(planId);
    if (!plan) {
      res.status(400).json({ error: "Invalid membership plan selected." });
      return;
    }
    const existingEmail = db.prepare("SELECT id FROM members WHERE LOWER(email) = LOWER(?)").get(String(email).trim());
    if (existingEmail) {
      res.status(409).json({ error: "A member with this email already exists." });
      return;
    }
    const maxRow = db.prepare("SELECT COALESCE(MAX(id), 193) as maxId FROM members").get();
    const memberCode = `KDR-${String(184 + maxRow.maxId).padStart(4, "0")}`;
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const expiryDateObj = /* @__PURE__ */ new Date();
    expiryDateObj.setDate(expiryDateObj.getDate() + Number(plan.duration_days));
    const expiry = expiryDateObj.toISOString().slice(0, 10);
    const memberStatus = status || (paymentStatus === "Pending" ? "Pending" : "Active");
    const result = db.prepare(
      `INSERT INTO members (
          member_code, full_name, photo_url, email, phone, age, gender, emergency_contact,
          registration_date, plan_id, membership_start, membership_expiry, status, timing_window, enrolled_program_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      memberCode,
      String(fullName).trim(),
      photoUrl || "/images/trainer-1.jpg",
      String(email).trim(),
      String(phone).trim(),
      Number(age || 28),
      String(gender || "Prefer not to say"),
      String(emergencyContact || "On file"),
      today,
      String(plan.id),
      today,
      expiry,
      memberStatus,
      String(timingWindow || "5:00 AM \u2013 11:00 AM (Mixed)"),
      enrolledProgramId || "strength-training"
    );
    const memberId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO membership_history (member_id, plan_id, plan_name_snapshot, price_paid, start_date, expiry_date, action, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'assigned', 'Created via Admin Portal', ?)`
    ).run(
      memberId,
      String(plan.id),
      String(plan.name),
      Number(plan.offer_price),
      today,
      expiry,
      (/* @__PURE__ */ new Date()).toISOString()
    );
    db.prepare(
      `INSERT INTO payments (member_id, plan_id, plan_name_snapshot, amount, status, method, paid_at, reference_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      memberId,
      String(plan.id),
      String(plan.name),
      Number(plan.offer_price),
      paymentStatus === "Pending" ? "Pending" : "Paid",
      paymentMethod || "UPI",
      today,
      `KDR-INV-${Date.now().toString().slice(-6)}`
    );
    logAudit(req.admin, "CREATE", "member", memberCode, `Added member ${fullName} (${plan.name})`);
    res.status(201).json({ id: memberId, memberCode });
  }
);
adminRouter.put(
  "/members/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare("SELECT * FROM members WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    const {
      fullName,
      email,
      phone,
      age,
      gender,
      emergencyContact,
      photoUrl,
      status,
      timingWindow,
      enrolledProgramId
    } = req.body || {};
    db.prepare(
      `UPDATE members
       SET full_name = ?, email = ?, phone = ?, age = ?, gender = ?, emergency_contact = ?,
           photo_url = ?, status = ?, timing_window = ?, enrolled_program_id = ?
       WHERE id = ?`
    ).run(
      fullName ?? existing.full_name,
      email ?? existing.email,
      phone ?? existing.phone,
      Number(age ?? existing.age),
      gender ?? existing.gender,
      emergencyContact ?? existing.emergency_contact,
      photoUrl ?? existing.photo_url,
      status ?? existing.status,
      timingWindow ?? existing.timing_window,
      enrolledProgramId !== void 0 ? enrolledProgramId : existing.enrolled_program_id,
      id
    );
    logAudit(
      req.admin,
      "UPDATE",
      "member",
      String(existing.member_code),
      `Updated profile for ${fullName ?? existing.full_name}`
    );
    res.json({ ok: true });
  }
);
adminRouter.delete(
  "/members/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = Number(req.params.id);
    const mode = String(req.query.mode || "deactivate");
    const existing = db.prepare("SELECT * FROM members WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    if (mode === "delete") {
      if (req.admin.role !== "super_admin") {
        res.status(403).json({ error: "Only Super Admin can permanently delete member records." });
        return;
      }
      db.prepare("DELETE FROM members WHERE id = ?").run(id);
      logAudit(
        req.admin,
        "DELETE",
        "member",
        String(existing.member_code),
        `Permanently deleted member ${existing.full_name}`
      );
      res.json({ ok: true, mode: "deleted" });
      return;
    }
    db.prepare("UPDATE members SET status = 'Suspended' WHERE id = ?").run(id);
    logAudit(
      req.admin,
      "DEACTIVATE",
      "member",
      String(existing.member_code),
      `Suspended member ${existing.full_name}`
    );
    res.json({ ok: true, mode: "deactivated" });
  }
);
adminRouter.post(
  "/members/:id/plan",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = Number(req.params.id);
    const { planId, action, paymentMethod, paymentStatus, notes } = req.body || {};
    const member = db.prepare("SELECT * FROM members WHERE id = ?").get(id);
    const plan = db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(planId);
    if (!member || !plan) {
      res.status(404).json({ error: "Member or plan not found" });
      return;
    }
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const baseDate = action === "renewed" && String(member.membership_expiry) > today ? new Date(String(member.membership_expiry)) : /* @__PURE__ */ new Date();
    const startStr = baseDate.toISOString().slice(0, 10);
    baseDate.setDate(baseDate.getDate() + Number(plan.duration_days));
    const expiryStr = baseDate.toISOString().slice(0, 10);
    db.prepare(
      "UPDATE members SET plan_id = ?, membership_start = ?, membership_expiry = ?, status = 'Active' WHERE id = ?"
    ).run(String(plan.id), startStr, expiryStr, id);
    db.prepare(
      `INSERT INTO membership_history (member_id, plan_id, plan_name_snapshot, price_paid, start_date, expiry_date, action, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(plan.id),
      String(plan.name),
      Number(plan.offer_price),
      startStr,
      expiryStr,
      action || "renewed",
      notes || "",
      (/* @__PURE__ */ new Date()).toISOString()
    );
    db.prepare(
      `INSERT INTO payments (member_id, plan_id, plan_name_snapshot, amount, status, method, paid_at, reference_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(plan.id),
      String(plan.name),
      Number(plan.offer_price),
      paymentStatus === "Pending" ? "Pending" : "Paid",
      paymentMethod || "UPI",
      today,
      `KDR-INV-${Date.now().toString().slice(-6)}`
    );
    logAudit(
      req.admin,
      String(action || "RENEW").toUpperCase(),
      "member",
      String(member.member_code),
      `${action || "renewed"} plan to ${plan.name} (\u20B9${plan.offer_price}) for ${member.full_name}`
    );
    res.json({ ok: true, startDate: startStr, expiryDate: expiryStr });
  }
);
adminRouter.post(
  "/members/:id/payments",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const { paymentId, amount, method } = req.body || {};
    const memberId = Number(req.params.id);
    if (paymentId) {
      db.prepare("UPDATE payments SET status = 'Paid', paid_at = ? WHERE id = ? AND member_id = ?").run(
        (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        Number(paymentId),
        memberId
      );
      db.prepare("UPDATE members SET status = 'Active' WHERE id = ? AND status = 'Pending'").run(memberId);
      logAudit(req.admin, "PAYMENT_SETTLED", "payment", String(paymentId), `Marked payment #${paymentId} Paid`);
      res.json({ ok: true });
      return;
    }
    const member = db.prepare("SELECT * FROM members WHERE id = ?").get(memberId);
    if (!member) {
      res.status(404).json({ error: "Member not found" });
      return;
    }
    db.prepare(
      `INSERT INTO payments (member_id, plan_id, plan_name_snapshot, amount, status, method, paid_at, reference_code)
       VALUES (?, ?, 'Manual Fee / PT Add-On', ?, 'Paid', ?, ?, ?)`
    ).run(
      memberId,
      member.plan_id,
      Number(amount || 1e3),
      method || "UPI",
      (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      `KDR-INV-${Date.now().toString().slice(-6)}`
    );
    logAudit(req.admin, "PAYMENT_RECORDED", "member", String(member.member_code), `Recorded \u20B9${amount} payment`);
    res.status(201).json({ ok: true });
  }
);
adminRouter.get("/plans", (_req, res) => {
  const plans = db.prepare(
    `SELECT p.*,
        (SELECT COUNT(*) FROM members m WHERE m.plan_id = p.id AND m.status = 'Active') as active_subscribers,
        (SELECT COUNT(*) FROM membership_history mh WHERE mh.plan_id = p.id) as historical_count
       FROM membership_plans p
       ORDER BY p.sort_order ASC, p.created_at ASC`
  ).all().map((p) => ({
    ...p,
    features: JSON.parse(String(p.features_json || "[]")),
    isHighlighted: Boolean(p.is_highlighted)
  }));
  res.json({ plans });
});
adminRouter.post(
  "/plans",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const {
      name,
      durationLabel,
      durationDays,
      regularPrice,
      offerPrice,
      description,
      features,
      ptSessions,
      accessRestrictions,
      isHighlighted,
      status
    } = req.body || {};
    if (!name || !durationLabel || !durationDays || !offerPrice) {
      res.status(400).json({ error: "Name, duration, and offer price are required." });
      return;
    }
    const slug = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
    const count = db.prepare("SELECT COUNT(*) as c FROM membership_plans").get().c;
    if (isHighlighted) {
      db.prepare("UPDATE membership_plans SET is_highlighted = 0").run();
    }
    db.prepare(
      `INSERT INTO membership_plans (
        id, code, name, duration_label, duration_days, regular_price, offer_price,
        description, features_json, pt_sessions, access_restrictions, status, is_highlighted, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      slug,
      `PLAN ${String(count + 1).padStart(2, "0")}`,
      String(name).trim(),
      String(durationLabel).trim(),
      Number(durationDays),
      Number(regularPrice || offerPrice),
      Number(offerPrice),
      String(description || ""),
      JSON.stringify(Array.isArray(features) ? features : []),
      Number(ptSessions || 0),
      String(accessRestrictions || "Mixed & Ladies Only Windows"),
      status || "active",
      isHighlighted ? 1 : 0,
      count + 1,
      (/* @__PURE__ */ new Date()).toISOString()
    );
    logAudit(req.admin, "CREATE", "plan", slug, `Created membership plan ${name} (\u20B9${offerPrice})`);
    res.status(201).json({ id: slug });
  }
);
adminRouter.put(
  "/plans/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }
    const {
      name,
      durationLabel,
      durationDays,
      regularPrice,
      offerPrice,
      description,
      features,
      ptSessions,
      accessRestrictions,
      isHighlighted,
      status
    } = req.body || {};
    if (isHighlighted) {
      db.prepare("UPDATE membership_plans SET is_highlighted = 0 WHERE id != ?").run(req.params.id);
    }
    db.prepare(
      `UPDATE membership_plans
       SET name = ?, duration_label = ?, duration_days = ?, regular_price = ?, offer_price = ?,
           description = ?, features_json = ?, pt_sessions = ?, access_restrictions = ?,
           is_highlighted = ?, status = ?
       WHERE id = ?`
    ).run(
      name ?? existing.name,
      durationLabel ?? existing.duration_label,
      Number(durationDays ?? existing.duration_days),
      Number(regularPrice ?? existing.regular_price),
      Number(offerPrice ?? existing.offer_price),
      description ?? existing.description,
      features ? JSON.stringify(features) : existing.features_json,
      Number(ptSessions ?? existing.pt_sessions),
      accessRestrictions ?? existing.access_restrictions,
      isHighlighted !== void 0 ? isHighlighted ? 1 : 0 : existing.is_highlighted,
      status ?? existing.status,
      req.params.id
    );
    logAudit(
      req.admin,
      "UPDATE",
      "plan",
      req.params.id,
      `Updated plan ${name ?? existing.name} (\u20B9${offerPrice ?? existing.offer_price})`
    );
    res.json({ ok: true });
  }
);
adminRouter.delete(
  "/plans/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = req.params.id;
    const existing = db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(id);
    if (!existing) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }
    const usedCount = db.prepare(
      `SELECT (
            (SELECT COUNT(*) FROM members WHERE plan_id = ?) +
            (SELECT COUNT(*) FROM membership_history WHERE plan_id = ?) +
            (SELECT COUNT(*) FROM payments WHERE plan_id = ?)
          ) as c`
    ).get(id, id, id).c;
    if (usedCount > 0) {
      db.prepare("UPDATE membership_plans SET status = 'archived', is_highlighted = 0 WHERE id = ?").run(id);
      logAudit(
        req.admin,
        "ARCHIVE",
        "plan",
        id,
        `Archived plan ${existing.name} (preserved ${usedCount} historical/member records)`
      );
      res.json({
        ok: true,
        archived: true,
        message: "Plan archived from public view while preserving historical transactions and active member entitlements."
      });
      return;
    }
    db.prepare("DELETE FROM membership_plans WHERE id = ?").run(id);
    logAudit(req.admin, "DELETE", "plan", id, `Deleted unused plan ${existing.name}`);
    res.json({ ok: true, archived: false });
  }
);
adminRouter.get("/programs", (_req, res) => {
  const programs = db.prepare(
    `SELECT p.*, t.name as trainer_name
       FROM programs p
       LEFT JOIN trainers t ON t.id = p.trainer_id
       ORDER BY p.index_code ASC, p.created_at ASC`
  ).all().map((p) => ({
    ...p,
    protocol: JSON.parse(String(p.protocol_json || "[]")),
    isPublished: Boolean(p.is_published)
  }));
  res.json({ programs });
});
adminRouter.post(
  "/programs",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const {
      name,
      subtitle,
      description,
      imageUrl,
      duration,
      difficulty,
      trainerId,
      scheduleSummary,
      cadence,
      ratio,
      protocol,
      availability,
      isPublished
    } = req.body || {};
    if (!name || !description) {
      res.status(400).json({ error: "Program name and description are required." });
      return;
    }
    const id = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
    const count = db.prepare("SELECT COUNT(*) as c FROM programs").get().c;
    db.prepare(
      `INSERT INTO programs (
        id, slug, index_code, name, subtitle, description, image_url, duration, difficulty,
        trainer_id, schedule_summary, cadence, ratio, protocol_json, availability, is_published, aspect_class, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'aspect-[16/9]', ?)`
    ).run(
      id,
      id,
      String(count + 1).padStart(2, "0"),
      String(name).trim(),
      String(subtitle || "Structured training block"),
      String(description).trim(),
      imageUrl || "/images/program-strength.jpg",
      String(duration || "60 Min"),
      String(difficulty || "All Levels"),
      trainerId || null,
      String(scheduleSummary || "Mon / Wed / Fri \xB7 06:00 PM"),
      String(cadence || "3 Days / Week"),
      String(ratio || "Max 8 Athletes"),
      JSON.stringify(Array.isArray(protocol) ? protocol : []),
      String(availability || "Open"),
      isPublished === false ? 0 : 1,
      (/* @__PURE__ */ new Date()).toISOString()
    );
    logAudit(req.admin, "CREATE", "program", id, `Created program ${name}`);
    res.status(201).json({ id });
  }
);
adminRouter.put(
  "/programs/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM programs WHERE id = ?").get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Program not found" });
      return;
    }
    const {
      name,
      subtitle,
      description,
      imageUrl,
      duration,
      difficulty,
      trainerId,
      scheduleSummary,
      cadence,
      ratio,
      protocol,
      availability,
      isPublished
    } = req.body || {};
    db.prepare(
      `UPDATE programs
       SET name = ?, subtitle = ?, description = ?, image_url = ?, duration = ?, difficulty = ?,
           trainer_id = ?, schedule_summary = ?, cadence = ?, ratio = ?, protocol_json = ?,
           availability = ?, is_published = ?
       WHERE id = ?`
    ).run(
      name ?? existing.name,
      subtitle ?? existing.subtitle,
      description ?? existing.description,
      imageUrl ?? existing.image_url,
      duration ?? existing.duration,
      difficulty ?? existing.difficulty,
      trainerId !== void 0 ? trainerId || null : existing.trainer_id,
      scheduleSummary ?? existing.schedule_summary,
      cadence ?? existing.cadence,
      ratio ?? existing.ratio,
      protocol ? JSON.stringify(protocol) : existing.protocol_json,
      availability ?? existing.availability,
      isPublished !== void 0 ? isPublished ? 1 : 0 : existing.is_published,
      req.params.id
    );
    logAudit(req.admin, "UPDATE", "program", req.params.id, `Updated program ${name ?? existing.name}`);
    res.json({ ok: true });
  }
);
adminRouter.delete(
  "/programs/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM programs WHERE id = ?").get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Program not found" });
      return;
    }
    db.prepare("DELETE FROM programs WHERE id = ?").run(req.params.id);
    logAudit(req.admin, "DELETE", "program", req.params.id, `Deleted program ${existing.name}`);
    res.json({ ok: true });
  }
);
adminRouter.get("/attendance", (req, res) => {
  const period = String(req.query.period || "daily");
  const date = String(req.query.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  const q = String(req.query.q || "").trim().toLowerCase();
  let start = date;
  if (period === "weekly") {
    const d = new Date(date);
    d.setDate(d.getDate() - 7);
    start = d.toISOString().slice(0, 10);
  } else if (period === "monthly") {
    const d = new Date(date);
    d.setDate(d.getDate() - 30);
    start = d.toISOString().slice(0, 10);
  }
  let sql = `
    SELECT a.*, m.member_code, m.full_name, m.status as current_member_status, m.membership_expiry
    FROM attendance a
    JOIN members m ON m.id = a.member_id
    WHERE a.date >= ? AND a.date <= ?
  `;
  const params = [start, date];
  if (q) {
    sql += " AND (LOWER(m.member_code) LIKE ? OR LOWER(m.full_name) LIKE ?)";
    const pattern = `%${q}%`;
    params.push(pattern, pattern);
  }
  sql += " ORDER BY a.date DESC, a.id DESC";
  const records = db.prepare(sql).all(...params);
  res.json({ records, start, end: date });
});
adminRouter.post("/attendance/check-in", (req, res) => {
  const { memberCode, qrPayload, timingWindow, override, note } = req.body || {};
  const rawCode = String(qrPayload || memberCode || "").replace(/^KADRE:/i, "").trim().toUpperCase();
  if (!rawCode) {
    res.status(400).json({ error: "Member ID or QR code is required." });
    return;
  }
  const member = db.prepare("SELECT * FROM members WHERE UPPER(member_code) = ?").get(rawCode);
  if (!member) {
    res.status(404).json({ error: `No member found matching ${rawCode}.` });
    return;
  }
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const activeSession = db.prepare(
    "SELECT id FROM attendance WHERE member_id = ? AND date = ? AND check_out_time IS NULL"
  ).get(Number(member.id), today);
  if (activeSession) {
    res.status(409).json({
      error: `${member.full_name} (${member.member_code}) is already checked in for the active session. Check them out first.`
    });
    return;
  }
  const isExpired = String(member.membership_expiry) < today || member.status !== "Active";
  if (isExpired) {
    if (!override) {
      res.status(403).json({
        error: `Check-in blocked: ${member.full_name}'s membership status is ${member.status} (expires ${member.membership_expiry}).`,
        requiresOverride: true,
        canOverride: req.admin.role !== "staff",
        memberStatus: member.status
      });
      return;
    }
    if (req.admin.role === "staff") {
      res.status(403).json({
        error: "Staff cannot override expired or ineligible memberships. Ask a Gym Manager or Super Admin."
      });
      return;
    }
  }
  const timeStr = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
  const win = String(timingWindow || member.timing_window || "5:00 AM \u2013 11:00 AM (Mixed)");
  const result = db.prepare(
    `INSERT INTO attendance (member_id, date, check_in_time, timing_window, status_snapshot, overridden_by, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    Number(member.id),
    today,
    timeStr,
    win,
    String(member.status),
    override ? req.admin.email : null,
    String(note || (qrPayload ? "QR Check-In" : "Desk Check-In"))
  );
  logAudit(
    req.admin,
    override ? "ATTENDANCE_OVERRIDE" : "CHECK_IN",
    "attendance",
    String(member.member_code),
    `${override ? "Override check-in" : "Checked in"} ${member.full_name} (${win})`
  );
  res.status(201).json({
    id: Number(result.lastInsertRowid),
    memberCode: member.member_code,
    memberName: member.full_name,
    checkInTime: timeStr,
    date: today
  });
});
adminRouter.post("/attendance/:id/check-out", (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT a.*, m.member_code, m.full_name FROM attendance a JOIN members m ON m.id = a.member_id WHERE a.id = ?").get(id);
  if (!existing) {
    res.status(404).json({ error: "Attendance record not found" });
    return;
  }
  if (existing.check_out_time) {
    res.status(409).json({ error: "Member is already checked out for this entry." });
    return;
  }
  const timeStr = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
  db.prepare("UPDATE attendance SET check_out_time = ? WHERE id = ?").run(timeStr, id);
  logAudit(
    req.admin,
    "CHECK_OUT",
    "attendance",
    String(existing.member_code),
    `Checked out ${existing.full_name} at ${timeStr}`
  );
  res.json({ ok: true, checkOutTime: timeStr });
});
adminRouter.get("/attendance/export", (req, res) => {
  const period = String(req.query.period || "monthly");
  const date = String(req.query.date || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10));
  let start = date;
  if (period === "weekly") {
    const d = new Date(date);
    d.setDate(d.getDate() - 7);
    start = d.toISOString().slice(0, 10);
  } else if (period === "monthly") {
    const d = new Date(date);
    d.setDate(d.getDate() - 30);
    start = d.toISOString().slice(0, 10);
  }
  const rows = db.prepare(
    `SELECT m.member_code, m.full_name, a.date, a.check_in_time, COALESCE(a.check_out_time, 'Active') as check_out_time,
              a.timing_window, a.status_snapshot, COALESCE(a.overridden_by, '') as overridden_by
       FROM attendance a
       JOIN members m ON m.id = a.member_id
       WHERE a.date >= ? AND a.date <= ?
       ORDER BY a.date DESC, a.id DESC`
  ).all(start, date);
  const header = "Member ID,Member Name,Date,Check-in Time,Check-out Time,Timing Window,Membership Status,Override By";
  const csvLines = rows.map(
    (r) => [
      r.member_code,
      `"${String(r.full_name).replace(/"/g, '""')}"`,
      r.date,
      r.check_in_time,
      r.check_out_time,
      `"${String(r.timing_window).replace(/"/g, '""')}"`,
      r.status_snapshot,
      r.overridden_by
    ].join(",")
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="kadre-attendance-${start}-to-${date}.csv"`
  );
  res.send([header, ...csvLines].join("\n"));
});
adminRouter.get("/trainers", (_req, res) => {
  const trainers = db.prepare("SELECT * FROM trainers ORDER BY created_at ASC").all().map((t) => ({
    ...t,
    focusAreas: JSON.parse(String(t.focus_areas_json || "[]"))
  }));
  res.json({ trainers });
});
adminRouter.post(
  "/trainers",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const {
      name,
      role,
      specialization,
      experience,
      credentials,
      bio,
      focusAreas,
      availability,
      photoUrl,
      status
    } = req.body || {};
    if (!name || !role || !specialization) {
      res.status(400).json({ error: "Trainer name, role, and specialization are required." });
      return;
    }
    const id = `${String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
    db.prepare(
      `INSERT INTO trainers (
        id, slug, name, role, specialization, experience, credentials, bio,
        focus_areas_json, availability, photo_url, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      id,
      String(name).trim(),
      String(role).trim(),
      String(specialization).trim(),
      String(experience || "5 Years Coaching"),
      String(credentials || "Certified Performance Coach"),
      String(bio || ""),
      JSON.stringify(Array.isArray(focusAreas) ? focusAreas : []),
      String(availability || "5:00 AM \u2013 11:00 AM \xB7 4:00 PM \u2013 11:00 PM (Mixed)"),
      photoUrl || "/images/trainer-1.jpg",
      status || "active",
      (/* @__PURE__ */ new Date()).toISOString()
    );
    logAudit(req.admin, "CREATE", "trainer", id, `Added trainer ${name}`);
    res.status(201).json({ id });
  }
);
adminRouter.put(
  "/trainers/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM trainers WHERE id = ?").get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Trainer not found" });
      return;
    }
    const {
      name,
      role,
      specialization,
      experience,
      credentials,
      bio,
      focusAreas,
      availability,
      photoUrl,
      status
    } = req.body || {};
    db.prepare(
      `UPDATE trainers
       SET name = ?, role = ?, specialization = ?, experience = ?, credentials = ?, bio = ?,
           focus_areas_json = ?, availability = ?, photo_url = ?, status = ?
       WHERE id = ?`
    ).run(
      name ?? existing.name,
      role ?? existing.role,
      specialization ?? existing.specialization,
      experience ?? existing.experience,
      credentials ?? existing.credentials,
      bio ?? existing.bio,
      focusAreas ? JSON.stringify(focusAreas) : existing.focus_areas_json,
      availability ?? existing.availability,
      photoUrl ?? existing.photo_url,
      status ?? existing.status,
      req.params.id
    );
    logAudit(req.admin, "UPDATE", "trainer", req.params.id, `Updated trainer ${name ?? existing.name}`);
    res.json({ ok: true });
  }
);
adminRouter.delete(
  "/trainers/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM trainers WHERE id = ?").get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Trainer not found" });
      return;
    }
    db.prepare("DELETE FROM trainers WHERE id = ?").run(req.params.id);
    logAudit(req.admin, "DELETE", "trainer", req.params.id, `Removed trainer ${existing.name}`);
    res.json({ ok: true });
  }
);
adminRouter.get("/inquiries", requireRole("super_admin", "gym_manager"), (_req, res) => {
  const inquiries = db.prepare("SELECT * FROM inquiries ORDER BY id DESC").all();
  res.json({ inquiries });
});
adminRouter.patch(
  "/inquiries/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const { status } = req.body || {};
    db.prepare("UPDATE inquiries SET status = ? WHERE id = ?").run(
      status || "Contacted",
      Number(req.params.id)
    );
    logAudit(req.admin, "UPDATE", "inquiry", req.params.id, `Updated inquiry status to ${status}`);
    res.json({ ok: true });
  }
);
adminRouter.get("/staff", requireRole("super_admin"), (_req, res) => {
  const staff = db.prepare("SELECT id, email, name, role, status, created_at FROM admins ORDER BY id ASC").all();
  res.json({ staff });
});
adminRouter.post("/staff", requireRole("super_admin"), (req, res) => {
  const { name, email, role, password } = req.body || {};
  if (!name || !email || !role || !password || String(password).length < 8) {
    res.status(400).json({ error: "Name, email, role, and password (min 8 chars) are required." });
    return;
  }
  const { salt, hash } = hashPassword(String(password));
  try {
    const result = db.prepare(
      "INSERT INTO admins (email, name, role, password_hash, password_salt, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)"
    ).run(
      String(email).trim().toLowerCase(),
      String(name).trim(),
      role,
      hash,
      salt,
      (/* @__PURE__ */ new Date()).toISOString()
    );
    logAudit(req.admin, "CREATE", "admin", String(result.lastInsertRowid), `Created ${role} user ${email}`);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: "An administrator with that email already exists." });
  }
});
adminRouter.patch("/staff/:id", requireRole("super_admin"), (req, res) => {
  const id = Number(req.params.id);
  const { role, status } = req.body || {};
  if (id === req.admin.id && status === "inactive") {
    res.status(400).json({ error: "You cannot deactivate your own active session." });
    return;
  }
  db.prepare("UPDATE admins SET role = COALESCE(?, role), status = COALESCE(?, status) WHERE id = ?").run(
    role || null,
    status || null,
    id
  );
  logAudit(req.admin, "UPDATE", "admin", String(id), `Updated admin account #${id}`);
  res.json({ ok: true });
});
adminRouter.post(
  "/upload",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const { filename, dataUrl } = req.body || {};
    if (!dataUrl || typeof dataUrl !== "string") {
      res.status(400).json({ error: "Image dataUrl is required." });
      return;
    }
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
      res.status(400).json({ error: "Only PNG, JPG, and WEBP images are supported." });
      return;
    }
    const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: "Image exceeds 5MB upload limit." });
      return;
    }
    if (process.env.VERCEL) {
      res.json({ url: dataUrl });
      return;
    }
    const safeBase = String(filename || "upload").replace(/[^a-z0-9-_]/gi, "-").toLowerCase().slice(0, 32);
    const outName = `${Date.now()}-${crypto3.randomBytes(3).toString("hex")}-${safeBase}.${ext}`;
    fs3.writeFileSync(path3.join(UPLOADS_DIR, outName), buffer);
    res.json({ url: `/uploads/${outName}` });
  }
);

// server/routes/public.ts
import { Router as Router2 } from "express";

// server/constants.ts
var GYM_TIMINGS = [
  {
    window: "5:00 AM \u2013 11:00 AM",
    access: "MIXED",
    note: "Morning strength, general training & cardio floor access"
  },
  {
    window: "11:00 AM \u2013 2:00 PM",
    access: "LADIES ONLY",
    note: "Dedicated women's-only floor & coached sessions"
  },
  {
    window: "4:00 PM \u2013 11:00 PM",
    access: "MIXED",
    note: "Evening barbell blocks, conditioning & personal training"
  }
];
var FACILITIES = [
  {
    code: "01",
    name: "Personal Training",
    detail: "1:1 coaching tailored to biomechanics, strength targets, and form mastery."
  },
  {
    code: "02",
    name: "General Training",
    detail: "Structured daily floor guidance across free weights, racks, and machines."
  },
  {
    code: "03",
    name: "Cardio Training",
    detail: "Aerobic base, threshold intervals, sled drives, and conditioning ergometers."
  },
  {
    code: "04",
    name: "Weight Gaining",
    detail: "Progressive hypertrophy cycles paired with caloric-surplus intake targets."
  },
  {
    code: "05",
    name: "Weight Loss",
    detail: "Sustainable fat-loss blocks balancing metabolic output and lean mass retention."
  },
  {
    code: "06",
    name: "Diet & Nutrition",
    detail: "Practical macronutrient and meal architecture built around your training goal."
  },
  {
    code: "07",
    name: "Doctor Consultation",
    detail: "On-call clinical guidance for joint screening, recovery, and baseline markers."
  }
];

// server/routes/public.ts
var publicRouter = Router2();
publicRouter.get("/site-data", (_req, res) => {
  const plans = db.prepare(
    "SELECT * FROM membership_plans WHERE status = 'active' ORDER BY sort_order ASC, offer_price ASC"
  ).all().map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    duration: p.duration_label,
    durationDays: p.duration_days,
    regularPrice: `\u20B9${Number(p.regular_price).toLocaleString("en-IN")}`,
    offerPrice: `\u20B9${Number(p.offer_price).toLocaleString("en-IN")}`,
    regularAmount: Number(p.regular_price),
    offerAmount: Number(p.offer_price),
    savings: Number(p.regular_price) > Number(p.offer_price) ? `Save \u20B9${(Number(p.regular_price) - Number(p.offer_price)).toLocaleString("en-IN")}` : "Standard Rate",
    perMonth: `\u20B9${Math.round(
      Number(p.offer_price) / Math.max(1, Number(p.duration_days) / 30)
    ).toLocaleString("en-IN")} / mo`,
    highlighted: Boolean(p.is_highlighted),
    summary: p.description,
    allocation: Number(p.is_highlighted) === 1 ? `Most Chosen \xB7 ${p.access_restrictions}` : String(p.access_restrictions),
    ptSessions: Number(p.pt_sessions),
    features: JSON.parse(String(p.features_json || "[]"))
  }));
  const trainers = db.prepare("SELECT * FROM trainers WHERE status = 'active' ORDER BY created_at ASC").all().map((t) => ({
    id: t.id,
    name: t.name,
    role: t.role,
    specialization: t.specialization,
    experience: t.experience,
    credentials: t.credentials,
    bio: t.bio,
    focusAreas: JSON.parse(String(t.focus_areas_json || "[]")),
    availability: t.availability,
    image: t.photo_url
  }));
  const programs = db.prepare(
    `SELECT p.*, t.name as trainer_name
       FROM programs p
       LEFT JOIN trainers t ON t.id = p.trainer_id
       WHERE p.is_published = 1
       ORDER BY p.index_code ASC, p.created_at ASC`
  ).all().map((pr) => ({
    id: pr.id,
    index: pr.index_code,
    title: pr.name,
    subtitle: pr.subtitle,
    summary: pr.description,
    image: pr.image_url,
    duration: pr.duration,
    difficulty: pr.difficulty,
    trainerName: pr.trainer_name || "Club Coaching Desk",
    schedule: pr.schedule_summary,
    cadence: pr.cadence,
    ratio: pr.ratio,
    availability: pr.availability,
    protocol: JSON.parse(String(pr.protocol_json || "[]")),
    aspectClass: pr.aspect_class || "aspect-[16/9]"
  }));
  const weeklySessions = db.prepare("SELECT * FROM weekly_sessions ORDER BY id ASC").all().map((s) => ({
    id: s.id,
    programId: s.program_id,
    day: s.day,
    time: s.time,
    access: s.access,
    discipline: s.discipline,
    title: s.title,
    coach: s.coach_name,
    bay: s.bay,
    capacity: Number(s.capacity),
    spotsRemaining: Number(s.spots_remaining)
  }));
  res.json({
    plans,
    programs,
    weeklySessions,
    trainers,
    facilities: FACILITIES,
    gymTimings: GYM_TIMINGS
  });
});
publicRouter.get("/member-portal/:code", (req, res) => {
  const code = req.params.code.toUpperCase();
  const member = db.prepare(
    `SELECT m.*, p.name as plan_name, p.regular_price, p.offer_price, p.access_restrictions,
              pr.name as program_name, pr.cadence as program_cadence, t.name as coach_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       LEFT JOIN programs pr ON pr.id = m.enrolled_program_id
       LEFT JOIN trainers t ON t.id = pr.trainer_id
       WHERE m.member_code = ?`
  ).get(code);
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  const attendanceRecords = db.prepare(
    "SELECT id, date, check_in_time, check_out_time, timing_window, status_snapshot FROM attendance WHERE member_id = ? ORDER BY date DESC, id DESC LIMIT 12"
  ).all(Number(member.id));
  const weeklyRows = db.prepare(
    `SELECT strftime('%W', date) as wk, COUNT(*) as cnt
       FROM attendance
       WHERE member_id = ? AND date >= date('now', '-28 days')
       GROUP BY wk
       ORDER BY wk ASC`
  ).all(Number(member.id));
  const weeklyBars = ["W1", "W2", "W3", "W4"].map((label, idx) => ({
    week: label,
    attended: weeklyRows[idx]?.cnt ?? (idx === 3 ? attendanceRecords.length : 5),
    target: 6
  }));
  const expiry = new Date(String(member.membership_expiry));
  const daysRemaining = Math.max(
    0,
    Math.ceil((expiry.getTime() - Date.now()) / (1e3 * 60 * 60 * 24))
  );
  const regularPrice = Number(member.regular_price || 0);
  const offerPaid = Number(member.offer_price || 0);
  res.json({
    member: {
      id: member.member_code,
      name: member.full_name,
      tier: `${member.plan_name || "Standard"} (\u20B9${offerPaid.toLocaleString("en-IN")})`,
      coach: member.coach_name || "Marcus Vance"
    },
    attendance: {
      rate: `${Math.min(100, Math.round(attendanceRecords.length / 12 * 100))}%`,
      sessionsThisMonth: attendanceRecords.length,
      scheduledThisMonth: 24,
      currentStreak: `${Math.min(attendanceRecords.length, 11)} Days`,
      preferredWindow: String(member.timing_window),
      weeklyBars,
      records: attendanceRecords.map((r) => ({
        date: String(r.date),
        checkIn: String(r.check_in_time),
        checkOut: r.check_out_time ? String(r.check_out_time) : "Active",
        window: String(r.timing_window),
        status: "Present"
      }))
    },
    enrolledProgram: {
      name: String(member.program_name || "Weight Gaining & Structural Strength"),
      trackCode: "ACTIVE TRACK",
      cadence: String(member.program_cadence || "5 Days / Week"),
      coach: String(member.coach_name || "Marcus Vance"),
      goal: "Progressive Strength, Conditioning & Nutrition",
      supportIncluded: ["Personal Training", "Diet & Nutrition", "Doctor Consultation"],
      weeklySplit: [
        { day: "Mon", focus: "Lower Body Strength", time: "06:00 AM", coach: "Marcus Vance" },
        { day: "Tue", focus: "Upper Hypertrophy", time: "06:00 AM", coach: "Marcus Vance" },
        { day: "Wed", focus: "Cardio Training & Core", time: "06:30 AM", coach: "Elena Rostova" },
        { day: "Thu", focus: "Posterior Chain & Hinge", time: "06:00 AM", coach: "Marcus Vance" },
        { day: "Fri", focus: "Full-Body Conditioning", time: "06:30 AM", coach: "Elena Rostova" }
      ]
    },
    membershipAvailed: {
      planName: `${member.plan_name || "Annual"} Plan`,
      planCode: String(member.plan_id || "").toUpperCase(),
      status: String(member.status),
      offerPaid: `\u20B9${offerPaid.toLocaleString("en-IN")}`,
      regularPrice: `\u20B9${regularPrice.toLocaleString("en-IN")}`,
      savings: `\u20B9${Math.max(0, regularPrice - offerPaid).toLocaleString("en-IN")} Saved`,
      startDate: String(member.membership_start),
      validUntil: String(member.membership_expiry),
      daysRemaining,
      timingAccess: String(member.timing_window),
      facilitiesAvailed: FACILITIES.slice(0, 5).map((f) => f.name),
      receiptId: `KDR-REC-${member.id}`
    }
  });
});
publicRouter.post("/member-portal/:code/checkin", (req, res) => {
  const code = req.params.code.toUpperCase();
  const member = db.prepare("SELECT * FROM members WHERE member_code = ?").get(code);
  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  if (member.status !== "Active") {
    res.status(403).json({
      error: `Membership is ${member.status}. Contact the front desk for check-in assistance.`
    });
    return;
  }
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const existingOpen = db.prepare(
    "SELECT id FROM attendance WHERE member_id = ? AND date = ? AND check_out_time IS NULL"
  ).get(Number(member.id), today);
  if (existingOpen) {
    res.status(409).json({ error: "Already checked in for today's active session." });
    return;
  }
  const timeStr = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
  db.prepare(
    "INSERT INTO attendance (member_id, date, check_in_time, timing_window, status_snapshot, note) VALUES (?, ?, ?, ?, ?, 'Member Portal self check-in')"
  ).run(Number(member.id), today, timeStr, String(member.timing_window), String(member.status));
  res.json({ ok: true, checkInTime: timeStr, date: today });
});
publicRouter.post("/inquiries", (req, res) => {
  const { type, name, email, phone, targetSelection, timingWindow, notes } = req.body || {};
  if (!name || !email || !targetSelection) {
    res.status(400).json({ error: "Name, email, and selection are required." });
    return;
  }
  const cleanType = type === "consult" ? "consult" : "membership";
  const result = db.prepare(
    "INSERT INTO inquiries (type, name, email, phone, target_selection, timing_window, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'New', ?)"
  ).run(
    cleanType,
    String(name).trim(),
    String(email).trim(),
    String(phone || "").trim(),
    String(targetSelection).trim(),
    String(timingWindow || "").trim(),
    String(notes || "").trim(),
    (/* @__PURE__ */ new Date()).toISOString()
  );
  res.status(201).json({ id: Number(result.lastInsertRowid), status: "New" });
});
publicRouter.post("/sessions/:id/reserve", (req, res) => {
  const { action } = req.body || {};
  const session = db.prepare("SELECT * FROM weekly_sessions WHERE id = ?").get(req.params.id);
  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const currentSpots = Number(session.spots_remaining);
  const capacity = Number(session.capacity);
  let nextSpots = currentSpots;
  if (action === "release") {
    nextSpots = Math.min(capacity, currentSpots + 1);
  } else {
    if (currentSpots <= 0) {
      res.status(409).json({ error: "No spots remaining in this session" });
      return;
    }
    nextSpots = currentSpots - 1;
  }
  db.prepare("UPDATE weekly_sessions SET spots_remaining = ? WHERE id = ?").run(
    nextSpots,
    req.params.id
  );
  res.json({ id: req.params.id, spotsRemaining: nextSpots });
});

// server/app.ts
var app = express();
app.use(express.json({ limit: "8mb" }));
app.use(async (_req, res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Database initialization failed"
    });
  }
});
function cookieAttrs(req, maxAgeSeconds) {
  const isHttps = req.headers["x-forwarded-proto"] === "https" || Boolean(process.env.VERCEL);
  return `HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${isHttps ? "; Secure" : ""}`;
}
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const admin = db.prepare("SELECT * FROM admins WHERE LOWER(email) = LOWER(?)").get(String(email).trim());
  if (!admin || admin.status !== "active") {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  const valid = verifyPassword(
    String(password),
    admin.password_salt,
    admin.password_hash
  );
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  const token = signSessionToken({
    adminId: admin.id,
    exp: Date.now() + 24 * 60 * 60 * 1e3
  });
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieAttrs(req, 86400)}`
  );
  logAudit(
    { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    "LOGIN",
    "session",
    admin.id,
    `Signed in as ${admin.role}`
  );
  res.json({
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role
    }
  });
});
app.post("/api/auth/logout", (req, res) => {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; ${cookieAttrs(req, 0)}`);
  res.json({ ok: true });
});
app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ admin: req.admin });
});
app.post("/api/auth/forgot-password", (req, res) => {
  const { email } = req.body || {};
  if (!email) {
    res.status(400).json({ error: "Email is required." });
    return;
  }
  const admin = db.prepare(
    "SELECT id, email FROM admins WHERE LOWER(email) = LOWER(?) AND status = 'active'"
  ).get(String(email).trim());
  if (admin) {
    const token = crypto4.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1e3).toISOString();
    db.prepare(
      "INSERT INTO password_resets (admin_id, token, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)"
    ).run(admin.id, token, expiresAt, (/* @__PURE__ */ new Date()).toISOString());
    console.log(
      `[KADRE AUTH] Password reset token generated for ${admin.email}: ${token}`
    );
  }
  res.json({
    ok: true,
    message: "If that administrator email exists, a password reset instruction has been issued to the server log."
  });
});
app.post("/api/auth/reset-password", (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({
      error: "Valid reset token and new password (minimum 8 characters) are required."
    });
    return;
  }
  const resetRow = db.prepare("SELECT * FROM password_resets WHERE token = ? AND used = 0").get(String(token).trim());
  if (!resetRow || new Date(resetRow.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: "Invalid or expired reset token." });
    return;
  }
  const { salt, hash } = hashPassword(String(newPassword));
  db.prepare(
    "UPDATE admins SET password_hash = ?, password_salt = ? WHERE id = ?"
  ).run(hash, salt, resetRow.admin_id);
  db.prepare("UPDATE password_resets SET used = 1 WHERE id = ?").run(
    resetRow.id
  );
  res.json({
    ok: true,
    message: "Password updated successfully. You may now sign in."
  });
});
app.use("/api/public", publicRouter);
app.use("/api/admin", adminRouter);

// server/vercel-entry.ts
async function handler(req, res) {
  try {
    await ensureDbReady();
    return app(req, res);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Server initialization error"
      })
    );
  }
}
export {
  handler as default
};
