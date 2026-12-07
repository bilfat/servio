import { searchProductsFromDb, searchServicesFromDb } from "./catalogTools";
import { getRecommendationFeedbackMap } from "./db";
import {
  getPublicAiCapability,
  getRuntimeConfigStateSnapshot,
  resolveActiveGeminiKey,
} from "./runtimeConfig";
import type {
  RecommendedProductCard,
  RecommendedServiceCard,
} from "./types";

const AUTH_ME_ENDPOINT = "http://127.0.0.1:8001/api/v1/auth/me";
const FAVORITES_ENDPOINT = "http://127.0.0.1:8001/api/v1/me/favorites";
const ORDERS_ENDPOINT = "http://127.0.0.1:8007/api/v1/order-jasa/orders?limit=5";
const ENRICHMENT_TIMEOUT_MS = 1200;
const GEMINI_TIMEOUT_MS = 8000;

export interface SmartRecommendationDto {
  id: string;
  assetName: string;
  title: string;
  rationale: string;
  estimatedSavingsIdr: number;
  linkedServiceId: string | null;
  linkedProductId: string | null;
  targetType: "SERVICE" | "PRODUCT";
  category: string;
  feedback: boolean | null;
}

export interface SmartRecommendationInput {
  city?: string;
  symptoms?: string;
  recentServiceIds?: string[];
  recentProductIds?: string[];
  favoriteTargetIds?: string[];
  bearerToken?: string;
  limit?: number;
  fetchImpl?: typeof fetch;
  catalogServices?: RecommendedServiceCard[];
  catalogProducts?: RecommendedProductCard[];
}

export interface SmartRecommendationResult {
  ok: true;
  providerMode: "GEMINI" | "RULE_FALLBACK";
  capability: ReturnType<typeof getPublicAiCapability>;
  items: SmartRecommendationDto[];
}

interface CustomerContext {
  city: string;
  symptoms: string;
  favoriteTargetIds: string[];
  recentServiceIds: string[];
  recentProductIds: string[];
  contextNotes: string[];
}

interface RawGeminiRecommendationItem {
  assetName?: unknown;
  title?: unknown;
  rationale?: unknown;
  estimatedSavingsIdr?: unknown;
  linkedServiceId?: unknown;
  linkedProductId?: unknown;
  targetType?: unknown;
  category?: unknown;
}

function normalizeBearerToken(raw?: string): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  return trimmed.replace(/^Bearer\s+/i, "").trim() || null;
}

function normalizeIdList(ids?: string[]): string[] {
  if (!Array.isArray(ids)) return [];
  return Array.from(
    new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))
  ).slice(0, 20);
}

