// apps/api/src/index.ts
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import authRoutes    from "./routes/auth";
import dormRoutes    from "./routes/dorms";
import roomRoutes    from "./routes/rooms";
import reviewRoutes  from "./routes/reviews";
import networkRoutes from "./routes/network";

const app = new Hono();

// ─── Middleware ──────────────────────────────────────────────
app.use("*", logger());
app.use("*", cors({
  origin: process.env.WEB_URL ?? "http://localhost:3000",
  credentials: true,
}));

// ─── Routes ─────────────────────────────────────────────────
app.route("/api/auth",     authRoutes);
app.route("/api/dorms",    dormRoutes);
app.route("/api/rooms",    roomRoutes);
app.route("/api/reviews",  reviewRoutes);
app.route("/api/networks", networkRoutes);

// ─── Health check ────────────────────────────────────────────
app.get("/health", (c) => c.json({ status: "ok" }));

// ─── Start server ────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 3001;  // <-- ตรงนี้ครับ

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`API running on http://localhost:${PORT}`);
});

export default app;