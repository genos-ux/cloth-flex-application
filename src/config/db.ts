import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import dotenv from "dotenv";

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined");
}

const databaseUrl = process.env.DATABASE_URL;

// Neon requires SSL, while a local Postgres container usually does not.
const useSsl =
  process.env.NODE_ENV === "production" ||
  /sslmode=require/i.test(databaseUrl);

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  max: 5,
});

pool.connect()
  .then(() => console.log("Database connected"))
  .catch((err) => console.error("Database connection error:", err));

export const db = drizzle(pool);