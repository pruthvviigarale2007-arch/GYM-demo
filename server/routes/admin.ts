import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import QRCode from "qrcode";
import { logAudit, requireAuth, requireRole } from "../auth";
import { db, hashPassword } from "../db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "uploads")
  : path.join(__dirname, "..", "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const adminRouter = Router();

adminRouter.use(requireAuth);

function getDateFilterStart(range: string): string {
  const d = new Date();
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
  // default 30d
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}

// ==========================================
// 2. ADMIN DASHBOARD ANALYTICS
// ==========================================
adminRouter.get("/dashboard", (req, res) => {
  const range = String(req.query.range || "30d");
  const startDate = getDateFilterStart(range);
  const today = new Date().toISOString().slice(0, 10);
  const in14Days = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  const totalMembers = (
    db.prepare("SELECT COUNT(*) as c FROM members").get() as { c: number }
  ).c;
  const activeMembers = (
    db.prepare("SELECT COUNT(*) as c FROM members WHERE status = 'Active'").get() as { c: number }
  ).c;
  const expiredMemberships = (
    db
      .prepare("SELECT COUNT(*) as c FROM members WHERE status = 'Expired' OR membership_expiry < ?")
      .get(today) as { c: number }
  ).c;
  const newRegistrations = (
    db
      .prepare("SELECT COUNT(*) as c FROM members WHERE registration_date >= ?")
      .get(startDate) as { c: number }
  ).c;
  const todayAttendance = (
    db.prepare("SELECT COUNT(*) as c FROM attendance WHERE date = ?").get(today) as { c: number }
  ).c;
  const totalTrainers = (
    db.prepare("SELECT COUNT(*) as c FROM trainers WHERE status = 'active'").get() as { c: number }
  ).c;
  const monthlyRevenue = (
    db
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'Paid' AND paid_at >= ?"
      )
      .get(startDate) as { total: number }
  ).total;
  const pendingPayments = (
    db
      .prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE status = 'Pending'")
      .get() as { total: number }
  ).total;

  // Membership Growth by Month (from registration_date)
  const growthRaw = db
    .prepare(
      `SELECT strftime('%Y-%m', registration_date) as month, COUNT(*) as count
       FROM members
       GROUP BY month
       ORDER BY month ASC
       LIMIT 6`
    )
    .all() as Array<{ month: string; count: number }>;

  // Monthly Revenue Series (from paid payments)
  const revenueRaw = db
    .prepare(
      `SELECT strftime('%Y-%m', paid_at) as month, SUM(amount) as revenue
       FROM payments
       WHERE status = 'Paid'
       GROUP BY month
       ORDER BY month ASC
       LIMIT 6`
    )
    .all() as Array<{ month: string; revenue: number }>;

  // Attendance Analytics (last 7 days)
  const attendanceAnalytics = db
    .prepare(
      `SELECT date, COUNT(*) as checkIns
       FROM attendance
       GROUP BY date
       ORDER BY date DESC
       LIMIT 7`
    )
    .all()
    .reverse() as Array<{ date: string; checkIns: number }>;

  const recentRegistrations = db
    .prepare(
      `SELECT m.id, m.member_code, m.full_name, m.email, m.registration_date, m.status, p.name as plan_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       ORDER BY m.registration_date DESC, m.id DESC
       LIMIT 5`
    )
    .all();

  const upcomingExpirations = db
    .prepare(
      `SELECT m.id, m.member_code, m.full_name, m.membership_expiry, m.status, p.name as plan_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       WHERE m.membership_expiry BETWEEN ? AND ?
       ORDER BY m.membership_expiry ASC
       LIMIT 6`
    )
    .all(today, in14Days);

  const recentActivities = db
    .prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 8")
    .all();

  const openInquiriesCount = (
    db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'").get() as { c: number }
  ).c;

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
      openInquiriesCount,
    },
    charts: {
      membershipGrowth: growthRaw,
      monthlyRevenue: revenueRaw,
      attendanceAnalytics,
    },
    recentRegistrations,
    upcomingExpirations,
    recentActivities,
  });
});

