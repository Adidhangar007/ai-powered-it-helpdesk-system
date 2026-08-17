import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, users, activityLogs } from "@/db/schema";
import { eq, desc, and, or, ilike, inArray, sql, SQL } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createTicketSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters").max(500),
  description: z.string().min(10, "Description must be at least 10 characters"),
  category: z.enum(["NETWORK", "HARDWARE", "SOFTWARE", "APPLICATION", "ACCESS", "SECURITY", "OTHER"]).default("OTHER"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM")
});

async function generateTicketNumber(): Promise<string> {
  const count = await db.select({ count: sql<number>`count(*)` }).from(tickets);
  const num = (Number(count[0].count) + 1).toString().padStart(5, "0");
  return `TKT-${num}`;
}

export async function GET(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const category = searchParams.get("category");
    const search = searchParams.get("search");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [];

    // Role-based filtering
    if (authUser.role === "EMPLOYEE") {
      conditions.push(eq(tickets.createdBy, authUser.userId));
    }

    if (status) {
      const statuses = status.split(",") as Array<"OPEN" | "ASSIGNED" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED">;
      conditions.push(inArray(tickets.status, statuses));
    }
    if (priority) {
      const priorities = priority.split(",") as Array<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL">;
      conditions.push(inArray(tickets.priority, priorities));
    }
    if (category) {
      const categories = category.split(",") as Array<"NETWORK" | "HARDWARE" | "SOFTWARE" | "APPLICATION" | "ACCESS" | "SECURITY" | "OTHER">;
      conditions.push(inArray(tickets.category, categories));
    }
    if (search) {
      conditions.push(
        or(
          ilike(tickets.title, `%${search}%`),
          ilike(tickets.description, `%${search}%`),
          ilike(tickets.ticketNumber, `%${search}%`)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [ticketList, countResult] = await Promise.all([
      db.select({
        id: tickets.id,
        ticketNumber: tickets.ticketNumber,
        title: tickets.title,
        category: tickets.category,
        priority: tickets.priority,
        status: tickets.status,
        createdBy: tickets.createdBy,
        assignedTo: tickets.assignedTo,
        createdAt: tickets.createdAt,
        updatedAt: tickets.updatedAt,
        resolvedAt: tickets.resolvedAt,
        aiSeverity: tickets.aiSeverity,
        creatorName: users.fullName,
      })
        .from(tickets)
        .leftJoin(users, eq(tickets.createdBy, users.id))
        .where(whereClause)
        .orderBy(desc(tickets.updatedAt))
        .limit(limit)
        .offset(offset),

      db.select({ count: sql<number>`count(*)` })
        .from(tickets)
        .where(whereClause)
    ]);

    // Get assignee names
    const assigneeIds = ticketList
      .map(t => t.assignedTo)
      .filter((id): id is number => id !== null);

    const assigneeMap: Record<number, string> = {};
    if (assigneeIds.length > 0) {
      const assignees = await db.select({ id: users.id, fullName: users.fullName })
        .from(users)
        .where(inArray(users.id, assigneeIds));
      assignees.forEach(a => { assigneeMap[a.id] = a.fullName; });
    }

    const enriched = ticketList.map(t => ({
      ...t,
      assigneeName: t.assignedTo ? (assigneeMap[t.assignedTo] || null) : null
    }));

    const total = Number(countResult[0].count);

    return successResponse({
      tickets: enriched,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error("[TICKETS] List error:", error);
    return errorResponse("Failed to retrieve tickets", 500, "FETCH_ERROR");
  }
}

export async function POST(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  try {
    const body = await req.json() as unknown;
    const parsed = createTicketSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { title, description, category, priority } = parsed.data;
    const ticketNumber = await generateTicketNumber();

    const [ticket] = await db.insert(tickets).values({
      ticketNumber,
      title,
      description,
      category,
      priority,
      status: "OPEN",
      createdBy: authUser.userId
    }).returning();

    // Log activity
    await db.insert(activityLogs).values({
      ticketId: ticket.id,
      userId: authUser.userId,
      action: "TICKET_CREATED",
      metadata: { ticketNumber, title, category, priority }
    });

    console.log(`[TICKETS] Created: ${ticketNumber} by user ${authUser.userId}`);

    return successResponse({ ticket }, 201);
  } catch (error) {
    console.error("[TICKETS] Create error:", error);
    return errorResponse("Failed to create ticket", 500, "CREATE_ERROR");
  }
}
