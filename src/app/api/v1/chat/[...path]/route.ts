import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CHAT_SERVICE_BASE_URL = (
  process.env.CHAT_INTERNAL_BASE_URL || "http://127.0.0.1:8009"
).replace(/\/+$/, "");

const FORWARDED_ACTOR_HEADERS = [
  "x-actor-user-id",
  "x-actor-role",
  "x-actor-name",
  "x-actor-avatar",
  "x-actor-org-id",
  "x-user-id",
  "x-user-role",
  "x-org-id",
] as const;

function resolveGatewayKey(): string {
  return (
    process.env.CHAT_GATEWAY_KEY ||
    process.env.SERVICE_GATEWAY_KEY ||
    process.env.AFTER_SALES_GATEWAY_KEY ||
    (process.env.NODE_ENV === "production" ? "" : "servio_local_gateway_key_2026")
  );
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

  const targetUrl = `${CHAT_SERVICE_BASE_URL}/api/v1/chat/${path.join("/")}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  forwardHeaders.set("Accept", request.headers.get("accept") || "application/json");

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

  for (const headerName of FORWARDED_ACTOR_HEADERS) {
    const val = request.headers.get(headerName);
    if (val) {
      forwardHeaders.set(headerName, val);
    }
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    forwardHeaders.set("Authorization", authHeader);
  } else if (!forwardHeaders.has("x-actor-user-id") && !forwardHeaders.has("x-user-id")) {
    const sessionToken =
      request.cookies.get("servio_token")?.value ||
      request.cookies.get("servio_session")?.value;
    if (sessionToken) {
      forwardHeaders.set("Authorization", `Bearer ${sessionToken}`);
    }
  }

  const gatewayKey = resolveGatewayKey();
  if (gatewayKey) {
    forwardHeaders.set("X-Gateway-Key", gatewayKey);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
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
