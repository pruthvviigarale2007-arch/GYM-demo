import { Router } from "express";
import { db } from "../db";
import { FACILITIES, GYM_TIMINGS } from "../../src/data/clubData";

export const publicRouter = Router();

publicRouter.get("/site-data", (_req, res) => {
  const plans = db
    .prepare(
      "SELECT * FROM membership_plans WHERE status = 'active' ORDER BY sort_order ASC, offer_price ASC"
    )
    .all()
    .map((p: Record<string, unknown>) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      duration: p.duration_label,
      durationDays: p.duration_days,
      regularPrice: `₹${Number(p.regular_price).toLocaleString("en-IN")}`,
      offerPrice: `₹${Number(p.offer_price).toLocaleString("en-IN")}`,
      regularAmount: Number(p.regular_price),
      offerAmount: Number(p.offer_price),
      savings:
        Number(p.regular_price) > Number(p.offer_price)
          ? `Save ₹${(Number(p.regular_price) - Number(p.offer_price)).toLocaleString("en-IN")}`
          : "Standard Rate",
      perMonth: `₹${Math.round(
        Number(p.offer_price) / Math.max(1, Number(p.duration_days) / 30)
      ).toLocaleString("en-IN")} / mo`,
      highlighted: Boolean(p.is_highlighted),
      summary: p.description,
      allocation:
        Number(p.is_highlighted) === 1
          ? `Most Chosen · ${p.access_restrictions}`
          : String(p.access_restrictions),
      ptSessions: Number(p.pt_sessions),
      features: JSON.parse(String(p.features_json || "[]")),
    }));

  const trainers = db
    .prepare("SELECT * FROM trainers WHERE status = 'active' ORDER BY created_at ASC")
    .all()
    .map((t: Record<string, unknown>) => ({
      id: t.id,
      name: t.name,
      role: t.role,
      specialization: t.specialization,
      experience: t.experience,
      credentials: t.credentials,
      bio: t.bio,
      focusAreas: JSON.parse(String(t.focus_areas_json || "[]")),
      availability: t.availability,
      image: t.photo_url,
    }));

  const programs = db
    .prepare(
      `SELECT p.*, t.name as trainer_name
       FROM programs p
       LEFT JOIN trainers t ON t.id = p.trainer_id
       WHERE p.is_published = 1
       ORDER BY p.index_code ASC, p.created_at ASC`
    )
    .all()
    .map((pr: Record<string, unknown>) => ({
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
      aspectClass: pr.aspect_class || "aspect-[16/9]",
    }));

  const weeklySessions = db
    .prepare("SELECT * FROM weekly_sessions ORDER BY id ASC")
    .all()
    .map((s: Record<string, unknown>) => ({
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
      spotsRemaining: Number(s.spots_remaining),
    }));

  res.json({
    plans,
    programs,
    weeklySessions,
    trainers,
    facilities: FACILITIES,
    gymTimings: GYM_TIMINGS,
  });
});

publicRouter.get("/member-portal/:code", (req, res) => {
  const code = req.params.code.toUpperCase();
  const member = db
    .prepare(
      `SELECT m.*, p.name as plan_name, p.regular_price, p.offer_price, p.access_restrictions,
              pr.name as program_name, pr.cadence as program_cadence, t.name as coach_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       LEFT JOIN programs pr ON pr.id = m.enrolled_program_id
       LEFT JOIN trainers t ON t.id = pr.trainer_id
       WHERE m.member_code = ?`
    )
    .get(code) as Record<string, unknown> | undefined;

  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  const attendanceRecords = db
    .prepare(
      "SELECT id, date, check_in_time, check_out_time, timing_window, status_snapshot FROM attendance WHERE member_id = ? ORDER BY date DESC, id DESC LIMIT 12"
    )
    .all(Number(member.id)) as Array<Record<string, unknown>>;

  const weeklyRows = db
    .prepare(
      `SELECT strftime('%W', date) as wk, COUNT(*) as cnt
       FROM attendance
       WHERE member_id = ? AND date >= date('now', '-28 days')
       GROUP BY wk
       ORDER BY wk ASC`
    )
    .all(Number(member.id)) as Array<{ wk: string; cnt: number }>;

  const weeklyBars = ["W1", "W2", "W3", "W4"].map((label, idx) => ({
    week: label,
    attended: weeklyRows[idx]?.cnt ?? (idx === 3 ? attendanceRecords.length : 5),
    target: 6,
  }));

  const expiry = new Date(String(member.membership_expiry));
  const daysRemaining = Math.max(
    0,
    Math.ceil((expiry.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );

  const regularPrice = Number(member.regular_price || 0);
  const offerPaid = Number(member.offer_price || 0);

  res.json({
    member: {
      id: member.member_code,
      name: member.full_name,
      tier: `${member.plan_name || "Standard"} (₹${offerPaid.toLocaleString("en-IN")})`,
      coach: member.coach_name || "Marcus Vance",
    },
    attendance: {
      rate: `${Math.min(100, Math.round((attendanceRecords.length / 12) * 100))}%`,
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
        status: "Present",
      })),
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
        { day: "Fri", focus: "Full-Body Conditioning", time: "06:30 AM", coach: "Elena Rostova" },
      ],
    },
    membershipAvailed: {
      planName: `${member.plan_name || "Annual"} Plan`,
      planCode: String(member.plan_id || "").toUpperCase(),
      status: String(member.status),
      offerPaid: `₹${offerPaid.toLocaleString("en-IN")}`,
      regularPrice: `₹${regularPrice.toLocaleString("en-IN")}`,
      savings: `₹${Math.max(0, regularPrice - offerPaid).toLocaleString("en-IN")} Saved`,
      startDate: String(member.membership_start),
      validUntil: String(member.membership_expiry),
      daysRemaining,
      timingAccess: String(member.timing_window),
      facilitiesAvailed: FACILITIES.slice(0, 5).map((f) => f.name),
      receiptId: `KDR-REC-${member.id}`,
    },
  });
});

publicRouter.post("/member-portal/:code/checkin", (req, res) => {
  const code = req.params.code.toUpperCase();
  const member = db
    .prepare("SELECT * FROM members WHERE member_code = ?")
    .get(code) as Record<string, unknown> | undefined;

  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }
  if (member.status !== "Active") {
    res.status(403).json({
      error: `Membership is ${member.status}. Contact the front desk for check-in assistance.`,
    });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const existingOpen = db
    .prepare(
      "SELECT id FROM attendance WHERE member_id = ? AND date = ? AND check_out_time IS NULL"
    )
    .get(Number(member.id), today);

  if (existingOpen) {
    res.status(409).json({ error: "Already checked in for today's active session." });
    return;
  }

  const timeStr = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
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
  const result = db
    .prepare(
      "INSERT INTO inquiries (type, name, email, phone, target_selection, timing_window, notes, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'New', ?)"
    )
    .run(
      cleanType,
      String(name).trim(),
      String(email).trim(),
      String(phone || "").trim(),
      String(targetSelection).trim(),
      String(timingWindow || "").trim(),
      String(notes || "").trim(),
      new Date().toISOString()
    );

  res.status(201).json({ id: Number(result.lastInsertRowid), status: "New" });
});

publicRouter.post("/sessions/:id/reserve", (req, res) => {
  const { action } = req.body || {};
  const session = db
    .prepare("SELECT * FROM weekly_sessions WHERE id = ?")
    .get(req.params.id) as Record<string, unknown> | undefined;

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
