# SERVIO — Pemodelan Sistem & Data (Use Case Diagram & ERD 9 Microservice)

Dokumen ini berisi pemodelan lengkap ekosistem **SERVIO** berdasarkan kode aktual di `backend/services/*/database/migrations`, `routes/api.php`, `src/lib/aiDiagnosis/db.ts`, dan `src/config/navigation.ts`.

## Daftar Output Diagram PNG (Hitam-Putih, Tanpa Background, Teks Saja)

### A. Use Case Diagrams (4 PNG)
- [usecase-master.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/usecase-master.png) — Overview 9 Aktor & Modul Utama Sistem
- [usecase-pelanggan-publik.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/usecase-pelanggan-publik.png) — Tamu Publik & Pelanggan (`CUSTOMER`)
- [usecase-mitra-bisnis.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/usecase-mitra-bisnis.png) — `SERVICE_PROVIDER`, `WORKER_TECHNICIAN`, `MERCHANT`, `SUPPLIER`
- [usecase-internal-ops.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/usecase-internal-ops.png) — `CUSTOMER_SUPPORT`, `FINANCE_PAYMENT_OPS`, `ADMIN_OPERATIONS`, `CEO_PRODUCT_OWNER`

### B. ERD / Skema Database (10 PNG + DBML)
- DBML Lengkap: [servio-schema.dbml](file:///d:/website%20latihan/servio_web_13/docs/modeling/servio-schema.dbml)
- [erd-cross-service-overview.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-cross-service-overview.png) — Relasi Entitas Inti Lintas 9 Microservice + AI DB
- [erd-01-identity-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-01-identity-service.png)
- [erd-02-category-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-02-category-service.png)
- [erd-03-product-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-03-product-service.png)
- [erd-04-service-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-04-service-service.png)
- [erd-05a-order-barang-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-05a-order-barang-service.png)
- [erd-05b-order-jasa-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-05b-order-jasa-service.png)
- [erd-06-finance-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-06-finance-service.png)
- [erd-07-after-sales-service.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-07-after-sales-service.png)
- [erd-08-chat-and-ai.png](file:///d:/website%20latihan/servio_web_13/docs/modeling/png/erd-08-chat-and-ai.png)

---

## 1. Ringkasan Aktor & Use Case Sistem

| Kelompok | Aktor | Use Case Utama |
|---|---|---|
| **Publik & Pelanggan** | Tamu Publik (Guest) | Jelajah katalog jasa/produk, cari, lihat storefront, daftar akun, cek status pendaftaran mitra, baca FAQ/bantuan |
| | Pelanggan (`CUSTOMER`) | Login/keamanan, kelola profil & alamat, AI Smart Discovery, Booking & Order Jasa, Keranjang & Order Barang, Bayar tagihan, Tarik saldo S-Pay (refund-only), Klaim Garansi/Retur, Ulasan, Chat |
| **Mitra Bisnis** | Service Provider | Kelola katalog jasa & kapabilitas teknisi, terima/tolak booking, assign teknisi, pantau progres & rekap teknisi, proses klaim garansi, balas ulasan, kelola S-Pay & profil bengkel |
| | Worker / Teknisi | Aktivasi undangan, lihat dashboard/tugas, terima/tolak penugasan, OTW/tiba/diagnosis/consent/eksekusi/bukti/tutup kunjungan, kerjakan rework garansi Rp0, chat |
| | Merchant (Toko) | Kelola produk & varian, ajukan kategori, proses/kemas/kirim/POD pesanan, putuskan batal, proses retur/garansi barang, balas ulasan, settlement & S-Pay |
| | Supplier (B2B) | Kelola katalog grosir, inventaris B2B, proses pesanan B2B, fulfillment kargo, pengiriman & retur B2B |
| **Internal Ops** | Customer Support | Onboarding staf, antrean tiket, eskalasi kasus, mediasi sengketa, chat bantuan |
| | Finance Payment Ops | Onboarding staf, pantau kebijakan platform, konfigurasi pembayaran, escrow & pembayaran, refund, payout mitra, rekonsiliasi bank |
| | Admin Operations | Onboarding staf, review pendaftaran mitra & KYC, kelola taksonomi kategori/subkategori, moderasi katalog jasa & produk, monitoring order global & purnajual |
| | CEO / Product Owner | Dashboard eksekutif & pendapatan, tata kelola kebijakan (fee/logistik/affiliate), manajemen tim & akses internal, monitoring mitra/AI/clean data |

---

## 2. Cross-Service Logical ERD (Mermaid)

```mermaid
erDiagram
    USERS ||--o{ USER_ADDRESSES : "has"
    USERS ||--o{ MEMBERSHIPS : "belongs_to"
    ORGANIZATIONS ||--o{ MEMBERSHIPS : "has"
    CATEGORY_MASTERS ||--o{ CATEGORIES : "contains"
    CATEGORIES ||--o{ SUBCATEGORIES : "contains"
    ORGANIZATIONS ||--o{ PRODUCTS : "owns_merchant"
    ORGANIZATIONS ||--o{ SERVICE_OFFERINGS : "owns_provider"
    USERS ||--o{ CARTS : "owns"
    USERS ||--o{ CHECKOUT_GROUPS : "creates"
    CHECKOUT_GROUPS ||--o{ ORDERS : "splits_per_merchant"
    USERS ||--o{ SERVICE_ORDERS : "books"
    SERVICE_OFFERINGS ||--o{ SERVICE_ORDERS : "snapshot"
    SERVICE_ORDERS ||--o{ WORKER_ASSIGNMENT_ATTEMPTS : "assigns"
    USERS ||--o{ WORKER_ASSIGNMENT_ATTEMPTS : "assigned_worker"
    CHECKOUT_GROUPS ||--o| FINANCE_CHECKOUTS : "billed_in"
    SERVICE_ORDERS ||--o{ SERVICE_PAYMENT_OBLIGATIONS : "billed_via"
    USERS ||--o{ SPAY_ACCOUNTS : "refund_wallet"
    ORGANIZATIONS ||--o{ SPAY_ACCOUNTS : "settlement_wallet"
    ORDERS ||--o{ ORDER_WARRANTY_ENTITLEMENTS : "grants"
    SERVICE_ORDERS ||--o{ ORDER_WARRANTY_ENTITLEMENTS : "grants"
    ORDER_WARRANTY_ENTITLEMENTS ||--o{ AFTER_SALES_CASES : "claimed_in"
    AFTER_SALES_CASES ||--o| SERVICE_WARRANTY_JOBS : "triggers_rework"
    USERS ||--o{ CONVERSATION_PARTICIPANTS : "chats_in"
    USERS ||--o{ AI_DIAGNOSIS_SESSIONS : "consults"
```

---

## 3. Skema Database per Microservice (Mermaid ERD)

### identity-service (29 tabel)

```mermaid
erDiagram
    BUSINESS_APPLICATIONS ||--o{ ORGANIZATIONS : "approved_application_id"
    USERS ||--o{ USER_PROFILES : "user_id"
    ORGANIZATIONS ||--o{ ORGANIZATION_PROFILES : "organization_id"
    USERS ||--o{ MEMBERSHIPS : "user_id"
    ORGANIZATIONS ||--o{ MEMBERSHIPS : "organization_id"
    INVITATIONS ||--o{ MEMBERSHIPS : "invitation_id"
    ROLES ||--o{ ROLE_PERMISSIONS : "role_id"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "permission_id"
    USERS ||--o{ ROLE_ASSIGNMENTS : "user_id"
    ROLES ||--o{ ROLE_ASSIGNMENTS : "role_id"
    MEMBERSHIPS ||--o{ ROLE_ASSIGNMENTS : "membership_id"
    USERS ||--o{ ROLE_ASSIGNMENTS : "assigned_by"
    USERS ||--o{ EXTERNAL_AUTH_IDENTITIES : "user_id"
    USERS ||--o{ IDENTITY_VERIFICATION_REQUESTS : "user_id"
    USERS ||--o{ IDENTITY_VERIFICATION_REQUESTS : "reviewed_by"
    IDENTITY_VERIFICATION_REQUESTS ||--o{ IDENTITY_DOCUMENTS : "verification_request_id"
    USERS ||--o{ BUSINESS_APPLICATIONS : "applicant_user_id"
    BUSINESS_APPLICATIONS ||--o{ APPLICATION_REVISIONS : "application_id"
    USERS ||--o{ APPLICATION_REVISIONS : "submitted_by"
    BUSINESS_APPLICATIONS ||--o{ APPLICATION_DOCUMENTS : "application_id"
    BUSINESS_APPLICATIONS ||--o{ APPLICATION_DECISIONS : "application_id"
    USERS ||--o{ APPLICATION_DECISIONS : "reviewer_user_id"
    USERS ||--o{ PROFILE_CHANGE_REQUESTS : "user_id"
    USERS ||--o{ PROFILE_CHANGE_REQUESTS : "reviewed_by"
    USERS ||--o{ INVITATIONS : "issuer_user_id"
    USERS ||--o{ INVITATIONS : "recipient_user_id"
    ORGANIZATIONS ||--o{ INVITATIONS : "organization_id"
    USERS ||--o{ STAFF_ONBOARDING : "staff_user_id"
    USERS ||--o{ STAFF_ONBOARDING : "created_by"
    USERS ||--o{ STAFF_ONBOARDING : "reviewed_by"
    STAFF_ONBOARDING ||--o{ STAFF_ONBOARDING_STEPS : "onboarding_id"
    USERS ||--o{ STAFF_ONBOARDING_STEPS : "reviewed_by"
    USERS ||--o{ OTP_CHALLENGES : "user_id"
    USERS ||--o{ PASSWORD_RESET_GRANTS : "user_id"
    OTP_CHALLENGES ||--o{ PASSWORD_RESET_GRANTS : "challenge_id"
    USERS ||--o{ AUTH_SESSIONS : "user_id"
    ROLE_ASSIGNMENTS ||--o{ AUTH_SESSIONS : "active_role_assignment_id"
    ORGANIZATIONS ||--o{ AUTH_SESSIONS : "active_organization_id"
    USERS ||--o{ AUDIT_LOGS : "actor_user_id"
    USERS ||--o{ IDEMPOTENCY_RECORDS : "actor_user_id"
    USERS ||--o{ USER_NIK_RECORDS : "user_id"
    USERS ||--o{ USER_ADDRESSES : "user_id"
    USERS {
        char id PK
        string email
        string phone_e164
        string password_hash
        string status
        unsignedBigInteger authz_version
        dateTime email_verified_at
        dateTime phone_verified_at
        dateTime last_login_at
        dateTime suspended_at
        dateTime created_at
        dateTime updated_at
        string _more_2_cols
    }
    ROLES {
        char id PK
        string code
        string name
        boolean is_system
        boolean is_active
        dateTime created_at
        dateTime updated_at
    }
    PERMISSIONS {
        char id PK
        string code
        string resource
        string action
        string scope_type
        string owner_service
        boolean is_active
        dateTime created_at
        dateTime updated_at
    }
    ORGANIZATIONS {
        char id PK
        string type
        string status
        char approved_application_id FK
        dateTime activated_at
        dateTime deactivated_at
        dateTime created_at
        dateTime updated_at
        string operational_status
    }
    USER_PROFILES {
        char user_id PK
        string display_name
        string photo_path
        string employee_id FK
        string department
        string locale
        dateTime created_at
        dateTime updated_at
        text initial_password_ciphertext
        string legal_name
        string gender
        date birth_date
        string _more_1_cols
    }
    ORGANIZATION_PROFILES {
        char organization_id PK
        string legal_name
        string display_name
        string business_email
        string business_phone
        json address_json
        text nib_ciphertext
        char nib_lookup_hash
        text npwp_ciphertext
        char npwp_lookup_hash
        json specialization_json
        dateTime created_at
        string _more_4_cols
    }
    MEMBERSHIPS {
        char id PK
        char user_id FK
        char organization_id FK
        string kind
        string status
        char invitation_id FK
        dateTime started_at
        dateTime ended_at
        dateTime created_at
        dateTime updated_at
        dateTime suspended_until
        text suspension_reason
    }
    ROLE_PERMISSIONS {
        char role_id FK
        char permission_id FK
        dateTime created_at
    }
    ROLE_ASSIGNMENTS {
        char id PK
        char user_id FK
        char role_id FK
        char membership_id FK
        string status
        char assigned_by FK
        dateTime assigned_at
        dateTime revoked_at
        text reason
        dateTime created_at
        dateTime updated_at
    }
    EXTERNAL_AUTH_IDENTITIES {
        char id PK
        char user_id FK
        string provider
        string provider_subject
        string provider_email
        dateTime email_verified_at
        dateTime linked_at
        dateTime unlinked_at
        dateTime created_at
        dateTime updated_at
    }
    IDENTITY_VERIFICATION_REQUESTS {
        char id PK
        char user_id FK
        string kind
        string status
        text nik_ciphertext
        char nik_lookup_hash
        char reviewed_by FK
        dateTime reviewed_at
        text rejection_reason
        dateTime created_at
        dateTime updated_at
    }
    IDENTITY_DOCUMENTS {
        char id PK
        char verification_request_id FK
        string type
        string private_storage_key
        char sha256
        string mime
        unsignedBigInteger size_bytes
        dateTime uploaded_at
        dateTime created_at
        dateTime updated_at
    }
    BUSINESS_APPLICATIONS {
        char id PK
        string application_code
        char applicant_user_id FK
        string target_role
        string status
        unsignedInteger revision_no
        unsignedInteger lock_version
        longText draft_data_ciphertext
        dateTime submitted_at
        dateTime reviewed_at
        dateTime created_at
        dateTime updated_at
    }
    APPLICATION_REVISIONS {
        char id PK
        char application_id FK
        unsignedInteger revision_no
        longText snapshot_ciphertext
        dateTime submitted_at
        char submitted_by FK
        dateTime created_at
        dateTime updated_at
    }
    APPLICATION_DOCUMENTS {
        char id PK
        char application_id FK
        unsignedInteger revision_no
        string doc_type
        string private_storage_key
        char sha256
        string mime
        unsignedBigInteger size_bytes
        string verification_status
        dateTime created_at
        dateTime updated_at
    }
    APPLICATION_DECISIONS {
        char id PK
        char application_id FK
        char reviewer_user_id FK
        string decision
        text reason
        json required_changes_json
        string from_status
        string to_status
        unsignedInteger lock_version
        dateTime decided_at
        dateTime created_at
        dateTime updated_at
    }
    PROFILE_CHANGE_REQUESTS {
        char id PK
        char user_id FK
        string target_type
        char target_id FK
        longText requested_fields_ciphertext
        string status
        char reviewed_by FK
        text review_reason
        dateTime reviewed_at
        dateTime created_at
        dateTime updated_at
    }
    INVITATIONS {
        char id PK
        string kind
        char issuer_user_id FK
        char recipient_user_id FK
        string recipient_email
        char organization_id FK
        string target_role
        char token_hash
        string status
        dateTime expires_at
        dateTime accepted_at
        dateTime revoked_at
        string _more_3_cols
    }
    STAFF_ONBOARDING {
        char id PK
        char staff_user_id FK
        string status
        dateTime completed_at
        char created_by FK
        dateTime last_verified_at
        dateTime created_at
        dateTime updated_at
        text revision_notes
        text rejection_reason
        char reviewed_by FK
    }
    STAFF_ONBOARDING_STEPS {
        char id PK
        char onboarding_id FK
        string step_key
        string status
        char evidence_document_id FK
        string document_version
        dateTime completed_at
        char reviewed_by FK
        dateTime created_at
        dateTime updated_at
    }
    OTP_CHALLENGES {
        char id PK
        char user_id FK
        char identifier_hash
        string purpose
        char otp_hmac
        string status
        unsignedInteger attempts
        dateTime expires_at
        dateTime resend_available_at
        dateTime consumed_at
        string delivery_message_id FK
        string delivery_state
        string _more_2_cols
    }
    PASSWORD_RESET_GRANTS {
        char id PK
        char user_id FK
        char challenge_id FK
        char grant_token_hash
        dateTime expires_at
        dateTime consumed_at
        dateTime created_at
        dateTime updated_at
    }
    AUTH_SESSIONS {
        char id PK
        string session_id FK
        char user_id FK
        char active_role_assignment_id FK
        char active_organization_id FK
        string device_name
        string created_ip
        dateTime last_seen_at
        dateTime revoked_at
        dateTime created_at
        dateTime updated_at
    }
    AUDIT_LOGS {
        char id PK
        char actor_user_id FK
        string event_code
        string target_type
        char target_id FK
        string result
        char ip_hash
        char user_agent_hash
        string request_id FK
        json safe_metadata
        dateTime occurred_at
        dateTime created_at
        string _more_1_cols
    }
    IDEMPOTENCY_RECORDS {
        char id PK
        char actor_user_id FK
        string actor_bucket
        string scope
        string idempotency_key
        char request_hash
        smallInteger response_status
        json response_json
        dateTime expires_at
        dateTime created_at
        dateTime updated_at
    }
    OUTBOX_EVENTS {
        char id PK
        string aggregate_type
        char aggregate_id FK
        string event_type
        unsignedInteger schema_version
        json payload_json
        dateTime occurred_at
        dateTime published_at
        unsignedInteger attempts
        text last_error
        dateTime created_at
        dateTime updated_at
    }
    INBOX_CONSUMPTIONS {
        char id PK
        string consumer_name
        string source_event_id FK
        dateTime processed_at
        string status
        string error_code
        dateTime created_at
        dateTime updated_at
    }
    USER_NIK_RECORDS {
        uuid user_id PK
        text nik_ciphertext
        timestamp format_validated_at
        timestamp locked_at
        timestamp created_at
        timestamp updated_at
    }
    USER_ADDRESSES {
        uuid id PK
        char user_id FK
        string label
        string recipient_name
        string phone
        text address_line
        string province
        string city
        string district
        string village
        string postal_code
        decimal latitude
        string _more_5_cols
    }
```

### category-service (10 tabel)

```mermaid
erDiagram
    CATEGORY_MASTERS ||--o{ CATEGORIES : "master_id"
    CATEGORIES ||--o{ SUBCATEGORIES : "category_id"
    CATEGORY_MASTERS ||--o{ CATEGORY_REQUESTS : "master_id"
    CATEGORIES ||--o{ CATEGORY_REQUESTS : "proposed_parent_category_id"
    CATEGORY_REQUESTS ||--o{ CATEGORY_REQUESTS : "duplicate_of_request_id"
    CATEGORIES ||--o{ CATEGORY_REQUESTS : "fulfilled_category_id"
    SUBCATEGORIES ||--o{ CATEGORY_REQUESTS : "fulfilled_subcategory_id"
    CATEGORY_REQUESTS ||--o{ CATEGORY_AUDIT_LOGS : "request_id"
    CATEGORIES ||--o{ CATEGORY_REFERENCE_CLAIMS : "category_id"
    SUBCATEGORIES ||--o{ SUBCATEGORY_REFERENCE_CLAIMS : "subcategory_id"
    CATEGORY_MASTERS {
        uuid id PK
        string code
        string name
        string status
        smallInteger sort_order
        timestamp created_at
        timestamp updated_at
    }
    CATEGORIES {
        uuid id PK
        uuid master_id FK
        string name
        string normalized_name
        text description
        string status
        unsignedBigInteger lock_version
        timestamp created_at
        timestamp updated_at
    }
    SUBCATEGORIES {
        uuid id PK
        uuid category_id FK
        string name
        string normalized_name
        text description
        string status
        unsignedBigInteger lock_version
        timestamp created_at
        timestamp updated_at
    }
    CATEGORY_REQUESTS {
        uuid id PK
        string request_type
        uuid master_id FK
        uuid proposed_parent_category_id FK
        uuid requester_user_id FK
        string requester_role
        uuid requester_org_id FK
        string suggested_name
        string normalized_suggested_name
        text reason
        text additional_information
        string status
        string _more_9_cols
    }
    CATEGORY_AUDIT_LOGS {
        uuid id PK
        string request_id FK
        uuid actor_user_id FK
        string actor_role
        uuid actor_org_id FK
        string action
        string entity_type
        uuid entity_id FK
        json old_safe_snapshot
        json new_safe_snapshot
        text reason
        dateTime occurred_at
        string _more_1_cols
    }
    CATEGORY_OUTBOX_EVENTS {
        uuid id PK
        string event_type
        string aggregate_type
        uuid aggregate_id FK
        unsignedBigInteger aggregate_version
        json payload
        string correlation_id FK
        dateTime occurred_at
        dateTime published_at
        smallInteger attempts
        timestamp created_at
        timestamp updated_at
    }
    CATEGORY_IDEMPOTENCY_RECORDS {
        uuid id PK
        uuid actor_user_id FK
        string idempotency_key
        char request_hash
        smallInteger response_status
        json response_body
        dateTime expires_at
        timestamp created_at
        timestamp updated_at
    }
    CATEGORY_DELETE_GUARDS {
        uuid id PK
        string node_type
        uuid node_id FK
        unsignedBigInteger fence_generation
        dateTime fenced_at
        dateTime released_at
        json reference_check_evidence
        timestamp created_at
        timestamp updated_at
    }
    CATEGORY_REFERENCE_CLAIMS {
        uuid id PK
        uuid category_id FK
        string consumer_service
        string consumer_reference_id FK
        string state
        timestamp created_at
        timestamp updated_at
    }
    SUBCATEGORY_REFERENCE_CLAIMS {
        uuid id PK
        uuid subcategory_id FK
        string consumer_service
        string consumer_reference_id FK
        string state
        timestamp created_at
        timestamp updated_at
    }
```

### product-service (9 tabel)

```mermaid
erDiagram
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "product_id"
    PRODUCTS ||--o{ PRODUCT_MEDIA : "product_id"
    PRODUCT_VARIANTS ||--o{ PRODUCT_MEDIA : "variant_id"
    PRODUCTS ||--o{ PRODUCT_CATEGORY_ASSIGNMENTS : "product_id"
    PRODUCTS ||--o{ PRODUCT_STOCK_ADJUSTMENTS : "product_id"
    PRODUCT_VARIANTS ||--o{ PRODUCT_STOCK_ADJUSTMENTS : "variant_id"
    PRODUCTS ||--o{ PRODUCT_AUDIT_LOGS : "product_id"
    PRODUCTS ||--o{ PRODUCT_OUTBOX_EVENTS : "product_id"
    PRODUCTS {
        uuid id PK
        uuid merchant_organization_id FK
        uuid created_by_user_id FK
        string name
        string normalized_name
        longText description
        string brand_name
        string brand_normalized
        uuid category_id FK
        uuid subcategory_id FK
        string status
        unsignedBigInteger lock_version
        string _more_4_cols
    }
    PRODUCT_VARIANTS {
        uuid id PK
        uuid product_id FK
        json attributes_json
        char attribute_signature
        string display_name
        unsignedBigInteger price_idr
        unsignedBigInteger stock_qty
        string status
        unsignedBigInteger lock_version
        timestamp deleted_at
        timestamp created_at
        timestamp updated_at
    }
    PRODUCT_MEDIA {
        uuid id PK
        uuid product_id FK
        uuid variant_id FK
        string scope
        string storage_disk
        string storage_key
        string original_filename
        string mime_type
        unsignedBigInteger bytes
        char sha256
        unsignedInteger width
        unsignedInteger height
        string _more_6_cols
    }
    PRODUCT_CATEGORY_ASSIGNMENTS {
        uuid id PK
        uuid product_id FK
        uuid category_id FK
        uuid subcategory_id FK
        uuid assigned_by_user_id FK
        dateTime effective_from
        dateTime effective_to
        uuid category_claim_id FK
        uuid subcategory_claim_id FK
        uuid operation_id FK
        timestamp created_at
        timestamp updated_at
    }
    PRODUCT_STOCK_ADJUSTMENTS {
        uuid id PK
        uuid product_id FK
        uuid variant_id FK
        uuid actor_user_id FK
        uuid actor_org_id FK
        unsignedBigInteger before_qty
        bigInteger delta_qty
        unsignedBigInteger after_qty
        string reason_code
        text note
        uuid operation_id FK
        dateTime occurred_at
    }
    PRODUCT_AUDIT_LOGS {
        uuid id PK
        uuid product_id FK
        uuid actor_user_id FK
        string actor_role
        uuid actor_org_id FK
        string action
        string entity_type
        uuid entity_id FK
        json before_safe
        json after_safe
        text reason
        string request_id FK
        string _more_2_cols
    }
    PRODUCT_OUTBOX_EVENTS {
        uuid id PK
        uuid product_id FK
        string event_type
        unsignedBigInteger aggregate_version
        json payload
        dateTime occurred_at
        dateTime published_at
        unsignedInteger attempts
        string correlation_id FK
    }
    PRODUCT_INBOX_CONSUMPTIONS {
        uuid id PK
        string source_service
        uuid event_id FK
        uuid aggregate_id FK
        unsignedBigInteger aggregate_version
        dateTime processed_at
        char payload_hash
    }
    PRODUCT_IDEMPOTENCY_RECORDS {
        uuid id PK
        uuid actor_user_id FK
        string idempotency_key
        char request_hash
        unsignedSmallInteger response_status
        json response_body
        dateTime expires_at
        timestamp created_at
        timestamp updated_at
    }
```

### service-service (15 tabel)

```mermaid
erDiagram
    SERVICE_DEFINITIONS ||--o{ SERVICE_DEFINITION_CAPABILITIES : "definition_id"
    CAPABILITIES ||--o{ SERVICE_DEFINITION_CAPABILITIES : "capability_id"
    SERVICE_DEFINITIONS ||--o{ SERVICE_DEFINITION_MEDIA : "definition_id"
    SERVICE_DEFINITIONS ||--o{ SERVICE_OFFERINGS : "service_definition_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_COVERAGE_CITIES : "offering_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_OFFERING_MEDIA : "offering_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_OFFERING_CAPABILITIES : "offering_id"
    CAPABILITIES ||--o{ SERVICE_OFFERING_CAPABILITIES : "capability_id"
    CAPABILITIES ||--o{ WORKER_CAPABILITIES : "capability_id"
    SERVICE_DEFINITIONS ||--o{ SERVICE_DEFINITION_REQUESTS : "fulfilled_definition_id"
    SERVICE_DEFINITIONS ||--o{ SERVICE_CATEGORY_REFERENCE_HISTORY : "definition_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_CATEGORY_REFERENCE_HISTORY : "offering_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_AUDIT_LOGS : "offering_id"
    SERVICE_OFFERINGS ||--o{ SERVICE_OUTBOX_EVENTS : "offering_id"
    SERVICE_DEFINITIONS {
        uuid id PK
        string code
        string name
        string normalized_name
        uuid category_id FK
        uuid subcategory_id FK
        text description
        string status
        uuid created_by_user_id FK
        unsignedBigInteger lock_version
        softDeletesTz deleted_at
        timestamp created_at
        string _more_1_cols
    }
    CAPABILITIES {
        uuid id PK
        string code
        string name
        string normalized_name
        text description
        string status
        uuid created_by_user_id FK
        unsignedBigInteger lock_version
        softDeletesTz deleted_at
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_DEFINITION_CAPABILITIES {
        uuid definition_id FK
        uuid capability_id FK
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_DEFINITION_MEDIA {
        uuid id PK
        uuid definition_id FK
        string storage_disk
        string storage_key
        string mime_type
        unsignedBigInteger bytes
        unsignedInteger sort_order
        boolean is_primary
        string storage_state
        softDeletesTz deleted_at
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_OFFERINGS {
        uuid id PK
        uuid provider_organization_id FK
        uuid service_definition_id FK
        uuid created_by_user_id FK
        string display_name
        string normalized_display_name
        text description
        json included_items
        json excluded_items
        json customer_requirements
        string price_model
        unsignedBigInteger min_price_idr
        string _more_16_cols
    }
    SERVICE_COVERAGE_CITIES {
        uuid id PK
        uuid offering_id FK
        string city_code
        string city_label_snapshot
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_OFFERING_MEDIA {
        uuid id PK
        uuid offering_id FK
        string storage_disk
        string storage_key
        string mime_type
        unsignedBigInteger bytes
        char sha256
        unsignedInteger sort_order
        boolean is_primary
        string storage_state
        softDeletesTz deleted_at
        timestamp created_at
        string _more_1_cols
    }
    SERVICE_OFFERING_CAPABILITIES {
        uuid offering_id FK
        uuid capability_id FK
        timestamp created_at
        timestamp updated_at
    }
    WORKER_CAPABILITIES {
        uuid id PK
        uuid worker_user_id FK
        uuid provider_organization_id FK
        uuid capability_id FK
        string status
        uuid recorded_by_user_id FK
        unsignedBigInteger lock_version
        dateTime recorded_at
        softDeletesTz deleted_at
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_DEFINITION_REQUESTS {
        uuid id PK
        uuid requester_user_id FK
        uuid provider_organization_id FK
        string proposed_name
        string normalized_name
        uuid category_id FK
        uuid subcategory_id FK
        text reason
        string status
        uuid reviewer_user_id FK
        text review_note
        uuid fulfilled_definition_id FK
        string _more_3_cols
    }
    SERVICE_CATEGORY_REFERENCE_HISTORY {
        uuid id PK
        uuid definition_id FK
        uuid offering_id FK
        uuid category_id FK
        uuid subcategory_id FK
        uuid category_claim_id FK
        uuid subcategory_claim_id FK
        uuid operation_id FK
        dateTime effective_from
        dateTime effective_to
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_AUDIT_LOGS {
        uuid id PK
        string entity_type
        uuid entity_id FK
        uuid offering_id FK
        uuid actor_user_id FK
        string actor_role
        uuid actor_org_id FK
        string action
        json safe_before
        json safe_after
        text reason
        string request_id FK
        string _more_3_cols
    }
    SERVICE_OUTBOX_EVENTS {
        uuid id PK
        string aggregate_type
        uuid aggregate_id FK
        uuid offering_id FK
        string event_type
        unsignedBigInteger aggregate_version
        json payload
        dateTime occurred_at
        dateTime published_at
        integer attempts
        string correlation_id FK
        timestamp created_at
        string _more_1_cols
    }
    SERVICE_INBOX_CONSUMPTIONS {
        uuid id PK
        string source_service
        uuid event_id FK
        uuid aggregate_id FK
        unsignedBigInteger aggregate_version
        char payload_hash
        dateTime processed_at
        timestamp created_at
        timestamp updated_at
    }
    SERVICE_IDEMPOTENCY_RECORDS {
        uuid id PK
        string actor_key
        string route_key
        string idempotency_key
        char request_hash
        smallInteger response_status
        json response_body
        dateTime expires_at
        timestamp created_at
        timestamp updated_at
    }
```

### order-barang-service (19 tabel)

```mermaid
erDiagram
    CARTS ||--o{ CART_ITEMS : "cart_id"
    MERCHANT_DELIVERY_SETTINGS ||--o{ MERCHANT_DELIVERY_TIERS : "delivery_setting_id"
    CHECKOUT_GROUPS ||--o{ ORDERS : "checkout_group_id"
    ORDERS ||--o{ ORDER_ITEMS : "order_id"
    ORDERS ||--o{ ORDER_STATUS_HISTORIES : "order_id"
    ORDERS ||--o{ ORDER_STOCK_RESERVATIONS : "order_id"
    ORDER_ITEMS ||--o{ ORDER_STOCK_RESERVATIONS : "order_item_id"
    ORDERS ||--o{ DELIVERIES : "order_id"
    DELIVERIES ||--o{ DELIVERY_ATTEMPTS : "delivery_id"
    DELIVERIES ||--o{ DELIVERY_EVENTS : "delivery_id"
    ORDERS ||--o{ CANCELLATION_REQUESTS : "order_id"
    CHECKOUT_GROUPS ||--o{ PAYMENT_PROJECTIONS : "checkout_group_id"
    ORDERS ||--o{ ORDER_AUDIT_LOGS : "order_id"
    CHECKOUT_GROUPS ||--o{ ORDER_AUDIT_LOGS : "checkout_group_id"
    CARTS {
        char id PK
        string customer_id FK
        string cart_state
        unsignedInteger version
        timestamp created_at
        timestamp updated_at
    }
    CART_ITEMS {
        char id PK
        char cart_id FK
        string merchant_org_id FK
        string product_id FK
        string variant_id FK
        unsignedInteger quantity
        timestamp added_at
        timestamp created_at
        timestamp updated_at
    }
    MERCHANT_DELIVERY_SETTINGS {
        char id PK
        string merchant_org_id FK
        boolean is_enabled
        string origin_reference_id FK
        decimal origin_lat
        decimal origin_lng
        string origin_region_code
        decimal maximum_distance_km
        string distance_method
        string operational_note
        unsignedInteger version
        string last_updated_by
        string _more_2_cols
    }
    MERCHANT_DELIVERY_TIERS {
        char id PK
        char delivery_setting_id FK
        unsignedInteger setting_version
        decimal from_km
        decimal to_km
        unsignedBigInteger shipping_fee_idr
        unsignedSmallInteger position
        timestamp created_at
        timestamp updated_at
    }
    CHECKOUT_GROUPS {
        char id PK
        string customer_id FK
        string address_id FK
        json recipient_snapshot
        json address_snapshot
        char selected_items_hash
        string idempotency_key
        unsignedInteger quote_revision
        string orchestration_status
        string payment_status_projection
        char finance_quote_hash
        string finance_payment_id FK
        string _more_8_cols
    }
    ORDERS {
        char id PK
        string order_number
        char checkout_group_id FK
        string customer_id FK
        string merchant_org_id FK
        json merchant_display_snapshot
        string address_id FK
        json recipient_snapshot
        json address_snapshot
        json origin_snapshot
        json shipping_snapshot
        unsignedBigInteger product_subtotal_idr
        string _more_24_cols
    }
    ORDER_ITEMS {
        char id PK
        char order_id FK
        string product_id FK
        string variant_id FK
        json product_snapshot
        json variant_snapshot
        string product_image_ref
        unsignedInteger quantity
        unsignedBigInteger unit_price_idr
        unsignedBigInteger line_subtotal_idr
        timestamp created_at
        timestamp updated_at
    }
    ORDER_STATUS_HISTORIES {
        char id PK
        char order_id FK
        string previous_status
        string new_status
        string action
        string actor_id FK
        string actor_role
        string source_service
        string reason_code
        string reason_note
        string related_event_id FK
        unsignedInteger order_version
        string _more_1_cols
    }
    ORDER_STOCK_RESERVATIONS {
        char id PK
        char order_id FK
        char order_item_id FK
        string variant_id FK
        string remote_reservation_id FK
        unsignedInteger quantity
        string reservation_status
        timestamp reserved_until
        timestamp last_sync_at
        unsignedInteger attempt_count
        string last_error_code
        timestamp created_at
        string _more_1_cols
    }
    DELIVERIES {
        char id PK
        char order_id FK
        string service_type
        string status
        string courier_method
        string provider
        string booking_reference
        string tracking_url
        text courier_name_ciphertext
        text courier_phone_ciphertext
        timestamp picked_up_at
        timestamp delivered_at
        string _more_8_cols
    }
    DELIVERY_ATTEMPTS {
        char id PK
        char delivery_id FK
        unsignedInteger attempt_no
        string courier_method
        string failure_reason_code
        string outcome
        timestamp attempted_at
        string note
        timestamp created_at
        timestamp updated_at
    }
    DELIVERY_EVENTS {
        char id PK
        char delivery_id FK
        string event_type
        string actor_id FK
        longText evidence_reference
        json event_payload
        timestamp occurred_at
        timestamp created_at
        timestamp updated_at
    }
    CANCELLATION_REQUESTS {
        char id PK
        char order_id FK
        string requested_by_id FK
        string reason_code
        string reason_note
        string status
        timestamp requested_at
        dateTime response_deadline_at
        string merchant_schedule_source
        string merchant_schedule_version
        string merchant_timezone
        json operational_schedule_snapshot
        string _more_8_cols
    }
    PAYMENT_PROJECTIONS {
        char id PK
        char checkout_group_id FK
        string finance_payment_id FK
        string payment_status
        unsignedBigInteger amount_idr
        char currency
        timestamp paid_at
        timestamp expires_at
        string finance_event_id FK
        unsignedInteger finance_event_version
        timestamp last_verified_at
        timestamp created_at
        string _more_1_cols
    }
    ORDER_AUDIT_LOGS {
        char id PK
        char order_id FK
        char checkout_group_id FK
        string actor_id FK
        string actor_role
        string action
        json before_state
        json after_state
        string result
        string correlation_id FK
        timestamp occurred_at
    }
    INTEGRATION_INBOX_EVENTS {
        char id PK
        string source_service
        string source_event_id FK
        string event_type
        string aggregate_id FK
        char payload_hash
        json payload_json
        string status
        timestamp received_at
        timestamp processed_at
        unsignedInteger attempt_count
        string last_error
        string _more_2_cols
    }
    INTEGRATION_OUTBOX_EVENTS {
        char id PK
        string destination_service
        string event_type
        string aggregate_type
        string aggregate_id FK
        unsignedInteger aggregate_version
        json payload_json
        string status
        timestamp available_at
        unsignedInteger attempt_count
        timestamp next_attempt_at
        timestamp sent_at
        string _more_7_cols
    }
    IDEMPOTENCY_RECORDS {
        char id PK
        string actor_scope
        string route_key
        string idempotency_key
        char request_hash
        unsignedSmallInteger response_status
        json response_body
        string state
        timestamp created_at
        timestamp expires_at
    }
    ORDER_REPLACEMENTS {
        ulid id PK
        string case_id FK
        string source_order_id FK
        string merchant_org_id FK
        string customer_id FK
        json items_json
        string status
        string waybill_number
        string courier_name
        text proof_of_delivery
        timestamp shipped_at
        timestamp delivered_at
        string _more_3_cols
    }
```

### order-jasa-service (24 tabel)

```mermaid
erDiagram
    SERVICE_ORDERS ||--o{ SERVICE_BOOKINGS : "order_id"
    SERVICE_BOOKINGS ||--o{ BOOKING_SCHEDULE_REVISIONS : "booking_id"
    SERVICE_BOOKINGS ||--o{ WORKER_ASSIGNMENT_ATTEMPTS : "booking_id"
    SERVICE_ORDERS ||--o{ WORKER_ASSIGNMENT_ATTEMPTS : "order_id"
    SERVICE_BOOKINGS ||--o{ BOOKING_ACTIVE_ASSIGNMENTS : "booking_id"
    WORKER_ASSIGNMENT_ATTEMPTS ||--o{ BOOKING_ACTIVE_ASSIGNMENTS : "attempt_id"
    SERVICE_ORDERS ||--o{ SERVICE_VISITS : "order_id"
    WORKER_ASSIGNMENT_ATTEMPTS ||--o{ SERVICE_VISITS : "assignment_id"
    SERVICE_ORDERS ||--o{ DIAGNOSIS_VERSIONS : "order_id"
    SERVICE_VISITS ||--o{ DIAGNOSIS_VERSIONS : "visit_id"
    DIAGNOSIS_VERSIONS ||--o{ SERVICE_WORK_ITEMS : "diagnosis_version_id"
    DIAGNOSIS_VERSIONS ||--o{ SERVICE_PART_ITEMS : "diagnosis_version_id"
    SERVICE_ORDERS ||--o{ CUSTOMER_CONSENTS : "order_id"
    DIAGNOSIS_VERSIONS ||--o{ CUSTOMER_CONSENTS : "diagnosis_version_id"
    SERVICE_ORDERS ||--o{ SERVICE_EXECUTIONS : "order_id"
    SERVICE_VISITS ||--o{ SERVICE_EXECUTIONS : "visit_id"
    DIAGNOSIS_VERSIONS ||--o{ SERVICE_EXECUTIONS : "diagnosis_version_id"
    CUSTOMER_CONSENTS ||--o{ SERVICE_EXECUTIONS : "consent_id"
    SERVICE_EXECUTIONS ||--o{ EXECUTION_EVIDENCE : "execution_id"
    SERVICE_ORDERS ||--o{ SERVICE_PAYMENT_OBLIGATIONS : "order_id"
    SERVICE_PAYMENT_OBLIGATIONS ||--o{ SERVICE_PAYMENT_ATTEMPTS : "obligation_id"
    SERVICE_ORDERS ||--o{ SERVICE_FINANCE_ENTITLEMENT_REFS : "order_id"
    SERVICE_ORDERS ||--o{ CANCELLATION_RECORDS : "order_id"
    SERVICE_ORDERS ||--o{ OPERATIONAL_ISSUES : "order_id"
    SERVICE_ORDERS ||--o{ FOLLOWUP_ORDER_DRAFTS : "origin_order_id"
    DIAGNOSIS_VERSIONS ||--o{ FOLLOWUP_ORDER_DRAFTS : "diagnosis_version_id"
    SERVICE_ORDERS ||--o{ SERVICE_ORDER_EVENTS : "order_id"
    SERVICE_ORDERS {
        char id PK
        string order_no
        string customer_id FK
        string provider_org_id FK
        string service_offering_id FK
        string service_offering_version
        json service_snapshot
        json recipient_snapshot
        json address_snapshot
        text complaint_text
        json symptoms_json
        json customer_media_refs
        string _more_15_cols
    }
    SERVICE_BOOKINGS {
        char id PK
        char order_id FK
        string customer_id FK
        string provider_org_id FK
        dateTime scheduled_start_at
        dateTime scheduled_end_at
        string timezone
        string slot_reference
        string status
        integer schedule_revision
        dateTime created_at
        dateTime updated_at
    }
    BOOKING_SCHEDULE_REVISIONS {
        char id PK
        char booking_id FK
        integer revision_no
        string proposed_by_type
        string proposed_by_id FK
        dateTime old_start_at
        dateTime old_end_at
        dateTime new_start_at
        dateTime new_end_at
        text reason
        string status
        dateTime customer_decided_at
        string _more_2_cols
    }
    WORKER_ASSIGNMENT_ATTEMPTS {
        char id PK
        char booking_id FK
        char order_id FK
        integer attempt_no
        string worker_id FK
        string provider_org_id FK
        string status
        string assigned_by_id FK
        dateTime assigned_at
        dateTime response_due_at
        dateTime accepted_at
        dateTime rejected_at
        string _more_8_cols
    }
    BOOKING_ACTIVE_ASSIGNMENTS {
        char booking_id PK
        char attempt_id FK
        string worker_id FK
        string status
        dateTime assigned_at
        dateTime created_at
        dateTime updated_at
    }
    SERVICE_VISITS {
        char id PK
        char order_id FK
        char assignment_id FK
        string worker_id FK
        string status
        dateTime otw_at
        dateTime arrived_at
        dateTime diagnosis_started_at
        dateTime diagnosis_submitted_at
        dateTime visit_closed_at
        string visit_close_reason
        unsignedBigInteger version
        string _more_2_cols
    }
    DIAGNOSIS_VERSIONS {
        char id PK
        char order_id FK
        char visit_id FK
        integer version_no
        string status
        string worker_id FK
        text initial_condition
        text findings
        text suspected_cause
        text recommended_actions
        text safety_notes
        json diagnosis_photo_refs
        string _more_11_cols
    }
    SERVICE_WORK_ITEMS {
        char id PK
        char diagnosis_version_id FK
        integer line_no
        string name
        text description
        unsignedInteger quantity
        string unit
        unsignedBigInteger unit_price_idr
        unsignedBigInteger subtotal_idr
        dateTime created_at
        dateTime updated_at
    }
    SERVICE_PART_ITEMS {
        char id PK
        char diagnosis_version_id FK
        integer line_no
        string part_name
        text specification
        string source
        unsignedInteger quantity
        string unit
        unsignedBigInteger unit_price_idr
        unsignedBigInteger subtotal_idr
        string related_product_id FK
        string related_product_order_id FK
        string _more_5_cols
    }
    CUSTOMER_CONSENTS {
        char id PK
        char order_id FK
        char diagnosis_version_id FK
        string method
        string decision
        string recorded_by_type
        string recorded_by_id FK
        string customer_id FK
        boolean statement_acknowledged
        boolean customer_present_reported
        dateTime submitted_at
        dateTime remote_due_at
        string _more_5_cols
    }
    SERVICE_EXECUTIONS {
        char id PK
        char order_id FK
        char visit_id FK
        char diagnosis_version_id FK
        char consent_id FK
        string worker_id FK
        string status
        dateTime started_at
        dateTime finished_at
        text summary
        text test_result
        json actual_part_usage_json
        string _more_4_cols
    }
    EXECUTION_EVIDENCE {
        char id PK
        char execution_id FK
        string evidence_type
        string media_reference
        string sha256
        string mime
        unsignedBigInteger size_bytes
        dateTime capture_at
        string uploaded_by
        integer ordinal
        dateTime created_at
        dateTime updated_at
    }
    SERVICE_PAYMENT_OBLIGATIONS {
        char id PK
        char order_id FK
        string purpose
        string pricing_snapshot_id FK
        char approved_diagnosis_version_id FK
        unsignedBigInteger principal_idr
        string currency
        string state
        string finance_obligation_ref
        string active_finance_payment_id FK
        dateTime paid_at
        dateTime payment_due_at
        string _more_4_cols
    }
    SERVICE_PAYMENT_ATTEMPTS {
        char id PK
        char obligation_id FK
        integer attempt_no
        string finance_payment_id FK
        string finance_invoice_ref
        string method
        string reported_status
        unsignedBigInteger amount_due_idr
        dateTime issued_at
        dateTime expires_at
        dateTime status_last_verified_at
        string finance_event_id FK
        string _more_3_cols
    }
    SERVICE_FINANCE_ENTITLEMENT_REFS {
        char id PK
        char order_id FK
        string purpose
        string finance_entitlement_id FK
        string finance_event_id FK
        string hold_status
        dateTime release_eligible_at
        unsignedBigInteger net_provider_idr
        string payment_allocation_reference
        dateTime created_at
        dateTime updated_at
    }
    CANCELLATION_RECORDS {
        char id PK
        char order_id FK
        string cancelled_by_type
        string cancelled_by_id FK
        string reason_code
        text reason_text
        string status_at_cancel
        boolean diagnosis_fulfilled
        string diagnosis_evidence_ref
        string refund_eligibility_snapshot
        string refund_finance_ref
        dateTime cancelled_at
        string _more_2_cols
    }
    OPERATIONAL_ISSUES {
        char id PK
        string issue_no
        char order_id FK
        string reported_by_role
        string reported_by_id FK
        string issue_kind
        string status
        text description
        json evidence_refs
        boolean affects_completion
        boolean affects_funds
        string authority_ref
        string _more_4_cols
    }
    FOLLOWUP_ORDER_DRAFTS {
        char id PK
        char origin_order_id FK
        string customer_id FK
        string provider_org_id FK
        char diagnosis_version_id FK
        string service_offering_id FK
        json draft_snapshot
        string diagnosis_reuse_entitlement_hash
        string status
        char activated_order_id FK
        string eligibility_reason
        dateTime expires_at
        string _more_2_cols
    }
    SERVICE_ORDER_EVENTS {
        char id PK
        char order_id FK
        unsignedInteger sequence_no
        string event_type
        string actor_type
        string actor_id FK
        string from_state
        string to_state
        json metadata_json
        dateTime occurred_at
    }
    ORDER_AUDIT_LOGS {
        char id PK
        string request_id FK
        string actor
        string action
        string resource
        unsignedBigInteger old_version
        unsignedBigInteger new_version
        text reason
        string ip_hash
        dateTime created_at
    }
    INTEGRATION_OUTBOX_EVENTS {
        char event_id PK
        string aggregate_type
        string aggregate_id FK
        unsignedBigInteger aggregate_version
        string event_type
        integer schema_version
        json payload_json
        string destination
        string status
        integer attempts
        dateTime next_retry_at
        string locked_by
        string _more_4_cols
    }
    INTEGRATION_INBOX_EVENTS {
        char id PK
        string producer
        string source_event_id FK
        string event_type
        integer schema_version
        string payload_hash
        string processing_status
        text last_error
        dateTime received_at
        dateTime processed_at
    }
    IDEMPOTENCY_RECORDS {
        char id PK
        string actor_scope
        string operation
        string key_hash
        string request_hash
        integer response_status
        longText response_body_redacted
        string state
        string recovery_state
        string lease_token
        unsignedBigInteger fencing_version
        unsignedInteger payload_size_bytes
        string _more_3_cols
    }
    SERVICE_WARRANTY_JOBS {
        ulid id PK
        string case_id FK
        string source_order_id FK
        string provider_org_id FK
        string customer_id FK
        string badge
        text scope_description
        integer price_idr
        string status
        string worker_id FK
        text completion_evidence
        timestamp completed_at
        string _more_3_cols
    }
```

### finance-service (20 tabel)

```mermaid
erDiagram
    FEE_POLICY_GROUPS ||--o{ FEE_POLICY_VERSIONS : "group_id"
    FEE_POLICY_VERSIONS ||--o{ FEE_POLICY_TARGETS : "version_id"
    FINANCE_CHECKOUTS ||--o{ PAYMENT_INTENTS : "finance_checkout_id"
    FINANCE_CHECKOUTS ||--o{ PAYMENT_ALLOCATIONS : "finance_checkout_id"
    PAYMENT_INTENTS ||--o{ PAYMENT_EVENTS : "payment_intent_id"
    PAYMENT_ALLOCATIONS ||--o{ HELD_ORDER_FUNDS : "payment_allocation_id"
    SPAY_ACCOUNTS ||--o{ SPAY_MOVEMENTS : "spay_account_id"
    PAYMENT_ALLOCATIONS ||--o{ REFUND_TRANSACTIONS : "payment_allocation_id"
    PAYMENT_INTENTS ||--o{ REFUND_TRANSACTIONS : "payment_intent_id"
    SPAY_ACCOUNTS ||--o{ REFUND_TRANSACTIONS : "customer_spay_account_id"
    SPAY_ACCOUNTS ||--o{ WITHDRAWAL_REQUESTS : "spay_account_id"
    BANK_DESTINATIONS ||--o{ WITHDRAWAL_REQUESTS : "bank_destination_id"
    WITHDRAWAL_REQUESTS ||--o{ PAYOUT_EVENTS : "withdrawal_request_id"
    PAYMENT_INTENTS ||--o{ LEDGER_JOURNALS : "payment_intent_id"
    REFUND_TRANSACTIONS ||--o{ LEDGER_JOURNALS : "refund_transaction_id"
    WITHDRAWAL_REQUESTS ||--o{ LEDGER_JOURNALS : "withdrawal_request_id"
    LEDGER_JOURNALS ||--o{ LEDGER_LINES : "ledger_journal_id"
    FEE_POLICY_GROUPS {
        char id PK
        string slug
        string display_name
        text description
        string business_status
        string created_by_user_id FK
        timestamp created_at
        timestamp updated_at
    }
    FEE_POLICY_VERSIONS {
        char id PK
        char group_id FK
        unsignedInteger version_no
        string status
        dateTime effective_from
        dateTime effective_until
        text change_reason
        string created_by_user_id FK
        string published_by_user_id FK
        dateTime published_at
        char snapshot_hash
        timestamp created_at
        string _more_1_cols
    }
    FEE_POLICY_TARGETS {
        char id PK
        char version_id FK
        string policy_code
        string scope
        string payer_type
        string fee_type
        bigInteger fixed_amount_idr
        decimal percentage_rate
        string charge_scope
        string calculation_base
        string rounding_method
        bigInteger min_fee_idr
        string _more_3_cols
    }
    TAX_RULE_REFERENCES {
        char id PK
        string tax_code
        integer version_no
        string tax_type
        string liable_party
        string taxable_base_code
        decimal rate
        text source_reference
        string verification_status
        dateTime effective_from
        dateTime effective_until
        string reviewed_by_user_id FK
        string _more_2_cols
    }
    FINANCE_CHECKOUTS {
        char id PK
        string checkout_group_id FK
        string customer_id FK
        char currency
        string status
        bigInteger product_subtotal_idr
        bigInteger shipping_total_idr
        bigInteger customer_app_fee_idr
        bigInteger customer_tax_total_idr
        bigInteger discount_total_idr
        bigInteger customer_payable_total_idr
        json pricing_policy_snapshot
        string _more_6_cols
    }
    PAYMENT_INTENTS {
        char id PK
        char finance_checkout_id FK
        string method
        string provider
        string provider_reference
        json instruction_payload
        bigInteger amount_idr
        char currency
        string status
        dateTime issued_at
        dateTime expires_at
        dateTime paid_at
        string _more_4_cols
    }
    PAYMENT_ALLOCATIONS {
        char id PK
        char finance_checkout_id FK
        string merchant_order_id FK
        string merchant_org_id FK
        string customer_id FK
        bigInteger product_subtotal_idr
        bigInteger shipping_customer_idr
        bigInteger app_fee_allocated_idr
        bigInteger customer_tax_allocated_idr
        bigInteger discount_allocated_idr
        bigInteger customer_total_idr
        bigInteger merchant_commission_idr
        string _more_7_cols
    }
    PAYMENT_EVENTS {
        char id PK
        char payment_intent_id FK
        string provider
        string provider_event_id FK
        string event_type
        bigInteger reported_amount_idr
        dateTime provider_occurred_at
        dateTime received_at
        string validation_result
        json payload
        timestamp created_at
        timestamp updated_at
    }
    HELD_ORDER_FUNDS {
        char id PK
        char payment_allocation_id FK
        string status
        bigInteger gross_held_idr
        bigInteger merchant_entitlement_idr
        dateTime completed_at
        dateTime eligible_release_at
        string hold_reason_code
        string hold_source
        dateTime released_at
        dateTime refunded_at
        bigInteger order_event_version
        string _more_2_cols
    }
    SPAY_ACCOUNTS {
        char id PK
        string owner_type
        string owner_external_id FK
        char currency
        bigInteger available_idr
        bigInteger withdrawal_locked_idr
        string account_status
        dateTime last_movement_at
        timestamp created_at
        timestamp updated_at
    }
    SPAY_MOVEMENTS {
        char id PK
        char spay_account_id FK
        string movement_type
        string direction
        bigInteger amount_idr
        string source_type
        string source_id FK
        bigInteger available_before_idr
        bigInteger available_after_idr
        bigInteger locked_before_idr
        bigInteger locked_after_idr
        dateTime created_at
    }
    REFUND_TRANSACTIONS {
        char id PK
        char payment_allocation_id FK
        char payment_intent_id FK
        char customer_spay_account_id FK
        string refund_reason_scope
        string order_cancellation_event_id FK
        bigInteger requested_amount_idr
        bigInteger funded_amount_idr
        bigInteger credited_amount_idr
        string status
        string source_funding_reference
        dateTime funded_at
        string _more_4_cols
    }
    BANK_DESTINATIONS {
        char id PK
        string owner_type
        string owner_external_id FK
        string bank_code
        text account_number_ciphertext
        char account_number_hmac
        char account_last4
        text account_holder_name_ciphertext
        string account_holder_name_masked
        string verification_status
        string verification_method
        dateTime verified_at
        string _more_4_cols
    }
    WITHDRAWAL_REQUESTS {
        char id PK
        char spay_account_id FK
        char bank_destination_id FK
        string requested_by_user_id FK
        bigInteger requested_amount_idr
        bigInteger transfer_fee_idr
        bigInteger net_to_bank_idr
        string status
        char idempotency_key_hash
        string provider
        string provider_reference
        string step_up_proof_reference
        string _more_6_cols
    }
    PAYOUT_EVENTS {
        char id PK
        char withdrawal_request_id FK
        string provider
        string provider_event_id FK
        string event_type
        bigInteger reported_net_idr
        string validation_result
        json payload
        dateTime received_at
        timestamp created_at
        timestamp updated_at
    }
    LEDGER_JOURNALS {
        char id PK
        string journal_type
        string source_type
        string source_id FK
        char payment_intent_id FK
        char refund_transaction_id FK
        char withdrawal_request_id FK
        char currency
        dateTime posted_at
        string description
        dateTime created_at
    }
    LEDGER_LINES {
        char id PK
        char ledger_journal_id FK
        string account_code
        string owner_type
        string owner_external_id FK
        string entry_side
        bigInteger amount_idr
        dateTime created_at
    }
    OUTBOX_EVENTS {
        char id PK
        char event_id FK
        string event_type
        string aggregate_type
        string aggregate_id FK
        json payload
        unsignedSmallInteger schema_version
        string dispatch_status
        integer attempts
        dateTime next_attempt_at
        dateTime published_at
        dateTime created_at
    }
    INBOX_EVENTS {
        char id PK
        string source_service
        string source_event_id FK
        string event_type
        string aggregate_id FK
        string status
        dateTime received_at
        dateTime processed_at
        string failure_reason
        char payload_hash
    }
    FINANCE_AUDIT_LOGS {
        char id PK
        string actor_user_id FK
        string actor_service
        string action
        string subject_type
        string subject_id FK
        string result
        json before_state
        json after_state
        string reason_code
        string correlation_id FK
        char ip_hash
        string _more_1_cols
    }
```

### after-sales-service (24 tabel)

```mermaid
erDiagram
    WARRANTY_OPTIONS ||--o{ WARRANTY_OPTION_VERSIONS : "option_id"
    WARRANTY_OPTION_VERSIONS ||--o{ ORDER_WARRANTY_ENTITLEMENTS : "warranty_option_version_id"
    AFTER_SALES_CASES ||--o{ CASE_ITEMS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_EVIDENCE : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_EVENTS : "case_id"
    AFTER_SALES_CASES ||--o{ SOLUTION_PROPOSALS : "case_id"
    SOLUTION_PROPOSALS ||--o{ CUSTOMER_SOLUTION_CONSENTS : "proposal_id"
    AFTER_SALES_CASES ||--o{ CUSTOMER_SOLUTION_CONSENTS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_RESOLUTIONS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_EXTERNAL_REFS : "case_id"
    CASE_RESOLUTIONS ||--o{ CASE_EXTERNAL_REFS : "resolution_id"
    REVIEW_SUBMISSIONS ||--o{ REVIEW_ENTRIES : "submission_id"
    REVIEW_ENTRIES ||--o{ REVIEW_REPLIES : "review_entry_id"
    REVIEW_ENTRIES ||--o{ REVIEW_MODERATIONS : "review_entry_id"
    CASE_EVENTS ||--o{ OUTBOX_EVENTS : "event_id"
    CASE_EVENTS ||--o{ INBOX_EVENTS : "event_id"
    AFTER_SALES_CASES ||--o{ CASE_RETURN_INSTRUCTIONS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_RETURN_SHIPMENTS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_RETURN_RECEIPTS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_RETURN_INSPECTIONS : "case_id"
    AFTER_SALES_CASES ||--o{ CASE_SHIPPING_EXPENSES : "case_id"
    WARRANTY_OPTIONS {
        string id PK
        enum org_type
        string org_id FK
        string slug
        enum status
        string latest_version_id FK
        timestamp created_at
        timestamp updated_at
    }
    WARRANTY_OPTION_VERSIONS {
        string id PK
        string option_id FK
        unsignedInteger version_no
        string name
        unsignedInteger duration_days
        text coverage_text
        text exclusion_text
        dateTime published_at
        string changed_by
        timestamp created_at
        timestamp updated_at
    }
    ORDER_WARRANTY_ENTITLEMENTS {
        string id PK
        enum source_kind
        string order_id FK
        string merchant_order_id FK
        string order_item_key
        string customer_id FK
        enum owner_org_type
        string owner_org_id FK
        string catalog_ref
        string warranty_option_version_id FK
        string snapshot_name
        unsignedInteger snapshot_duration_days
        string _more_17_cols
    }
    AFTER_SALES_CASES {
        string id PK
        string case_number
        enum case_type
        string customer_id FK
        string owner_org_id FK
        enum owner_org_type
        enum source_order_kind
        string source_order_id FK
        string source_merchant_order_id FK
        string entitlement_id FK
        enum initial_solution
        enum agreed_solution
        string _more_16_cols
    }
    CASE_ITEMS {
        string id PK
        string case_id FK
        string source_item_ref
        json catalog_snapshot
        unsignedInteger quantity_requested
        unsignedInteger quantity_allocated
        boolean is_service
        timestamp created_at
        timestamp updated_at
    }
    CASE_EVIDENCE {
        string id PK
        string case_id FK
        string uploaded_by
        string media_ref
        string content_type
        unsignedBigInteger size_bytes
        string sha256
        enum visibility
        timestamp created_at
        timestamp updated_at
    }
    CASE_EVENTS {
        string id PK
        string case_id FK
        unsignedInteger sequence
        string event_type
        string from_state
        string to_state
        enum actor_kind
        string actor_id FK
        text reason
        json data_json
        dateTime occurred_at
        timestamp created_at
        string _more_1_cols
    }
    SOLUTION_PROPOSALS {
        string id PK
        string case_id FK
        unsignedInteger proposal_version
        enum proposal_type
        enum solution_code
        text reason
        enum proposed_by_actor_kind
        string proposed_by_id FK
        enum state
        dateTime expires_at
        timestamp created_at
        timestamp updated_at
    }
    CUSTOMER_SOLUTION_CONSENTS {
        string id PK
        string proposal_id FK
        string case_id FK
        string customer_id FK
        enum decision
        text reason
        dateTime decided_at
        string idempotency_key
        timestamp created_at
        timestamp updated_at
    }
    CASE_RESOLUTIONS {
        string id PK
        string case_id FK
        enum solution_code
        dateTime agreed_at
        dateTime agreed_by_customer_at
        enum status
        string evidence_ref
        timestamp created_at
        timestamp updated_at
    }
    CASE_EXTERNAL_REFS {
        string id PK
        string case_id FK
        string resolution_id FK
        enum target_service
        string external_id FK
        enum purpose
        string external_status
        dateTime last_checked_at
        string last_event_id FK
        timestamp created_at
        timestamp updated_at
        dropUnique uniq_case_purpose
    }
    REVIEW_SUBMISSIONS {
        string id PK
        enum source_kind
        string source_order_id FK
        string source_merchant_order_id FK
        string customer_id FK
        dateTime submitted_at
        string idempotency_key
        timestamp created_at
        timestamp updated_at
        dropUnique uniq_cust_source_review
        dropUnique uniq_review_cust_suborder
    }
    REVIEW_ENTRIES {
        string id PK
        string submission_id FK
        string source_item_key
        enum target_type
        string target_id FK
        unsignedTinyInteger rating
        text text
        json media_refs
        enum status
        dateTime submitted_at
        timestamp created_at
        timestamp updated_at
        string _more_1_cols
    }
    REVIEW_REPLIES {
        string id PK
        string review_entry_id FK
        string owner_org_id FK
        text text
        string replied_by
        timestamp created_at
        timestamp updated_at
    }
    REVIEW_MODERATIONS {
        string id PK
        string review_entry_id FK
        string admin_id FK
        enum action
        text reason
        dateTime occurred_at
        timestamp created_at
        timestamp updated_at
    }
    OUTBOX_EVENTS {
        string event_id PK
        string event_type
        unsignedInteger event_version
        string aggregate_type
        string aggregate_id FK
        json payload
        enum status
        unsignedInteger retry_count
        text last_error
        dateTime published_at
        timestamp created_at
        timestamp updated_at
    }
    INBOX_EVENTS {
        string event_id PK
        string source_service
        string event_type
        json payload
        enum status
        text error_message
        dateTime processed_at
        timestamp created_at
        timestamp updated_at
    }
    IDEMPOTENCY_RECORDS {
        string id PK
        string scope_key
        string payload_hash
        unsignedSmallInteger response_status
        json response_headers_json
        json response_body_json
        string status
        timestamp locked_at
        timestamp created_at
        timestamp updated_at
        unsignedInteger generation
    }
    ORDER_ITEM_CLAIM_LOCKS {
        string id PK
        string source_order_id FK
        string source_merchant_order_id FK
        string source_item_ref
        unsignedInteger total_ordered_quantity
        unsignedInteger total_claimed_quantity
        unsignedInteger version
        timestamp created_at
        timestamp updated_at
    }
    CASE_RETURN_INSTRUCTIONS {
        uuid id PK
        uuid case_id FK
        boolean requires_physical_return
        text no_return_reason
        string recipient_name
        string recipient_phone
        text return_address
        text packaging_instructions
        enum shipping_fee_payer
        string shipping_fee_method
        text reimbursement_instructions
        dateTime deadline_at
        string _more_4_cols
    }
    CASE_RETURN_SHIPMENTS {
        uuid id PK
        uuid case_id FK
        string courier_name
        string tracking_number
        dateTime shipped_at
        decimal shipping_fee_paid_idr
        string shipping_receipt_ref
        string fee_payment_proof_ref
        text customer_notes
        enum shipping_status
        string created_by
        timestamp created_at
        string _more_1_cols
    }
    CASE_RETURN_RECEIPTS {
        uuid id PK
        uuid case_id FK
        dateTime received_at
        string received_by
        unsignedInteger quantity_received
        string package_condition
        string receipt_proof_ref
        text receipt_notes
        enum status
        text dispute_reason
        string created_by
        timestamp created_at
        string _more_1_cols
    }
    CASE_RETURN_INSPECTIONS {
        uuid id PK
        uuid case_id FK
        dateTime inspected_at
        string inspected_by
        unsignedInteger quantity_inspected
        unsignedInteger quantity_approved
        string item_condition
        boolean is_sku_matched
        boolean is_issue_matched
        boolean is_components_complete
        enum inspection_outcome
        text inspection_notes
        string _more_4_cols
    }
    CASE_SHIPPING_EXPENSES {
        uuid id PK
        uuid case_id FK
        enum expense_type
        enum fee_payer
        decimal actual_fee_idr
        enum paid_by
        enum verification_status
        decimal approved_reimbursement_idr
        enum reimbursement_status
        string receipt_ref
        string reimbursement_tx_ref
        text notes
        string _more_2_cols
    }
```

### chat-service (4 tabel)

```mermaid
erDiagram
    CONVERSATIONS ||--o{ CONVERSATION_PARTICIPANTS : "conversation_id"
    CONVERSATIONS ||--o{ MESSAGES : "conversation_id"
    CONVERSATIONS {
        uuid id PK
        string type
        uuid last_message_id FK
        timestamp last_message_at
        timestamp created_at
        timestamp updated_at
    }
    CONVERSATION_PARTICIPANTS {
        uuid id PK
        uuid conversation_id FK
        string user_id FK
        string entity_type
        string entity_id FK
        string display_name
        string avatar_url
        integer unread_count
        timestamp last_read_at
        boolean is_pinned
        timestamp created_at
        timestamp updated_at
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        string sender_id FK
        string sender_entity_type
        string client_msg_id FK
        string type
        text body
        string media_url
        json context_metadata
        string status
        timestamp read_at
        timestamp created_at
        string _more_1_cols
    }
    USER_PRESENCES {
        string user_id PK
        boolean is_online
        uuid active_conversation_id FK
        timestamp last_seen_at
        timestamp created_at
        timestamp updated_at
    }
```

### ai-diagnosis-local (3 tabel)

```mermaid
erDiagram
    AI_DIAGNOSIS_SESSIONS ||--o{ AI_DIAGNOSIS_MESSAGES : "session_id"
    AI_DIAGNOSIS_SESSIONS ||--o{ AI_DIAGNOSIS_MEDIA : "session_id"
    AI_DIAGNOSIS_MESSAGES ||--o{ AI_DIAGNOSIS_MEDIA : "message_id"
    AI_DIAGNOSIS_SESSIONS {
        varchar id PK
        varchar customer_user_id FK
        varchar title
        varchar status
        datetime created_at
        datetime updated_at
    }
    AI_DIAGNOSIS_MESSAGES {
        varchar id PK
        varchar session_id FK
        varchar sender
        text content_text
        json structured_json
        varchar user_feedback
        datetime created_at
    }
    AI_DIAGNOSIS_MEDIA {
        varchar id PK
        varchar session_id FK
        varchar message_id FK
        varchar media_type
        varchar mime_type
        varchar file_path
        datetime created_at
    }
```

