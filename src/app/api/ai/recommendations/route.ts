import { NextRequest, NextResponse } from "next/server";
import { handleAiCorsPreflight, withAiCors } from "@/lib/aiDiagnosis/cors";
import { generateSmartRecommendations } from "@/lib/aiDiagnosis/recommendations";

export const dynamic = "force-dynamic";

function extractBearerToken(request: NextRequest): string | undefined {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

function parseOptionalStringArray(val: unknown): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  return val.map((item) => String(item || "").trim()).filter(Boolean);
}

export async function OPTIONS(request: NextRequest) {
  return handleAiCorsPreflight(request);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const city = searchParams.get("city")?.trim() || undefined;
    const symptoms = searchParams.get("symptoms")?.trim() || undefined;
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit ? Number(rawLimit) : undefined;
    const bearerToken = extractBearerToken(request);

    const result = await generateSmartRecommendations({
      city,
      symptoms,
      limit: Number.isFinite(limit) ? limit : undefined,
      bearerToken,
    });

    return withAiCors(NextResponse.json(result, { status: 200 }), request);
  } catch (err: unknown) {
    return withAiCors(
      NextResponse.json(
        {
          ok: false,
          error: "RECOMMENDATIONS_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Gagal memuat rekomendasi pintar.",
        },
        { status: 500 }
      ),
      request
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    > | null;
    const payload = body && typeof body === "object" ? body : {};
    const bearerToken = extractBearerToken(request);
    const rawLimit = Number(payload.limit);

    const result = await generateSmartRecommendations({
      city:
        typeof payload.city === "string"
          ? payload.city.trim() || undefined
          : undefined,
      symptoms:
        typeof payload.symptoms === "string"
          ? payload.symptoms.trim() || undefined
          : undefined,
      recentServiceIds: parseOptionalStringArray(payload.recentServiceIds),
      recentProductIds: parseOptionalStringArray(payload.recentProductIds),
      favoriteTargetIds: parseOptionalStringArray(payload.favoriteTargetIds),
      customerUserId:
        typeof payload.customerUserId === "string"
          ? payload.customerUserId.trim() || null
          : null,
      limit: Number.isFinite(rawLimit) ? rawLimit : undefined,
      bearerToken,
    });

    return withAiCors(NextResponse.json(result, { status: 200 }), request);
  } catch (err: unknown) {
    return withAiCors(
      NextResponse.json(
        {
          ok: false,
          error: "RECOMMENDATIONS_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Gagal memproses rekomendasi pintar.",
        },
        { status: 500 }
      ),
      request
    );
  }
}
