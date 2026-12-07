import bcrypt from "bcrypt";
import dotenv from "dotenv";
import { db } from "../config/db";
import { User } from "../db/schema";
import { eq } from "drizzle-orm";


dotenv.config();

async function createAdmin() {
  try {
    const email = process.env.ADMIN_EMAIL ?? "admin@example.com";
    const name = process.env.ADMIN_NAME ?? "Admin User";
    const password = process.env.ADMIN_PASSWORD ?? "Admin@123";

    if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
      throw new Error("ADMIN_PASSWORD must be set in production");
    }

    //Check if admin already exists
    const existing = await db
      .select()
      .from(User)
      .where(eq(User.email, email));

    if (existing.length > 0) {
      console.log("Admin user already exists");
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [admin] = await db
      .insert(User)
      .values({
        name,
        email,
        password: hashedPassword,
        role: "admin",
        //isVerified: true,
      })
      .returning();

    console.log("Admin created successfully:", admin);
    process.exit(0);
  } catch (err) {
    console.error("Error creating admin:", err);
    process.exit(1);
  }
}

createAdmin();