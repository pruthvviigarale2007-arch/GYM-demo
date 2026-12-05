import crypto from "node:crypto";
import express from "express";
import {
  COOKIE_NAME,
  logAudit,
  requireAuth,
  signSessionToken,
  type AdminRole,
} from "./auth";
import { db, ensureDbReady, hashPassword, verifyPassword } from "./db";
import { adminRouter } from "./routes/admin";
import { publicRouter } from "./routes/public";

export const app = express();
app.use(express.json({ limit: "8mb" }));
app.use(async (_req, res, next) => {
  try {
    await ensureDbReady();
    next();
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Database initialization failed",
    });
  }
});

function cookieAttrs(req: express.Request, maxAgeSeconds: number): string {
  const isHttps =
    req.headers["x-forwarded-proto"] === "https" || Boolean(process.env.VERCEL);
  return `HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSeconds}${
    isHttps ? "; Secure" : ""
  }`;
}

// Auth Endpoints
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }

  const admin = db
    .prepare("SELECT * FROM admins WHERE LOWER(email) = LOWER(?)")
    .get(String(email).trim()) as
    | {
        id: number;
        email: string;
        name: string;
        role: AdminRole;
        password_hash: string;
        password_salt: string;
        status: string;
      }
    | undefined;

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
    exp: Date.now() + 24 * 60 * 60 * 1000,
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
      role: admin.role,
    },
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

  const admin = db
    .prepare(
      "SELECT id, email FROM admins WHERE LOWER(email) = LOWER(?) AND status = 'active'"
    )
    .get(String(email).trim()) as { id: number; email: string } | undefined;

  if (admin) {
    const token = crypto.randomBytes(24).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare(
      "INSERT INTO password_resets (admin_id, token, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)"
    ).run(admin.id, token, expiresAt, new Date().toISOString());

    console.log(
      `[KADRE AUTH] Password reset token generated for ${admin.email}: ${token}`
    );
  }

  res.json({
    ok: true,
    message:
      "If that administrator email exists, a password reset instruction has been issued to the server log.",
  });
});

app.post("/api/auth/reset-password", (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({
      error:
        "Valid reset token and new password (minimum 8 characters) are required.",
    });
    return;
  }

  const resetRow = db
    .prepare("SELECT * FROM password_resets WHERE token = ? AND used = 0")
    .get(String(token).trim()) as
    | { id: number; admin_id: number; expires_at: string }
    | undefined;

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
    message: "Password updated successfully. You may now sign in.",
  });
});

// Public & Admin API Routers
app.use("/api/public", publicRouter);
app.use("/api/admin", adminRouter);