// ==========================================
// 3. MEMBER MANAGEMENT
// ==========================================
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
  const params: Array<string> = [];

  if (q) {
    sql +=
      " AND (LOWER(m.full_name) LIKE ? OR LOWER(m.member_code) LIKE ? OR LOWER(m.email) LIKE ? OR LOWER(m.phone) LIKE ?)";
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
  const member = db
    .prepare(
      `SELECT m.*, p.name as plan_name, p.offer_price as plan_price, pr.name as program_name
       FROM members m
       LEFT JOIN membership_plans p ON p.id = m.plan_id
       LEFT JOIN programs pr ON pr.id = m.enrolled_program_id
       WHERE m.id = ?`
    )
    .get(Number(req.params.id)) as Record<string, unknown> | undefined;

  if (!member) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  const membershipHistory = db
    .prepare("SELECT * FROM membership_history WHERE member_id = ? ORDER BY id DESC")
    .all(Number(member.id));
  const payments = db
    .prepare("SELECT * FROM payments WHERE member_id = ? ORDER BY id DESC")
    .all(Number(member.id));
  const attendanceHistory = db
    .prepare("SELECT * FROM attendance WHERE member_id = ? ORDER BY date DESC, id DESC")
    .all(Number(member.id));

  const qrDataUrl = await QRCode.toDataURL(`KADRE:${member.member_code}`, {
    margin: 1,
    width: 180,
    color: { dark: "#0B0B0A", light: "#F2EFE9" },
  });

  res.json({
    member,
    membershipHistory,
    payments,
    attendanceHistory,
    qrDataUrl,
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
      status,
    } = req.body || {};

    if (!fullName || !email || !phone || !planId) {
      res.status(400).json({ error: "Full name, email, phone, and plan are required." });
      return;
    }

    const plan = db
      .prepare("SELECT * FROM membership_plans WHERE id = ?")
      .get(planId) as Record<string, unknown> | undefined;
    if (!plan) {
      res.status(400).json({ error: "Invalid membership plan selected." });
      return;
    }

    const existingEmail = db
      .prepare("SELECT id FROM members WHERE LOWER(email) = LOWER(?)")
      .get(String(email).trim());
    if (existingEmail) {
      res.status(409).json({ error: "A member with this email already exists." });
      return;
    }

    const maxRow = db
      .prepare("SELECT COALESCE(MAX(id), 193) as maxId FROM members")
      .get() as { maxId: number };
    const memberCode = `KDR-${String(184 + maxRow.maxId).padStart(4, "0")}`;

    const today = new Date().toISOString().slice(0, 10);
    const expiryDateObj = new Date();
    expiryDateObj.setDate(expiryDateObj.getDate() + Number(plan.duration_days));
    const expiry = expiryDateObj.toISOString().slice(0, 10);

    const memberStatus = status || (paymentStatus === "Pending" ? "Pending" : "Active");
    const result = db
      .prepare(
        `INSERT INTO members (
          member_code, full_name, photo_url, email, phone, age, gender, emergency_contact,
          registration_date, plan_id, membership_start, membership_expiry, status, timing_window, enrolled_program_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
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
        String(timingWindow || "5:00 AM – 11:00 AM (Mixed)"),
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
      new Date().toISOString()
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

    logAudit(req.admin!, "CREATE", "member", memberCode, `Added member ${fullName} (${plan.name})`);
    res.status(201).json({ id: memberId, memberCode });
  }
);

adminRouter.put(
  "/members/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare("SELECT * FROM members WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;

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
      enrolledProgramId,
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
      enrolledProgramId !== undefined ? enrolledProgramId : existing.enrolled_program_id,
      id
    );

    logAudit(
      req.admin!,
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
    const existing = db
      .prepare("SELECT * FROM members WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: "Member not found" });
      return;
    }

    if (mode === "delete") {
      if (req.admin!.role !== "super_admin") {
        res.status(403).json({ error: "Only Super Admin can permanently delete member records." });
        return;
      }
      db.prepare("DELETE FROM members WHERE id = ?").run(id);
      logAudit(
        req.admin!,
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
      req.admin!,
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

    const member = db
      .prepare("SELECT * FROM members WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    const plan = db
      .prepare("SELECT * FROM membership_plans WHERE id = ?")
      .get(planId) as Record<string, unknown> | undefined;

    if (!member || !plan) {
      res.status(404).json({ error: "Member or plan not found" });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const baseDate =
      action === "renewed" && String(member.membership_expiry) > today
        ? new Date(String(member.membership_expiry))
        : new Date();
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
      new Date().toISOString()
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
      req.admin!,
      String(action || "RENEW").toUpperCase(),
      "member",
      String(member.member_code),
      `${action || "renewed"} plan to ${plan.name} (₹${plan.offer_price}) for ${member.full_name}`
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
        new Date().toISOString().slice(0, 10),
        Number(paymentId),
        memberId
      );
      db.prepare("UPDATE members SET status = 'Active' WHERE id = ? AND status = 'Pending'").run(memberId);
      logAudit(req.admin!, "PAYMENT_SETTLED", "payment", String(paymentId), `Marked payment #${paymentId} Paid`);
      res.json({ ok: true });
      return;
    }

    const member = db
      .prepare("SELECT * FROM members WHERE id = ?")
      .get(memberId) as Record<string, unknown> | undefined;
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
      Number(amount || 1000),
      method || "UPI",
      new Date().toISOString().slice(0, 10),
      `KDR-INV-${Date.now().toString().slice(-6)}`
    );
    logAudit(req.admin!, "PAYMENT_RECORDED", "member", String(member.member_code), `Recorded ₹${amount} payment`);
    res.status(201).json({ ok: true });
  }
);

