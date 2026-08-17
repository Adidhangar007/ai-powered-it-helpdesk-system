import { NextRequest } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { getSystemDiagnostics } from "@/lib/diagnostics/network";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can view system diagnostics", 403, "FORBIDDEN");
  }

  try {
    const systemInfo = await getSystemDiagnostics();
    return successResponse({ system: systemInfo });
  } catch (error) {
    console.error("[DIAGNOSTICS] System error:", error);
    return errorResponse("System diagnostic failed", 500, "DIAGNOSTIC_ERROR");
  }
}
