import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateUserSchema = z.object({
  role: z.enum(["EMPLOYEE", "TECHNICIAN", "ADMIN"]).optional(),
  isActive: z.boolean().optional(),
  fullName: z.string().min(2).max(255).optional()
});

export async function GET(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser || authUser.role !== "ADMIN") {
    return errorResponse("Admin access required", 403, "FORBIDDEN");
  }

  try {
    const allUsers = await db.select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt
    }).from(users).orderBy(users.createdAt);

    return successResponse({ users: allUsers });
  } catch (error) {
    console.error("[ADMIN] Get users error:", error);
    return errorResponse("Failed to retrieve users", 500, "FETCH_ERROR");
  }
}