// ==========================================
// 4. MEMBERSHIP PLAN MANAGEMENT
// ==========================================
adminRouter.get("/plans", (_req, res) => {
  const plans = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM members m WHERE m.plan_id = p.id AND m.status = 'Active') as active_subscribers,
        (SELECT COUNT(*) FROM membership_history mh WHERE mh.plan_id = p.id) as historical_count
       FROM membership_plans p
       ORDER BY p.sort_order ASC, p.created_at ASC`
    )
    .all()
    .map((p: Record<string, unknown>) => ({
      ...p,
      features: JSON.parse(String(p.features_json || "[]")),
      isHighlighted: Boolean(p.is_highlighted),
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
      status,
    } = req.body || {};

    if (!name || !durationLabel || !durationDays || !offerPrice) {
      res.status(400).json({ error: "Name, duration, and offer price are required." });
      return;
    }

    const slug = `${String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
    const count = (
      db.prepare("SELECT COUNT(*) as c FROM membership_plans").get() as { c: number }
    ).c;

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
      new Date().toISOString()
    );

    logAudit(req.admin!, "CREATE", "plan", slug, `Created membership plan ${name} (₹${offerPrice})`);
    res.status(201).json({ id: slug });
  }
);

adminRouter.put(
  "/plans/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db
      .prepare("SELECT * FROM membership_plans WHERE id = ?")
      .get(req.params.id) as Record<string, unknown> | undefined;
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
      status,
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
      isHighlighted !== undefined ? (isHighlighted ? 1 : 0) : existing.is_highlighted,
      status ?? existing.status,
      req.params.id
    );

    logAudit(
      req.admin!,
      "UPDATE",
      "plan",
      req.params.id,
      `Updated plan ${name ?? existing.name} (₹${offerPrice ?? existing.offer_price})`
    );
    res.json({ ok: true });
  }
);

