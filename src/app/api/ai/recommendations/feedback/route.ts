import { NextRequest, NextResponse } from "next/server";
import { handleAiCorsPreflight, withAiCors } from "@/lib/aiDiagnosis/cors";
import { saveRecommendationFeedback } from "@/lib/aiDiagnosis/db";
import { resolveBearerAuth } from "@/lib/aiDiagnosis/recommendations";

export const dynamic = "force-dynamic";

function extractBearerToken(request: NextRequest): string | undefined {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

export async function OPTIONS(request: NextRequest) {
  return handleAiCorsPreflight(request);
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    const recommendationId =
      body && typeof body.recommendationId === "string"
        ? body.recommendationId.trim()
        : "";
    const isHelpful = body ? body.isHelpful : undefined;

    if (!recommendationId || typeof isHelpful !== "boolean") {
      return withAiCors(
        NextResponse.json(
          {
            ok: false,
            error: "INVALID_PAYLOAD",
            message:
              "recommendationId (string non-kosong) dan isHelpful (boolean) wajib dikirim.",
          },
          { status: 400 }
        ),
        request
      );
    }

    const bearerToken = extractBearerToken(request);
    const auth = await resolveBearerAuth(bearerToken);

    if (auth.status === "INVALID") {
      return withAiCors(
        NextResponse.json(
          {
            ok: false,
            error: "AI_REC_UNAUTHENTICATED",
            message:
              "Token autentikasi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.",
          },
          { status: 401 }
        ),
        request
      );
    }

    const customerUserId = auth.status === "VALID" ? auth.userId : null;

    const saved = await saveRecommendationFeedback({
      recommendationId,
      isHelpful,
      customerUserId,
    });

    return withAiCors(
      NextResponse.json(
        {
          ok: true,
          recommendationId: saved.recommendationId,
          isHelpful: saved.isHelpful,
        },
        { status: 200 }
      ),
      request
    );
  } catch (err: unknown) {
    return withAiCors(
      NextResponse.json(
        {
          ok: false,
          error: "RECOMMENDATION_FEEDBACK_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Gagal menyimpan feedback rekomendasi.",
        },
        { status: 500 }
      ),
      request
    );
  }
}
