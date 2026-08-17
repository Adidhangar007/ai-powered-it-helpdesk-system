import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, generateToken } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(255),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["EMPLOYEE", "TECHNICIAN", "ADMIN"]).optional().default("EMPLOYEE")
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as unknown;
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { fullName, email, password, role } = parsed.data;

    // Check existing user
    const existing = await db.select({ id: users.id })
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      return errorResponse("An account with this email already exists", 409, "EMAIL_EXISTS");
    }

    const passwordHash = await hashPassword(password);

    const [newUser] = await db.insert(users).values({
      fullName,
      email: email.toLowerCase(),
      passwordHash,
      role,
      isActive: true
    }).returning({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt
    });

    const token = generateToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role
    });

    console.log(`[AUTH] User registered: ${email} (${role})`);

    return successResponse({ user: newUser, token }, 201);
  } catch (error) {
    console.error("[AUTH] Registration error:", error);
    return errorResponse("Registration failed. Please try again.", 500, "REGISTRATION_ERROR");
  }
}