adminRouter.delete(
  "/plans/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const id = req.params.id;
    const existing = db
      .prepare("SELECT * FROM membership_plans WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "Plan not found" });
      return;
    }

    // Preserve historical subscription records & active member entitlements!
    const usedCount = (
      db
        .prepare(
          `SELECT (
            (SELECT COUNT(*) FROM members WHERE plan_id = ?) +
            (SELECT COUNT(*) FROM membership_history WHERE plan_id = ?) +
            (SELECT COUNT(*) FROM payments WHERE plan_id = ?)
          ) as c`
        )
        .get(id, id, id) as { c: number }
    ).c;

    if (usedCount > 0) {
      db.prepare("UPDATE membership_plans SET status = 'archived', is_highlighted = 0 WHERE id = ?").run(id);
      logAudit(
        req.admin!,
        "ARCHIVE",
        "plan",
        id,
        `Archived plan ${existing.name} (preserved ${usedCount} historical/member records)`
      );
      res.json({
        ok: true,
        archived: true,
        message: "Plan archived from public view while preserving historical transactions and active member entitlements.",
      });
      return;
    }

    db.prepare("DELETE FROM membership_plans WHERE id = ?").run(id);
    logAudit(req.admin!, "DELETE", "plan", id, `Deleted unused plan ${existing.name}`);
    res.json({ ok: true, archived: false });
  }
);

