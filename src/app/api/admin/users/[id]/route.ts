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

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser || authUser.role !== "ADMIN") {
    return errorResponse("Admin access required", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const userId = parseInt(id);
    if (isNaN(userId)) {
      return errorResponse("Invalid user ID", 400, "INVALID_ID");
    }

    if (userId === authUser.userId) {
      return errorResponse("Cannot modify your own account via admin panel", 400, "SELF_MODIFY");
    }

    const [existing] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!existing) {
      return errorResponse("User not found", 404, "NOT_FOUND");
    }

    const body = await req.json() as unknown;
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const [updated] = await db.update(users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        updatedAt: users.updatedAt
      });

    console.log(`[ADMIN] User ${userId} updated by admin ${authUser.userId}`);
    return successResponse({ user: updated });
  } catch (error) {
    console.error("[ADMIN] Update user error:", error);
    return errorResponse("Failed to update user", 500, "UPDATE_ERROR");
  }
}
