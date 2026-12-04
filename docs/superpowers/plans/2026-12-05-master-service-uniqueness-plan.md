# Master Service Uniqueness & Provider Catalog Implementation Plan

> **For agentic workers:** Implement task-by-task cleanly, keep backward compatibility with existing PHPUnit suite, verify MySQL + Next.js build after final edits.

**Goal:** Guarantee global case/whitespace-insensitive unique service names via Master Service (`service_definitions`) with inline immediate activation by Providers and clean selection UX.

---

### Task 1: Model & Database Schema Hardening (`service-service`)
- Add `normalizeCanonicalName(string $name): string`, `sanitizeDisplayName(string $name): string`, and `findGlobalDuplicate(string $name, ?string $excludeId = null): ?self` to `backend/services/service-service/app/Models/ServiceDefinition.php`.
- Create migration `backend/services/service-service/database/migrations/2026_12_05_000001_enforce_global_unique_service_definitions_normalized_name.php` to normalize rows, merge any existing case/space collisions safely, drop `subcategory_id + normalized_name` index, and enforce global `unique('normalized_name', 'uq_service_definitions_normalized_name')`.

### Task 2: Backend Controllers, Requests & Routes (`service-service`)
- Add `ServiceCatalogController::checkAvailability(Request $request)` for instant duplicate checks.
- Create `ProviderServiceDefinitionController::store(Request $request)` allowing Providers (`service.offering.create`) to create & activate (`status = 'ACTIVE'`) Master Service definitions with required `category_id` + `subcategory_id` (`JASA` eligibility verified) and `409 SERVICE_DEFINITION_DUPLICATE` guard.
- Update `AdminServiceDefinitionController::store` & `update` to enforce identical global uniqueness + normalized whitespace/case rules (`409 SERVICE_DEFINITION_DUPLICATE`).
- Update `CreateServiceOfferingRequest` (`display_name => nullable|string|max:191`) & `ProviderServiceOfferingController::store` (fallback `display_name = $definition->name`).
- Register routes in `backend/services/service-service/routes/api.php` (`GET /service-definitions/check-availability` and `POST /provider/service-definitions`) and Next.js proxy rewrites in `next.config.ts`.

### Task 3: Backend Automated Tests (`service-service`)
- Add `backend/services/service-service/tests/Feature/MasterServiceUniquenessTest.php` covering:
  1. `"Pensil"` vs `"pensil"` vs `"  PENSIL   "` duplicate rejection across different categories/subcategories.
  2. Public availability check response (`available: true/false`, `conflict` details).
  3. Provider immediate creation (`status = ACTIVE`) + duplicate `409` rejection + invalid branch rejection.
  4. Multi-provider sharing of the same Master Service (`Perbaikan Ban` used by Provider A and Provider B independently), while blocking same provider duplicate.
  5. Admin creation & update global duplicate prevention.

### Task 4: Frontend API Client & Provider Service UI (`src/lib/servioApi.ts`, `src/app/(business)/provider/services/page.tsx`)
- Update `serviceDefinitionApi` in `src/lib/servioApi.ts` (`normalizeServiceName`, `checkAvailability`, `providerCreate`).
- Update `src/app/(business)/provider/services/page.tsx`:
  - Fetch & store `apiServiceDefinitions` via `serviceDefinitionApi.list()`.
  - Replace Add Modal Steps 1-3 with dual-mode **Master Service Selector** (`SELECT_MASTER` vs `CREATE_MASTER`) including live availability check, duplicate warning banner, and one-click `"Gunakan Layanan Master Ini"` switch.
  - Lock Edit Modal Master Name / Category / Subcategory read-only with clear explanatory badge while preserving full offer customization.

### Task 5: End-to-End Verification
- Ensure XAMPP `mysqld` daemon is running cleanly, migrate main & test DBs, run `php artisan test`.
- Run `npx tsc --noEmit` and `npm run build`.
