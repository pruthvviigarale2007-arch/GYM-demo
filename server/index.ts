import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { app } from "./app";
import { ensureDbReady } from "./db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const UPLOADS_DIR = path.join(__dirname, "uploads");

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use("/uploads", express.static(UPLOADS_DIR));

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("/{*splat}", (_req, res) => {
    res.sendFile("index.html", { root: DIST_DIR });
  });
}

const PORT = Number(process.env.PORT || 4173);
ensureDbReady().then(() => {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`KADRE full-stack server running at http://127.0.0.1:${PORT}/`);
  });
});