async function fetchJsonShortTimeout(
  fetchFn: typeof fetch,
  url: string,
  bearerToken: string,
  timeoutMs = ENRICHMENT_TIMEOUT_MS
): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${bearerToken}`,
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export type BearerAuthStatus = "NONE" | "VALID" | "INVALID" | "UNREACHABLE";

export interface BearerAuthResult {
  userId: string | null;
  status: BearerAuthStatus;
}

/**
 * Resolves verified customer user ID and auth status from a Bearer token
 * via identity-service `/api/v1/auth/me`.
 */
export async function resolveBearerAuth(
  bearerToken?: string | null,
  fetchImpl: typeof fetch = fetch
): Promise<BearerAuthResult> {
  const token = normalizeBearerToken(bearerToken || undefined);
  if (!token) {
    return { userId: null, status: "NONE" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ENRICHMENT_TIMEOUT_MS);
  try {
    const res = await fetchImpl(AUTH_ME_ENDPOINT, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (res.status === 401 || res.status === 403) {
      return { userId: null, status: "INVALID" };
    }
    if (!res.ok) {
      return { userId: null, status: "UNREACHABLE" };
    }

    const payload = await res.json().catch(() => null);
    if (!payload || typeof payload !== "object") {
      return { userId: null, status: "UNREACHABLE" };
    }

    const root = payload as Record<string, unknown>;
    const data =
      root.data && typeof root.data === "object"
        ? (root.data as Record<string, unknown>)
        : null;
    const userObj =
      (data?.user && typeof data.user === "object"
        ? (data.user as Record<string, unknown>)
        : null) ||
      (root.user && typeof root.user === "object"
        ? (root.user as Record<string, unknown>)
        : null);

    const rawId = userObj?.id ?? data?.id ?? root.id;
    const cleanId =
      rawId !== null && rawId !== undefined
        ? String(rawId).trim().slice(0, 100)
        : "";
    if (!cleanId) {
      return { userId: null, status: "INVALID" };
    }
    return { userId: cleanId, status: "VALID" };
  } catch {
    return { userId: null, status: "UNREACHABLE" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolves verified customer user ID from a Bearer token via identity-service /auth/me.
 * Returns null if token is missing, invalid (401/403), or identity-service is unreachable.
 */
export async function resolveBearerUserId(
  bearerToken?: string | null,
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  const result = await resolveBearerAuth(bearerToken, fetchImpl);
  return result.userId;
}

async function enrichCustomerContext(
  input: SmartRecommendationInput,
  fetchFn: typeof fetch
): Promise<CustomerContext> {
  const token = normalizeBearerToken(input.bearerToken);
  let city = String(input.city || "").trim();
  const symptoms = String(input.symptoms || "").trim();
  const favoriteSet = new Set(normalizeIdList(input.favoriteTargetIds));
  const recentSvcSet = new Set(normalizeIdList(input.recentServiceIds));
  const recentProdSet = normalizeIdList(input.recentProductIds);
  const contextNotes: string[] = [];

  if (token) {
    const shouldFetchFavs = input.favoriteTargetIds === undefined;
    const shouldFetchOrders = input.recentServiceIds === undefined;

    const [favPayload, orderPayload] = await Promise.all([
      shouldFetchFavs
        ? fetchJsonShortTimeout(fetchFn, FAVORITES_ENDPOINT, token)
        : Promise.resolve(null),
      shouldFetchOrders
        ? fetchJsonShortTimeout(fetchFn, ORDERS_ENDPOINT, token)
        : Promise.resolve(null),
    ]);

    if (favPayload && typeof favPayload === "object") {
      const dataObj = (favPayload as Record<string, unknown>).data;
      const favItems = Array.isArray((dataObj as Record<string, unknown> | undefined)?.items)
        ? ((dataObj as Record<string, unknown>).items as Record<string, unknown>[])
        : Array.isArray(dataObj)
          ? (dataObj as Record<string, unknown>[])
          : [];

      for (const fav of favItems.slice(0, 10)) {
        const targetId = String(fav.target_id || fav.targetId || "").trim();
        const titleSnap = String(fav.title_snapshot || fav.title || "").trim();
        const catSnap = String(fav.category_snapshot || fav.category || "").trim();
        if (targetId) favoriteSet.add(targetId);
        if (titleSnap) {
          contextNotes.push(
            catSnap ? `Favorit: ${titleSnap} (${catSnap})` : `Favorit: ${titleSnap}`
          );
        }
      }
    }

    if (orderPayload && typeof orderPayload === "object") {
      const dataField = (orderPayload as Record<string, unknown>).data;
      const orders = Array.isArray(dataField)
        ? (dataField as Record<string, unknown>[])
        : Array.isArray((dataField as Record<string, unknown> | undefined)?.items)
          ? ((dataField as Record<string, unknown>).items as Record<string, unknown>[])
          : [];

      for (const ord of orders.slice(0, 5)) {
        const svcId = String(
          ord.service_offering_id || ord.serviceOfferingId || ""
        ).trim();
        if (svcId) recentSvcSet.add(svcId);

        const svcSnap = (ord.service_snapshot || {}) as Record<string, unknown>;
        const addrSnap = (ord.address_snapshot || {}) as Record<string, unknown>;
        const title = String(svcSnap.title || svcSnap.name || "").trim();
        const complaint = String(ord.complaint_text || "").trim();
        const orderCity = String(addrSnap.city || "").trim();

        if (!city && orderCity) city = orderCity;
        if (title || complaint) {
          contextNotes.push(
            `Riwayat order: ${title || "Layanan"}${complaint ? ` - ${complaint.slice(0, 80)}` : ""}`
          );
        }
      }
    }
  }

  return {
    city,
    symptoms,
    favoriteTargetIds: Array.from(favoriteSet),
    recentServiceIds: Array.from(recentSvcSet),
    recentProductIds: recentProdSet,
    contextNotes: contextNotes.slice(0, 8),
  };
}

async function loadCandidateCatalog(input: SmartRecommendationInput): Promise<{
  services: RecommendedServiceCard[];
  products: RecommendedProductCard[];
}> {
  if (input.catalogServices !== undefined || input.catalogProducts !== undefined) {
    return {
      services: input.catalogServices || [],
      products: input.catalogProducts || [],
    };
  }

  const [svcRes, prodRes] = await Promise.all([
    searchServicesFromDb({ query: "", limit: 30 }),
    searchProductsFromDb({ query: "", limit: 30 }),
  ]);

  const query = String(input.symptoms || "").trim();
  if (!query) {
    return { services: svcRes.items, products: prodRes.items };
  }

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return { services: svcRes.items, products: prodRes.items };
  }

  const sortedServices = [...svcRes.items].sort((a, b) => {
    const scoreA = scoreCatalogTokens(
      `${a.title} ${a.description || ""} ${a.categoryName} ${a.subcategoryName}`,
      tokens
    );
    const scoreB = scoreCatalogTokens(
      `${b.title} ${b.description || ""} ${b.categoryName} ${b.subcategoryName}`,
      tokens
    );
    return scoreB - scoreA;
  });

  const sortedProducts = [...prodRes.items].sort((a, b) => {
    const scoreA = scoreCatalogTokens(
      `${a.name} ${a.brandName} ${a.description || ""} ${a.categoryName}`,
      tokens
    );
    const scoreB = scoreCatalogTokens(
      `${b.name} ${b.brandName} ${b.description || ""} ${b.categoryName}`,
      tokens
    );
    return scoreB - scoreA;
  });

  return {
    services: sortedServices,
    products: sortedProducts,
  };
}

function tryParseGeminiRecommendations(rawText: string): RawGeminiRecommendationItem[] | null {
  const cleaned = String(rawText || "").trim();
  if (!cleaned) return null;

  const withoutFences = cleaned
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryDecode = (text: string): unknown | null => {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  };

  let parsed = tryDecode(withoutFences);
  if (!parsed) {
    const startObj = withoutFences.indexOf("{");
    const endObj = withoutFences.lastIndexOf("}");
    if (startObj >= 0 && endObj > startObj) {
      parsed = tryDecode(withoutFences.slice(startObj, endObj + 1));
    }
  }

  if (!parsed) return null;
  if (Array.isArray(parsed)) return parsed as RawGeminiRecommendationItem[];
  if (typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)) {
    return (parsed as { items: RawGeminiRecommendationItem[] }).items;
  }
  return null;
}

function buildGeminiPrompt(
  ctx: CustomerContext,
  services: RecommendedServiceCard[],
  products: RecommendedProductCard[],
  limit: number
): string {
  const candidateServices = services.slice(0, 15).map((s) => ({
    id: s.id,
    title: s.title,
    category: s.categoryName,
    minPriceIdr: s.minPriceIdr ?? 0,
  }));
  const candidateProducts = products.slice(0, 15).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.categoryName,
    priceMinIdr: p.priceMinIdr ?? 0,
  }));

  return JSON.stringify(
    {
      task: "Hasilkan rekomendasi perawatan preventif / paket hemat rumah & elektronik yang dipersonalisasi dalam Bahasa Indonesia.",
      rules: [
        `Kembalikan maksimal ${limit} item pada key "items".`,
        "WAJIB gunakan hanya ID asli dari daftar services atau products di bawah.",
        "Jangan pernah mengarang ID di luar daftar. Jika rekomendasi berupa jasa, isi linkedServiceId dari services[].id dan set targetType='SERVICE'. Jika produk/sparepart, isi linkedProductId dari products[].id dan set targetType='PRODUCT'.",
        "estimatedSavingsIdr adalah estimasi penghematan biaya perbaikan jangka panjang dalam Rupiah (bilangan bulat >= 0).",
      ],
      customerContext: {
        city: ctx.city || null,
        symptoms: ctx.symptoms || null,
        favoriteTargetIds: ctx.favoriteTargetIds,
        recentServiceIds: ctx.recentServiceIds,
        recentProductIds: ctx.recentProductIds,
        notes: ctx.contextNotes,
      },
      catalog: {
        services: candidateServices,
        products: candidateProducts,
      },
      outputSchema: {
        items: [
          {
            assetName: "Nama perangkat/aset singkat",
            title: "Judul rekomendasi singkat",
            rationale: "Alasan personal 1-2 kalimat",
            estimatedSavingsIdr: 50000,
            linkedServiceId: "uuid-atau-null",
            linkedProductId: "uuid-atau-null",
            targetType: "SERVICE | PRODUCT",
            category: "Nama kategori",
          },
        ],
      },
    },
    null,
    2
  );
}

async function callGeminiRecommendations(params: {
  apiKey: string;
  model: string;
  prompt: string;
  fetchFn: typeof fetch;
}): Promise<RawGeminiRecommendationItem[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      params.model
    )}:generateContent`;

    const res = await params.fetchFn(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: params.prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.3,
          maxOutputTokens: 1200,
        },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) return null;
    const json = (await res.json().catch(() => null)) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    } | null;

    const rawText = (json?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("\n")
      .trim();

    return tryParseGeminiRecommendations(rawText);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function groundGeminiItems(params: {
  rawItems: RawGeminiRecommendationItem[];
  servicesById: Map<string, RecommendedServiceCard>;
  productsById: Map<string, RecommendedProductCard>;
  limit: number;
}): SmartRecommendationDto[] {
  const grounded: SmartRecommendationDto[] = [];
  const seenRecIds = new Set<string>();

  for (const raw of params.rawItems) {
    if (!raw || typeof raw !== "object") continue;

    const rawSvcId =
      typeof raw.linkedServiceId === "string" ? raw.linkedServiceId.trim() : "";
    const rawProdId =
      typeof raw.linkedProductId === "string" ? raw.linkedProductId.trim() : "";

    const validSvc = rawSvcId ? params.servicesById.get(rawSvcId) || null : null;
    const validProd = rawProdId ? params.productsById.get(rawProdId) || null : null;

    if (!validSvc && !validProd) {
      continue;
    }

    const preferProduct =
      String(raw.targetType || "").toUpperCase() === "PRODUCT" && Boolean(validProd);
    const targetType: "SERVICE" | "PRODUCT" =
      preferProduct || !validSvc ? "PRODUCT" : "SERVICE";

    const linkedServiceId = validSvc ? validSvc.id : null;
    const linkedProductId = validProd ? validProd.id : null;
    const id =
      targetType === "SERVICE" && linkedServiceId
        ? `rec-svc-${linkedServiceId}`
        : `rec-prd-${linkedProductId}`;

    if (seenRecIds.has(id)) continue;
    seenRecIds.add(id);

    const defaultTitle = validSvc?.title || validProd?.name || "Rekomendasi Perawatan";
    const defaultCategory =
      validSvc?.categoryName || validProd?.categoryName || "Perawatan Rumah";

    const title = String(raw.title || "").trim() || defaultTitle;
    const assetName = String(raw.assetName || "").trim() || defaultCategory;
    const rationale =
      String(raw.rationale || "").trim() ||
      `Perawatan preventif terjadwal untuk menjaga performa ${assetName}.`;
    const category = String(raw.category || "").trim() || defaultCategory;
    const parsedSavings = Number(raw.estimatedSavingsIdr);
    const estimatedSavingsIdr = Number.isFinite(parsedSavings)
      ? Math.max(0, Math.round(parsedSavings))
      : 35000;

    grounded.push({
      id,
      assetName,
      title,
      rationale,
      estimatedSavingsIdr,
      linkedServiceId,
      linkedProductId,
      targetType,
      category,
      feedback: null,
    });

    if (grounded.length >= params.limit) break;
  }

  return grounded;
}

function scoreCatalogTokens(haystack: string, tokens: string[]): number {
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) score += 5;
  }
  return score;
}

