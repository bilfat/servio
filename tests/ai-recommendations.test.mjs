import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const srcRoot = path.join(repoRoot, "src");

function resolveTsFile(candidateBase) {
  const candidates = [
    candidateBase,
    `${candidateBase}.ts`,
    `${candidateBase}.tsx`,
    `${candidateBase}.js`,
    `${candidateBase}.mjs`,
    path.join(candidateBase, "index.ts"),
    path.join(candidateBase, "index.tsx"),
    path.join(candidateBase, "index.js"),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return pathToFileURL(filePath).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(srcRoot, specifier.slice(2));
      const resolved = resolveTsFile(target);
      if (resolved) {
        return { url: resolved, shortCircuit: true };
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL &&
      context.parentURL.startsWith("file://")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      if (parentDir.startsWith(srcRoot)) {
        const target = path.resolve(parentDir, specifier);
        const resolved = resolveTsFile(target);
        if (resolved) {
          return { url: resolved, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const SAMPLE_SERVICES = [
  {
    id: "svc-ac-1",
    title: "Cuci AC Split & Cek Freon",
    description: "Pembersihan unit indoor/outdoor AC split serta pengecekan tekanan freon.",
    providerName: "Mitra Sejuk Bandung",
    providerOrgId: "org-1",
    categoryName: "AC & Pendingin",
    subcategoryName: "Perawatan AC",
    priceModel: "RANGE",
    minPriceIdr: 85000,
    maxPriceIdr: 150000,
    estimatedCostLabel: "Rp 85.000 – Rp 150.000",
    durationLabel: "1–2 Jam",
    warrantyLabel: "Garansi 14 Hari",
    primaryMediaUrl: null,
    bookingUrl: "/bookings/new?serviceId=svc-ac-1",
    sourceMethod: "HTTP_API",
  },
  {
    id: "svc-listrik-1",
    title: "Pengecekan Panel MCB & Instalasi Listrik",
    description: "Inspeksi panel MCB, grounding, dan jalur listrik rumah.",
    providerName: "Mitra Listrik Prima",
    providerOrgId: "org-2",
    categoryName: "Kelistrikan",
    subcategoryName: "Instalasi & Panel",
    priceModel: "RANGE",
    minPriceIdr: 120000,
    maxPriceIdr: 250000,
    estimatedCostLabel: "Rp 120.000 – Rp 250.000",
    durationLabel: "1–2 Jam",
    warrantyLabel: "Garansi 30 Hari",
    primaryMediaUrl: null,
    bookingUrl: "/bookings/new?serviceId=svc-listrik-1",
    sourceMethod: "HTTP_API",
  },
];

const SAMPLE_PRODUCTS = [
  {
    id: "prd-filter-1",
    name: "Filter Udara AC Split Carbon 1 PK",
    brandName: "Daikin OEM",
    description: "Filter pengganti anti-debu untuk unit AC split 0.5–1.5 PK.",
    categoryName: "Suku Cadang AC",
    subcategoryName: "Filter AC",
    merchantName: "Toko Dingin Jaya",
    priceMinIdr: 65000,
    priceMaxIdr: 75000,
    priceLabel: "Rp 65.000 – Rp 75.000",
    totalStock: 12,
    availability: "IN_STOCK",
    variantSummary: "1 PK",
    primaryMediaUrl: null,
    productUrl: "/products/prd-filter-1",
    sourceMethod: "HTTP_API",
  },
];

test("cors.ts: sets CORS headers with echoed Origin or wildcard and handles OPTIONS 204", async () => {
  const { withAiCors, handleAiCorsPreflight } = await import("@/lib/aiDiagnosis/cors");

  const reqWithOrigin = new Request("http://localhost:3000/api/ai/recommendations", {
    method: "GET",
    headers: { Origin: "https://mobile-web.servio.id" },
  });
  const baseRes = new Response(JSON.stringify({ ok: true }), { status: 200 });
  const corsRes = withAiCors(baseRes, reqWithOrigin);
  assert.equal(corsRes.headers.get("Access-Control-Allow-Origin"), "https://mobile-web.servio.id");
  assert.match(corsRes.headers.get("Access-Control-Allow-Headers") || "", /Authorization/);
  assert.match(corsRes.headers.get("Access-Control-Allow-Headers") || "", /Content-Type/);
  assert.match(corsRes.headers.get("Access-Control-Allow-Methods") || "", /OPTIONS/);

  const reqNoOrigin = new Request("http://localhost:3000/api/ai/recommendations", {
    method: "GET",
  });
  const wildcardRes = withAiCors(new Response(null, { status: 200 }), reqNoOrigin);
  assert.equal(wildcardRes.headers.get("Access-Control-Allow-Origin"), "*");

  const preflight = handleAiCorsPreflight(reqWithOrigin);
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), "https://mobile-web.servio.id");
  assert.match(preflight.headers.get("Access-Control-Allow-Methods") || "", /GET/);
  assert.match(preflight.headers.get("Access-Control-Allow-Methods") || "", /POST/);
});

test("recommendations.ts: Gemini mocked personalization + Bearer enrichment + strict hallucinated ID filtering", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-gemini-key-recommendations";

  try {
    const { generateSmartRecommendations } = await import("@/lib/aiDiagnosis/recommendations");
    const observedCalls = [];

    const mockFetch = async (url, init = {}) => {
      const targetUrl = String(url);
      observedCalls.push({ url: targetUrl, headers: init.headers || {} });

      if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/auth/me")) {
        return new Response(
          JSON.stringify({
            status: "success",
            data: { user: { id: "cust-001" } },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/me/favorites")) {
        return new Response(
          JSON.stringify({
            status: "success",
            data: {
              items: [
                {
                  id: "fav-1",
                  target_type: "SERVICE",
                  target_id: "svc-ac-1",
                  title_snapshot: "Cuci AC Split & Cek Freon",
                  category_snapshot: "AC & Pendingin",
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (targetUrl.startsWith("http://127.0.0.1:8007/api/v1/order-jasa/orders")) {
        return new Response(
          JSON.stringify({
            status: "success",
            data: [
              {
                id: "ord-1",
                service_offering_id: "svc-ac-1",
                complaint_text: "AC kurang dingin di kamar utama",
                service_snapshot: {
                  title: "Cuci AC Split & Cek Freon",
                  categoryName: "AC & Pendingin",
                },
                address_snapshot: { city: "Bandung" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (targetUrl.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  role: "model",
                  parts: [
                    {
                      text: JSON.stringify({
                        items: [
                          {
                            assetName: "AC Split Kamar Utama",
                            title: "Jadwalkan Cuci AC Berkala",
                            rationale: "Menjaga efisiensi pendinginan di Bandung dan mencegah kebocoran air.",
                            estimatedSavingsIdr: 75000,
                            linkedServiceId: "svc-ac-1",
                            linkedProductId: null,
                            targetType: "SERVICE",
                            category: "AC & Pendingin",
                          },
                          {
                            assetName: "Unit Halusinasi",
                            title: "Servis Fiktif dari Halusinasi AI",
                            rationale: "Tidak ada di katalog.",
                            estimatedSavingsIdr: 99999,
                            linkedServiceId: "svc-hallucinated-999",
                            linkedProductId: "prd-hallucinated-888",
                            targetType: "SERVICE",
                            category: "Fiktif",
                          },
                          {
                            assetName: "Filter AC Split",
                            title: "Ganti Filter Karbon AC",
                            rationale: "Sirkulasi udara lebih bersih dan beban kompresor lebih ringan.",
                            estimatedSavingsIdr: 35000,
                            linkedServiceId: null,
                            linkedProductId: "prd-filter-1",
                            targetType: "PRODUCT",
                            category: "Suku Cadang AC",
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      throw new Error(`Unexpected fetch URL: ${targetUrl}`);
    };

    const result = await generateSmartRecommendations({
      bearerToken: "bearer-token-cust-001",
      limit: 4,
      fetchImpl: mockFetch,
      catalogServices: SAMPLE_SERVICES,
      catalogProducts: SAMPLE_PRODUCTS,
    });

    assert.equal(result.ok, true);
    assert.equal(result.providerMode, "GEMINI");
    assert.equal(result.capability.geminiReady, true);

    const favCall = observedCalls.find((c) => c.url.includes(":8001/api/v1/me/favorites"));
    const orderCall = observedCalls.find((c) => c.url.includes(":8007/api/v1/order-jasa/orders"));
    assert.ok(favCall, "Expected favorites enrichment request");
    assert.ok(orderCall, "Expected orders enrichment request");
    assert.equal(favCall.headers.Authorization || favCall.headers.authorization, "Bearer bearer-token-cust-001");

    const allServiceIds = result.items.map((i) => i.linkedServiceId).filter(Boolean);
    const allProductIds = result.items.map((i) => i.linkedProductId).filter(Boolean);
    assert.ok(!allServiceIds.includes("svc-hallucinated-999"), "Hallucinated service ID must be dropped");
    assert.ok(!allProductIds.includes("prd-hallucinated-888"), "Hallucinated product ID must be dropped");
    assert.ok(allServiceIds.includes("svc-ac-1"), "Grounded service ID should remain");
    assert.ok(allProductIds.includes("prd-filter-1"), "Grounded product ID should remain");

    for (const item of result.items) {
      assert.equal(typeof item.id, "string");
      assert.ok(item.id.length > 0);
      assert.equal(typeof item.assetName, "string");
      assert.equal(typeof item.title, "string");
      assert.equal(typeof item.rationale, "string");
      assert.equal(typeof item.estimatedSavingsIdr, "number");
      assert.ok(item.targetType === "SERVICE" || item.targetType === "PRODUCT");
      assert.equal(typeof item.category, "string");
      assert.ok(item.feedback === null || typeof item.feedback === "boolean");
    }
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("recommendations.ts: Gemini 429 error & 401 enrichment errors fall back deterministically to RULE_FALLBACK", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-gemini-key-429";

  try {
    const { generateSmartRecommendations } = await import("@/lib/aiDiagnosis/recommendations");

    const mockFetch = async (url) => {
      const targetUrl = String(url);
      if (targetUrl.startsWith("http://127.0.0.1:8001/") || targetUrl.startsWith("http://127.0.0.1:8007/")) {
        return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 });
      }
      if (targetUrl.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({ error: { message: "Quota exceeded (429)" } }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        );
      }
      throw new Error(`Unexpected fetch URL: ${targetUrl}`);
    };

    const result = await generateSmartRecommendations({
      city: "Jakarta",
      symptoms: "AC menetes dan bau lembap",
      bearerToken: "expired-token",
      limit: 3,
      fetchImpl: mockFetch,
      catalogServices: SAMPLE_SERVICES,
      catalogProducts: SAMPLE_PRODUCTS,
    });

    assert.equal(result.ok, true);
    assert.equal(result.providerMode, "RULE_FALLBACK");
    assert.ok(result.items.length >= 1 && result.items.length <= 3);
    assert.ok(
      result.items.some((i) => i.linkedServiceId === "svc-ac-1"),
      "Rule fallback should match AC service for AC symptoms"
    );
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("recommendations.ts: missing API key triggers RULE_FALLBACK cleanly even with empty catalog", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const { clearRamGeminiKey } = await import("@/lib/aiDiagnosis/runtimeConfig");
    clearRamGeminiKey("test");
    const { generateSmartRecommendations } = await import("@/lib/aiDiagnosis/recommendations");

    const resultWithCatalog = await generateSmartRecommendations({
      city: "Surabaya",
      limit: 2,
      catalogServices: SAMPLE_SERVICES,
      catalogProducts: SAMPLE_PRODUCTS,
    });

    assert.equal(resultWithCatalog.ok, true);
    assert.equal(resultWithCatalog.providerMode, "RULE_FALLBACK");
    assert.equal(resultWithCatalog.items.length, 2);

    const resultEmptyCatalog = await generateSmartRecommendations({
      city: "Surabaya",
      limit: 3,
      catalogServices: [],
      catalogProducts: [],
    });

    assert.equal(resultEmptyCatalog.ok, true);
    assert.equal(resultEmptyCatalog.providerMode, "RULE_FALLBACK");
    assert.ok(resultEmptyCatalog.items.length >= 1);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("recommendations feedback persistence + API route handlers + CORS on all /api/ai/* routes", async () => {
  const { NextRequest } = await import("next/server");
  const recFeedbackRoute = await import("@/app/api/ai/recommendations/feedback/route");
  const recRoute = await import("@/app/api/ai/recommendations/route");
  const diagnoseRoute = await import("@/app/api/ai/diagnose/route");
  const feedbackRoute = await import("@/app/api/ai/feedback/route");
  const sessionRoute = await import("@/app/api/ai/sessions/[sessionId]/route");
  const mediaRoute = await import("@/app/api/ai/media/[mediaId]/route");
  const { getRecommendationFeedbackMap } = await import("@/lib/aiDiagnosis/db");

  const origin = "http://localhost:8081";

  // 1. Validation error on feedback route
  const badFbReq = new NextRequest("http://localhost:3000/api/ai/recommendations/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ recommendationId: "", isHelpful: "yes" }),
  });
  const badFbRes = await recFeedbackRoute.POST(badFbReq);
  assert.equal(badFbRes.status, 400);
  assert.equal(badFbRes.headers.get("Access-Control-Allow-Origin"), origin);

  // 2. Valid feedback persistence + update toggle
  const recId = `rec-svc-${SAMPLE_SERVICES[0].id}`;
  const goodFbReq = new NextRequest("http://localhost:3000/api/ai/recommendations/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ recommendationId: recId, isHelpful: true }),
  });
  const goodFbRes = await recFeedbackRoute.POST(goodFbReq);
  assert.equal(goodFbRes.status, 200);
  assert.equal(goodFbRes.headers.get("Access-Control-Allow-Origin"), origin);
  const fbJson = await goodFbRes.json();
  assert.deepEqual(fbJson, { ok: true, recommendationId: recId, isHelpful: true });

  const fbMap = await getRecommendationFeedbackMap([recId]);
  assert.equal(fbMap[recId], true);

  const toggleFbReq = new NextRequest("http://localhost:3000/api/ai/recommendations/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ recommendationId: recId, isHelpful: false }),
  });
  const toggleFbRes = await recFeedbackRoute.POST(toggleFbReq);
  assert.equal(toggleFbRes.status, 200);
  const fbMapAfter = await getRecommendationFeedbackMap([recId]);
  assert.equal(fbMapAfter[recId], false);

  // 3. Recommendations GET, POST, and OPTIONS
  const optRecRes = await recRoute.OPTIONS(
    new NextRequest("http://localhost:3000/api/ai/recommendations", {
      method: "OPTIONS",
      headers: { Origin: origin },
    })
  );
  assert.equal(optRecRes.status, 204);
  assert.equal(optRecRes.headers.get("Access-Control-Allow-Origin"), origin);

  const getRecRes = await recRoute.GET(
    new NextRequest("http://localhost:3000/api/ai/recommendations?city=Jakarta&limit=2", {
      method: "GET",
      headers: { Origin: origin },
    })
  );
  assert.equal(getRecRes.status, 200);
  assert.equal(getRecRes.headers.get("Access-Control-Allow-Origin"), origin);
  const getRecJson = await getRecRes.json();
  assert.equal(getRecJson.ok, true);
  assert.ok(getRecJson.providerMode === "GEMINI" || getRecJson.providerMode === "RULE_FALLBACK");
  assert.ok(Array.isArray(getRecJson.items));

  const postRecRes = await recRoute.POST(
    new NextRequest("http://localhost:3000/api/ai/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({
        city: "Bandung",
        symptoms: "AC tidak dingin",
        limit: 2,
      }),
    })
  );
  assert.equal(postRecRes.status, 200);
  assert.equal(postRecRes.headers.get("Access-Control-Allow-Origin"), origin);
  const postRecJson = await postRecRes.json();
  assert.equal(postRecJson.ok, true);
  assert.ok(Array.isArray(postRecJson.items));

  // 4. Existing /api/ai/* routes OPTIONS + CORS checks
  for (const mod of [diagnoseRoute, feedbackRoute, sessionRoute, mediaRoute, recFeedbackRoute]) {
    const optRes = await mod.OPTIONS(
      new NextRequest("http://localhost:3000/api/ai/test", {
        method: "OPTIONS",
        headers: { Origin: origin },
      })
    );
    assert.equal(optRes.status, 204);
    assert.equal(optRes.headers.get("Access-Control-Allow-Origin"), origin);
  }

  const diagGetRes = await diagnoseRoute.GET(
    new NextRequest("http://localhost:3000/api/ai/diagnose", {
      method: "GET",
      headers: { Origin: origin },
    })
  );
  assert.equal(diagGetRes.status, 200);
  assert.equal(diagGetRes.headers.get("Access-Control-Allow-Origin"), origin);
  const diagJson = await diagGetRes.json();
  assert.equal(diagJson.ok, true);
});

test("recommendations.ts: partial Gemini grounding (1 valid + 1 hallucinated at limit=3) backfills to 3 grounded items", async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-gemini-key-backfill";

  try {
    const { generateSmartRecommendations } = await import("@/lib/aiDiagnosis/recommendations");

    const mockFetch = async (url) => {
      if (String(url).includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  role: "model",
                  parts: [
                    {
                      text: JSON.stringify({
                        items: [
                          {
                            assetName: "AC Split",
                            title: "Cuci AC Terjadwal",
                            rationale: "Menjaga performa unit AC.",
                            estimatedSavingsIdr: 50000,
                            linkedServiceId: "svc-ac-1",
                            linkedProductId: null,
                            targetType: "SERVICE",
                            category: "AC & Pendingin",
                          },
                          {
                            assetName: "Fiktif",
                            title: "Layanan Fiktif",
                            rationale: "Tidak ada di katalog.",
                            estimatedSavingsIdr: 10000,
                            linkedServiceId: "svc-hallucinated-999",
                            linkedProductId: null,
                            targetType: "SERVICE",
                            category: "Fiktif",
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    const result = await generateSmartRecommendations({
      city: "Jakarta",
      limit: 3,
      fetchImpl: mockFetch,
      catalogServices: SAMPLE_SERVICES,
      catalogProducts: SAMPLE_PRODUCTS,
    });

    assert.equal(result.ok, true);
    assert.equal(result.providerMode, "GEMINI");
    assert.equal(result.items.length, 3);
    assert.equal(result.items[0].linkedServiceId, "svc-ac-1");
    assert.ok(!result.items.some((i) => i.linkedServiceId === "svc-hallucinated-999"));
    assert.ok(result.items.some((i) => i.linkedServiceId === "svc-listrik-1"));
    assert.ok(result.items.some((i) => i.linkedProductId === "prd-filter-1"));
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test("Bearer user scoping: resolves /api/v1/auth/me on feedback + recommendations and prevents anonymous NULL bleed", async () => {
  const { NextRequest } = await import("next/server");
  const recFeedbackRoute = await import("@/app/api/ai/recommendations/feedback/route");
  const recRoute = await import("@/app/api/ai/recommendations/route");
  const { getRecommendationFeedbackMap, saveRecommendationFeedback } = await import(
    "@/lib/aiDiagnosis/db"
  );
  const { generateSmartRecommendations } = await import("@/lib/aiDiagnosis/recommendations");

  const anonRecId = `rec-svc-${SAMPLE_SERVICES[0].id}`;
  const authRecId = `rec-svc-${SAMPLE_SERVICES[1].id}`;

  // Seed anonymous (NULL) feedback on svc-ac-1
  await saveRecommendationFeedback({
    recommendationId: anonRecId,
    isHelpful: false,
    customerUserId: null,
  });

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const targetUrl = String(url);
    const authHeader =
      init?.headers && typeof init.headers === "object"
        ? init.headers.Authorization || init.headers.authorization || ""
        : "";

    if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/auth/me")) {
      if (authHeader === "Bearer valid-tok-42") {
        return new Response(
          JSON.stringify({
            status: "success",
            data: { user: { id: "user-auth-42" } },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ message: "Unauthenticated" }), { status: 401 });
    }

    if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/me/favorites")) {
      return new Response(
        JSON.stringify({ status: "success", data: { items: [] } }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (targetUrl.startsWith("http://127.0.0.1:8007/api/v1/order-jasa/orders")) {
      return new Response(
        JSON.stringify({ status: "success", data: [] }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return realFetch(url, init);
  };

  try {
    // Authenticated customer sends Bearer token + untrusted spoofed customerUserId in body
    const fbReq = new NextRequest("http://localhost:3000/api/ai/recommendations/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer valid-tok-42",
      },
      body: JSON.stringify({
        recommendationId: authRecId,
        isHelpful: true,
        customerUserId: "spoofed-user-99",
      }),
    });
    const fbRes = await recFeedbackRoute.POST(fbReq);
    assert.equal(fbRes.status, 200);

    // Verified user-auth-42 gets ONLY their own feedback; anonymous NULL on anonRecId MUST NOT bleed
    const authMap = await getRecommendationFeedbackMap([anonRecId, authRecId], "user-auth-42");
    assert.equal(authMap[authRecId], true);
    assert.equal(
      Object.prototype.hasOwnProperty.call(authMap, anonRecId),
      false,
      "Anonymous NULL feedback must not bleed into authenticated user map"
    );

    // Spoofed user ID in body must NOT have received the feedback
    const spoofMap = await getRecommendationFeedbackMap([authRecId], "spoofed-user-99");
    assert.equal(Object.prototype.hasOwnProperty.call(spoofMap, authRecId), false);

    // Anonymous map still has anonRecId = false
    const anonMap = await getRecommendationFeedbackMap([anonRecId, authRecId], null);
    assert.equal(anonMap[anonRecId], false);
    assert.equal(Object.prototype.hasOwnProperty.call(anonMap, authRecId), false);

    // generateSmartRecommendations with bearerToken resolves user-auth-42 and scopes feedback
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const recResult = await generateSmartRecommendations({
        bearerToken: "valid-tok-42",
        limit: 3,
        catalogServices: SAMPLE_SERVICES,
        catalogProducts: SAMPLE_PRODUCTS,
      });
      const acItem = recResult.items.find((i) => i.id === anonRecId);
      const listrikItem = recResult.items.find((i) => i.id === authRecId);
      assert.ok(acItem, "Expected AC item");
      assert.ok(listrikItem, "Expected Listrik item");
      assert.equal(acItem.feedback, null, "Anonymous feedback must not bleed into Bearer user");
      assert.equal(listrikItem.feedback, true, "Authenticated user feedback must hydrate");

      // Also verify GET /api/ai/recommendations accepts Bearer cleanly
      const getRes = await recRoute.GET(
        new NextRequest("http://localhost:3000/api/ai/recommendations?city=Jakarta&limit=2", {
          method: "GET",
          headers: { Authorization: "Bearer valid-tok-42" },
        })
      );
      assert.equal(getRes.status, 200);
      const getJson = await getRes.json();
      assert.equal(getJson.ok, true);
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Security: rejects untrusted body.customerUserId spoofing & rejects explicit invalid Bearer on feedback with 401", async () => {
  const { NextRequest } = await import("next/server");
  const recFeedbackRoute = await import("@/app/api/ai/recommendations/feedback/route");
  const recRoute = await import("@/app/api/ai/recommendations/route");
  const { getRecommendationFeedbackMap, saveRecommendationFeedback } = await import(
    "@/lib/aiDiagnosis/db"
  );
  const { generateSmartRecommendations, resolveBearerAuth } = await import(
    "@/lib/aiDiagnosis/recommendations"
  );

  const victimRecId = `rec-svc-${SAMPLE_SERVICES[0].id}`;
  const victimSecondRecId = `rec-svc-${SAMPLE_SERVICES[1].id}`;
  const origin = "http://localhost:8081";

  // Seed victim-id's private feedback on victimSecondRecId
  await saveRecommendationFeedback({
    recommendationId: victimSecondRecId,
    isHelpful: true,
    customerUserId: "victim-id",
  });

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const targetUrl = String(url);
    const authHeader =
      init?.headers && typeof init.headers === "object"
        ? init.headers.Authorization || init.headers.authorization || ""
        : "";

    if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/auth/me")) {
      if (authHeader === "Bearer valid-victim-token") {
        return new Response(
          JSON.stringify({ status: "success", data: { user: { id: "victim-id" } } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (authHeader === "Bearer forbidden-tok") {
        return new Response(JSON.stringify({ message: "Forbidden" }), { status: 403 });
      }
      if (authHeader === "Bearer server-err-tok") {
        return new Response(JSON.stringify({ message: "Bad Gateway" }), { status: 502 });
      }
      return new Response(JSON.stringify({ message: "Unauthenticated" }), { status: 401 });
    }

    if (targetUrl.startsWith("http://127.0.0.1:8001/api/v1/me/favorites")) {
      return new Response(JSON.stringify({ status: "success", data: { items: [] } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (targetUrl.startsWith("http://127.0.0.1:8007/api/v1/order-jasa/orders")) {
      return new Response(JSON.stringify({ status: "success", data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    return realFetch(url, init);
  };

  try {
    // 1. resolveBearerAuth status discrimination
    assert.deepEqual(await resolveBearerAuth(undefined, globalThis.fetch), {
      userId: null,
      status: "NONE",
    });
    assert.deepEqual(await resolveBearerAuth("valid-victim-token", globalThis.fetch), {
      userId: "victim-id",
      status: "VALID",
    });
    assert.deepEqual(await resolveBearerAuth("bad-tok", globalThis.fetch), {
      userId: null,
      status: "INVALID",
    });
    assert.deepEqual(await resolveBearerAuth("forbidden-tok", globalThis.fetch), {
      userId: null,
      status: "INVALID",
    });
    assert.deepEqual(await resolveBearerAuth("server-err-tok", globalThis.fetch), {
      userId: null,
      status: "UNREACHABLE",
    });
    assert.deepEqual(
      await resolveBearerAuth("any-tok", async () => {
        throw new Error("ECONNREFUSED");
      }),
      { userId: null, status: "UNREACHABLE" }
    );

    // 2. Unauthenticated POST /api/ai/recommendations/feedback with spoofed customerUserId="victim-id"
    //    must NOT write to victim-id (writes to anonymous NULL scope instead).
    const spoofWriteReq = new NextRequest(
      "http://localhost:3000/api/ai/recommendations/feedback",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify({
          recommendationId: victimRecId,
          isHelpful: false,
          customerUserId: "victim-id",
        }),
      }
    );
    const spoofWriteRes = await recFeedbackRoute.POST(spoofWriteReq);
    assert.equal(spoofWriteRes.status, 200);

    const victimMapAfterSpoof = await getRecommendationFeedbackMap(
      [victimRecId, victimSecondRecId],
      "victim-id"
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(victimMapAfterSpoof, victimRecId),
      false,
      "Unauthenticated spoofed customerUserId must NOT write into victim-id feedback"
    );
    const anonMapAfterSpoof = await getRecommendationFeedbackMap([victimRecId], null);
    assert.equal(anonMapAfterSpoof[victimRecId], false);

    // 3. Unauthenticated POST /api/ai/recommendations with spoofed customerUserId="victim-id"
    //    and direct generateSmartRecommendations({ customerUserId: "victim-id" }) must NOT read victim-id's feedback.
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const directResult = await generateSmartRecommendations({
        customerUserId: "victim-id",
        limit: 3,
        catalogServices: SAMPLE_SERVICES,
        catalogProducts: SAMPLE_PRODUCTS,
      });
      const directTarget = directResult.items.find((i) => i.id === victimSecondRecId);
      assert.ok(directTarget, "Expected second service recommendation");
      assert.equal(
        directTarget.feedback,
        null,
        "Direct generateSmartRecommendations without verified Bearer must not read victim-id feedback"
      );

      const postRecRes = await recRoute.POST(
        new NextRequest("http://localhost:3000/api/ai/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: origin },
          body: JSON.stringify({
            customerUserId: "victim-id",
            limit: 4,
          }),
        })
      );
      assert.equal(postRecRes.status, 200);
      const postRecJson = await postRecRes.json();
      const spoofReadItem = postRecJson.items.find((i) => i.id === victimSecondRecId);
      if (spoofReadItem) {
        assert.notEqual(
          spoofReadItem.feedback,
          true,
          "Unauthenticated POST /api/ai/recommendations must not hydrate victim-id feedback"
        );
      }
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }

    // 4. Explicit invalid Bearer token on POST /api/ai/recommendations/feedback returns HTTP 401 with CORS
    const invalidBearerReq = new NextRequest(
      "http://localhost:3000/api/ai/recommendations/feedback",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          Authorization: "Bearer expired-invalid-tok",
        },
        body: JSON.stringify({
          recommendationId: victimSecondRecId,
          isHelpful: false,
        }),
      }
    );
    const invalidBearerRes = await recFeedbackRoute.POST(invalidBearerReq);
    assert.equal(invalidBearerRes.status, 401);
    assert.equal(invalidBearerRes.headers.get("Access-Control-Allow-Origin"), origin);
    const invalidBearerJson = await invalidBearerRes.json();
    assert.equal(invalidBearerJson.ok, false);
    assert.equal(invalidBearerJson.error, "AI_REC_UNAUTHENTICATED");

    // Verify neither anonymous NULL nor victim-id was mutated by the rejected 401 request
    const anonSecondMap = await getRecommendationFeedbackMap([victimSecondRecId], null);
    assert.equal(Object.prototype.hasOwnProperty.call(anonSecondMap, victimSecondRecId), false);
    const victimMapFinal = await getRecommendationFeedbackMap([victimSecondRecId], "victim-id");
    assert.equal(victimMapFinal[victimSecondRecId], true);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test.after(async () => {
  try {
    const { closeAiPool, getAiPool } = await import("@/lib/aiDiagnosis/db");
    try {
      const pool = await getAiPool();
      await pool.query(
        "DELETE FROM ai_recommendation_feedback WHERE recommendation_id IN (?, ?) OR customer_user_id IN (?, ?, ?)",
        [
          `rec-svc-${SAMPLE_SERVICES[0].id}`,
          `rec-svc-${SAMPLE_SERVICES[1].id}`,
          "user-auth-42",
          "spoofed-user-99",
          "victim-id",
        ]
      );
    } catch {
      // Ignore if MySQL is unavailable in isolated test env
    }
    await closeAiPool();
  } catch {
    // Ignore cleanup errors
  }

  const devPools = globalThis.__servioDevPools;
  if (devPools instanceof Map) {
    for (const pool of devPools.values()) {
      await pool.end().catch(() => {});
    }
    devPools.clear();
  }
});
