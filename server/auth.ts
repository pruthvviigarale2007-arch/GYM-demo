import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextFunction, Request, Response } from "express";
import { db } from "./db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECRET_FILE = path.join(__dirname, ".session_secret");

function getSessionSecret(): string {
  if (process.env.KADRE_SESSION_SECRET) {
    return process.env.KADRE_SESSION_SECRET;
  }
  if (process.env.VERCEL) {
    return crypto
      .createHash("sha256")
      .update(process.env.VERCEL_PROJECT_ID || process.env.VERCEL_GIT_REPO_SLUG || "kadre-vercel-session")
      .digest("hex");
  }
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, "utf-8").trim();
  }
  const secret = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  return secret;
}

const SESSION_SECRET = getSessionSecret();
export const COOKIE_NAME = "kadre_admin_session";

export type AdminRole = "super_admin" | "gym_manager" | "staff";

export interface AuthenticatedAdmin {
  id: number;
  email: string;
  name: string;
  role: AdminRole;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

export function signSessionToken(payload: { adminId: number; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): { adminId: number; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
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

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  if (!raw) return {};
  const result: Record<string, string> = {};
  for (const pair of raw.split(";")) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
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
  const admin = db
    .prepare("SELECT id, email, name, role, status FROM admins WHERE id = ?")
    .get(verified.adminId) as (AuthenticatedAdmin & { status: string }) | undefined;

  if (!admin || admin.status !== "active") {
    res.status(401).json({ error: "Admin account inactive" });
    return;
  }

  req.admin = {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  };
  next();
}

export function requireRole(...roles: AdminRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.admin) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!roles.includes(req.admin.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${roles.join(" or ")}.`,
      });
      return;
    }
    next();
  };
}

export function logAudit(
  actor: AuthenticatedAdmin,
  action: string,
  entityType: string,
  entityId: string | number,
  summary: string
) {
  db.prepare(
    "INSERT INTO audit_logs (actor_email, actor_role, action, entity_type, entity_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    actor.email,
    actor.role,
    action,
    entityType,
    String(entityId),
    summary,
    new Date().toISOString()
  );
}
