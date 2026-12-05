import type { IncomingMessage, ServerResponse } from "node:http";
import { app } from "./app";
import { ensureDbReady } from "./db";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await ensureDbReady();
    return app(req as never, res as never);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Server initialization error",
      })
    );
  }
}
