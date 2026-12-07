import { NextResponse } from "next/server";

const ALLOWED_METHODS = "GET, POST, OPTIONS";
const ALLOWED_HEADERS = "Content-Type, Authorization, Accept, X-Request-ID";

/**
 * Applies permissive cross-origin headers for native Flutter & Flutter Web clients
 * using Authorization: Bearer tokens on /api/ai/* endpoints.
 */
export function withAiCors<T extends Response>(response: T, request?: Request): T {
  const origin = request?.headers.get("origin")?.trim() || "";
  response.headers.set("Access-Control-Allow-Origin", origin || "*");
  response.headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
  response.headers.set("Access-Control-Allow-Headers", ALLOWED_HEADERS);
  response.headers.set("Access-Control-Max-Age", "86400");

  if (origin) {
    const existingVary = response.headers.get("Vary") || "";
    const varyTokens = existingVary
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!varyTokens.some((t) => t.toLowerCase() === "origin")) {
      varyTokens.push("Origin");
      response.headers.set("Vary", varyTokens.join(", "));
    }
  }

  return response;
}

/**
 * Handles CORS preflight OPTIONS requests with HTTP 204 No Content.
 */
export function handleAiCorsPreflight(request?: Request): NextResponse {
  return withAiCors(new NextResponse(null, { status: 204 }), request);
}
