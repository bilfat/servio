import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CHAT_SERVICE_BASE_URL = (
  process.env.CHAT_INTERNAL_BASE_URL || "http://127.0.0.1:8009"
).replace(/\/+$/, "");

function extractBearerToken(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1].trim() !== "") {
      return match[1].trim();
    }
  }

  const cookieToken =
    request.cookies.get("servio_token")?.value?.trim() ||
    request.cookies.get("servio_session")?.value?.trim();

  return cookieToken || null;
}

async function proxyToChatService(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0 || path.some((seg) => seg === ".." || seg === ".")) {
    return NextResponse.json(
      {
        success: false,
        code: "CHAT_INVALID_PATH",
        error: { message: "Path layanan obrolan tidak valid." },
      },
      { status: 400 }
    );
  }

  const method = request.method.toUpperCase();
  if (method === "OPTIONS") {
    return new NextResponse(null, { status: 204 });
  }

  const bearerToken = extractBearerToken(request);
  if (!bearerToken) {
    return NextResponse.json(
      {
        success: false,
        code: "CHAT_UNAUTHENTICATED",
        error: { message: "Autentikasi diperlukan untuk mengakses layanan obrolan." },
      },
      { status: 401 }
    );
  }

  const targetUrl = `${CHAT_SERVICE_BASE_URL}/api/v1/chat/${path.join("/")}${request.nextUrl.search}`;

  // Strip/never forward X-Actor-*, X-User-*, X-Org-Id, or X-Gateway-Key from external callers.
  // Only forward real session credentials and safe request metadata.
  const forwardHeaders = new Headers();
  forwardHeaders.set("Accept", request.headers.get("accept") || "application/json");
  forwardHeaders.set("Authorization", `Bearer ${bearerToken}`);

  const contentType = request.headers.get("content-type");
  if (contentType) {
    forwardHeaders.set("Content-Type", contentType);
  }

  const requestedWith = request.headers.get("x-requested-with");
  if (requestedWith) {
    forwardHeaders.set("X-Requested-With", requestedWith);
  }

  const requestId = request.headers.get("x-request-id");
  if (requestId) {
    forwardHeaders.set("X-Request-Id", requestId);
  }

  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    forwardHeaders.set("Cookie", cookieHeader);
  }

  const hasBody = method !== "GET" && method !== "HEAD";
  const bodyBuffer = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      redirect: "manual",
    });

    const responseBuffer = await upstreamResponse.arrayBuffer();
    const responseHeaders = new Headers();

    const upstreamContentType = upstreamResponse.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("Content-Type", upstreamContentType);
    }

    const upstreamRequestId = upstreamResponse.headers.get("x-request-id");
    if (upstreamRequestId) {
      responseHeaders.set("X-Request-Id", upstreamRequestId);
    }

    return new NextResponse(responseBuffer, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error("Chat BFF proxy upstream error:", err);
    return NextResponse.json(
      {
        success: false,
        code: "CHAT_BFF_UPSTREAM_UNAVAILABLE",
        error: { message: "Layanan obrolan sedang tidak tersedia." },
      },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}

export async function OPTIONS(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyToChatService(request, context);
}
