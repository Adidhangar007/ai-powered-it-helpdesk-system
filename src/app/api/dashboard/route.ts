import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, users, activityLogs } from "@/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { getAIProviderInfo } from "@/lib/ai/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  try {
    // Ticket counts by status
    const statusCounts = await db.select({
      status: tickets.status,
      count: sql<number>`count(*)`
    })
      .from(tickets)
      .groupBy(tickets.status);

    // Ticket counts by priority
    const priorityCounts = await db.select({
      priority: tickets.priority,
      count: sql<number>`count(*)`
    })
      .from(tickets)
      .groupBy(tickets.priority);

    // Ticket counts by category
    const categoryCounts = await db.select({
      category: tickets.category,
      count: sql<number>`count(*)`
    })
      .from(tickets)
      .groupBy(tickets.category);

    // Recent tickets
    const recentTickets = await db.select({
      id: tickets.id,
      ticketNumber: tickets.ticketNumber,
      title: tickets.title,
      status: tickets.status,
      priority: tickets.priority,
      category: tickets.category,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      creatorName: users.fullName
    })
      .from(tickets)
      .leftJoin(users, eq(tickets.createdBy, users.id))
      .orderBy(desc(tickets.updatedAt))
      .limit(5);

    // Recent activity
    const recentActivity = await db.select({
      id: activityLogs.id,
      action: activityLogs.action,
      metadata: activityLogs.metadata,
      createdAt: activityLogs.createdAt,
      ticketId: activityLogs.ticketId,
      userName: users.fullName,
      ticketNumber: tickets.ticketNumber
    })
      .from(activityLogs)
      .leftJoin(users, eq(activityLogs.userId, users.id))
      .leftJoin(tickets, eq(activityLogs.ticketId, tickets.id))
      .orderBy(desc(activityLogs.createdAt))
      .limit(10);

    // User counts (admin only)
    let userStats = null;
    if (authUser.role === "ADMIN") {
      const userCounts = await db.select({
        role: users.role,
        count: sql<number>`count(*)`
      })
        .from(users)
        .groupBy(users.role);

      userStats = userCounts;
    }

    // Build summary
    const statusMap = Object.fromEntries(
      statusCounts.map(s => [s.status, Number(s.count)])
    );

    const totalTickets = Object.values(statusMap).reduce((a, b) => a + b, 0);

    const providerInfo = getAIProviderInfo();

    return successResponse({
      summary: {
        total: totalTickets,
        open: statusMap.OPEN || 0,
        assigned: statusMap.ASSIGNED || 0,
        inProgress: statusMap.IN_PROGRESS || 0,
        pending: statusMap.PENDING || 0,
        resolved: statusMap.RESOLVED || 0,
        closed: statusMap.CLOSED || 0
      },
      charts: {
        byStatus: statusCounts.map(s => ({ name: s.status, value: Number(s.count) })),
        byPriority: priorityCounts.map(p => ({ name: p.priority, value: Number(p.count) })),
        byCategory: categoryCounts.map(c => ({ name: c.category, value: Number(c.count) }))
      },
      recentTickets,
      recentActivity,
      userStats,
      aiProvider: providerInfo
    });
  } catch (error) {
    console.error("[DASHBOARD] Error:", error);
    return errorResponse("Failed to load dashboard data", 500, "FETCH_ERROR");
  }
}
