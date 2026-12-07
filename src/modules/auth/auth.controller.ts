import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { Request, Response } from "express";
import { errorResponse, successResponse } from "../../utils/apiResponse";

import {
    findUserByEmail,
    createUser,
} from "./auth.service";

import { HttpStatus } from "../../utils/httpStatus";
import { BadRequestException } from "../../utils/exception";
import { loginSchema, registerSchema } from "./auth.validation";


/*
   REGISTER
*/
export async function register(req: Request) {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
        const message =
            parsed.error.issues[0]?.message ??
            "Validation failed";

        throw new BadRequestException(message, 400);
    }

    const { name, email, password } = parsed.data;

    const existingUser = await findUserByEmail(email);

    if (existingUser) throw new BadRequestException('User already exists', HttpStatus.CONFLICT);

    const hashedPassword = await bcrypt.hash(password, 10);

    // 0010_classy_jetstream.sql

    const user = await createUser({
        name,
        email,
        password: hashedPassword,
        role: "customer",
    });

    if(!user) throw new Error("User creation failed");

    const { password: _, ...userWithoutPassword } = user;

    return successResponse(
        "User registered successfully",
        userWithoutPassword,
        201
    );
}

/*
   LOGIN
*/
export async function login(
    req: Request,
    res: Response
) {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
        const message =
            parsed.error.issues[0]?.message ??
            "Validation failed";

        throw new BadRequestException(message, 400);
    }
    
    const { email, password } = parsed.data;

    if (!email || !password) {
        throw new Error(
            "Email and password are required"
        );
    }

    const user =
        await findUserByEmail(email);

    if (!user) {
        throw new BadRequestException('Invalid credentials', HttpStatus.UNAUTHORIZED);;
    }

    const isMatch =
        await bcrypt.compare(
            password,
            user.password
        );

    if (!isMatch) {
        throw new BadRequestException('Invalid credentials', HttpStatus.UNAUTHORIZED);;
    }

    const token = jwt.sign(
        {
            id: user.id,
            role: user.role,
        },
        process.env.JWT_SECRET!,
        {
            expiresIn: "1h",
        }
    );

    const isProduction = process.env.NODE_ENV === "production";

    res.cookie("access_token", token, {
        httpOnly: true,
        secure: isProduction,
        // Cross-site cookies (e.g. separate frontend domain) require SameSite=None.
        sameSite: isProduction ? "none" : "lax",
        maxAge: 60 * 60 * 1000,
    });

    const { password: _, ...safeUser } =
        user;

    return successResponse(
        "Login successful",
        {
            user: safeUser,
        }
    );

}


export async function logout(
  req: Request,
  res: Response
) {
  const isProduction = process.env.NODE_ENV === "production";

  res.clearCookie("access_token", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
  });

  return successResponse(
    "Logged out successfully",
    null
  );
}