function estimateSavings(basePrice: number | null | undefined, fallbackIdr: number): number {
  const num = Number(basePrice || 0);
  if (!Number.isFinite(num) || num <= 0) return fallbackIdr;
  return Math.max(15000, Math.round((num * 0.35) / 5000) * 5000);
}

function buildRuleFallbackRecommendations(params: {
  ctx: CustomerContext;
  services: RecommendedServiceCard[];
  products: RecommendedProductCard[];
  limit: number;
}): SmartRecommendationDto[] {
  const favSet = new Set(params.ctx.favoriteTargetIds);
  const recentSvcSet = new Set(params.ctx.recentServiceIds);
  const recentProdSet = new Set(params.ctx.recentProductIds);
  const tokens = params.ctx.symptoms
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const citySuffix = params.ctx.city ? ` di ${params.ctx.city}` : "";

  type ScoredCandidate = { score: number; item: SmartRecommendationDto };
  const candidates: ScoredCandidate[] = [];

  for (const svc of params.services) {
    let score = 1;
    if (favSet.has(svc.id)) score += 20;
    if (recentSvcSet.has(svc.id)) score += 15;
    score += scoreCatalogTokens(
      `${svc.title} ${svc.description || ""} ${svc.categoryName} ${svc.subcategoryName}`,
      tokens
    );

    const rationale = favSet.has(svc.id)
      ? `Berdasarkan layanan favorit Anda, perawatan berkala ${svc.title}${citySuffix} membantu mencegah kerusakan komponen utama.`
      : recentSvcSet.has(svc.id)
        ? `Tindak lanjut preventif dari riwayat servis Anda${citySuffix} agar unit tetap hemat energi dan awet.`
        : `Jadwalkan ${svc.title}${citySuffix} untuk deteksi dini keausan dan mencegah biaya perbaikan besar.`;

    candidates.push({
      score,
      item: {
        id: `rec-svc-${svc.id}`,
        assetName: svc.subcategoryName || svc.categoryName || "Perangkat Rumah",
        title: `Perawatan Preventif: ${svc.title}`,
        rationale,
        estimatedSavingsIdr: estimateSavings(svc.minPriceIdr, 45000),
        linkedServiceId: svc.id,
        linkedProductId: null,
        targetType: "SERVICE",
        category: svc.categoryName || "Layanan Jasa",
        feedback: null,
      },
    });
  }

  for (const prod of params.products) {
    let score = 0;
    if (favSet.has(prod.id)) score += 20;
    if (recentProdSet.has(prod.id)) score += 15;
    score += scoreCatalogTokens(
      `${prod.name} ${prod.brandName} ${prod.description || ""} ${prod.categoryName}`,
      tokens
    );

    candidates.push({
      score,
      item: {
        id: `rec-prd-${prod.id}`,
        assetName: prod.subcategoryName || prod.categoryName || "Suku Cadang",
        title: `Cek & Ganti: ${prod.name}`,
        rationale: `Penggantian komponen berkala dengan ${prod.name} menjaga efisiensi unit Anda${citySuffix}.`,
        estimatedSavingsIdr: estimateSavings(prod.priceMinIdr, 30000),
        linkedServiceId: null,
        linkedProductId: prod.id,
        targetType: "PRODUCT",
        category: prod.categoryName || "Suku Cadang",
        feedback: null,
      },
    });
  }

  if (candidates.length > 0) {
    return candidates
      .sort((a, b) => b.score - a.score)
      .slice(0, params.limit)
      .map((c) => c.item);
  }

  const staticTemplates: SmartRecommendationDto[] = [
    {
      id: "rec-preventive-ac",
      assetName: "AC Split",
      title: "Cuci AC & Cek Tekanan Freon Berkala",
      rationale: `Pembersihan evaporator dan filter setiap 3 bulan${citySuffix} menjaga pendinginan optimal dan menghemat listrik.`,
      estimatedSavingsIdr: 65000,
      linkedServiceId: null,
      linkedProductId: null,
      targetType: "SERVICE",
      category: "AC & Pendingin",
      feedback: null,
    },
    {
      id: "rec-preventive-listrik",
      assetName: "Panel MCB & Kelistrikan",
      title: "Inspeksi Sambungan Panel MCB & Grounding",
      rationale: `Pemeriksaan berkala mencegah MCB sering turun dan melindungi perangkat elektronik rumah${citySuffix}.`,
      estimatedSavingsIdr: 80000,
      linkedServiceId: null,
      linkedProductId: null,
      targetType: "SERVICE",
      category: "Kelistrikan",
      feedback: null,
    },
    {
      id: "rec-preventive-plumbing",
      assetName: "Saluran & Pipa Air",
      title: "Pengecekan Kebocoran & Tekanan Pompa Air",
      rationale: `Deteksi dini rembesan pipa dan seal pompa menghindarkan lonjakan tagihan air dan kerusakan dinding.`,
      estimatedSavingsIdr: 55000,
      linkedServiceId: null,
      linkedProductId: null,
      targetType: "SERVICE",
      category: "Plumbing & Air",
      feedback: null,
    },
  ];

  return staticTemplates.slice(0, params.limit);
}

