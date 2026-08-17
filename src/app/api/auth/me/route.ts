import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  try {
    const [user] = await db.select({
      id: users.id,
      fullName: users.fullName,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt
    })
      .from(users)
      .where(eq(users.id, authUser.userId))
      .limit(1);

    if (!user) {
      return errorResponse("User not found", 404, "USER_NOT_FOUND");
    }

    return successResponse({ user });
  } catch (error) {
    console.error("[AUTH] Get me error:", error);
    return errorResponse("Failed to retrieve user information", 500, "FETCH_ERROR");
  }
}
