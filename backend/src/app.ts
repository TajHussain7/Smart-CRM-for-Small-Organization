import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import routes from "./routes";
import { errorHandler, notFound } from "./common/middleware/error.middleware";
const app = express();

// Trust the first reverse proxy hop (e.g., Render) so req.ip and express-rate-limit
// resolve the real client IP from X-Forwarded-For instead of "::1".
app.set("trust proxy", 1);

app.use(helmet());

// ─── CORS ─────────────────────────────────────────────────────────────────────
// CORS_ORIGIN can be a single origin or a comma-separated list of origins.
// e.g. "http://localhost:5173,https://your-app.vercel.app"
const allowedOrigins = env.corsOrigin
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: Origin '${origin}' is not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ─── Logging & body parsing ───────────────────────────────────────────────────
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
app.use(express.json());
app.use("/api/v1", routes);
app.use(notFound);
app.use(errorHandler);
export default app;