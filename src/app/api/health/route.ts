import { db } from "@/db";
import { sql } from "drizzle-orm";
import { getAIProviderInfo } from "@/lib/ai/service";

export const dynamic = "force-dynamic";

export async function GET() {
  let dbStatus = "healthy";
  try {
    await db.execute(sql`select 1`);
  } catch {
    dbStatus = "unhealthy";
  }

  let providerInfo = { provider: "unknown", model: "unknown" };
  try {
    providerInfo = getAIProviderInfo();
  } catch {
    // ignore
  }

  const status = dbStatus === "healthy" ? "healthy" : "degraded";

  return Response.json({
    status,
    database: dbStatus,
    ai_provider: providerInfo.provider,
    ai_model: providerInfo.model,
    version: "1.0.0",
    timestamp: new Date().toISOString()
  }, { status: status === "healthy" ? 200 : 503 });
}
