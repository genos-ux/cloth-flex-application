import dotenv from "dotenv";
import swaggerUi from "swagger-ui-express";
import express from "express";
import indexRoute from "./modules/index.route";
import { swaggerSpec } from "./config/swagger";
import cookieParser from "cookie-parser";
import {errorHandler} from "./middleware/errorHandler.ts";


const app = express();

dotenv.config();

// Required so secure cookies and client IPs work behind Render's proxy.
app.set("trust proxy", 1);

const allowedOrigins = (process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;

  // Reflect the origin so credentialed requests work. When FRONTEND_URL is
  // empty (local development) every origin is allowed.
  if (origin && (allowedOrigins.length === 0 || allowedOrigins.includes(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
  }

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,PATCH,DELETE,OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type,Authorization,Accept"
  );

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
});

// Paystack signs the raw request body, so capture it before the JSON parser runs.
app.use(
  "/api/payments/webhook",
  express.raw({ type: "application/json" })
);

app.use(express.json());


app.use(cookieParser());

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec)
);

app.use("/api", indexRoute);

app.use(errorHandler);


const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`🚀 Express app running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
});