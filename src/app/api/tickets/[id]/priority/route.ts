import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, activityLogs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const prioritySchema = z.object({
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"])
});

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can change ticket priority", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const body = await req.json() as unknown;
    const parsed = prioritySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { priority } = parsed.data;

    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    const [updated] = await db.update(tickets)
      .set({ priority, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId))
      .returning();

    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "PRIORITY_CHANGED",
      metadata: { from: ticket.priority, to: priority }
    });

    return successResponse({ ticket: updated });
  } catch (error) {
    console.error("[TICKETS] Priority change error:", error);
    return errorResponse("Failed to update priority", 500, "UPDATE_ERROR");
  }
}