/**
 * Generates grounded preventive & personalized service/product recommendations
 * using Gemini REST API with deterministic RULE_FALLBACK resilience.
 */
export async function generateSmartRecommendations(
  input: SmartRecommendationInput = {}
): Promise<SmartRecommendationResult> {
  const limit = Math.min(Math.max(Number(input.limit || 4), 1), 10);
  const fetchFn = input.fetchImpl || fetch;
  const hasBearerToken = Boolean(normalizeBearerToken(input.bearerToken));

  const [ctx, catalog, bearerAuth] = await Promise.all([
    enrichCustomerContext(input, fetchFn),
    loadCandidateCatalog(input),
    hasBearerToken
      ? resolveBearerAuth(input.bearerToken, fetchFn)
      : Promise.resolve({ userId: null, status: "NONE" as const }),
  ]);

  const effectiveCustomerUserId =
    bearerAuth.status === "VALID" ? bearerAuth.userId : null;

  const servicesById = new Map(catalog.services.map((s) => [s.id, s]));
  const productsById = new Map(catalog.products.map((p) => [p.id, p]));

  let providerMode: "GEMINI" | "RULE_FALLBACK" = "RULE_FALLBACK";
  let items: SmartRecommendationDto[] = [];

  const { apiKey } = resolveActiveGeminiKey();
  const hasCatalog = catalog.services.length > 0 || catalog.products.length > 0;

  if (apiKey && hasCatalog) {
    const cfg = getRuntimeConfigStateSnapshot();
    const primaryModel = cfg.model || "gemini-3.8-flash";
    const fallbackModel =
      primaryModel === "gemini-flash-latest"
        ? "gemini-3.8-flash"
        : "gemini-flash-latest";
    const prompt = buildGeminiPrompt(ctx, catalog.services, catalog.products, limit);

    let rawItems = await callGeminiRecommendations({
      apiKey,
      model: primaryModel,
      prompt,
      fetchFn,
    });

    if (!rawItems) {
      rawItems = await callGeminiRecommendations({
        apiKey,
        model: fallbackModel,
        prompt,
        fetchFn,
      });
    }

    if (rawItems && rawItems.length > 0) {
      const grounded = groundGeminiItems({
        rawItems,
        servicesById,
        productsById,
        limit,
      });

      if (grounded.length > 0) {
        providerMode = "GEMINI";
        items = [...grounded];

        if (items.length < limit) {
          const seenIds = new Set(items.map((i) => i.id));
          const seenSvcIds = new Set(
            items.map((i) => i.linkedServiceId).filter(Boolean)
          );
          const seenProdIds = new Set(
            items.map((i) => i.linkedProductId).filter(Boolean)
          );

          const backfillCandidates = buildRuleFallbackRecommendations({
            ctx,
            services: catalog.services,
            products: catalog.products,
            limit: limit + items.length,
          });

          for (const candidate of backfillCandidates) {
            if (items.length >= limit) break;
            if (seenIds.has(candidate.id)) continue;
            if (
              candidate.linkedServiceId &&
              seenSvcIds.has(candidate.linkedServiceId)
            ) {
              continue;
            }
            if (
              candidate.linkedProductId &&
              seenProdIds.has(candidate.linkedProductId)
            ) {
              continue;
            }

            seenIds.add(candidate.id);
            if (candidate.linkedServiceId) seenSvcIds.add(candidate.linkedServiceId);
            if (candidate.linkedProductId) seenProdIds.add(candidate.linkedProductId);
            items.push(candidate);
          }
        }
      }
    }
  }

  if (items.length === 0) {
    providerMode = "RULE_FALLBACK";
    items = buildRuleFallbackRecommendations({
      ctx,
      services: catalog.services,
      products: catalog.products,
      limit,
    });
  }

  const feedbackMap = await getRecommendationFeedbackMap(
    items.map((item) => item.id),
    effectiveCustomerUserId
  );

  items = items.map((item) => ({
    ...item,
    feedback:
      typeof feedbackMap[item.id] === "boolean" ? feedbackMap[item.id] : null,
  }));

  return {
    ok: true,
    providerMode,
    capability: getPublicAiCapability(),
    items,
  };
}
