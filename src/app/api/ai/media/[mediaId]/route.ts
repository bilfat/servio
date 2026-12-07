import { NextRequest, NextResponse } from "next/server";
import { handleAiCorsPreflight, withAiCors } from "@/lib/aiDiagnosis/cors";
import { getMediaRecordById } from "@/lib/aiDiagnosis/db";
import { readAiMediaBuffer } from "@/lib/aiDiagnosis/mediaStorage";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: NextRequest) {
  return handleAiCorsPreflight(request);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ mediaId: string }> }
) {
  try {
    const { mediaId } = await context.params;
    const cleanId = String(mediaId || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
    if (!cleanId) {
      return withAiCors(
        NextResponse.json({ error: "MEDIA_NOT_FOUND" }, { status: 404 }),
        request
      );
    }

    const rec = await getMediaRecordById(cleanId);
    if (!rec) {
      return withAiCors(
        NextResponse.json({ error: "MEDIA_NOT_FOUND" }, { status: 404 }),
        request
      );
    }

    const buf = await readAiMediaBuffer(rec.storagePath);
    if (!buf) {
      return withAiCors(
        NextResponse.json({ error: "MEDIA_FILE_MISSING" }, { status: 404 }),
        request
      );
    }

    return withAiCors(
      new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type": rec.mimeType || "image/jpeg",
          "Content-Length": String(buf.length),
          "Cache-Control": "private, max-age=86400",
        },
      }),
      request
    );
  } catch {
    return withAiCors(
      NextResponse.json({ error: "MEDIA_READ_ERROR" }, { status: 500 }),
      request
    );
  }
}

