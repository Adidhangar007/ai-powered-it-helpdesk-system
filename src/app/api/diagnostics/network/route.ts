import { NextRequest } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/api-response";
import { runNetworkDiagnostics } from "@/lib/diagnostics/network";
import { z } from "zod";

export const dynamic = "force-dynamic";

const diagnosticSchema = z.object({
  target: z.string().min(1, "Target is required").max(255),
  ports: z.array(z.number().int().min(1).max(65535)).optional().default([80, 443])
});

// Allowed targets to prevent misuse
function isSafeTarget(target: string): boolean {
  // Block private IP ranges, localhost, and metadata endpoints
  const blocked = [
    /^localhost$/i,
    /^127\./,
    /^10\./,
    /^192\.168\./,
    /^172\.(1[6-9]|2[0-9]|3[01])\./,
    /^169\.254\./,
    /^::1$/,
    /^fd/i,
    /metadata\.google\.internal/i,
    /169\.254\.169\.254/
  ];
  return !blocked.some(pattern => pattern.test(target));
}

export async function POST(req: NextRequest) {
  const authUser = getAuthUser(req);
  if (!authUser) {
    return errorResponse("Authentication required", 401, "UNAUTHORIZED");
  }

  if (authUser.role === "EMPLOYEE") {
    return errorResponse("Only technicians and admins can run network diagnostics", 403, "FORBIDDEN");
  }

  try {
    const body = await req.json() as unknown;
    const parsed = diagnosticSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues.map((e) => e.message).join(", "),
        400,
        "VALIDATION_ERROR"
      );
    }

    const { target, ports } = parsed.data;

    if (!isSafeTarget(target)) {
      return errorResponse(
        "Target address is not permitted for diagnostics",
        400,
        "TARGET_NOT_ALLOWED"
      );
    }

    console.log(`[DIAGNOSTICS] Network check by user ${authUser.userId}: target=${target}, ports=${ports.join(",")}`);

    const result = await runNetworkDiagnostics(target, ports);

    return successResponse({ diagnostics: result });
  } catch (error) {
    console.error("[DIAGNOSTICS] Network error:", error);
    return errorResponse("Network diagnostic failed", 500, "DIAGNOSTIC_ERROR");
  }
}
