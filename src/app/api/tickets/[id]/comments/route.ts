import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, comments, users, activityLogs } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const commentSchema = z.object({
  comment: z.string().min(1, "Comment cannot be empty").max(5000)
});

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

    return successResponse({ comments: ticketComments });
  } catch (error) {
    console.error("[COMMENTS] Get error:", error);
    return errorResponse("Failed to retrieve comments", 500, "FETCH_ERROR");
  }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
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

    const [ticket] = await db.select({ id: tickets.id, createdBy: tickets.createdBy, status: tickets.status })
      .from(tickets).where(eq(tickets.id, ticketId)).limit(1);

    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    if (authUser.role === "EMPLOYEE" && ticket.createdBy !== authUser.userId) {
      return errorResponse("Access denied", 403, "FORBIDDEN");
    }

    if (ticket.status === "CLOSED") {
      return errorResponse("Cannot add comments to a closed ticket", 400, "TICKET_CLOSED");
    }

    const body = await req.json() as unknown;
    const parsed = commentSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const [newComment] = await db.insert(comments).values({
      ticketId,
      userId: authUser.userId,
      comment: parsed.data.comment
    }).returning();

    await db.update(tickets).set({ updatedAt: new Date() }).where(eq(tickets.id, ticketId));

    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "COMMENT_ADDED",
      metadata: { commentId: newComment.id }
    });

    const [enriched] = await db.select({
      id: comments.id,
      comment: comments.comment,
      createdAt: comments.createdAt,
      userId: comments.userId,
      authorName: users.fullName,
      authorRole: users.role
    })
      .from(comments)
      .leftJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.id, newComment.id))
      .limit(1);

    return successResponse({ comment: enriched }, 201);
  } catch (error) {
    console.error("[COMMENTS] Create error:", error);
    return errorResponse("Failed to add comment", 500, "CREATE_ERROR");
  }
}
