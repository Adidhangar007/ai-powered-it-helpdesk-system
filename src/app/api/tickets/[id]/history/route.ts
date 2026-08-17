import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, activityLogs, users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const [ticket] = await db.select({ id: tickets.id, createdBy: tickets.createdBy })
      .from(tickets).where(eq(tickets.id, ticketId)).limit(1);

    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    if (authUser.role === "EMPLOYEE" && ticket.createdBy !== authUser.userId) {
      return errorResponse("Access denied", 403, "FORBIDDEN");
    }

    const history = await db.select({
      id: activityLogs.id,
      action: activityLogs.action,
      metadata: activityLogs.metadata,
      createdAt: activityLogs.createdAt,
      userId: activityLogs.userId,
      userName: users.fullName,
      userRole: users.role
    })
      .from(activityLogs)
      .leftJoin(users, eq(activityLogs.userId, users.id))
      .where(eq(activityLogs.ticketId, ticketId))
      .orderBy(desc(activityLogs.createdAt));

    return successResponse({ history });
  } catch (error) {
    console.error("[HISTORY] Get error:", error);
    return errorResponse("Failed to retrieve ticket history", 500, "FETCH_ERROR");
  }
}