// ==========================================
// 5. PROGRAM MANAGEMENT
// ==========================================
adminRouter.get("/programs", (_req, res) => {
  const programs = db
    .prepare(
      `SELECT p.*, t.name as trainer_name
       FROM programs p
       LEFT JOIN trainers t ON t.id = p.trainer_id
       ORDER BY p.index_code ASC, p.created_at ASC`
    )
    .all()
    .map((p: Record<string, unknown>) => ({
      ...p,
      protocol: JSON.parse(String(p.protocol_json || "[]")),
      isPublished: Boolean(p.is_published),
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
      isPublished,
    } = req.body || {};

    if (!name || !description) {
      res.status(400).json({ error: "Program name and description are required." });
      return;
    }

    const id = `${String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;
    const count = (
      db.prepare("SELECT COUNT(*) as c FROM programs").get() as { c: number }
    ).c;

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
      String(scheduleSummary || "Mon / Wed / Fri · 06:00 PM"),
      String(cadence || "3 Days / Week"),
      String(ratio || "Max 8 Athletes"),
      JSON.stringify(Array.isArray(protocol) ? protocol : []),
      String(availability || "Open"),
      isPublished === false ? 0 : 1,
      new Date().toISOString()
    );

    logAudit(req.admin!, "CREATE", "program", id, `Created program ${name}`);
    res.status(201).json({ id });
  }
);

adminRouter.put(
  "/programs/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db
      .prepare("SELECT * FROM programs WHERE id = ?")
      .get(req.params.id) as Record<string, unknown> | undefined;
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
      isPublished,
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
      trainerId !== undefined ? trainerId || null : existing.trainer_id,
      scheduleSummary ?? existing.schedule_summary,
      cadence ?? existing.cadence,
      ratio ?? existing.ratio,
      protocol ? JSON.stringify(protocol) : existing.protocol_json,
      availability ?? existing.availability,
      isPublished !== undefined ? (isPublished ? 1 : 0) : existing.is_published,
      req.params.id
    );

    logAudit(req.admin!, "UPDATE", "program", req.params.id, `Updated program ${name ?? existing.name}`);
    res.json({ ok: true });
  }
);

adminRouter.delete(
  "/programs/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db
      .prepare("SELECT * FROM programs WHERE id = ?")
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "Program not found" });
      return;
    }
    db.prepare("DELETE FROM programs WHERE id = ?").run(req.params.id);
    logAudit(req.admin!, "DELETE", "program", req.params.id, `Deleted program ${existing.name}`);
    res.json({ ok: true });
  }
);

// ==========================================
// 6. ATTENDANCE MANAGEMENT & QR CHECK-IN
// ==========================================
adminRouter.get("/attendance", (req, res) => {
  const period = String(req.query.period || "daily");
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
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
  const params: Array<string> = [start, date];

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
  const rawCode = String(qrPayload || memberCode || "")
    .replace(/^KADRE:/i, "")
    .trim()
    .toUpperCase();

  if (!rawCode) {
    res.status(400).json({ error: "Member ID or QR code is required." });
    return;
  }

  const member = db
    .prepare("SELECT * FROM members WHERE UPPER(member_code) = ?")
    .get(rawCode) as Record<string, unknown> | undefined;

  if (!member) {
    res.status(404).json({ error: `No member found matching ${rawCode}.` });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const activeSession = db
    .prepare(
      "SELECT id FROM attendance WHERE member_id = ? AND date = ? AND check_out_time IS NULL"
    )
    .get(Number(member.id), today);

  if (activeSession) {
    res.status(409).json({
      error: `${member.full_name} (${member.member_code}) is already checked in for the active session. Check them out first.`,
    });
    return;
  }

  const isExpired = String(member.membership_expiry) < today || member.status !== "Active";
  if (isExpired) {
    if (!override) {
      res.status(403).json({
        error: `Check-in blocked: ${member.full_name}'s membership status is ${member.status} (expires ${member.membership_expiry}).`,
        requiresOverride: true,
        canOverride: req.admin!.role !== "staff",
        memberStatus: member.status,
      });
      return;
    }
    if (req.admin!.role === "staff") {
      res.status(403).json({
        error: "Staff cannot override expired or ineligible memberships. Ask a Gym Manager or Super Admin.",
      });
      return;
    }
  }

  const timeStr = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const win = String(timingWindow || member.timing_window || "5:00 AM – 11:00 AM (Mixed)");

  const result = db
    .prepare(
      `INSERT INTO attendance (member_id, date, check_in_time, timing_window, status_snapshot, overridden_by, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(member.id),
      today,
      timeStr,
      win,
      String(member.status),
      override ? req.admin!.email : null,
      String(note || (qrPayload ? "QR Check-In" : "Desk Check-In"))
    );

  logAudit(
    req.admin!,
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
    date: today,
  });
});

adminRouter.post("/attendance/:id/check-out", (req, res) => {
  const id = Number(req.params.id);
  const existing = db
    .prepare("SELECT a.*, m.member_code, m.full_name FROM attendance a JOIN members m ON m.id = a.member_id WHERE a.id = ?")
    .get(id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: "Attendance record not found" });
    return;
  }
  if (existing.check_out_time) {
    res.status(409).json({ error: "Member is already checked out for this entry." });
    return;
  }

  const timeStr = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
  db.prepare("UPDATE attendance SET check_out_time = ? WHERE id = ?").run(timeStr, id);
  logAudit(
    req.admin!,
    "CHECK_OUT",
    "attendance",
    String(existing.member_code),
    `Checked out ${existing.full_name} at ${timeStr}`
  );
  res.json({ ok: true, checkOutTime: timeStr });
});

adminRouter.get("/attendance/export", (req, res) => {
  const period = String(req.query.period || "monthly");
  const date = String(req.query.date || new Date().toISOString().slice(0, 10));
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

  const rows = db
    .prepare(
      `SELECT m.member_code, m.full_name, a.date, a.check_in_time, COALESCE(a.check_out_time, 'Active') as check_out_time,
              a.timing_window, a.status_snapshot, COALESCE(a.overridden_by, '') as overridden_by
       FROM attendance a
       JOIN members m ON m.id = a.member_id
       WHERE a.date >= ? AND a.date <= ?
       ORDER BY a.date DESC, a.id DESC`
    )
    .all(start, date) as Array<Record<string, unknown>>;

  const header = "Member ID,Member Name,Date,Check-in Time,Check-out Time,Timing Window,Membership Status,Override By";
  const csvLines = rows.map((r) =>
    [
      r.member_code,
      `"${String(r.full_name).replace(/"/g, '""')}"`,
      r.date,
      r.check_in_time,
      r.check_out_time,
      `"${String(r.timing_window).replace(/"/g, '""')}"`,
      r.status_snapshot,
      r.overridden_by,
    ].join(",")
  );

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="kadre-attendance-${start}-to-${date}.csv"`
  );
  res.send([header, ...csvLines].join("\n"));
});

// ==========================================
// 7. TRAINER MANAGEMENT
// ==========================================
adminRouter.get("/trainers", (_req, res) => {
  const trainers = db
    .prepare("SELECT * FROM trainers ORDER BY created_at ASC")
    .all()
    .map((t: Record<string, unknown>) => ({
      ...t,
      focusAreas: JSON.parse(String(t.focus_areas_json || "[]")),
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
      status,
    } = req.body || {};

    if (!name || !role || !specialization) {
      res.status(400).json({ error: "Trainer name, role, and specialization are required." });
      return;
    }

    const id = `${String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Date.now().toString().slice(-4)}`;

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
      String(availability || "5:00 AM – 11:00 AM · 4:00 PM – 11:00 PM (Mixed)"),
      photoUrl || "/images/trainer-1.jpg",
      status || "active",
      new Date().toISOString()
    );

    logAudit(req.admin!, "CREATE", "trainer", id, `Added trainer ${name}`);
    res.status(201).json({ id });
  }
);

adminRouter.put(
  "/trainers/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db
      .prepare("SELECT * FROM trainers WHERE id = ?")
      .get(req.params.id) as Record<string, unknown> | undefined;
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
      status,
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

    logAudit(req.admin!, "UPDATE", "trainer", req.params.id, `Updated trainer ${name ?? existing.name}`);
    res.json({ ok: true });
  }
);

adminRouter.delete(
  "/trainers/:id",
  requireRole("super_admin", "gym_manager"),
  (req, res) => {
    const existing = db
      .prepare("SELECT * FROM trainers WHERE id = ?")
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: "Trainer not found" });
      return;
    }
    db.prepare("DELETE FROM trainers WHERE id = ?").run(req.params.id);
    logAudit(req.admin!, "DELETE", "trainer", req.params.id, `Removed trainer ${existing.name}`);
    res.json({ ok: true });
  }
);

// ==========================================
// INQUIRIES & STAFF RBAC
// ==========================================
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
    logAudit(req.admin!, "UPDATE", "inquiry", req.params.id, `Updated inquiry status to ${status}`);
    res.json({ ok: true });
  }
);

adminRouter.get("/staff", requireRole("super_admin"), (_req, res) => {
  const staff = db
    .prepare("SELECT id, email, name, role, status, created_at FROM admins ORDER BY id ASC")
    .all();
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
    const result = db
      .prepare(
        "INSERT INTO admins (email, name, role, password_hash, password_salt, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)"
      )
      .run(
        String(email).trim().toLowerCase(),
        String(name).trim(),
        role,
        hash,
        salt,
        new Date().toISOString()
      );
    logAudit(req.admin!, "CREATE", "admin", String(result.lastInsertRowid), `Created ${role} user ${email}`);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  } catch {
    res.status(409).json({ error: "An administrator with that email already exists." });
  }
});

adminRouter.patch("/staff/:id", requireRole("super_admin"), (req, res) => {
  const id = Number(req.params.id);
  const { role, status } = req.body || {};
  if (id === req.admin!.id && status === "inactive") {
    res.status(400).json({ error: "You cannot deactivate your own active session." });
    return;
  }
  db.prepare("UPDATE admins SET role = COALESCE(?, role), status = COALESCE(?, status) WHERE id = ?").run(
    role || null,
    status || null,
    id
  );
  logAudit(req.admin!, "UPDATE", "admin", String(id), `Updated admin account #${id}`);
  res.json({ ok: true });
});

// ==========================================
// IMAGE UPLOAD (Base64 JSON -> server/uploads)
// ==========================================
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

    const safeBase = String(filename || "upload")
      .replace(/[^a-z0-9-_]/gi, "-")
      .toLowerCase()
      .slice(0, 32);
    const outName = `${Date.now()}-${crypto.randomBytes(3).toString("hex")}-${safeBase}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);

    res.json({ url: `/uploads/${outName}` });
  }
);
