# Global Canonical Master Service Name Architecture — Design Spec

**Date:** 2026-12-05
**Status:** Approved by User (Option 1: Single Source of Truth Master Service with Instant Provider Creation)

## 1. Problem & User Requirements
1. **Single Master Service Database (`service_definitions`)**: Service names are stored centrally as canonical master entities so the exact same service cannot be duplicated under different categories, subcategories, casing, or whitespace variations.
2. **Global Case- & Whitespace-Insensitive Uniqueness**: `"Pensil"`, `"pensil"`, `"PENSIL"`, `"  Pensil  "`, and `"Cuci   AC"` vs `"Cuci AC"` normalize to identical keys (`trim` -> collapse `\s+` to single space -> `mb_strtolower(..., 'UTF-8')`) and enforce uniqueness across the **entire** `service_definitions` table regardless of `category_id` or `subcategory_id`.
3. **Multi-Provider Sharing**: Provider A and Provider B can both select the same Master Service (e.g., `"Perbaikan Ban"`) to create their own `service_offerings` with independent pricing, description, duration, photos, and warranty. One provider cannot offer the exact same Master Service twice (`SERVICE_DUPLICATE_OFFERING`).
4. **Provider Instant Master Creation**: Providers can either choose an existing Active Master Service or create a new Master Service inline. Creating a new Master requires choosing an eligible `JASA` `category_id` and `subcategory_id`, passes live availability check, immediately activates as `ACTIVE` in `service_definitions`, and immediately attaches to the provider's offering.
5. **Global Master Name Protection on Edit**: Providers cannot mutate shared Master Service names or re-bind an existing offering to another Master (`SERVICE_IMMUTABLE_FIELD`).

## 2. Backend Design (`service-service`)
- **Normalization Helper on `ServiceDefinition`**:
  - `normalizeCanonicalName(string $name): string` -> `mb_strtolower(preg_replace('/\s+/u', ' ', trim($name)) ?? '', 'UTF-8')`.
  - Clean display formatting (`trim` + collapse `\s+` -> `' '`) saved in `name`.
- **Database Migration**:
  - Backfill all existing `service_definitions.normalized_name` using the collapsed lowercased canonical helper.
  - Safely deduplicate any pre-existing name collisions (keep highest-priority active survivor, re-point `service_offerings.service_definition_id`, `service_definition_media.definition_id`, `service_definition_requests.fulfilled_definition_id`, and force-delete duplicate row so unique index creation succeeds cleanly).
  - Replace `index(['subcategory_id', 'normalized_name'])` with a **global unique index** on `normalized_name` (`uq_service_definitions_normalized_name`).
- **Endpoints**:
  - `GET /api/v1/service-definitions`: support optional `category_id`, `subcategory_id`, `search`, return enriched canonical records ordered cleanly.
  - `GET /api/v1/service-definitions/check-availability?name=...&exclude_id=...`: public/optional-auth check returning `{ available, normalized_name, conflict: { id, name, category_id, subcategory_id, status } | null }`.
  - `POST /api/v1/provider/service-definitions`: requires `service.auth:required` + `service.perm:service.offering.create` + `service.idempotency`. Validates `name`, `category_id`, `subcategory_id`, checks `CategoryServiceClient::checkEligibility` (`JASA` + `effective_active`), checks global uniqueness on `normalized_name` (including catching query constraint race conditions cleanly), returns `409 SERVICE_DEFINITION_DUPLICATE` with existing `conflict` metadata if taken, or creates `ServiceDefinition` with `status = 'ACTIVE'` (`201 SERVICE_DEFINITION_CREATED`).
  - `AdminServiceDefinitionController::{store,update}`: enforce identical `normalizeCanonicalName` + global duplicate `409 SERVICE_DEFINITION_DUPLICATE` check.
  - `ProviderServiceOfferingController::{store,update}`: `CreateServiceOfferingRequest::display_name` becomes `nullable|string|max:191` defaulting cleanly to `$definition->name` when omitted while preserving backward compatibility for existing test payloads.

## 3. Frontend & Proxy Design
- **Proxy (`next.config.ts`)**: Add rewrites for `/api/v1/provider/service-definitions` and `/api/v1/provider/service-definitions/:path*` -> `http://127.0.0.1:8004`.
- **API Client (`src/lib/servioApi.ts`)**: Add `normalizeServiceName()` matching backend canonical rules, plus `serviceDefinitionApi.checkAvailability(name)` and `serviceDefinitionApi.providerCreate(payload)`.
- **Provider Services Modal (`src/app/(business)/provider/services/page.tsx`)**:
  - Load global active `ServiceDefinition` list alongside taxonomy & offerings.
  - **Add Modal Step 1-3**:
    - Segmented mode switcher: **"Pilih dari Master Layanan"** vs **"+ Buat Nama Layanan Baru"**.
    - **Select Mode**: Searchable Master list with category filter/display, showing already-owned Masters as `"Sudah Ditawarkan"` (disabled) and selecting an available Master automatically populates & locks its Category + Subcategory cleanly.
    - **Create Mode**: Provider chooses Category + Subcategory and enters new Master Name -> debounced availability check queries backend + local loaded list. Any match regardless of casing/spacing/category displays an inline warning with conflict location and a **"Gunakan Layanan Master Ini"** quick-switch button.
  - **Edit Modal**: Render Master Service Name + Category + Subcategory as locked read-only informational fields with clear explanation about shared Master consistency, keeping pricing, survey, duration, description, photos, and warranty editable.
