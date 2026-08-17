import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword, generateToken } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as unknown;
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { email, password } = parsed.data;

    const [user] = await db.select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      return errorResponse("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    if (!user.isActive) {
      return errorResponse("Your account has been deactivated. Please contact an administrator.", 403, "ACCOUNT_DISABLED");
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      console.log(`[AUTH] Failed login attempt for: ${email}`);
      return errorResponse("Invalid email or password", 401, "INVALID_CREDENTIALS");
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role
    });

    console.log(`[AUTH] User logged in: ${email} (${user.role})`);

    return successResponse({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt
      },
      token
    });
  } catch (error) {
    console.error("[AUTH] Login error:", error);
    return errorResponse("Login failed. Please try again.", 500, "LOGIN_ERROR");
  }
}
