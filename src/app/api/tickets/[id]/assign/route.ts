import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, users, activityLogs } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const assignSchema = z.object({
  assignedTo: z.number().int().positive().nullable()
});

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can assign tickets", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const body = await req.json() as unknown;
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { assignedTo } = parsed.data;

    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    let assigneeName = null;
    if (assignedTo !== null) {
      const [assignee] = await db.select({ id: users.id, fullName: users.fullName, role: users.role })
        .from(users)
        .where(eq(users.id, assignedTo))
        .limit(1);

      if (!assignee) {
        return errorResponse("Assigned user not found", 404, "USER_NOT_FOUND");
      }
      if (!["TECHNICIAN", "ADMIN"].includes(assignee.role)) {
        return errorResponse("Can only assign tickets to technicians or admins", 400, "INVALID_ASSIGNEE");
      }
      assigneeName = assignee.fullName;
    }

    const newStatus = assignedTo !== null
      ? (ticket.status === "OPEN" ? "ASSIGNED" : ticket.status)
      : "OPEN";

    const [updated] = await db.update(tickets)
      .set({
        assignedTo,
        status: newStatus,
        updatedAt: new Date()
      })
      .where(eq(tickets.id, ticketId))
      .returning();

    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "TICKET_ASSIGNED",
      metadata: {
        assignedTo,
        assigneeName,
        previousAssignee: ticket.assignedTo
      }
    });

    return successResponse({ ticket: updated });
  } catch (error) {
    console.error("[TICKETS] Assign error:", error);
    return errorResponse("Failed to assign ticket", 500, "ASSIGN_ERROR");
  }
}
