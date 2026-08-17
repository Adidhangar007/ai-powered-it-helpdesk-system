import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, users, comments, activityLogs, aiDiagnoses } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  title: z.string().min(5).max(500).optional(),
  description: z.string().min(10).optional(),
  category: z.enum(["NETWORK", "HARDWARE", "SOFTWARE", "APPLICATION", "ACCESS", "SECURITY", "OTHER"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
});

type RouteParams = { params: Promise<{ id: string }> };

async function getTicketWithDetails(ticketId: number) {
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
  if (!ticket) return null;

  const [creator, assignee] = await Promise.all([
    db.select({ id: users.id, fullName: users.fullName, email: users.email, role: users.role })
      .from(users).where(eq(users.id, ticket.createdBy)).limit(1),
    ticket.assignedTo
      ? db.select({ id: users.id, fullName: users.fullName, email: users.email, role: users.role })
          .from(users).where(eq(users.id, ticket.assignedTo)).limit(1)
      : Promise.resolve([])
  ]);

  const ticketComments = await db.select({
    id: comments.id,
    comment: comments.comment,
    createdAt: comments.createdAt,
    userId: comments.userId,
    authorName: users.fullName,
    authorRole: users.role
  })
    .from(comments)
    .leftJoin(users, eq(comments.userId, users.id))
    .where(eq(comments.ticketId, ticketId))
    .orderBy(desc(comments.createdAt));

  const activities = await db.select({
    id: activityLogs.id,
    action: activityLogs.action,
    metadata: activityLogs.metadata,
    createdAt: activityLogs.createdAt,
    userId: activityLogs.userId,
    userName: users.fullName
  })
    .from(activityLogs)
    .leftJoin(users, eq(activityLogs.userId, users.id))
    .where(eq(activityLogs.ticketId, ticketId))
    .orderBy(desc(activityLogs.createdAt));

  const diagnoses = await db.select()
    .from(aiDiagnoses)
    .where(eq(aiDiagnoses.ticketId, ticketId))
    .orderBy(desc(aiDiagnoses.createdAt));

  return {
    ...ticket,
    creator: creator[0] || null,
    assignee: (assignee as Array<{id: number; fullName: string; email: string; role: string}>)[0] || null,
    comments: ticketComments,
    activityHistory: activities,
    aiDiagnoses: diagnoses
  };
}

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

    const ticket = await getTicketWithDetails(ticketId);
    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    // Employees can only view their own tickets
    if (authUser.role === "EMPLOYEE" && ticket.createdBy !== authUser.userId) {
      return errorResponse("Access denied", 403, "FORBIDDEN");
    }

    return successResponse({ ticket });
  } catch (error) {
    console.error("[TICKETS] Get error:", error);
    return errorResponse("Failed to retrieve ticket", 500, "FETCH_ERROR");
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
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

    const [existingTicket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!existingTicket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    // Only creator (employee) or technician/admin can update
    if (authUser.role === "EMPLOYEE" && existingTicket.createdBy !== authUser.userId) {
      return errorResponse("Access denied", 403, "FORBIDDEN");
    }

    const body = await req.json() as unknown;
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const updates = parsed.data;
    const [updated] = await db.update(tickets)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(tickets.id, ticketId))
      .returning();

    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "TICKET_UPDATED",
      metadata: { changes: updates }
    });

    return successResponse({ ticket: updated });
  } catch (error) {
    console.error("[TICKETS] Update error:", error);
    return errorResponse("Failed to update ticket", 500, "UPDATE_ERROR");
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role !== "ADMIN") {
    return errorResponse("Admin access required", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const [existing] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!existing) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    await db.delete(tickets).where(eq(tickets.id, ticketId));

    console.log(`[TICKETS] Deleted ticket ${ticketId} by admin ${authUser.userId}`);
    return successResponse({ message: "Ticket deleted successfully" });
  } catch (error) {
    console.error("[TICKETS] Delete error:", error);
    return errorResponse("Failed to delete ticket", 500, "DELETE_ERROR");
  }
}
