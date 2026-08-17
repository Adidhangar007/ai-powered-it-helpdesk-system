import { NextRequest } from "next/server";
import { db } from "@/db";
import { tickets, comments, aiDiagnoses, activityLogs } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { diagnoseTicket, getAIProviderInfo } from "@/lib/ai/service";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteParams) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can run AI diagnosis", 403, "FORBIDDEN");
  }

  try {
    const { id } = await params;
    const ticketId = parseInt(id);
    if (isNaN(ticketId)) {
      return errorResponse("Invalid ticket ID", 400, "INVALID_ID");
    }

    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId)).limit(1);
    if (!ticket) {
      return errorResponse("Ticket not found", 404, "NOT_FOUND");
    }

    // Load recent comments for context
    const recentComments = await db.select({
      comment: comments.comment
    })
      .from(comments)
      .where(eq(comments.ticketId, ticketId))
      .orderBy(desc(comments.createdAt))
      .limit(5);

    const commentTexts = recentComments.map(c => c.comment);

    const providerInfo = getAIProviderInfo();

    // Build input for AI
    const aiInput = {
      ticketId: ticket.id,
      title: ticket.title,
      description: ticket.description,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      comments: commentTexts.length > 0 ? commentTexts : undefined
    };

    const inputText = `Title: ${ticket.title}\nCategory: ${ticket.category}\nPriority: ${ticket.priority}\nDescription: ${ticket.description}${commentTexts.length > 0 ? `\nComments: ${commentTexts.join("; ")}` : ""}`;

    console.log(`[AI] Diagnosing ticket ${ticketId} using provider: ${providerInfo.provider}`);

    const aiResponse = await diagnoseTicket(aiInput);

    if (!aiResponse.success || !aiResponse.result) {
      // Still log the failed attempt
      console.error(`[AI] Diagnosis failed for ticket ${ticketId}:`, aiResponse.error);
      return errorResponse(
        aiResponse.error?.message || "AI diagnosis failed",
        503,
        aiResponse.error?.code || "AI_ERROR"
      );
    }

    // Save diagnosis to database
    const [diagnosis] = await db.insert(aiDiagnoses).values({
      ticketId,
      provider: aiResponse.providerInfo.provider,
      model: aiResponse.providerInfo.model,
      inputText,
      resultJson: aiResponse.result,
      createdBy: authUser.userId
    }).returning();

    // Update ticket with AI summary
    await db.update(tickets).set({
      aiSummary: aiResponse.result.summary,
      aiSeverity: aiResponse.result.severity,
      aiRootCause: aiResponse.result.possible_causes.join("; "),
      aiRecommendations: aiResponse.result.recommended_resolution.join("; "),
      updatedAt: new Date()
    }).where(eq(tickets.id, ticketId));

    // Log activity
    await db.insert(activityLogs).values({
      ticketId,
      userId: authUser.userId,
      action: "AI_DIAGNOSIS_RUN",
      metadata: {
        provider: aiResponse.providerInfo.provider,
        model: aiResponse.providerInfo.model,
        diagnosisId: diagnosis.id,
        severity: aiResponse.result.severity,
        confidence: aiResponse.result.confidence
      }
    });

    console.log(`[AI] Diagnosis complete for ticket ${ticketId}: severity=${aiResponse.result.severity}, confidence=${aiResponse.result.confidence}`);

    return successResponse({
      diagnosis: {
        ...diagnosis,
        result: aiResponse.result
      },
      providerInfo: aiResponse.providerInfo
    });
  } catch (error) {
    console.error("[AI] Diagnosis route error:", error);
    return errorResponse("AI diagnosis failed. Please try again.", 500, "AI_ERROR");
  }
}
