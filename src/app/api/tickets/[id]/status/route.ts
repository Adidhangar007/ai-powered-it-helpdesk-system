import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, activityLogs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

type TicketStatus = "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED";

const VALID_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ["ASSIGNED", "IN_PROGRESS", "CLOSED"],
  ASSIGNED: ["IN_PROGRESS", "PENDING", "OPEN"],
  IN_PROGRESS: ["PENDING", "RESOLVED", "ASSIGNED"],
  PENDING: ["IN_PROGRESS", "RESOLVED", "OPEN"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: []
};

const statusSchema = z.object({
  status: z.enum(["OPEN", "ASSIGNED", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"])
});

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can change ticket status", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const body = await req.json() as unknown;
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { status: newStatus } = parsed.data;

    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    const validNextStatuses = VALID_TRANSITIONS[ticket.status as TicketStatus];
    if (!validNextStatuses.includes(newStatus as TicketStatus)) {
      return errorResponse(
        `Cannot transition from ${ticket.status} to ${newStatus}. Valid transitions: ${validNextStatuses.join(", ") || "none"}`,
        400,
        "INVALID_TRANSITION"
      );
    }

    const updateData: Record<string, unknown> = {
      status: newStatus,
      updatedAt: new Date()
    };

    if (newStatus === "RESOLVED") {
      updateData.resolvedAt = new Date();
    }

    const [updated] = await db.update(tickets)
      .set(updateData)
      .where(eq(tickets.id, ticketId))
      .returning();

    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "STATUS_CHANGED",
      metadata: { from: ticket.status, to: newStatus }
    });

    console.log(`[TICKETS] Status changed: ${ticketId} ${ticket.status} → ${newStatus}`);
    return successResponse({ ticket: updated });
  } catch (error) {
    console.error("[TICKETS] Status change error:", error);
    return errorResponse("Failed to update ticket status", 500, "UPDATE_ERROR");
  }
}
