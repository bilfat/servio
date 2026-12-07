import { NextRequest, NextResponse } from "next/server";
import { handleAiCorsPreflight, withAiCors } from "@/lib/aiDiagnosis/cors";
import { getSessionDetail } from "@/lib/aiDiagnosis/db";
import { sanitizeSessionIdForPath } from "@/lib/aiDiagnosis/mediaStorage";
import { getPublicAiCapability } from "@/lib/aiDiagnosis/runtimeConfig";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: NextRequest) {
  return handleAiCorsPreflight(request);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId: rawId } = await context.params;
    const sessionId = sanitizeSessionIdForPath(rawId);

    const detail = await getSessionDetail(sessionId);
    if (!detail) {
      return withAiCors(
        NextResponse.json(
          { ok: false, error: "SESSION_NOT_FOUND", message: "Sesi diagnosa tidak ditemukan." },
          { status: 404 }
        ),
        request
      );
    }

    return withAiCors(
      NextResponse.json({
        ok: true,
        capability: getPublicAiCapability(),
        session: detail.session,
        messages: detail.messages,
      }),
      request
    );
  } catch (err: unknown) {
    return withAiCors(
      NextResponse.json(
        {
          ok: false,
          error: "INVALID_SESSION",
          message: err instanceof Error ? err.message : "Parameter sesi tidak valid.",
        },
        { status: 400 }
      ),
      request
    );
  }
}

