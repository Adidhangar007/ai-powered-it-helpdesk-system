import { NextResponse } from "next/server";

export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function errorResponse(
  message: string,
  status = 400,
  code?: string
) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: code || "ERROR",
        message,
      },
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "UNAUTHORIZED") {
      return errorResponse("Authentication required", 401, "UNAUTHORIZED");
    }
    if (error.message === "FORBIDDEN") {
      return errorResponse("Insufficient permissions", 403, "FORBIDDEN");
    }
    console.error("[API Error]", error.message);
    return errorResponse(error.message, 500, "INTERNAL_ERROR");
  }
  console.error("[API Error] Unknown error", error);
  return errorResponse("An unexpected error occurred", 500, "INTERNAL_ERROR");
}
