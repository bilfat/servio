/**
 * SERVIO STANDALONE FRONTEND API & DOMAIN MOCK PROVIDER
 * Pure Frontend Architecture - Completely free of backend & external database dependencies.
 * Powered by persistent in-memory mocks and Central Domain Repository.
 */

import { MOCK_SERVICES } from "@/mocks/services";
import { MOCK_PRODUCTS } from "@/mocks/products";
import { MOCK_ORDERS } from "@/mocks/orders";
import { MOCK_WORKERS } from "@/mocks/workers";
import { MOCK_WARRANTIES } from "@/mocks/warranties";
import { domainRepository } from "@/lib/repository/domainRepository";
import { attachCorrelationHeaders, reportClientTelemetry } from "@/lib/devMonitor/clientReporter";

export interface ApiResponse<T = unknown> {
  message?: string;
  data?: T;
  meta?: Record<string, any>;
  errors?: Record<string, string[]>;
  matchedMerchants?: import("@/types/domain").ApiShopProfile[];
  shopProfile?: import("@/types/domain").ApiShopProfile;
  recommendations?: import("@/types/domain").ApiProduct[];
  count?: number;
  success?: boolean;
  code?: string;
}

export function getCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : undefined;
}

export const MOCK_BRANDS: import("@/types/domain").ApiBrand[] = [
  {
    id: "brand-daikin",
    name: "Daikin Genuine",
    slug: "daikin-genuine",
    logo_url: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=120&auto=format&fit=crop&q=80",
    description: "Suku cadang pendingin udara dan kompresor resmi pabrikan Daikin Industries.",
    status: "ACTIVE",
    product_count: 2,
    productCount: 2,
    created_at: "2026-01-10T08:00:00Z",
    createdAt: "2026-01-10T08:00:00Z",
  },
  {
    id: "brand-panasonic",
    name: "Panasonic",
    slug: "panasonic",
    logo_url: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=120&auto=format&fit=crop&q=80",
    description: "Komponen elektronik, filter udara, dan sparepart AC inverter.",
    status: "ACTIVE",
    product_count: 1,
    productCount: 1,
    created_at: "2026-01-15T09:30:00Z",
    createdAt: "2026-01-15T09:30:00Z",
  },
  {
    id: "brand-inaba",
    name: "Inaba Denko",
    slug: "inaba-denko",
    logo_url: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=120&auto=format&fit=crop&q=80",
    description: "Pipa tembaga dan insulasi pendingin berkualitas tinggi standar Jepang.",
    status: "ACTIVE",
    product_count: 1,
    productCount: 1,
    created_at: "2026-01-20T10:00:00Z",
    createdAt: "2026-01-20T10:00:00Z",
  },
  {
    id: "brand-motul",
    name: "Motul",
    slug: "motul",
    logo_url: "https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=120&auto=format&fit=crop&q=80",
    description: "Pelumas mesin sintetis dan cairan fluida performa tinggi otomotif.",
    status: "ACTIVE",
    product_count: 1,
    productCount: 1,
    created_at: "2026-02-01T11:00:00Z",
    createdAt: "2026-02-01T11:00:00Z",
  },
  {
    id: "brand-brembo",
    name: "Brembo",
    slug: "brembo",
    logo_url: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=120&auto=format&fit=crop&q=80",
    description: "Sistem pengereman performa tinggi, cakram, dan brake pad keramik.",
    status: "ACTIVE",
    product_count: 1,
    productCount: 1,
    created_at: "2026-02-10T14:15:00Z",
    createdAt: "2026-02-10T14:15:00Z",
  },
  {
    id: "brand-bosch",
    name: "Bosch",
    slug: "bosch",
    logo_url: "https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=120&auto=format&fit=crop&q=80",
    logoUrl: "https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=120&auto=format&fit=crop&q=80",
    description: "Perkakas listrik profesional, sensor, dan suku cadang otomotif terkemuka.",
    status: "ACTIVE",
    product_count: 0,
    productCount: 0,
    created_at: "2026-02-15T15:00:00Z",
    createdAt: "2026-02-15T15:00:00Z",
  },
];

function setCookie(name: string, value: string, maxAge = 604800) {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  } catch {
    // ignore
  }
}

// ============================================================================
// STANDALONE CANONICAL USER PROFILES FOR ALL 9 ROLES
// ============================================================================
export const MOCK_USERS_BY_ROLE: Record<string, any> = {
  CEO_PRODUCT_OWNER: {
    id: "8a7fdac8-cfcb-430e-b142-e630b171879b",
    fullName: "Michael Surya",
    email: "ceo@servio.id",
    phone: "+62 811-9988-771",
    role: "CEO_PRODUCT_OWNER",
    status: "ACTIVE",
    employeeId: "CEO-001",
    department: "Executive Office",
    permissions: ["*"],
    readiness: "READY",
    isOperationalReady: true,
    staffOnboardingStatus: "COMPLETED",
    activeRole: {
      assignmentId: "22545111-1c5d-479e-b896-86c54039ff80",
      code: "CEO_PRODUCT_OWNER",
      scopeType: "PLATFORM",
    },
    roles: [
      { assignmentId: "22545111-1c5d-479e-b896-86c54039ff80", code: "CEO_PRODUCT_OWNER", name: "Chief Executive Officer", scopeType: "PLATFORM", status: "ACTIVE" },
      { assignmentId: "4bc23467-ad37-483f-84fc-e382001b2009", code: "ADMIN_OPERATIONS", name: "Admin Operations", scopeType: "PLATFORM", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  ADMIN_OPERATIONS: {
    id: "8480d446-5855-4cb1-9488-01879e2da2cf",
    fullName: "Siti Rahmawati",
    email: "admin@servio.id",
    phone: "+62 812-1122-334",
    role: "ADMIN_OPERATIONS",
    status: "ACTIVE",
    employeeId: "ADM-001",
    department: "Operations & Verification",
    permissions: ["*"],
    readiness: "READY",
    isOperationalReady: true,
    staffOnboardingStatus: "COMPLETED",
    activeRole: {
      assignmentId: "4bc23467-ad37-483f-84fc-e382001b2009",
      code: "ADMIN_OPERATIONS",
      scopeType: "PLATFORM",
    },
    roles: [
      { assignmentId: "4bc23467-ad37-483f-84fc-e382001b2009", code: "ADMIN_OPERATIONS", name: "Admin Operations", scopeType: "PLATFORM", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  CUSTOMER: {
    id: "692f03fd-2362-485a-9a23-a672bbb4533f",
    fullName: "Ahmad Fauzi",
    email: "customer@servio.id",
    phone: "+62 812-3456-7890",
    role: "CUSTOMER",
    status: "ACTIVE",
    permissions: [
      "service.booking.create", "service.order.view", "order.create", "cart.manage",
      "payment.create", "warranty.claim", "review.create", "chat.send"
    ],
    activeRole: {
      assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986",
      code: "CUSTOMER",
      scopeType: "OWN",
    },
    roles: [
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    nik: "3174051208880001",
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  SERVICE_PROVIDER: {
    id: "8ecc27f5-d30e-401e-89d5-aceec765a19a",
    fullName: "Budi Santoso",
    email: "provider@servio.id",
    phone: "+62 813-2233-445",
    role: "SERVICE_PROVIDER",
    status: "ACTIVE",
    organizationId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    organizationName: "sukses gembira",
    providerId: "prov-bintang-teknik",
    businessProfile: {
      businessData: {
        legalName: "sukses gembira",
        brandName: "sukses gembira",
        businessType: "SERVICE_PROVIDER",
        status: "VERIFIED",
        registrationNumber: "REG-2026-0001",
      },
    },
    permissions: ["*"],
    activeRole: {
      assignmentId: "212af925-d100-45ba-a5e4-7df0c120b820",
      code: "SERVICE_PROVIDER",
      scopeType: "ORGANIZATION",
      scopeId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    },
    roles: [
      { assignmentId: "212af925-d100-45ba-a5e4-7df0c120b820", code: "SERVICE_PROVIDER", name: "Workshop Owner", scopeType: "ORGANIZATION", scopeId: "0740d857-b665-4191-aaf5-d7dd3611dc1d", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  MERCHANT: {
    id: "4bee4c28-6799-4054-87a3-321e29811921",
    fullName: "Ko Hendra",
    email: "merchant@servio.id",
    phone: "+62 817-4455-667",
    role: "MERCHANT",
    status: "ACTIVE",
    organizationId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    organizationName: "Sinar AC & Sparepart Glodok",
    merchantId: "merch-sentra-teknik",
    businessProfile: {
      businessData: {
        legalName: "CV Sinar Sentra Abadi",
        brandName: "Sinar AC & Sparepart Glodok",
        businessType: "MERCHANT",
        status: "VERIFIED",
        registrationNumber: "REG-2026-0002",
      },
    },
    permissions: ["*"],
    activeRole: {
      assignmentId: "7ff605bd-1edb-4e7c-81c3-e416ba6995c7",
      code: "MERCHANT",
      scopeType: "ORGANIZATION",
      scopeId: "0c1467e7-af68-4b26-ae84-daa41d51aed0",
    },
    roles: [
      { assignmentId: "7ff605bd-1edb-4e7c-81c3-e416ba6995c7", code: "MERCHANT", name: "Merchant Retailer", scopeType: "ORGANIZATION", scopeId: "0c1467e7-af68-4b26-ae84-daa41d51aed0", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  SUPPLIER: {
    id: "bfd84265-cd10-4b32-9ec2-a858039f3e83",
    fullName: "Suryanto Wijaya",
    email: "supplier@servio.id",
    phone: "+62 818-5566-778",
    role: "SUPPLIER",
    status: "ACTIVE",
    organizationId: "4a5e9ad0-b06e-4434-ad8c-e87e755472bd",
    organizationName: "PT Nusantara Parts Prima",
    supplierId: "sup-001",
    businessProfile: {
      businessData: {
        legalName: "PT Nusantara Parts Prima",
        brandName: "Nusantara Parts Distributor",
        businessType: "SUPPLIER",
        status: "VERIFIED",
        registrationNumber: "REG-2026-0003",
      },
    },
    permissions: ["*"],
    activeRole: {
      assignmentId: "6dd06d71-ec3c-4f03-bf3b-6d718aaa1d7a",
      code: "SUPPLIER",
      scopeType: "ORGANIZATION",
      scopeId: "4a5e9ad0-b06e-4434-ad8c-e87e755472bd",
    },
    roles: [
      { assignmentId: "6dd06d71-ec3c-4f03-bf3b-6d718aaa1d7a", code: "SUPPLIER", name: "Principal Supplier", scopeType: "ORGANIZATION", scopeId: "4a5e9ad0-b06e-4434-ad8c-e87e755472bd", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  WORKER_TECHNICIAN: {
    id: "acfdfc27-9ba5-472f-bec1-3c372f47fff6",
    fullName: "Ahmad Teknisi",
    email: "ahmad.teknisi@servio.id",
    phone: "+62 819-6677-889",
    role: "WORKER_TECHNICIAN",
    status: "ACTIVE",
    employeeId: "SMT-AHMAD-RWS",
    organizationId: "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    organizationName: "sukses gembira",
    providerId: "prov-bintang-teknik",
    workerProfile: {
      providerId: "prov-bintang-teknik",
      providerName: "sukses gembira",
      specialization: "AC & HVAC Specialist",
      status: "ACTIVE",
    },
    permissions: ["*"],
    activeRole: {
      assignmentId: "525c553c-b1ec-4392-bc9e-2000a0947d12",
      code: "WORKER_TECHNICIAN",
      scopeType: "ASSIGNED",
    },
    roles: [
      { assignmentId: "525c553c-b1ec-4392-bc9e-2000a0947d12", code: "WORKER_TECHNICIAN", name: "Senior Technician", scopeType: "ASSIGNED", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg",
    profile: { avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg" },
    personalProfile: { avatar: "/storage/avatars/tY7SeXSkRKHBMrsVkJ3mqGV8Jl6pn6q3H0cRI0f2.jpg" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  CUSTOMER_SUPPORT: {
    id: "8a7fdac8-cfcb-430e-b142-e630b171879b",
    fullName: "Rina Oktaviani",
    email: "support@servio.id",
    phone: "+62 812-7788-990",
    role: "CUSTOMER_SUPPORT",
    status: "ACTIVE",
    employeeId: "CS-001",
    department: "Customer Care & Mediation",
    permissions: ["*"],
    readiness: "READY",
    isOperationalReady: true,
    staffOnboardingStatus: "COMPLETED",
    activeRole: {
      assignmentId: "40e1699c-63d9-4673-99cf-9c46db8e9ecf",
      code: "CUSTOMER_SUPPORT",
      scopeType: "PLATFORM",
    },
    roles: [
      { assignmentId: "40e1699c-63d9-4673-99cf-9c46db8e9ecf", code: "CUSTOMER_SUPPORT", name: "Mediation Officer", scopeType: "PLATFORM", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  FINANCE_PAYMENT_OPS: {
    id: "6c56abab-fb6c-4735-9d58-cd1b0ed10617",
    fullName: "Hendrik Wijaya",
    email: "finance@servio.id",
    phone: "+62 813-8899-001",
    role: "FINANCE_PAYMENT_OPS",
    status: "ACTIVE",
    employeeId: "FIN-001",
    department: "Finance & Escrow",
    permissions: ["*"],
    readiness: "READY",
    isOperationalReady: true,
    staffOnboardingStatus: "COMPLETED",
    activeRole: {
      assignmentId: "75e55bf3-02f4-45a3-be63-f1e56e31ae73",
      code: "FINANCE_PAYMENT_OPS",
      scopeType: "PLATFORM",
    },
    roles: [
      { assignmentId: "75e55bf3-02f4-45a3-be63-f1e56e31ae73", code: "FINANCE_PAYMENT_OPS", name: "Finance Specialist", scopeType: "PLATFORM", status: "ACTIVE" },
      { assignmentId: "031772ea-9657-49bd-82f2-f57c65b0d986", code: "CUSTOMER", name: "Customer", scopeType: "OWN", status: "ACTIVE" },
    ],
    avatar: "/brand/logo.png",
    profile: { avatar: "/brand/logo.png" },
    personalProfile: { avatar: "/brand/logo.png" },
    emailVerified: true,
    phoneVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
};

export function resolveActorRole(role?: string): string {
  const norm = (role || "").toUpperCase().trim();
  if (norm === "PROVIDER" || norm === "SERVICE_PROVIDER") return "SERVICE_PROVIDER";
  if (norm === "ADMIN" || norm === "ADMIN_OPERATIONS") return "ADMIN_OPERATIONS";
  if (norm === "CEO" || norm === "CEO_PRODUCT_OWNER") return "CEO_PRODUCT_OWNER";
  if (norm === "WORKER" || norm === "WORKER_TECHNICIAN") return "WORKER_TECHNICIAN";
  return norm || "CUSTOMER";
}

MOCK_USERS_BY_ROLE.PROVIDER = MOCK_USERS_BY_ROLE.SERVICE_PROVIDER;
MOCK_USERS_BY_ROLE.ADMIN = MOCK_USERS_BY_ROLE.ADMIN_OPERATIONS;
MOCK_USERS_BY_ROLE.CEO = MOCK_USERS_BY_ROLE.CEO_PRODUCT_OWNER;
MOCK_USERS_BY_ROLE.WORKER = MOCK_USERS_BY_ROLE.WORKER_TECHNICIAN;

function resolveUserByEmail(email: string) {
  const norm = (email || "").toLowerCase().trim();
  if (norm.includes("ceo")) return MOCK_USERS_BY_ROLE.CEO_PRODUCT_OWNER;
  if (norm.includes("admin")) return MOCK_USERS_BY_ROLE.ADMIN_OPERATIONS;
  if (norm.includes("provider")) return MOCK_USERS_BY_ROLE.SERVICE_PROVIDER;
  if (norm.includes("merchant")) return MOCK_USERS_BY_ROLE.MERCHANT;
  if (norm.includes("supplier")) return MOCK_USERS_BY_ROLE.SUPPLIER;
  if (norm.includes("worker")) return MOCK_USERS_BY_ROLE.WORKER_TECHNICIAN;
  if (norm.includes("support")) return MOCK_USERS_BY_ROLE.CUSTOMER_SUPPORT;
  if (norm.includes("finance")) return MOCK_USERS_BY_ROLE.FINANCE_PAYMENT_OPS;
  return MOCK_USERS_BY_ROLE.CUSTOMER;
}

const MOCK_SHOPS: import("@/types/domain").ApiShopProfile[] = [
  {
    id: "merch-sentra-teknik",
    name: "Sentra Teknik Sparepart",
    organizationCode: "CV Sinar Sentra Abadi",
    status: "VERIFIED",
    city: "Jakarta Barat",
    rating: 4.9,
    reviewCount: 204,
    productCount: 18,
    verified: true,
    warrantyOffer: "Garansi Toko Resmi 6 Bulan",
    description: "Pusat penyedia komponen dan suku cadang pendingin terlengkap Glodok.",
  },
  {
    id: "merch-jaya-motor",
    name: "Jaya Pendingin Glodok",
    organizationCode: "UD Jaya Pendingin",
    status: "VERIFIED",
    city: "Jakarta Barat",
    rating: 4.8,
    reviewCount: 92,
    productCount: 12,
    verified: true,
    warrantyOffer: "Garansi Toko 3 Bulan",
    description: "Distributor aneka kapasitor, dinamo fan, dan aksesoris kelistrikan AC.",
  },
];

const MOCK_PRODUCT_CATEGORIES = [
  { _id: "cat-ac-parts", categoryId: "cat-ac-parts", name: "Sparepart AC & Pendingin", description: "Kompresor, filter, pipa, freon", isActive: true },
  { _id: "cat-tools", categoryId: "cat-tools", name: "Peralatan & Perkakas Servis", description: "Tang, pompa steam, manifold gauge", isActive: true },
  { _id: "cat-elec", categoryId: "cat-elec", name: "Komponen Elektrik & Sensor", description: "Kapasitor, PCB, relay, kabel", isActive: true },
  { _id: "cat-fluid", categoryId: "cat-fluid", name: "Refrigerant & Bahan Kimia", description: "Gas freon R32, R410A, cleaner coil", isActive: true },
];

const MOCK_ADDRESSES = [
  {
    id: "addr-01",
    title: "Rumah Utama",
    recipientName: "Ahmad Fauzi",
    phoneNumber: "0812-3456-7890",
    fullAddress: "Jl. Sudirman No. 45, Kebayoran Baru, Jakarta Selatan",
    city: "Jakarta Selatan",
    district: "Kebayoran Baru",
    postalCode: "12190",
    isPrimary: true,
  },
  {
    id: "addr-02",
    title: "Kantor",
    recipientName: "Ahmad Fauzi",
    phoneNumber: "0812-3456-7890",
    fullAddress: "Gedung BEI Tower 2 Lt. 14, SCBD, Jakarta Selatan",
    city: "Jakarta Selatan",
    district: "Kebayoran Baru",
    postalCode: "12190",
    isPrimary: false,
  },
];

const INITIAL_ONBOARDING_TASKS = [
  {
    id: "task-01",
    code: "ACCOUNT_ACCEPTANCE",
    title: "Persetujuan Pembuatan Akun & Kode Etik",
    description: "Membaca dan menyetujui kode etik kerja internal dan kebijakan kerahasiaan platform SERVIO.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T10:00:00Z",
  },
  {
    id: "task-02",
    code: "PROFILE_COMPLETION",
    title: "Kelengkapan Profil & Data Pribadi",
    description: "Melengkapi nama tampilan, avatar, bio, jenis kelamin, dan tanggal lahir staf.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T10:30:00Z",
  },
  {
    id: "task-03",
    code: "EMPLOYMENT_CONFIRMATION",
    title: "Konfirmasi Penempatan & Jabatan Kerja",
    description: "Memverifikasi surat penugasan kerja, departemen, dan manajer operasional.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T11:00:00Z",
  },
  {
    id: "task-04",
    code: "REQUIRED_VERIFICATION",
    title: "Verifikasi Identitas Resmi (E-KTP) & Kontak Darurat",
    description: "Mengunggah kartu tanda penduduk dan informasi kontak darurat keluarga.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T11:30:00Z",
  },
  {
    id: "task-05",
    code: "POLICY_ACKNOWLEDGEMENT",
    title: "Penandatanganan Pakta Integritas & Kebijakan Data",
    description: "Menyetujui SOP perlindungan data pribadi dan anti-fraud operasional.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T12:00:00Z",
  },
  {
    id: "task-06",
    code: "ACCESS_CONFIRMATION",
    title: "Konfirmasi Hak Akses Operasional & Perangkat Kerja",
    description: "Menyetujui pembagian token akses sistem dan perangkat kerja operasional.",
    required: true,
    status: "COMPLETED" as const,
    completedAt: "2026-01-02T12:30:00Z",
  },
];

const mockOnboardingState: any = {
  id: "onb-me-01",
  userId: "usr-adm-01",
  employmentId: "emp-adm-01",
  status: "COMPLETED",
  progress: 100,
  startedAt: "2026-01-02T09:00:00Z",
  completedAt: "2026-01-02T12:30:00Z",
  tasks: [...INITIAL_ONBOARDING_TASKS],
  employment: {
    id: "emp-adm-01",
    employeeId: "ADM-001",
    department: "Operations & Verification",
    position: "Senior Operations Specialist",
    employmentType: "FULL_TIME",
    startDate: "2026-01-01",
    status: "ACTIVE",
  },
  profile: {
    id: "prof-adm-01",
    displayName: "Siti Rahmawati",
    bio: "Staf Operasional SERVIO - Penanganan Layanan & Verifikasi.",
    avatar: "/brand/logo.png",
    gender: "FEMALE",
    dateOfBirth: "1995-08-17",
  },
  user: {
    id: "usr-adm-01",
    fullName: "Siti Rahmawati",
    email: "admin@servio.id",
    nik: "3171012304980005",
    ktpFilePath: "/brand/logo.png",
    emergencyContact: {
      name: "Budi Santoso",
      phone: "+62 812-9988-7766",
    },
  },
  readiness: {
    ready: true,
    status: "READY",
    reason: "Seluruh persyaratan akun, keanggotaan, peran, pekerjaan, dan onboarding telah terpenuhi.",
    checks: {
      accountActive: true,
      membershipActive: true,
      roleAssignmentValid: true,
      employmentActive: true,
      onboardingCompleted: true,
    },
  },
};

const MOCK_INTERNAL_ACCOUNTS: any[] = [
  {
    id: "usr-adm-01",
    fullName: "Siti Rahmawati",
    email: "admin@servio.id",
    phone: "+62 812-1122-334",
    employeeId: "ADM-001",
    role: { code: "ADMIN_OPERATIONS", name: "Admin Operations" },
    department: "Operations & Verification",
    position: "Senior Operations Specialist",
    employmentType: "FULL_TIME",
    startDate: "2026-01-01",
    accountStatus: "ACTIVE",
    employmentStatus: "ACTIVE",
    onboardingStatus: "COMPLETED",
    readiness: "READY",
    readinessReason: "Seluruh berkas dan tugas onboarding telah lengkap.",
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "usr-fin-01",
    fullName: "Hendrik Wijaya",
    email: "finance@servio.id",
    phone: "+62 813-8899-001",
    employeeId: "FIN-001",
    role: { code: "FINANCE_PAYMENT_OPS", name: "Finance & Escrow" },
    department: "Finance & Escrow",
    position: "Finance Operations Lead",
    employmentType: "FULL_TIME",
    startDate: "2026-01-01",
    accountStatus: "ACTIVE",
    employmentStatus: "ACTIVE",
    onboardingStatus: "COMPLETED",
    readiness: "READY",
    readinessReason: "Kesiapan operasional aktif.",
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "usr-cs-01",
    fullName: "Rina Oktaviani",
    email: "support@servio.id",
    phone: "+62 812-7788-990",
    employeeId: "CS-001",
    role: { code: "CUSTOMER_SUPPORT", name: "Customer Support" },
    department: "Customer Care & Mediation",
    position: "Customer Care Specialist",
    employmentType: "FULL_TIME",
    startDate: "2026-01-01",
    accountStatus: "ACTIVE",
    employmentStatus: "ACTIVE",
    onboardingStatus: "COMPLETED",
    readiness: "READY",
    readinessReason: "Kesiapan operasional aktif.",
    createdAt: "2026-01-01T00:00:00Z",
  },
];

const MOCK_SUPPLIER_PRODUCTS: any[] = [
  {
    supplierProductId: "sp-01",
    supplierOrganizationId: "org-supplier-01",
    productId: "prod-01",
    variantId: "var-prod-01",
    supplierProductCode: "SUP-DAIKIN-1PK",
    supplierProductName: "Kompresor AC Daikin 1 PK R32 Asli",
    supplierDescription: "Kompresor rotary resmi Daikin untuk unit pendingin residential 1 PK.",
    status: "ACTIVE",
    product: {
      productId: "prod-01",
      name: "Kompresor Daikin 1 PK Original",
      description: "Kompresor AC Daikin asli dengan efisiensi tinggi",
      minPrice: 1350000,
      maxPrice: 1350000,
      priceDisplay: "Rp 1.350.000",
      priceRangeFormatted: "Rp 1.350.000",
      totalStock: 15,
      variantCount: 1,
      variants: [
        {
          variantId: "var-prod-01",
          sku: "DKN-CMP-1PK",
          variantName: "1 PK Standar",
          price: 1350000,
          stock: 15,
          status: "PUBLISHED",
        },
      ],
      media: [{ url: "/brand/logo.png" }],
      status: "PUBLISHED",
    },
    variant: {
      variantId: "var-prod-01",
      sku: "DKN-CMP-1PK",
      variantName: "1 PK Standar",
      price: 1350000,
      stock: 15,
      status: "PUBLISHED",
    },
    createdAt: "2026-01-05T00:00:00Z",
  },
  {
    supplierProductId: "sp-02",
    supplierOrganizationId: "org-supplier-01",
    productId: "prod-02",
    variantId: "var-prod-02",
    supplierProductCode: "SUP-FREON-R32-3KG",
    supplierProductName: "Refrigerant Freon R32 Tabung 3 Kg Murni",
    supplierDescription: "Gas pendingin freon ramah lingkungan bersertifikasi SNI.",
    status: "ACTIVE",
    product: {
      productId: "prod-02",
      name: "Freon R32 Tabung 3 Kg Kemasan Asli",
      description: "Freon R32 murni kemasan kaleng 3kg",
      minPrice: 285000,
      maxPrice: 285000,
      priceDisplay: "Rp 285.000",
      priceRangeFormatted: "Rp 285.000",
      totalStock: 50,
      variantCount: 1,
      variants: [
        {
          variantId: "var-prod-02",
          sku: "FRN-R32-3KG",
          variantName: "Tabung 3kg",
          price: 285000,
          stock: 50,
          status: "PUBLISHED",
        },
      ],
      media: [{ url: "/brand/logo.png" }],
      status: "PUBLISHED",
    },
    variant: {
      variantId: "var-prod-02",
      sku: "FRN-R32-3KG",
      variantName: "Tabung 3kg",
      price: 285000,
      stock: 50,
      status: "PUBLISHED",
    },
    createdAt: "2026-01-06T00:00:00Z",
  },
  {
    supplierProductId: "sp-03",
    supplierOrganizationId: "org-supplier-01",
    productId: "prod-03",
    variantId: "var-prod-03",
    supplierProductCode: "SUP-CAP-35UF-450V",
    supplierProductName: "Kapasitor AC 35 uF 450V Aluminium Heavy Duty",
    supplierDescription: "Kapasitor starting motor kompresor anti-ledak standar industri.",
    status: "ACTIVE",
    product: {
      productId: "prod-03",
      name: "Kapasitor AC 35 uF 450V",
      description: "Kapasitor berkualitas tinggi tahan panas hingga 85C",
      minPrice: 65000,
      maxPrice: 65000,
      priceDisplay: "Rp 65.000",
      priceRangeFormatted: "Rp 65.000",
      totalStock: 100,
      variantCount: 1,
      variants: [
        {
          variantId: "var-prod-03",
          sku: "CAP-35UF",
          variantName: "35 uF",
          price: 65000,
          stock: 100,
          status: "PUBLISHED",
        },
      ],
      media: [{ url: "/brand/logo.png" }],
      status: "PUBLISHED",
    },
    variant: {
      variantId: "var-prod-03",
      sku: "CAP-35UF",
      variantName: "35 uF",
      price: 65000,
      stock: 100,
      status: "PUBLISHED",
    },
    createdAt: "2026-01-07T00:00:00Z",
  },
];

export function mapServiceToCatalog(s: any): any {
  const catName = s.categoryName || (s.domainId === "repair" ? "Perbaikan & Servis AC" : "Elektronik & Perawatan");
  const subName = s.subcategoryName || (s.subcategoryId === "ac-cooling" ? "Perawatan AC & Chiller" : "Elektronik Rumah");
  const basePrice = Number(s.basePrice || s.priceMin || 75000);

  return {
    id: s.id,
    name: s.display_name || s.name || s.title || "Layanan Jasa",
    title: s.display_name || s.name || s.title || "Layanan Jasa",
    display_name: s.display_name || s.name || s.title || "Layanan Jasa",
    description: s.fullDescription || s.shortDescription || s.description || "Layanan service teknisi profesional bergaransi resmi.",
    shortDescription: s.shortDescription || s.description || "",
    providerId: s.providerId || s.provider_organization_id || "0740d857-b665-4191-aaf5-d7dd3611dc1d",
    providerName: s.providerName || s.provider_name || s.provider?.store_name || s.provider?.display_name || "sukses gembira",
    isVerifiedProvider: s.isVerifiedProvider ?? true,
    categoryId: s.categoryId || s.domainId || "080142ee-0a66-434a-988e-8bc29a8f05fd",
    categoryName: catName,
    categoryCode: (s.domainId || "REPAIR").toUpperCase(),
    subcategoryId: s.subcategoryId || "850cb3fa-56ba-42e5-9812-f9d5ae42dfb3",
    subcategoryName: subName,
    subcategoryCode: (s.subcategoryId || "AC-COOLING").toUpperCase(),
    priceMin: Number(s.priceMin ?? basePrice),
    priceMax: Number(s.priceMax ?? (basePrice > 0 ? basePrice * 2 : 150000)),
    basePrice: basePrice,
    priceModel: s.pricingModel || s.priceModel || "RANGE",
    surveyFee: Number(s.surveyFee ?? 50000),
    durationMin: s.durationMin || 1,
    durationMax: s.durationMax || 2,
    durationUnit: s.durationUnit || "HOUR",
    coverageCityCodes: Array.isArray(s.coverageCityCodes) && s.coverageCityCodes.length > 0
      ? s.coverageCityCodes
      : Array.isArray(s.coverage_city_codes) && s.coverage_city_codes.length > 0
      ? s.coverage_city_codes
      : ["JKT-BARAT", "JKT-SEL", "TNG-KOTA"],
    media: Array.isArray(s.media) && s.media.length > 0
      ? s.media
      : [
          { id: "med-1", url: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80", is_primary: true },
          { id: "med-2", url: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=800&auto=format&fit=crop&q=80", is_primary: false },
        ],
    serviceMethods: ["HOME_SERVICE"],
    serviceModes: s.serviceModes || ["HOME_SERVICE"],
    status: s.status || "ACTIVE",
    warrantyConfig: {
      warrantyEnabled: true,
      durationDays: s.warrantyDays || 30,
    },
    warrantyDays: s.warrantyDays || 30,
    rating: s.rating || 4.9,
    reviewCount: s.reviewCount || 40,
    thumbnailUrl: s.thumbnailUrl || (Array.isArray(s.media) && s.media[0]?.url) || "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80",
    createdAt: s.createdAt || "2026-01-01T00:00:00Z",
    lockVersion: s.lock_version || s.lockVersion || 1,
  };
}

export function getMockCatalogServices(): any[] {
  return MOCK_SERVICES.map(mapServiceToCatalog);
}

function mapProductToApi(p: any): any {
  return {
    productId: p.id,
    _id: p.id,
    merchantOrganizationId: p.merchantId || "merch-sentra-teknik",
    merchantName: p.merchantName || "Sentra Teknik Sparepart",
    categoryId: p.categoryId || "080142ee-0a66-434a-988e-8bc29a8f05fd",
    categoryName: p.categoryName || p.category || "Sparepart AC & Pendingin",
    subcategoryId: p.subcategoryId || "850cb3fa-56ba-42e5-9812-f9d5ae42dfb3",
    subcategoryName: p.subcategoryName || "Gas Refrigerant & Freon",
    name: p.title,
    brandName: p.brandName || p.compatibilityTags?.[0] || "Original",
    description: p.description || "",
    media: [{ url: `/products/${p.id}.jpg` }],
    status: "PUBLISHED",
    minPrice: p.price,
    maxPrice: p.price,
    priceDisplay: `Rp ${(p.price || 0).toLocaleString("id-ID")}`,
    priceRangeFormatted: `Rp ${(p.price || 0).toLocaleString("id-ID")}`,
    totalStock: p.stock || 20,
    variantCount: 1,
    variants: [
      {
        _id: `var-${p.id}`,
        variantId: `var-${p.id}`,
        productId: p.id,
        merchantOrganizationId: p.merchantId || "merch-sentra-teknik",
        sku: p.sku || `SKU-${p.id}`,
        variantName: "Standar",
        price: p.price,
        stock: p.stock || 20,
        status: "PUBLISHED",
      },
    ],
    warrantyPolicy: {
      durationMonths: p.warrantyMonths || 6,
      durationDays: (p.warrantyMonths || 6) * 30,
      type: "Toko & Distributor",
    },
    warrantyDays: (p.warrantyMonths || 6) * 30,
    merchant: {
      id: p.merchantId || "merch-sentra-teknik",
      name: p.merchantName || "Sentra Teknik Sparepart",
      brandName: p.merchantName || "Sentra Teknik Sparepart",
    },
    createdAt: "2026-01-01T00:00:00Z",
  };
}

const IDENTITY_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_IDENTITY_SERVICE_URL || "http://127.0.0.1:8001");
const IDENTITY_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1"
    : (process.env.NEXT_PUBLIC_IDENTITY_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://127.0.0.1:8001/api/v1");

const CATEGORY_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_CATEGORY_SERVICE_URL || "http://127.0.0.1:8002");
const CATEGORY_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1"
    : (process.env.NEXT_PUBLIC_CATEGORY_API_URL || "http://127.0.0.1:8002/api/v1");

const PRODUCT_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_PRODUCT_SERVICE_URL || "http://127.0.0.1:8003");
const PRODUCT_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1"
    : (process.env.NEXT_PUBLIC_PRODUCT_API_URL || "http://127.0.0.1:8003/api/v1");

const SERVICE_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_SERVICE_SERVICE_URL || "http://127.0.0.1:8004");
const SERVICE_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1"
    : (process.env.NEXT_PUBLIC_SERVICE_API_URL || "http://127.0.0.1:8004/api/v1");

const FINANCE_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_FINANCE_SERVICE_URL || "http://127.0.0.1:8006");
const FINANCE_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1/finance"
    : (process.env.NEXT_PUBLIC_FINANCE_API_URL || "http://127.0.0.1:8006/api/v1/finance");

const ORDER_BARANG_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_ORDER_BARANG_SERVICE_URL || "http://127.0.0.1:8005");
const ORDER_BARANG_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1/order-barang"
    : (process.env.NEXT_PUBLIC_ORDER_BARANG_API_URL || "http://127.0.0.1:8005/api/v1/order-barang");

const ORDER_JASA_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_ORDER_JASA_SERVICE_URL || "http://127.0.0.1:8007");
const ORDER_JASA_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1/order-jasa"
    : (process.env.NEXT_PUBLIC_ORDER_JASA_API_URL || "http://127.0.0.1:8007/api/v1/order-jasa");

const AFTER_SALES_SERVICE_ROOT =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_AFTER_SALES_SERVICE_URL || "http://127.0.0.1:8008");
const AFTER_SALES_BASE_URL =
  typeof window !== "undefined"
    ? "/api/v1/after-sales"
    : (process.env.NEXT_PUBLIC_AFTER_SALES_API_URL || "http://127.0.0.1:8008/api/v1/after-sales");


let csrfPromise: Promise<void> | null = null;

async function ensureSanctumCsrf(force = false): Promise<void> {
  if (typeof window === "undefined") return;
  const existingXsrf = getCookie("XSRF-TOKEN");
  if (!force && existingXsrf) return;

  if (csrfPromise) {
    return csrfPromise;
  }

  csrfPromise = (async () => {
    try {
      await fetch(`${IDENTITY_SERVICE_ROOT}/sanctum/csrf-cookie`, {
        method: "GET",
        credentials: "include",
      });
    } catch (e) {
      console.warn("Peringatan: Gagal memuat Sanctum CSRF cookie:", e);
    } finally {
      csrfPromise = null;
    }
  })();

  return csrfPromise;
}

function isCategoryRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/category-masters") ||
    p.startsWith("/categories") ||
    p.startsWith("/subcategories") ||
    p.startsWith("/category-requests") ||
    p.startsWith("/category-audit")
  );
}

function isProductRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/products") ||
    p.startsWith("/merchant/products") ||
    p.startsWith("/merchant/stocks") ||
    p.startsWith("/merchants") ||
    p.startsWith("/product-media") ||
    p.startsWith("/governance/products") ||
    p.startsWith("/product-audit")
  );
}

function isServiceRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/services") ||
    p.startsWith("/provider/services") ||
    p.startsWith("/provider/service-definitions") ||
    p.startsWith("/provider/service-definition-requests") ||
    p.startsWith("/provider/worker-capabilities") ||
    p.startsWith("/providers") ||
    p.startsWith("/governance/service-offerings") ||
    p.startsWith("/admin/service-definitions") ||
    p.startsWith("/admin/service-definition-requests") ||
    p.startsWith("/admin/capabilities") ||
    p.startsWith("/service-definitions") ||
    p.startsWith("/capabilities") ||
    p.startsWith("/service-media") ||
    p.startsWith("/service-audit")
  );
}

function isTransientProxyError(res: Response, contentType: string, method: string, options: RequestInit): boolean {
  return (
    !res.ok &&
    res.status >= 500 &&
    !contentType.includes("application/json") &&
    method === "GET" &&
    !(options as any)?._isRetry &&
    typeof window !== "undefined"
  );
}

function isFinanceRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/finance") ||
    p.startsWith("/policies") ||
    p.startsWith("/revenue") ||
    p.startsWith("/ops") ||
    p.startsWith("/demo") ||
    p.startsWith("/bank-destinations") ||
    p.startsWith("/withdrawals") ||
    p.startsWith("/held-funds") ||
    p.startsWith("/spay") ||
    p.startsWith("/tax-references") ||
    p.startsWith("/platform-policy")
  );
}

function isOrderBarangRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/order-barang")
  );
}

function isOrderJasaRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/order-jasa")
  );
}

function isAfterSalesRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/after-sales")
  );
}


function isIdentityRoute(path: string): boolean {
  const p = path.replace(/^\/api\/v1/, "");
  return (
    p.startsWith("/auth") ||
    p.startsWith("/otp") ||
    p.startsWith("/identity") ||
    p.startsWith("/customer/nik") ||
    p.startsWith("/business-registrations") ||
    p.startsWith("/registration-document-requirements") ||
    p.startsWith("/registration-applications") ||
    p.startsWith("/business/applications") ||
    p.startsWith("/ceo/identity") ||
    p.startsWith("/ceo/staff") ||
    p.startsWith("/admin/business") ||
    p.startsWith("/admin/profiles/change-requests") ||
    p.startsWith("/admin/users") ||
    p.startsWith("/internal/team") ||
    p.startsWith("/internal/accounts") ||
    p.startsWith("/staff/onboarding") ||
    p.startsWith("/provider/workers") ||
    p.startsWith("/provider/worker-invitations") ||
    p.startsWith("/invitations") ||
    p.startsWith("/organizations") ||
    p.startsWith("/profiles") ||
    p.startsWith("/me/profile") ||
    p.startsWith("/me/addresses") ||
    p.startsWith("/addresses") ||
    p.startsWith("/roles/me") ||
    p.startsWith("/permissions/me") ||
    p.startsWith("/audit/identity")
  );
}

export async function apiFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const method = (options.method || "GET").toUpperCase();
  const rawPath = endpoint.replace(/^\/api\/v1/, "");
  const [pathname, queryString] = rawPath.split("?");
  const query = new URLSearchParams(queryString || "");

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 01 Identity & Access Service
  // =========================================================================
  if (isIdentityRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    try {
      // Map compatibility aliases
      let resolvedEndpoint = endpoint;
      if (pathname.includes("/password/forgot")) {
        resolvedEndpoint = "/auth/forgot-password";
      } else if (pathname === "/customer/nik") {
        resolvedEndpoint = "/identity/customer/nik";
      } else if (pathname === "/me/profile") {
        resolvedEndpoint = "/profiles/me";
      } else if (pathname === "/business-registrations/requirements") {
        resolvedEndpoint = `/registration-document-requirements${queryString ? `?${queryString}` : ""}`;
      } else if (pathname.startsWith("/business-registrations/applications")) {
        const sub = pathname.replace("/business-registrations/applications", "");
        resolvedEndpoint = `/registration-applications${sub}${queryString ? `?${queryString}` : ""}`;
      } else if (pathname === "/internal/team") {
        resolvedEndpoint = "/internal/accounts";
      } else if (pathname === "/internal/team/invite") {
        resolvedEndpoint = "/internal/accounts";
      } else if (pathname.startsWith("/internal/team/") && pathname.endsWith("/status")) {
        const memberId = pathname.split("/")[3];
        resolvedEndpoint = `/internal/accounts/${memberId}/status`;
      } else if (pathname.startsWith("/internal/team/")) {
        const memberId = pathname.split("/")[3];
        resolvedEndpoint = `/internal/accounts/${memberId}`;
      } else if (pathname === "/auth/roles/switch") {
        resolvedEndpoint = "/auth/context";
      }

      // Ensure Sanctum CSRF cookie for mutating browser requests (force fresh on login)
      if (typeof window !== "undefined" && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        await ensureSanctumCsrf(pathname === "/auth/login");
      }

      // Prepare request headers
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const xsrfToken = getCookie("XSRF-TOKEN");
      if (xsrfToken) {
        headers["X-XSRF-TOKEN"] = xsrfToken;
      }

      const bearerToken = getCookie("servio_token");
      if (bearerToken && bearerToken.startsWith("servio_")) {
        headers["Authorization"] = `Bearer ${bearerToken}`;
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, getCookie("servio_active_role") || "CUSTOMER");

      const cleanPath = resolvedEndpoint.startsWith("/api/v1") ? resolvedEndpoint.slice(7) : resolvedEndpoint;
      const targetUrl = `${IDENTITY_BASE_URL.replace(/\/+$/, "")}/${cleanPath.replace(/^\/+/, "")}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      // Special case: /auth/me unauthenticated (401) should safely return null data
      if (res.status === 401 && (pathname === "/auth/me" || pathname === "/me")) {
        return { data: null as any };
      }

      // If 419 CSRF mismatch, refresh CSRF and retry once
      if (res.status === 419 && !(options as any)._isRetry) {
        await ensureSanctumCsrf(true);
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Identity Service gagal dengan kode status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      // Synchronize client authentication cookies on success
      if (pathname === "/auth/login") {
        const userData = json?.data?.user || json?.data;
        const activeRole =
          json?.data?.activeRole?.code ||
          json?.data?.role ||
          userData?.role ||
          "CUSTOMER";
        const sessionToken =
          json?.data?.token || json?.data?.session?.id || `servio-session-${Date.now()}`;

        setCookie("servio_token", sessionToken);
        setCookie("servio_session", sessionToken);
        setCookie("servio_guest", "0");
        setCookie("servio_active_role", activeRole);
      } else if (pathname === "/auth/logout") {
        setCookie("servio_token", "", 0);
        setCookie("servio_session", "", 0);
        setCookie("servio_active_role", "", 0);
        setCookie("servio_guest", "1");
      } else if (pathname === "/auth/context" || pathname === "/auth/roles/switch") {
        const activeRole = json?.data?.activeRole?.code || json?.data?.role;
        if (activeRole) {
          setCookie("servio_active_role", activeRole);
          setCookie("servio_guest", "0");
        }
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        ...json,
      };
    } catch (err) {
      // Re-throw genuine API business errors (validation 422, auth 401, etc.)
      if ((err as any)?.status) {
        throw err;
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Identity Service network failure (fallback to mock)",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Identity Service network failure, fallback to mock provider:", err);
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 02 Category Management Service
  // =========================================================================
  if (isCategoryRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_CATEGORY_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = resolveActorRole(activeRoleCookie || "CUSTOMER");

      const currentUser = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanPath = endpoint.startsWith("/api/v1") ? endpoint.slice(7) : endpoint;
      const targetUrl = `${CATEGORY_BASE_URL.replace(/\/+$/, "")}/${cleanPath.replace(/^\/+/, "")}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Category Service gagal dengan kode status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Category Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Category Service network failure:", err);
      throw err;
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 03 Product / Catalog Service (Port 8003)
  // =========================================================================
  if (isProductRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_PRODUCT_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = resolveActorRole(activeRoleCookie || "CUSTOMER");

      const currentUser = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
        headers["X-Actor-Authz-Version"] = "1";
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanPath = endpoint.startsWith("/api/v1") ? endpoint.slice(7) : endpoint;
      const targetUrl = `${PRODUCT_BASE_URL.replace(/\/+$/, "")}/${cleanPath.replace(/^\/+/, "")}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Product Service gagal dengan kode status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.data = json?.data;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Product Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Product Service network failure:", err);
      throw err;
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 04 Service Offering Service (Port 8004)
  // =========================================================================
  if (isServiceRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_SERVICE_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = resolveActorRole(activeRoleCookie || "");
      if (!activeRole || activeRole === "CUSTOMER") {
        if (pathname.startsWith("/provider/")) {
          activeRole = "SERVICE_PROVIDER";
        } else if (
          pathname.startsWith("/admin/") ||
          pathname.startsWith("/governance/") ||
          pathname.startsWith("/service-audit")
        ) {
          activeRole = "ADMIN_OPERATIONS";
        } else {
          activeRole = "CUSTOMER";
        }
      }

      const currentUser = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
        headers["X-Actor-Authz-Version"] = "1";
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanPath = endpoint.startsWith("/api/v1") ? endpoint.slice(7) : endpoint;
      const targetUrl = `${SERVICE_BASE_URL.replace(/\/+$/, "")}/${cleanPath.replace(/^\/+/, "")}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Service Offering Service gagal dengan kode status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code;
        err.errors = json?.error?.field_errors || json?.error?.fields || json?.errors;
        err.data = json?.data;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Service Offering Service network failure (fallback to mock)",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Service Offering Service network failure, fallback to mock provider:", err);
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 06 Finance Service (Port 8006)
  // =========================================================================
  if (isFinanceRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_FINANCE_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      const isWindowCeo = typeof window !== "undefined" && window.location.pathname.startsWith("/ceo");
      const isWindowOps = typeof window !== "undefined" && (window.location.pathname.startsWith("/ops") || window.location.pathname.startsWith("/finance"));
      const isWindowMerchant = typeof window !== "undefined" && window.location.pathname.startsWith("/merchant");
      const isWindowProvider = typeof window !== "undefined" && window.location.pathname.startsWith("/provider");
      const isWindowWorker = typeof window !== "undefined" && window.location.pathname.startsWith("/worker");

      const isPolicyRoute =
        pathname.startsWith("/policies") ||
        pathname.startsWith("/finance/policies") ||
        pathname.startsWith("/finance/platform-policy");

      const isOpsOrDemo =
        pathname.includes("/ops") ||
        pathname.includes("/finance/ops") ||
        pathname.includes("/demo") ||
        isWindowOps;

      activeRole = resolveActorRole(activeRoleCookie || "");

      if (isWindowCeo || pathname.includes("/ceo") || (isPolicyRoute && (!activeRole || activeRole === "CUSTOMER"))) {
        activeRole = "CEO_PRODUCT_OWNER";
      } else if (isOpsOrDemo) {
        activeRole = "FINANCE_PAYMENT_OPS";
      } else if (isWindowMerchant || pathname.includes("/merchant")) {
        activeRole = "MERCHANT";
      } else if (isWindowProvider || pathname.includes("/provider")) {
        activeRole = "SERVICE_PROVIDER";
      } else if (isWindowWorker || pathname.includes("/worker")) {
        activeRole = "WORKER_TECHNICIAN";
      } else if (!activeRole) {
        activeRole = "CUSTOMER";
      }

      const currentUser = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
        headers["X-Actor-Authz-Version"] = "1";
        headers["X-Actor-Org-Active"] = "true";
        headers["X-Actor-Membership-Active"] = "true";
        headers["X-Actor-Permissions"] =
          activeRole === "CEO_PRODUCT_OWNER"
            ? "finance.policy.manage,finance.policy.read,finance.ops.read"
            : activeRole === "FINANCE_PAYMENT_OPS"
            ? "finance.policy.read,finance.ops.read,finance.mock.simulate"
            : (currentUser.permissions?.join(",") || "");
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanSub = pathname.replace(/^\/api\/v1/, "").replace(/^\/+/, "");
      let subWithoutFinance = cleanSub.replace(/^finance\/?/, "");
      if (subWithoutFinance.startsWith("platform-policy")) {
        subWithoutFinance = "policies";
      }

      const targetUrl = `${FINANCE_BASE_URL.replace(/\/+$/, "")}/${subWithoutFinance.replace(/^\/+/, "")}${queryString ? `?${queryString}` : ""}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      if (isTransientProxyError(res, contentType, method, options)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }

      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Finance Service gagal dengan kode status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      if (!(options as any)?._isRetry && typeof window !== "undefined") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Finance Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Finance Service network failure:", err);
      throw err;
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 05A Order Barang Service (Port 8005)
  // =========================================================================
  if (isOrderBarangRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    let effectiveUserId: string | undefined;
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_ORDER_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const isMerchantEndpoint = pathname.includes("/merchant");
      const isAdminEndpoint = pathname.includes("/admin");
      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = isAdminEndpoint
        ? "ADMIN_OPERATIONS"
        : isMerchantEndpoint
        ? "MERCHANT"
        : resolveActorRole(activeRoleCookie || "CUSTOMER");

      const currentUser = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE[isAdminEndpoint ? "ADMIN_OPERATIONS" : isMerchantEndpoint ? "MERCHANT" : "CUSTOMER"];
      const userIdCookie = getCookie("servio_user_id");
      effectiveUserId = (activeRole === "CUSTOMER" && userIdCookie)
        ? userIdCookie
        : (currentUser?.id || (isAdminEndpoint ? "8480d446-5855-4cb1-9488-01879e2da2cf" : isMerchantEndpoint ? "4bee4c28-6799-4054-87a3-321e29811921" : "692f03fd-2362-485a-9a23-a672bbb4533f"));

      if (effectiveUserId) {
        headers["X-Actor-User-Id"] = effectiveUserId;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        const effectiveOrgId = currentUser.organizationId || (isMerchantEndpoint ? "0c1467e7-af68-4b26-ae84-daa41d51aed0" : undefined);
        if (effectiveOrgId) {
          headers["X-Actor-Org-Id"] = effectiveOrgId;
        }
        headers["X-Actor-Authz-Version"] = "1";
        headers["X-Actor-Org-Active"] = "true";
        headers["X-Actor-Membership-Active"] = "true";
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanSub = pathname.replace(/^\/api\/v1/, "").replace(/^\/+/, "");
      const subWithoutOrder = cleanSub.replace(/^order-barang\/?/, "");

      const targetUrl = `${ORDER_BARANG_BASE_URL.replace(/\/+$/, "")}/${subWithoutOrder.replace(/^\/+/, "")}${queryString ? `?${queryString}` : ""}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      if (isTransientProxyError(res, contentType, method, options)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }

      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Order Barang Service gagal dengan status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          userId: effectiveUserId || null,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code || json?.error?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      if (!(options as any)?._isRetry && typeof window !== "undefined") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        userId: effectiveUserId || null,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Order Barang Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Order Barang Service network failure:", err);
      throw err;
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 05B Order Jasa Service (Port 8007)
  // =========================================================================
  if (isOrderJasaRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_ORDER_JASA_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = resolveActorRole(activeRoleCookie || "CUSTOMER");

      // Context-aware role adjustment based strictly on the endpoint path:
      if (pathname.includes("/order-jasa/provider")) {
        activeRole = "PROVIDER";
      } else if (pathname.includes("/order-jasa/worker")) {
        activeRole = "WORKER";
      } else if (pathname.includes("/order-jasa/admin")) {
        activeRole = "ADMIN_OPERATIONS";
      } else if (pathname.includes("/order-jasa/finance")) {
        activeRole = "FINANCE";
      } else if (
        pathname.startsWith("/order-jasa/orders") ||
        pathname.startsWith("/api/v1/order-jasa/orders")
      ) {
        if (!["ADMIN_OPERATIONS", "SUPER_ADMIN", "ADMIN", "WORKER", "WORKER_TECHNICIAN", "TECHNICIAN", "PROVIDER", "SERVICE_PROVIDER"].includes(activeRole)) {
          activeRole = "CUSTOMER";
        }
      } else if (activeRole === "SERVICE_PROVIDER" || activeRole === "PROVIDER") {
        activeRole = "PROVIDER";
      } else if (activeRole === "WORKER_TECHNICIAN" || activeRole === "TECHNICIAN" || activeRole === "WORKER") {
        activeRole = "WORKER";
      } else if (activeRole === "SUPER_ADMIN" || activeRole === "ADMIN" || activeRole === "ADMIN_OPERATIONS") {
        activeRole = "ADMIN_OPERATIONS";
      } else if (activeRole.startsWith("FINANCE")) {
        activeRole = "FINANCE";
      } else {
        activeRole = "CUSTOMER";
      }

      const roleLookup =
        activeRole === "PROVIDER"
          ? "SERVICE_PROVIDER"
          : activeRole === "WORKER"
          ? "WORKER_TECHNICIAN"
          : activeRole.startsWith("FINANCE")
          ? "FINANCE_PAYMENT_OPS"
          : activeRole;
      const currentUser = MOCK_USERS_BY_ROLE[roleLookup] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
        headers["X-Actor-Org-Active"] = "true";
        headers["X-Actor-Membership-Active"] = "true";
        headers["X-Actor-Authz-Version"] = "1";
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanSub = pathname.replace(/^\/api\/v1/, "").replace(/^\/+/, "");
      const subWithoutOrder = cleanSub.replace(/^order-jasa\/?/, "");

      const targetUrl = `${ORDER_JASA_BASE_URL.replace(/\/+$/, "")}/${subWithoutOrder.replace(/^\/+/, "")}${queryString ? `?${queryString}` : ""}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      if (isTransientProxyError(res, contentType, method, options)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }

      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke Order Jasa Service gagal dengan status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          userId: currentUser?.id || null,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        console.warn(`[Order Jasa Service Error ${res.status}] ${targetUrl}:`, json || errorMsg);
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code || json?.error?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        pagination: json?.pagination,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      if (!(options as any)?._isRetry && typeof window !== "undefined") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "Order Jasa Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("Order Jasa Service network failure:", err);
      throw err;
    }
  }

  // =========================================================================
  // REAL BACKEND INTEGRATION: Modul 07 After-Sales & Feedback Service (Port 8008)
  // =========================================================================
  if (isAfterSalesRoute(pathname)) {
    const startedAt = Date.now();
    let requestId: string | undefined = (options as any)?._requestId;
    let activeRole = "CUSTOMER";
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
      };

      const gatewayKey = process.env.NEXT_PUBLIC_AFTER_SALES_GATEWAY_KEY || "servio_local_gateway_key_2026";
      headers["X-Gateway-Key"] = gatewayKey;

      const activeRoleCookie = getCookie("servio_active_role");
      activeRole = resolveActorRole(activeRoleCookie || "CUSTOMER");

      // Context-aware role adjustment:
      const currentUrlPath = typeof window !== "undefined" ? window.location.pathname : "";
      if (pathname.includes("/after-sales/business")) {
        if (
          activeRole === "SERVICE_PROVIDER" ||
          activeRole === "PROVIDER" ||
          activeRole === "WORKER" ||
          activeRole === "WORKER_TECHNICIAN" ||
          currentUrlPath.startsWith("/provider") ||
          currentUrlPath.startsWith("/worker")
        ) {
          activeRole = "PROVIDER";
        } else {
          activeRole = "MERCHANT";
        }
      } else if (pathname.includes("/after-sales/admin")) {
        activeRole = "ADMIN_OPERATIONS";
      } else if (
        currentUrlPath.startsWith("/worker") ||
        activeRole === "WORKER" ||
        activeRole === "WORKER_TECHNICIAN"
      ) {
        activeRole = "WORKER";
      } else if (
        pathname.startsWith("/after-sales/warranties") ||
        pathname.startsWith("/after-sales/cases") ||
        pathname.startsWith("/after-sales/reviews")
      ) {
        activeRole = "CUSTOMER";
      }

      const roleLookup =
        activeRole === "PROVIDER" || activeRole === "SERVICE_PROVIDER"
          ? "SERVICE_PROVIDER"
          : activeRole === "MERCHANT"
          ? "MERCHANT"
          : activeRole === "WORKER" || activeRole === "WORKER_TECHNICIAN"
          ? "WORKER_TECHNICIAN"
          : activeRole === "ADMIN_OPERATIONS" || activeRole === "ADMIN"
          ? "ADMIN_OPERATIONS"
          : activeRole.startsWith("FINANCE")
          ? "FINANCE_PAYMENT_OPS"
          : "CUSTOMER";

      const currentUser = MOCK_USERS_BY_ROLE[roleLookup] || MOCK_USERS_BY_ROLE["CUSTOMER"];
      if (currentUser?.id) {
        headers["X-Actor-User-Id"] = currentUser.id;
        headers["X-Actor-Role"] = activeRole === "SERVICE_PROVIDER" ? "PROVIDER" : activeRole;
        if (currentUser.activeRole?.assignmentId) {
          headers["X-Actor-Role-Assignment-Id"] = currentUser.activeRole.assignmentId;
        }
        if (currentUser.organizationId) {
          headers["X-Actor-Org-Id"] = currentUser.organizationId;
        }
        if (activeRole === "MERCHANT") {
          headers["X-Actor-Org-Type"] = "MERCHANT";
        } else if (activeRole === "PROVIDER" || activeRole === "SERVICE_PROVIDER" || activeRole === "WORKER" || activeRole === "WORKER_TECHNICIAN") {
          headers["X-Actor-Org-Type"] = "PROVIDER";
        }
        headers["X-Actor-Org-Active"] = "true";
        headers["X-Actor-Membership-Active"] = "true";
        headers["X-Actor-Authz-Version"] = "1";
      }

      if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
        if (!headers["Idempotency-Key"]) {
          headers["Idempotency-Key"] = `idemp-as-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        }
      }

      if (options.headers) {
        if (options.headers instanceof Headers) {
          options.headers.forEach((val, key) => {
            headers[key] = val;
          });
        } else if (Array.isArray(options.headers)) {
          options.headers.forEach(([k, v]) => {
            headers[k] = v;
          });
        } else {
          Object.assign(headers, options.headers);
        }
      }

      if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      requestId = attachCorrelationHeaders(headers, requestId, activeRole);

      const cleanPath = endpoint.startsWith("/api/v1") ? endpoint.slice(7) : endpoint;
      const targetUrl =
        typeof window !== "undefined"
          ? `/api/v1${cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`}`
          : `${AFTER_SALES_BASE_URL.replace(/\/+$/, "")}/${cleanPath.replace(/^\/+/, "")}`;

      const res = await fetch(targetUrl, {
        cache: "no-store",
        ...options,
        headers,
        credentials: "include",
      });

      const contentType = res.headers.get("content-type") || "";
      if (isTransientProxyError(res, contentType, method, options)) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }

      let json: any = null;
      if (contentType.includes("application/json")) {
        json = await res.json();
      } else {
        const text = await res.text();
        try {
          json = JSON.parse(text);
        } catch {
          json = { message: text };
        }
      }

      if (!res.ok) {
        const errorMsg =
          json?.error?.message ||
          json?.message ||
          (typeof json?.error === "string" ? json.error : null) ||
          `Request ke After-Sales Service gagal dengan status ${res.status}.`;
        reportClientTelemetry({
          kind: "API_ERROR",
          requestId,
          userRole: activeRole,
          userId: currentUser?.id || null,
          method,
          endpoint: targetUrl,
          httpStatus: res.status,
          errorCode: json?.code || json?.error?.code || null,
          message: errorMsg,
          durationMs: Date.now() - startedAt,
        });
        console.warn(`[After-Sales Service Error ${res.status}] ${targetUrl}:`, json || errorMsg);
        const err: any = new Error(errorMsg);
        err.status = res.status;
        err.code = json?.code || json?.error?.code;
        err.errors = json?.error?.field_errors || json?.errors;
        err.requestId = requestId;
        throw err;
      }

      return {
        success: json?.success ?? true,
        message: json?.message,
        data: json?.data !== undefined ? json.data : json,
        count: json?.count,
        meta: json?.meta,
        pagination: json?.pagination,
        ...json,
      };
    } catch (err) {
      if ((err as any)?.status) {
        throw err;
      }
      if (!(options as any)?._isRetry && typeof window !== "undefined") {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return apiFetch<T>(endpoint, { ...options, _isRetry: true, _requestId: requestId } as any);
      }
      reportClientTelemetry({
        kind: "NETWORK_ERROR",
        requestId,
        userRole: activeRole,
        method,
        endpoint,
        message: err instanceof Error ? err.message : "After-Sales Service network failure",
        durationMs: Date.now() - startedAt,
      });
      console.warn("After-Sales Service network failure:", err);
      throw err;
    }
  }

  // Small delay to simulate smooth asynchronous operations for mock fallback
  await new Promise((r) => setTimeout(r, 20));

  let bodyData: any = {};
  if (options.body) {
    if (typeof options.body === "string") {
      try {
        bodyData = JSON.parse(options.body);
      } catch {
        bodyData = {};
      }
    } else if (options.body instanceof FormData) {
      bodyData = Object.fromEntries(options.body.entries());
    }
  }

  // 1. AUTHENTICATION HANDLERS (Fallback)
  if (pathname === "/auth/login") {
    const user = resolveUserByEmail(bodyData.email || "");
    const token = `servio-token-${user.role}-${Date.now()}`;
    setCookie("servio_token", token);
    setCookie("servio_session", token);
    setCookie("servio_guest", "0");
    setCookie("servio_active_role", user.role);

    return {
      message: "Login berhasil",
      data: {
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          status: user.status,
          role: user.role,
        },
      } as any,
    };
  }

  if (pathname === "/auth/me" || pathname === "/me") {
    const guest = getCookie("servio_guest");
    const activeRole = getCookie("servio_active_role");
    const token = getCookie("servio_token") || getCookie("servio_session");

    if (guest === "1" || (!activeRole && !token)) {
      return { data: null as any };
    }

    const roleKey = activeRole || "CUSTOMER";
    const user = MOCK_USERS_BY_ROLE[roleKey] || MOCK_USERS_BY_ROLE.CUSTOMER;
    return { data: user as any };
  }

  if (pathname === "/auth/roles/switch" || pathname.startsWith("/auth/roles/switch") || pathname.includes("switch-context")) {
    const requestedCode = bodyData.roleCode || bodyData.code || pathname.split("/").pop();
    const targetRole = MOCK_USERS_BY_ROLE[requestedCode] ? requestedCode : "CUSTOMER";
    setCookie("servio_active_role", targetRole);
    setCookie("servio_guest", "0");

    const user = MOCK_USERS_BY_ROLE[targetRole];
    return {
      message: "Role context switched",
      data: {
        activeRole: user.activeRole,
        permissions: user.permissions,
        user,
      } as any,
    };
  }

  if (pathname === "/auth/logout") {
    setCookie("servio_token", "", 0);
    setCookie("servio_session", "", 0);
    setCookie("servio_active_role", "", 0);
    setCookie("servio_guest", "1");
    return { message: "Logout berhasil", data: true as any };
  }

  if (pathname.startsWith("/auth/register")) {
    const user = MOCK_USERS_BY_ROLE.CUSTOMER;
    return {
      message: "Pendaftaran berhasil",
      data: {
        user,
        verification: { id: "ver-" + Date.now() },
      } as any,
    };
  }

  if (pathname.includes("/password/forgot")) {
    return {
      message: "Instruksi reset password telah dikirim ke email.",
      data: { token: "mock-reset-tok-" + Date.now(), email: bodyData.email } as any,
    };
  }

  if (pathname.includes("/password/reset")) {
    return {
      message: "Password berhasil diubah. Silakan masuk kembali.",
      data: true as any,
    };
  }

  // 2. SERVICES & CATALOG HANDLERS
  if (pathname.startsWith("/services/catalog")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length >= 3) {
      const id = parts[2];
      const match = MOCK_SERVICES.find((s) => s.id === id) || MOCK_SERVICES[0];
      return { data: mapServiceToCatalog(match) as any };
    }
    return {
      data: MOCK_SERVICES.map(mapServiceToCatalog) as any,
      count: MOCK_SERVICES.length,
    };
  }

  if (pathname.startsWith("/provider/services") || pathname.startsWith("/governance/service-offerings")) {
    const parts = pathname.split("/").filter(Boolean);
    // POST /provider/services/{id}/media
    if (parts.length >= 4 && parts[3] === "media" && method === "POST") {
      const srvId = parts[2];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      const mediaId = "med-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
      let previewUrl = "https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80";
      if (options.body instanceof FormData) {
        const file = options.body.get("file") as File;
        if (file && typeof URL !== "undefined" && URL.createObjectURL) {
          previewUrl = URL.createObjectURL(file);
        }
      }
      const mediaItem = {
        id: mediaId,
        offering_id: srvId,
        url: previewUrl,
        is_primary: true,
        sort_order: (srv as any)?.media?.length || 0,
      };
      if (srv) {
        if (!(srv as any).media) (srv as any).media = [];
        (srv as any).media.push(mediaItem);
        (srv as any).thumbnailUrl = (srv as any).media[0]?.url || previewUrl;
      }
      return {
        message: "Media berhasil diunggah ke database",
        data: mediaItem as any,
      };
    }

    if (method === "POST") {
      const newService = {
        id: "srv-" + Date.now(),
        providerId: bodyData.providerId || "0740d857-b665-4191-aaf5-d7dd3611dc1d",
        providerName: bodyData.providerName || "sukses gembira",
        categoryId: bodyData.categoryId,
        categoryName: bodyData.categoryName,
        subcategoryId: bodyData.subcategoryId,
        subcategoryName: bodyData.subcategoryName,
        name: bodyData.display_name || bodyData.name,
        title: bodyData.display_name || bodyData.name,
        description: bodyData.description || "",
        shortDescription: bodyData.description || "",
        fullDescription: bodyData.description || "",
        priceMin: Number(bodyData.pricing?.min_price_idr ?? bodyData.priceMin) || 75000,
        priceMax: Number(bodyData.pricing?.max_price_idr ?? bodyData.priceMax) || 150000,
        surveyFee: bodyData.survey?.fee_model === "FREE" ? 0 : (Number(bodyData.survey?.fee_idr ?? bodyData.surveyFee) || 0),
        surveyFeeModel: bodyData.survey?.fee_model || (Number(bodyData.survey?.fee_idr ?? bodyData.surveyFee) > 0 ? "PAID" : "FREE"),
        surveyAvailability: bodyData.survey?.availability || "AVAILABLE",
        surveyRequirement: bodyData.survey?.requirement || "OPTIONAL",
        survey: bodyData.survey || {
          availability: "AVAILABLE",
          requirement: "OPTIONAL",
          fee_model: (Number(bodyData.surveyFee) > 0) ? "PAID" : "FREE",
          fee_idr: Number(bodyData.surveyFee) || 0,
        },
        status: bodyData.status || "ACTIVE",
        availability: bodyData.availability || "AVAILABLE",
        warrantyConfig: bodyData.warrantyConfig || { warrantyEnabled: true, durationDays: 30 },
        warrantyDays: bodyData.warrantyConfig?.durationDays || 30,
        coverage_city_codes: bodyData.coverage_city_codes || ["JKT-BARAT"],
        media: bodyData.media || [],
        thumbnailUrl: bodyData.thumbnailUrl || (bodyData.media?.[0]?.url) || "",
        rating: 5.0,
        reviewCount: 0,
        isVerifiedProvider: true,
        createdAt: new Date().toISOString(),
      };
      MOCK_SERVICES.unshift(newService as any);
      return { message: "Layanan berhasil ditambahkan", data: newService as any };
    }
    // PATCH /provider/services/{id}/status or /governance/service-offerings/{id}/status
    if (parts.length >= 4 && parts[3] === "status" && method === "PATCH") {
      const srvId = parts[2];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      if (srv) {
        (srv as any).status = bodyData.status;
        (srv as any).lock_version = ((srv as any).lock_version || 1) + 1;
      }
      return {
        message: `Status layanan berhasil diubah menjadi ${bodyData.status}`,
        data: srv ? (mapServiceToCatalog(srv) as any) : null,
      };
    }

    // PUT /provider/services/{id}/coverage-cities
    if (parts.length >= 4 && parts[3] === "coverage-cities" && method === "PUT") {
      const srvId = parts[2];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      if (srv) {
        (srv as any).coverage_city_codes = bodyData.coverage_city_codes || [];
        (srv as any).lock_version = ((srv as any).lock_version || 1) + 1;
      }
      return {
        message: "Wilayah cakupan kota berhasil diperbarui",
        data: srv ? (mapServiceToCatalog(srv) as any) : null,
      };
    }

    // DELETE /provider/services/{id}/media/{media_id}
    if (parts.length >= 5 && parts[3] === "media" && method === "DELETE") {
      const srvId = parts[2];
      const mediaId = parts[4];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      if (srv && Array.isArray((srv as any).media)) {
        (srv as any).media = (srv as any).media.filter((m: any) => m.id !== mediaId);
      }
      return { message: "Media foto berhasil dihapus", data: null as any };
    }

    // DELETE /provider/services/{id} (Archive)
    if (parts.length === 3 && method === "DELETE") {
      const srvId = parts[2];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      if (srv) {
        (srv as any).status = "ARCHIVED";
        (srv as any).deleted_at = new Date().toISOString();
        (srv as any).lock_version = ((srv as any).lock_version || 1) + 1;
      }
      return { message: "Layanan berhasil diarsipkan", data: { id: srvId, archived: true } as any };
    }

    // PATCH /provider/services/{id} (Full update)
    if (parts.length === 3 && method === "PATCH") {
      const srvId = parts[2];
      const srv = MOCK_SERVICES.find((s) => s.id === srvId);
      if (srv) {
        if (bodyData.display_name || bodyData.name) {
          srv.title = bodyData.display_name || bodyData.name;
          (srv as any).name = bodyData.display_name || bodyData.name;
          (srv as any).display_name = bodyData.display_name || bodyData.name;
        }
        if (bodyData.description !== undefined) {
          srv.shortDescription = bodyData.description;
          srv.fullDescription = bodyData.description;
          (srv as any).description = bodyData.description;
        }
        if (bodyData.pricing) {
          srv.basePrice = bodyData.pricing.min_price_idr || srv.basePrice;
          (srv as any).priceMin = bodyData.pricing.min_price_idr;
          (srv as any).priceMax = bodyData.pricing.max_price_idr;
        }
        if (bodyData.survey) {
          (srv as any).surveyFee = bodyData.survey.fee_model === "FREE" ? 0 : (bodyData.survey.fee_idr || 0);
          (srv as any).surveyFeeModel = bodyData.survey.fee_model || "FREE";
          (srv as any).surveyAvailability = bodyData.survey.availability || "AVAILABLE";
          (srv as any).surveyRequirement = bodyData.survey.requirement || "OPTIONAL";
          (srv as any).survey = bodyData.survey;
        }
        if (bodyData.duration) {
          (srv as any).duration = bodyData.duration;
        }
        if (bodyData.coverage_city_codes) {
          (srv as any).coverage_city_codes = bodyData.coverage_city_codes;
        }
        (srv as any).lock_version = ((srv as any).lock_version || 1) + 1;
      }
      return {
        message: "Data katalog layanan berhasil diperbarui",
        data: srv ? (mapServiceToCatalog(srv) as any) : null,
      };
    }

    if (parts.length >= 3 && method === "GET") {
      const id = parts[2];
      const match = MOCK_SERVICES.find((s) => s.id === id) || MOCK_SERVICES[0];
      return { data: mapServiceToCatalog(match) as any };
    }
    return {
      data: MOCK_SERVICES.map(mapServiceToCatalog) as any,
      count: MOCK_SERVICES.length,
    };
  }

  // 2B. SERVICE AUDIT HANDLER
  if (pathname.startsWith("/service-audit")) {
    const mockServiceAudit = [
      {
        id: "srv-aud-01",
        action: "SERVICE_STATUS_CHANGED",
        entity_type: "SERVICE_OFFERING",
        entity_id: "srv-01",
        actor_id: "usr-admin-001",
        actor_role: "ADMIN_OPERATIONS",
        service_id: "srv-01",
        service_name: "Cuci & Maintenance AC Inverter",
        occurred_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
        after_safe: { status: "ACTIVE", lock_version: 2, reason: "Verifikasi standar operasional bengkel mitra lulus" }
      },
      {
        id: "srv-aud-02",
        action: "SERVICE_OFFERING_CREATED",
        entity_type: "SERVICE_OFFERING",
        entity_id: "srv-02",
        actor_id: "usr-prov-001",
        actor_role: "SERVICE_PROVIDER",
        service_id: "srv-02",
        service_name: "Perbaikan Kelistrikan & Panel Rumah",
        occurred_at: new Date(Date.now() - 1000 * 60 * 110).toISOString(),
        after_safe: { status: "ACTIVE", lock_version: 1, publication_rule: "DEC04-01 Direct" }
      },
      {
        id: "srv-aud-03",
        action: "SERVICE_COVERAGE_UPDATED",
        entity_type: "SERVICE_OFFERING",
        entity_id: "srv-03",
        actor_id: "usr-prov-002",
        actor_role: "SERVICE_PROVIDER",
        service_id: "srv-03",
        service_name: "Servis Mesin Cuci Front Loading",
        occurred_at: new Date(Date.now() - 1000 * 60 * 320).toISOString(),
        after_safe: { coverage_city_codes: ["JKT-BARAT", "JKT-SEL", "TNG-KOTA"] }
      },
      {
        id: "srv-aud-04",
        action: "SERVICE_OFFERING_ARCHIVED",
        entity_type: "SERVICE_OFFERING",
        entity_id: "srv-04",
        actor_id: "usr-admin-001",
        actor_role: "ADMIN_OPERATIONS",
        service_id: "srv-04",
        service_name: "Pembersihan Saluran Air Tekanan Tinggi",
        occurred_at: new Date(Date.now() - 1000 * 60 * 650).toISOString(),
        after_safe: { status: "ARCHIVED", reason: "Layanan musiman tidak aktif lagi" }
      }
    ];
    return { data: mockServiceAudit as any, count: mockServiceAudit.length };
  }

  // 3. PRODUCTS & SHOPS HANDLERS
  if (pathname.includes("/compatibilities")) {
    return { data: [] as any };
  }

  if (pathname.startsWith("/products")) {
    const parts = pathname.split("/").filter(Boolean);

    // POST /products (Create product)
    if (method === "POST" && parts.length === 1) {
      const newProd: any = {
        id: "prod-" + Date.now(),
        title: bodyData.name || "Produk Baru",
        category: bodyData.categoryName || "Sparepart AC & Pendingin",
        categoryId: bodyData.categoryId || "080142ee-0a66-434a-988e-8bc29a8f05fd",
        categoryName: bodyData.categoryName || "Sparepart AC & Pendingin",
        subcategoryId: bodyData.subcategoryId || "850cb3fa-56ba-42e5-9812-f9d5ae42dfb3",
        subcategoryName: bodyData.subcategoryName || "Gas Refrigerant & Freon",
        price: bodyData.variants?.[0]?.price || 100000,
        stock: bodyData.variants?.[0]?.stock || 10,
        merchantId: "merch-sentra-teknik",
        merchantName: "Sentra Teknik Sparepart",
        compatibilityTags: bodyData.brandName ? [bodyData.brandName] : [],
        brandName: bodyData.brandName,
        description: bodyData.description || "",
        specifications: {},
        isOriginal: true,
        warrantyMonths: bodyData.warrantyPolicy?.durationMonths || 6,
        warrantyPolicy: bodyData.warrantyPolicy,
        variants: bodyData.variants || [
          { name: "Varian Standard", price: bodyData.variants?.[0]?.price || 100000, stock: bodyData.variants?.[0]?.stock || 10 },
        ],
        status: "ACTIVE",
      };
      MOCK_PRODUCTS.unshift(newProd);
      return { message: "Produk berhasil ditambahkan", data: mapProductToApi(newProd) as any };
    }

    // PATCH /products/{id} (Update product)
    if (method === "PATCH" && parts.length >= 2) {
      const id = parts[1];
      const match = MOCK_PRODUCTS.find((p) => p.id === id);
      if (match) {
        if (bodyData.name) match.title = bodyData.name;
        if (bodyData.categoryId) (match as any).categoryId = bodyData.categoryId;
        if (bodyData.categoryName) {
          match.category = bodyData.categoryName;
          (match as any).categoryName = bodyData.categoryName;
        }
        if (bodyData.subcategoryId) (match as any).subcategoryId = bodyData.subcategoryId;
        if (bodyData.subcategoryName) (match as any).subcategoryName = bodyData.subcategoryName;
        if (bodyData.brandName) {
          (match as any).brandName = bodyData.brandName;
          match.compatibilityTags = [bodyData.brandName];
        }
        if (bodyData.description) match.description = bodyData.description;
        if (bodyData.warrantyPolicy) (match as any).warrantyPolicy = bodyData.warrantyPolicy;
        return { message: "Produk berhasil diperbarui", data: mapProductToApi(match) as any };
      }
    }

    // DELETE /products/{id}
    if (method === "DELETE" && parts.length >= 2) {
      const id = parts[1];
      const idx = MOCK_PRODUCTS.findIndex((p) => p.id === id);
      if (idx !== -1) {
        MOCK_PRODUCTS.splice(idx, 1);
        return { message: "Produk berhasil dihapus" } as any;
      }
    }

    if (parts.length >= 2 && parts[1] !== "search") {
      const id = parts[1];
      const match = MOCK_PRODUCTS.find((p) => p.id === id) || MOCK_PRODUCTS[0];
      return { data: mapProductToApi(match) as any };
    }

    let prods = MOCK_PRODUCTS;
    const cat = query.get("categoryId");
    const subcat = query.get("subcategoryId");
    const search = query.get("search");
    if (cat && cat !== "ALL") {
      prods = prods.filter((p) => (p as any).categoryId === cat || p.category?.toLowerCase().includes(cat.toLowerCase()));
    }
    if (subcat && subcat !== "ALL") {
      prods = prods.filter((p) => (p as any).subcategoryId === subcat || (p as any).subcategoryName?.toLowerCase().includes(subcat.toLowerCase()));
    }
    if (search) {
      const q = search.toLowerCase();
      prods = prods.filter((p) => p.title.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
    }

    const mapped = prods.map(mapProductToApi);
    return {
      data: mapped as any,
      matchedMerchants: MOCK_SHOPS,
      recommendations: MOCK_PRODUCTS.slice(0, 4).map(mapProductToApi),
      count: mapped.length,
    };
  }

  if (pathname.startsWith("/product-categories")) {
    return { data: MOCK_PRODUCT_CATEGORIES as any };
  }

  if (pathname.startsWith("/brands")) {
    const parts = pathname.split("/").filter(Boolean);

    // POST /brands
    if (method === "POST" && parts.length === 1) {
      const name = (bodyData.name || "").trim();
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const newBrand: any = {
        id: "brand-" + Date.now(),
        name,
        slug,
        logo_url: bodyData.logo_url || bodyData.logoUrl || "",
        logoUrl: bodyData.logo_url || bodyData.logoUrl || "",
        description: bodyData.description || "",
        status: bodyData.status || "ACTIVE",
        product_count: 0,
        productCount: 0,
        created_at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      MOCK_BRANDS.unshift(newBrand);
      return { message: "Merek berhasil ditambahkan", data: newBrand as any };
    }

    // PATCH /brands/{id}
    if (method === "PATCH" && parts.length >= 2) {
      const id = parts[1];
      const match = MOCK_BRANDS.find((b) => b.id === id);
      if (match) {
        if (bodyData.name) {
          match.name = bodyData.name.trim();
          match.slug = bodyData.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
        }
        if (bodyData.logo_url !== undefined) {
          match.logo_url = bodyData.logo_url;
          match.logoUrl = bodyData.logo_url;
        }
        if (bodyData.logoUrl !== undefined) {
          match.logo_url = bodyData.logoUrl;
          match.logoUrl = bodyData.logoUrl;
        }
        if (bodyData.description !== undefined) match.description = bodyData.description;
        if (bodyData.status) match.status = bodyData.status;
        return { message: "Merek berhasil diperbarui", data: match as any };
      }
    }

    // DELETE /brands/{id}
    if (method === "DELETE" && parts.length >= 2) {
      const id = parts[1];
      const idx = MOCK_BRANDS.findIndex((b) => b.id === id);
      if (idx !== -1) {
        MOCK_BRANDS.splice(idx, 1);
        return { message: "Merek berhasil dihapus" } as any;
      }
    }

    let result = MOCK_BRANDS;
    const status = query.get("status");
    const search = query.get("search");
    if (status && status !== "ALL") {
      result = result.filter((b) => b.status === status);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((b) => b.name.toLowerCase().includes(q) || b.description?.toLowerCase().includes(q));
    }

    const brandsWithCount = result.map((b) => {
      const pCount = MOCK_PRODUCTS.filter(
        (p) => (p.brandName || "").trim().toLowerCase() === b.name.trim().toLowerCase()
      ).length;
      return {
        ...b,
        product_count: pCount,
        productCount: pCount,
      };
    });

    return { data: brandsWithCount as any, count: brandsWithCount.length };
  }

  if (pathname.startsWith("/shops")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length >= 2) {
      const id = parts[1];
      const shop = MOCK_SHOPS.find((s) => s.id === id || s.organizationCode === id) || MOCK_SHOPS[0];
      return { data: shop as any };
    }
    return { data: MOCK_SHOPS as any };
  }

  // 4. CART HANDLERS
  if (pathname.startsWith("/cart")) {
    return {
      data: {
        cartId: "cart-standalone",
        groups: [],
        grandTotal: 0,
        totalCount: 0,
      } as any,
    };
  }

  // 5. ORDERS (SERVICE ORDERS & PRODUCT ORDERS)
  if (pathname.startsWith("/service-orders")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && method === "GET") {
      const id = parts[1];
      const order = domainRepository.getOrder(id) || MOCK_ORDERS[0];
      return { data: order as any };
    }
    if (method === "POST") {
      const newOrder = {
        id: "SRV-ORD-" + Date.now(),
        orderNumber: "SRV-ORD-" + Date.now(),
        status: "DRAFT",
        pricing: { totalAmount: 150000 },
        createdAt: new Date().toISOString(),
        ...bodyData,
      };
      return { message: "Pesanan berhasil dibuat", data: newOrder as any };
    }
    return { data: (domainRepository.orders || MOCK_ORDERS) as any };
  }

  if (pathname.startsWith("/product-orders")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && method === "GET") {
      return { data: (domainRepository.merchantOrders?.[0] || MOCK_ORDERS[0]) as any };
    }
    if (method === "POST") {
      const newProdOrder = {
        id: "PRD-ORD-" + Date.now(),
        orderNumber: "PRD-ORD-" + Date.now(),
        status: "AWAITING_PAYMENT",
        totalAmount: bodyData.totalAmount || 250000,
        createdAt: new Date().toISOString(),
        ...bodyData,
      };
      return { message: "Pesanan produk berhasil dibuat", data: newProdOrder as any };
    }
    return { data: (domainRepository.merchantOrders || []) as any };
  }

  // 6. WARRANTIES HANDLERS
  if (pathname.startsWith("/warranties") || pathname.startsWith("/provider/warranty")) {
    const parts = pathname.split("/").filter(Boolean);
    if (pathname.includes("/claim") && method === "POST") {
      return { message: "Klaim garansi berhasil diajukan", data: { id: "CLM-" + Date.now(), claimId: "CLM-" + Date.now(), status: "SUBMITTED" } as any };
    }
    if (parts.length >= 2 && method === "GET") {
      const id = parts[1];
      const w: any = domainRepository.getWarranty(id) || (domainRepository.warranties || [])[0];
      if (w) {
        return {
          data: {
            ...w,
            id: w.id || id,
            warrantyId: w.warrantyId || w.id || id,
            productName: w.productName || w.serviceTitle || "Komponen Servis & Suku Cadang",
            variantName: w.variantName || "Original Part",
            orderId: w.orderId || "ORD-2026-8901",
            startAt: w.startAt || w.startDate || "2026-01-01",
            endAt: w.endAt || w.endDate || "2026-07-01",
            durationMonths: w.durationMonths || 6,
          } as any,
        };
      }
      return { data: w as any };
    }
    const list = (domainRepository.warranties || []).map((w: any, idx: number) => ({
      ...w,
      id: w.id || `WAR-2026-${String(idx + 1).padStart(3, "0")}`,
      warrantyId: w.warrantyId || w.id || `WAR-2026-${String(idx + 1).padStart(3, "0")}`,
      productName: w.productName || w.serviceTitle || "Komponen Servis & Suku Cadang",
      variantName: w.variantName || "Original Part",
      orderId: w.orderId || "ORD-2026-8901",
      startAt: w.startAt || "2026-01-01",
      endAt: w.endAt || "2026-07-01",
      durationMonths: w.durationMonths || 6,
    }));
    return { data: list as any };
  }

  // 7. RETURNS & REFUNDS HANDLERS
  if (pathname.startsWith("/returns")) {
    return { data: (domainRepository.returns || []) as any };
  }

  if (pathname.startsWith("/refunds")) {
    return { data: (domainRepository.refunds || []) as any };
  }

  // 8. PROFILE & ADDRESSES HANDLERS
  if (pathname === "/me/profile") {
    const activeRole = getCookie("servio_active_role") || "CUSTOMER";
    const user = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE.CUSTOMER;
    return { data: user as any };
  }

  if (pathname.startsWith("/me/addresses")) {
    return { data: MOCK_ADDRESSES as any };
  }

  // 9. WORKERS & ORGANIZATIONS
  if (pathname.startsWith("/provider/workers")) {
    return { data: MOCK_WORKERS as any };
  }

  if (pathname.startsWith("/organizations")) {
    return {
      data: {
        id: "org-01",
        name: "sukses gembira",
        display_name: "sukses gembira",
        type: "SERVICE_PROVIDER",
        status: "VERIFIED",
      } as any,
    };
  }

  // 10. ROLE ASSIGNMENTS & NOTIFICATIONS
  if (pathname.startsWith("/role-assignments")) {
    const activeRole = getCookie("servio_active_role") || "CUSTOMER";
    const user = MOCK_USERS_BY_ROLE[activeRole] || MOCK_USERS_BY_ROLE.CUSTOMER;
    return { data: user.roles as any };
  }

  if (pathname.startsWith("/notifications")) {
    return { data: [] as any };
  }

  // 11. TAXONOMY & GOVERNANCE
  if (pathname.startsWith("/taxonomy")) {
    return {
      data: [
        { id: "cat-ac", name: "Servis AC & Pendingin", code: "AC", status: "ACTIVE" },
        { id: "cat-elec", name: "Elektronik Rumah Tangga", code: "ELEC", status: "ACTIVE" },
        { id: "cat-plumb", name: "Pipa & Sanitasi", code: "PLUMB", status: "ACTIVE" },
      ] as any,
    };
  }

  if (pathname.startsWith("/governance") || pathname.startsWith("/policies") || pathname.startsWith("/platform-policies")) {
    return { data: [] as any };
  }

  if (pathname.startsWith("/payment-configuration")) {
    return {
      data: {
        escrowHoldDays: 3,
        platformFeePercent: 2.5,
        guaranteeProtectionDays: 30,
      } as any,
    };
  }

  // 12. INTERNAL ACCOUNTS & ONBOARDING
  if (pathname.includes("/onboarding/tasks/")) {
    const parts = pathname.split("/");
    const taskId = parts[parts.length - 1];
    const task = mockOnboardingState.tasks.find((t: any) => t.id === taskId);
    if (task) {
      task.status = "COMPLETED";
      task.completedAt = new Date().toISOString();
      if (bodyData.payload) {
        task.metadata = { ...(task.metadata || {}), ...bodyData.payload };
      }
    }
    const completedCount = mockOnboardingState.tasks.filter((t: any) => t.status === "COMPLETED").length;
    mockOnboardingState.progress = Math.round((completedCount / mockOnboardingState.tasks.length) * 100);
    if (mockOnboardingState.progress === 100) {
      mockOnboardingState.status = "COMPLETED";
      if (mockOnboardingState.readiness) {
        mockOnboardingState.readiness.ready = true;
        mockOnboardingState.readiness.status = "READY";
        mockOnboardingState.readiness.checks.onboardingCompleted = true;
      }
    }
    return { data: mockOnboardingState as any };
  }

  if (pathname.includes("/onboarding/complete")) {
    mockOnboardingState.tasks.forEach((t: any) => {
      t.status = "COMPLETED";
      t.completedAt = t.completedAt || new Date().toISOString();
    });
    mockOnboardingState.progress = 100;
    mockOnboardingState.status = "COMPLETED";
    if (mockOnboardingState.readiness) {
      mockOnboardingState.readiness.ready = true;
      mockOnboardingState.readiness.status = "READY";
      mockOnboardingState.readiness.checks.onboardingCompleted = true;
    }
    return { data: mockOnboardingState as any };
  }

  if (pathname.endsWith("/onboarding") || pathname.includes("/onboarding")) {
    return { data: mockOnboardingState as any };
  }

  if (pathname.startsWith("/internal/accounts")) {
    const parts = pathname.split("/").filter(Boolean); // ['internal', 'accounts', ...]
    if (parts.length === 2) {
      if (method === "POST") {
        const newAcc = {
          id: `usr-int-${Date.now()}`,
          fullName: bodyData.fullName || "Staf Baru",
          email: bodyData.email || "staff@servio.id",
          phone: bodyData.phone || "+62 812-0000-0000",
          employeeId: bodyData.employeeId || `EMP-${Date.now()}`,
          role: { code: bodyData.roleCode || "ADMIN_OPERATIONS", name: bodyData.roleCode || "Admin Operations" },
          department: bodyData.department || "Operations",
          position: bodyData.position || "Staff",
          employmentType: bodyData.employmentType || "FULL_TIME",
          startDate: bodyData.startDate || new Date().toISOString().split("T")[0],
          accountStatus: "ACTIVE",
          employmentStatus: "ACTIVE",
          onboardingStatus: "IN_PROGRESS",
          readiness: "NOT_READY",
          createdAt: new Date().toISOString(),
        };
        MOCK_INTERNAL_ACCOUNTS.push(newAcc);
        return {
          data: {
            account: newAcc,
            invitationToken: "tok-inv-" + Date.now(),
            invitationUrl: "http://localhost:3000/auth/login",
          } as any,
        };
      }

      // GET /internal/accounts
      return {
        data: {
          stats: {
            totalStaff: MOCK_INTERNAL_ACCOUNTS.length,
            adminOperations: MOCK_INTERNAL_ACCOUNTS.filter((a: any) => a.role.code === "ADMIN_OPERATIONS").length,
            financeOperations: MOCK_INTERNAL_ACCOUNTS.filter((a: any) => a.role.code === "FINANCE_PAYMENT_OPS").length,
            customerSupport: MOCK_INTERNAL_ACCOUNTS.filter((a: any) => a.role.code === "CUSTOMER_SUPPORT").length,
            operationalReady: MOCK_INTERNAL_ACCOUNTS.filter((a: any) => a.readiness === "READY").length,
            onboardingActive: MOCK_INTERNAL_ACCOUNTS.filter((a: any) => a.onboardingStatus === "IN_PROGRESS").length,
          },
          accounts: MOCK_INTERNAL_ACCOUNTS,
        } as any,
      };
    }

    if (parts.length >= 3) {
      const id = parts[2];
      const acc = MOCK_INTERNAL_ACCOUNTS.find((a: any) => a.id === id) || MOCK_INTERNAL_ACCOUNTS[0];

      if (pathname.includes("/employment/suspend")) {
        acc.employmentStatus = "SUSPENDED";
        return { data: { id: acc.id, status: "SUSPENDED" } as any };
      }
      if (pathname.includes("/employment/offboard")) {
        acc.employmentStatus = "OFFBOARDED";
        return { data: { id: acc.id, status: "OFFBOARDED" } as any };
      }
      if (pathname.includes("/employment") && method === "PATCH") {
        acc.department = bodyData.department || acc.department;
        acc.position = bodyData.position || acc.position;
        acc.employmentType = bodyData.employmentType || acc.employmentType;
        return { message: "Employment updated", data: { id: acc.id, department: acc.department } as any };
      }
      if (method === "DELETE") {
        const idx = MOCK_INTERNAL_ACCOUNTS.findIndex((a: any) => a.id === id);
        if (idx !== -1) MOCK_INTERNAL_ACCOUNTS.splice(idx, 1);
        return { message: "Akun berhasil dihapus", data: true as any };
      }

      const detail = {
        identity: {
          id: acc.id,
          fullName: acc.fullName,
          email: acc.email,
          phone: acc.phone,
          status: acc.accountStatus,
          createdAt: acc.createdAt,
          nik: "3171012304980005",
          ktpFilePath: "/brand/logo.png",
          emergencyContact: { name: "Budi Santoso", phone: "+62 812-9988-7766" },
        },
        profile: {
          displayName: acc.fullName,
          bio: "Staf Operasional SERVIO.",
          avatar: "/brand/logo.png",
          gender: "FEMALE",
          dateOfBirth: "1995-08-17",
        },
        role: { code: acc.role.code, name: acc.role.name, assignmentId: "asgn-01", assignmentStatus: "ACTIVE" },
        membership: { id: "mem-01", organizationId: "org-01", membershipType: "INTERNAL", status: "ACTIVE" },
        employment: {
          id: "emp-01",
          employeeId: acc.employeeId,
          department: acc.department,
          position: acc.position,
          employmentType: acc.employmentType,
          startDate: acc.startDate,
          status: acc.employmentStatus,
        },
        onboarding: mockOnboardingState,
        readiness: mockOnboardingState.readiness || {
          ready: true,
          status: "READY",
          reason: "Kesiapan operasional aktif.",
          checks: {
            accountActive: true,
            membershipActive: true,
            roleAssignmentValid: true,
            employmentActive: true,
            onboardingCompleted: true,
          },
        },
      };

      return { data: detail as any };
    }
  }

  // 13. SUPPLIER PRODUCTS HANDLERS
  if (pathname.startsWith("/supplier/products")) {
    const parts = pathname.split("/").filter(Boolean); // ['supplier', 'products', ...]
    if (parts.length === 2) {
      if (method === "POST") {
        const prod = MOCK_PRODUCTS.find((p) => p.id === bodyData.productId) || MOCK_PRODUCTS[0];
        const newSp = {
          supplierProductId: `sp-${Date.now()}`,
          supplierOrganizationId: "org-supplier-01",
          productId: bodyData.productId || prod.id,
          variantId: bodyData.variantId || `var-${prod.id}`,
          supplierProductCode: bodyData.supplierProductCode || `SUP-${Date.now()}`,
          supplierProductName: bodyData.supplierProductName || prod.title,
          supplierDescription: bodyData.supplierDescription || "",
          status: bodyData.status || "ACTIVE",
          product: mapProductToApi(prod),
          variant: {
            variantId: bodyData.variantId || `var-${prod.id}`,
            sku: bodyData.supplierProductCode || `SKU-${prod.id}`,
            variantName: "Standar",
            price: prod.price,
            stock: prod.stock || 20,
            status: "PUBLISHED",
          },
          createdAt: new Date().toISOString(),
        };
        MOCK_SUPPLIER_PRODUCTS.unshift(newSp);
        return { data: newSp as any };
      }

      // GET /supplier/products
      const statusParam = query.get("status");
      let list = MOCK_SUPPLIER_PRODUCTS;
      if (statusParam && statusParam !== "ALL") {
        list = list.filter((sp) => sp.status === statusParam);
      }
      return { data: list as any };
    }

    if (parts.length >= 3) {
      const id = parts[2];
      const sp = MOCK_SUPPLIER_PRODUCTS.find((p) => p.supplierProductId === id) || MOCK_SUPPLIER_PRODUCTS[0];

      if (pathname.endsWith("/activate")) {
        sp.status = "ACTIVE";
        return { data: sp as any };
      }
      if (pathname.endsWith("/deactivate")) {
        sp.status = "INACTIVE";
        return { data: sp as any };
      }
      if (pathname.endsWith("/archive")) {
        sp.status = "ARCHIVED";
        return { data: sp as any };
      }
      if (method === "PATCH") {
        Object.assign(sp, bodyData);
        return { data: sp as any };
      }

      return { data: sp as any };
    }
  }

  // 14. FALLBACK DEFAULT
  return {
    message: "Operasi berhasil (Frontend Standalone)",
    data: {} as any,
  };
}

/* =========================================================================
   AUTH SERVICE CALLS
   ========================================================================= */

export const authApi = {
  // Register Customer (Section 5)
  async registerCustomer(formData: FormData) {
    return apiFetch<{
      user: {
        id: string;
        fullName: string;
        email: string;
        phone: string;
        status: string;
        role: string;
      };
      verification: {
        id: string;
        type: string;
        destination: string;
        debugOtp?: string;
      };
    }>("/auth/register", {
      method: "POST",
      body: formData,
    });
  },

  // Register User / Business Applicant (Section 5)
  async register(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    registration_type?: string;
  }) {
    return apiFetch<{
      user: {
        id: string;
        fullName: string;
        email: string;
        phone: string;
        status: string;
        role: string;
      };
      verification: {
        id: string;
        type: string;
        destination: string;
        debugOtp?: string;
      };
    }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Login (Section 17 & 18)
  async login(email: string, password: string) {
    return apiFetch<{
      user: {
        id: string;
        fullName: string;
        email: string;
        phone: string;
        status: string;
        role: string;
        employeeId?: string;
        department?: string;
      };
      token?: string;
      expiresAt: string;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  // Current authenticated user (Section 19 & Level 02 Section 14)
  async me() {
    return apiFetch<{
      id: string;
      fullName: string;
      email: string;
      phone: string;
      status: string;
      role: string;
      employeeId?: string;
      department?: string;
      nik?: string;
      ktpFilePath?: string;
      emailVerified: boolean;
      phoneVerified: boolean;
      createdAt?: string;
      providerId?: string;
      workerProfile?: Record<string, unknown>;
      businessProfile?: {
        id?: string;
        registrationNumber?: string;
        status?: string;
        applicantType?: string;
        picData?: {
          fullName?: string;
          nik?: string;
          position?: string;
          phone?: string;
          email?: string;
        };
        businessData?: {
          legalName?: string;
          brandName?: string;
          businessType?: string;
          nib?: string;
          npwp?: string;
          email?: string;
          phone?: string;
          address?: string;
          province?: string;
          city?: string;
          district?: string;
          postalCode?: string;
        };
        specializedData?: Record<string, unknown>;
      };
      documents?: Array<{
        id: string;
        documentType: string;
        fileName: string;
        filePath: string;
        fileSize?: number;
        status: string;
        version: number;
      }>;
      roles?: Array<{
        assignmentId: string;
        code: string;
        name?: string;
        scopeType: string;
        scopeId?: string | null;
        status: string;
      }>;
      activeRole?: {
        assignmentId: string;
        code: string;
        scopeType: string;
        scopeId?: string | null;
        status?: string;
      };
      permissions?: string[];
      user?: Record<string, unknown>;
      profile?: ApiPersonalProfile;
      personalProfile?: ApiPersonalProfile;
      activeOrganization?: ApiOrganization | null;
      activeMembership?: ApiMembership | null;
    }>("/auth/me");
  },

  // Switch Active Role Context (Level 02 Section 32)
  async switchContext(roleAssignmentId: string) {
    return apiFetch<{
      roles?: Array<{
        assignmentId: string;
        code: string;
        scopeType: string;
        scopeId?: string | null;
        status: string;
      }>;
      activeRole?: {
        assignmentId: string;
        code: string;
        scopeType: string;
        scopeId?: string | null;
      };
      permissions?: string[];
    }>("/auth/context", {
      method: "PATCH",
      body: JSON.stringify({
        role_assignment_id: roleAssignmentId,
        roleAssignmentId,
      }),
    });
  },

  // Logout (Section 20)
  async logout() {
    return apiFetch("/auth/logout", { method: "POST" });
  },

  // Logout all sessions (Section 21)
  async logoutAll() {
    return apiFetch("/auth/logout-all", { method: "POST" });
  },

  // Send OTP (Section 22)
  async sendVerification(type: "EMAIL_VERIFICATION" | "PHONE_VERIFICATION" | string = "EMAIL_VERIFICATION", identifier?: string) {
    return apiFetch<{
      id: string;
      challenge_id?: string;
      type: string;
      destination?: string;
      masked_destination?: string;
      debugOtp?: string;
    }>("/auth/verification/send", {
      method: "POST",
      body: JSON.stringify({
        purpose: type === "EMAIL_VERIFICATION" || type === "PHONE_VERIFICATION" ? "ACCOUNT_VERIFICATION" : type,
        type,
        identifier,
      }),
    });
  },

  // Verify OTP (Section 22)
  async verifyCode(
    code: string,
    type: "EMAIL_VERIFICATION" | "PHONE_VERIFICATION" | string = "EMAIL_VERIFICATION",
    identifier?: string,
    challengeId?: string
  ) {
    if (challengeId) {
      return apiFetch<{
        verified: boolean;
        next_step: string;
      }>(`/otp/challenges/${challengeId}/verify`, {
        method: "POST",
        body: JSON.stringify({ code, otp: code, identifier }),
      });
    }
    return apiFetch("/auth/verification/verify", {
      method: "POST",
      body: JSON.stringify({
        code,
        otp: code,
        purpose: type === "EMAIL_VERIFICATION" || type === "PHONE_VERIFICATION" ? "ACCOUNT_VERIFICATION" : type,
        type,
        identifier,
      }),
    });
  },

  // Resend OTP Code
  async resendOtp(email: string, challengeId?: string) {
    if (challengeId) {
      return apiFetch<{
        challenge_id?: string;
        expires_at?: string;
        delivery_state?: string;
      }>(`/otp/challenges/${challengeId}/resend`, { method: "POST" });
    }
    return apiFetch<{
      challenge_id?: string;
      expires_at?: string;
      delivery_state?: string;
    }>("/otp/challenges", {
      method: "POST",
      body: JSON.stringify({
        purpose: "ACCOUNT_VERIFICATION",
        identifier: email,
        channel: "EMAIL",
      }),
    });
  },

  // Forgot Password (Section 23)
  async forgotPassword(email: string) {
    return apiFetch<{ token?: string; email?: string; challenge_id?: string }>("/auth/password/forgot", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  // Verify OTP for Password Reset
  async verifyPasswordResetOtp(email: string, code: string, challengeId?: string) {
    return apiFetch<{ reset_grant?: string; status?: string }>("/auth/password/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, code, challenge_id: challengeId }),
    });
  },

  // Reset Password (Section 23)
  async resetPassword(token: string, password: string, password_confirmation: string) {
    return apiFetch("/auth/password/reset", {
      method: "POST",
      body: JSON.stringify({ token, password, password_confirmation }),
    });
  },

  // Preview Invitation Token (Section 08.2 W06 / S07)
  async previewInvitation(token: string) {
    const cleanToken = token.includes("token=") ? token.split("token=")[1].split("&")[0] : token;
    return apiFetch<{
      kind: string;
      organization_name: string;
      entity_name?: string;
      entity_label?: string;
      worker_name?: string;
      recipient_name?: string;
      masked_recipient: string;
      target_role: string;
      role_name?: string;
      role_label?: string;
      expires_at: string;
    }>(`/invitations/${encodeURIComponent(cleanToken.trim())}/preview`);
  },

  // Complete Staff & Worker Invitation (Section 26 & Section 08.2 W07)
  async completeInvitation(token: string, password: string, password_confirmation: string, additionalData?: Record<string, unknown>) {
    const cleanToken = token.includes("token=") ? token.split("token=")[1].split("&")[0] : token;
    return apiFetch<{
      kind?: string;
      user_id?: string;
      membership_id?: string;
      redirect_url?: string;
    }>("/auth/invitation/complete", {
      method: "POST",
      body: JSON.stringify({
        token: cleanToken.trim(),
        password,
        password_confirmation,
        ...(additionalData || {}),
      }),
    });
  },

  // Submit Customer NIK Format-Only (CR-01 & CR-02 V11)
  async submitCustomerNik(nik: string) {
    return apiFetch<{
      nik_masked: string;
      nik_format_status: string;
      nik_locked: boolean;
      next_step: string;
    }>("/identity/customer/nik", {
      method: "POST",
      body: JSON.stringify({ nik }),
    });
  },

  // Submit Employee KYC (V04)
  async submitEmployeeKyc(data: FormData | { nik?: string; employee_identity?: string; legal_name?: string; document_ids?: string[] }) {
    if (typeof FormData !== "undefined" && data instanceof FormData) {
      if (!data.has("kind")) data.append("kind", "EMPLOYEE_KYC");
      return apiFetch<{
        request_id: string;
        status: string;
        submitted_at: string;
      }>("/identity/verifications", {
        method: "POST",
        body: data,
      });
    }
    return apiFetch<{
      request_id: string;
      status: string;
      submitted_at: string;
    }>("/identity/verifications", {
      method: "POST",
      body: JSON.stringify({
        kind: "EMPLOYEE_KYC",
        ...data,
      }),
    });
  },

  // Get My Identity Verifications (V05)
  async getMyVerifications() {
    return apiFetch<Array<{
      id: string;
      status: string;
      lock_version: number;
      created_at: string;
      reviewed_at?: string;
    }>>("/identity/verifications/me");
  },

  // Change Password (A16)
  async changePassword(oldPassword: string, newPassword: string, newPasswordConfirmation: string) {
    return apiFetch<{ user_id?: string; message: string }>("/auth/password/change", {
      method: "POST",
      body: JSON.stringify({
        current_password: oldPassword,
        new_password: newPassword,
        confirm_password: newPasswordConfirmation,
      }),
    });
  },

  // Active Device Sessions (A12)
  async getSessions() {
    const res = await apiFetch<any>("/auth/sessions");
    if (res.data && Array.isArray((res.data as any).items)) {
      return {
        ...res,
        data: (res.data as any).items as Array<{
          id: string;
          device_name?: string;
          created_ip?: string;
          last_seen_at?: string;
          created_at?: string;
          current?: boolean;
        }>,
      };
    }
    return res as ApiResponse<Array<{
      id: string;
      device_name?: string;
      created_ip?: string;
      last_seen_at?: string;
      created_at?: string;
      current?: boolean;
    }>>;
  },

  // Revoke Specific Session (A13)
  async revokeSession(sessionId: string) {
    return apiFetch(`/auth/sessions/${sessionId}`, {
      method: "DELETE",
    });
  },

  // Google OAuth Account Linking (A05-A07)
  async googleLinkStart() {
    return apiFetch<{ redirect_url?: string }>("/auth/google/link/start", {
      method: "POST",
    });
  },

  async googleUnlink() {
    return apiFetch<{ message: string }>("/auth/google/link", {
      method: "DELETE",
    });
  },
};

/* =========================================================================
   REGISTRATION SERVICES
   ========================================================================= */

export interface DocumentRequirement {
  id: string;
  applicantType: string;
  documentType: string;
  label: string;
  description: string;
  required: boolean;
  allowedExtensions: string[];
  maxFileSizeMB: number;
}

export interface ApplicationDocument {
  id: string;
  documentId?: string;
  documentType: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  version: number;
  status: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "REPLACEMENT_REQUIRED" | "REVISION_REQUIRED" | "PENDING";
  verification_status?: string;
  reviewNote?: string;
  uploadedAt: string;
  is_deleted_for_revision?: boolean;
  is_empty?: boolean;
}

export interface RegistrationApplicationData {
  id: string;
  registrationNumber: string;
  userId: string;
  applicantType: "SERVICE_PROVIDER" | "MERCHANT" | "SUPPLIER";
  status: "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "REVISION_REQUIRED" | "RESUBMITTED";
  picData: {
    fullName?: string;
    nik?: string;
    position?: string;
    phone?: string;
    email?: string;
  };
  businessData: {
    legalName?: string;
    brandName?: string;
    businessType?: string;
    nib?: string;
    npwp?: string;
    email?: string;
    phone?: string;
    address?: string;
    province?: string;
    city?: string;
    district?: string;
    postalCode?: string;
  };
  specializedData: Record<string, unknown>;
  documents: ApplicationDocument[];
  user?: {
    fullName: string;
    email: string;
    phone: string;
    status: string;
  };
  reviewNote?: string;
  review_note?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  submittedAt?: string;
  createdAt?: string;
  revisionDocTypes?: string[];
  requiredChanges?: string[];
  required_changes?: string[];
  revisionNo?: number;
  lockVersion?: number;
}

export const registrationApi = {
  // Get applicant's own applications (for profile & status)
  async myApplications() {
    return apiFetch<any>("/registration-applications");
  },

  // Fetch dynamic requirements (Section 10 & 40)
  async getDocumentRequirements(applicantType?: string) {
    const q = applicantType ? `?applicantType=${applicantType}` : "";
    return apiFetch<DocumentRequirement[]>(`/registration-document-requirements${q}`);
  },

  // Create Business Application (Section 6-9 & 40)
  async createApplication(data: {
    applicantType: "SERVICE_PROVIDER" | "MERCHANT" | "SUPPLIER";
    account: {
      fullName: string;
      email: string;
      phone: string;
      password: string;
      password_confirmation: string;
    };
    picData?: Record<string, unknown>;
    businessData?: Record<string, unknown>;
    specializedData?: Record<string, unknown>;
  }) {
    return apiFetch<{
      application: RegistrationApplicationData;
      user: {
        id: string;
        fullName: string;
        email: string;
        status: string;
        role: string;
      };
      token?: string;
    }>("/registration-applications", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Get Application Detail (Section 40)
  async getApplication(id: string) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${id}`);
  },

  // Update Application (Section 40)
  async updateApplication(id: string, data: Partial<RegistrationApplicationData>) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // Submit Application (Section 11 & 40)
  async submitApplication(id: string) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${id}/submit`, {
      method: "POST",
    });
  },

  // Resubmit Application Revision (POST /registration-applications/{id}/resubmit)
  async resubmitApplication(id: string, notes?: string) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${id}/resubmit`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    });
  },

  // Upload Document (Section 16 & 40)
  async uploadDocument(applicationId: string, documentType: string, file: File) {
    const form = new FormData();
    form.append("documentType", documentType);
    form.append("file", file);

    return apiFetch<ApplicationDocument>(`/registration-applications/${applicationId}/documents`, {
      method: "POST",
      body: form,
    });
  },

  // Delete Document
  async deleteDocument(applicationId: string, documentId: string) {
    return apiFetch(`/registration-applications/${applicationId}/documents/${documentId}`, {
      method: "DELETE",
    });
  },
};

/* =========================================================================
   ADMIN & CEO MONITORING / REVIEW CALLS
   ========================================================================= */

export const opsApi = {
  // Admin & CEO list applications (Section 14 & 15)
  async getApplications(filters: { status?: string; applicantType?: string; search?: string } = {}) {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.applicantType) params.set("applicantType", filters.applicantType);
    if (filters.search) params.set("search", filters.search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiFetch<any>(`/registration-applications${qs}`);
    if (res.data && !Array.isArray(res.data) && Array.isArray((res.data as any).items)) {
      return {
        ...res,
        data: (res.data as any).items as RegistrationApplicationData[],
      };
    }
    return res as ApiResponse<RegistrationApplicationData[]>;
  },

  // Get single application
  async getApplication(applicationId: string) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${applicationId}`);
  },

  // Admin Review Application (Section 15)
  async reviewApplication(
    applicationId: string,
    action: "APPROVE" | "REJECT" | "REQUEST_REVISION",
    reviewNote?: string,
    revisionDocTypes?: string[]
  ) {
    return apiFetch<RegistrationApplicationData>(`/registration-applications/${applicationId}/review`, {
      method: "POST",
      body: JSON.stringify({
        action,
        decision: action,
        reviewNote,
        reason: reviewNote,
        revisionDocTypes,
        required_changes: revisionDocTypes,
      }),
    });
  },

  // Admin Review Document (Section 16)
  async reviewDocument(
    applicationId: string,
    documentId: string,
    status: "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "REPLACEMENT_REQUIRED",
    reviewNote?: string
  ) {
    return apiFetch(`/registration-applications/${applicationId}/documents/${documentId}/review`, {
      method: "POST",
      body: JSON.stringify({ status, reviewNote }),
    });
  },

  // CEO Monitoring Stats (Section 14)
  async getCeoMonitoringStats() {
    return apiFetch<{
      totalApplications: number;
      underReview: number;
      approved: number;
      revisionRequired: number;
      rejected: number;
    }>("/registration-applications-monitoring/stats");
  },

  // CEO Internal Team & Access (Section 25)
  async getInternalTeam() {
    return apiFetch<{
      stats: {
        adminOperations: number;
        financeOperations: number;
        customerSupport: number;
        totalStaff: number;
      };
      members: Array<{
        id: string;
        name: string;
        employeeId: string;
        role: string;
        email: string;
        phone: string;
        department: string;
        status: string;
        password?: string;
        createdAt?: string;
      }>;
    }>("/internal/team");
  },

  // CEO Add Staff Account (Section 25 & 26)
  async inviteStaff(data: {
    fullName: string;
    employeeId: string;
    email: string;
    phone?: string;
    role: "ADMIN_OPERATIONS" | "FINANCE_PAYMENT_OPS" | "CUSTOMER_SUPPORT";
    department?: string;
  }) {
    return apiFetch<{
      user: {
        id: string;
        fullName: string;
        email: string;
        role: string;
        employeeId: string;
        status: string;
      };
      invitationToken: string;
      invitationUrl: string;
    }>("/internal/team/invite", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Update Internal Staff Status (ACTIVE or SUSPENDED) (CEO)
  async updateStaffStatus(memberId: string, status: "ACTIVE" | "SUSPENDED") {
    return apiFetch<{ message: string; data: { id: string; name: string; status: string } }>(
      `/internal/team/${memberId}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    );
  },

  // Delete Registration Application (Admin)
  async deleteApplication(applicationId: string) {
    return apiFetch<{ message: string }>(`/registration-applications/${applicationId}`, {
      method: "DELETE",
    });
  },

  // Delete Internal Staff Account (CEO)
  async deleteStaff(memberId: string) {
    return apiFetch<{ message: string }>(`/internal/team/${memberId}`, {
      method: "DELETE",
    });
  },

  // CR-02 CEO-Exclusive Employee KYC Queue (V08)
  async getCeoVerifications() {
    const res = await apiFetch<any>("/ceo/identity/verifications");
    if (res.data && !Array.isArray(res.data) && Array.isArray((res.data as any).items)) {
      return {
        ...res,
        data: (res.data as any).items,
      };
    }
    return res;
  },

  // CR-02 CEO-Exclusive Employee KYC Decision (V09)
  async ceoKycDecision(
    id: string,
    decision: "VERIFY" | "REJECT" | "APPROVE" | "REQUEST_REVISION",
    reason?: string,
    lockVersion?: number
  ) {
    return apiFetch<{
      id: string;
      status: string;
      reviewed_by: string;
      reviewed_at: string;
    }>(`/ceo/identity/verifications/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        reason,
        lock_version: lockVersion,
      }),
    });
  },

  // Admin User Governance (S15, S16, S13, S14)
  async adminListUsers(params: { role?: string; status?: string; search?: string; page?: number } = {}) {
    const q = new URLSearchParams();
    if (params.role) q.set("role", params.role);
    if (params.status) q.set("status", params.status);
    if (params.search) q.set("search", params.search);
    if (params.page) q.set("page", String(params.page));
    const qs = q.toString() ? `?${q.toString()}` : "";
    const res = await apiFetch<any>(`/admin/users${qs}`);
    if (res.data && Array.isArray((res.data as any).items)) {
      return {
        ...res,
        data: (res.data as any).items as Array<{
          user_id: string;
          name: string;
          email_masked?: string;
          status: string;
          roles: string[];
        }>,
      };
    }
    return res as ApiResponse<Array<{
      user_id: string;
      name: string;
      email_masked?: string;
      status: string;
      roles: string[];
    }>>;
  },

  async adminGetUser(id: string) {
    return apiFetch<any>(`/admin/users/${id}`);
  },

  async adminSuspendUser(id: string, reason: string) {
    return apiFetch<{ message: string; data?: any }>(`/admin/users/${id}/suspend`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  async adminReactivateUser(id: string) {
    return apiFetch<{ message: string; data?: any }>(`/admin/users/${id}/reactivate`, {
      method: "POST",
    });
  },

  // Admin Sensitive Profile Change Review (P12, P13)
  async adminListChangeRequests() {
    const res = await apiFetch<any>("/admin/profiles/change-requests");
    if (res.data && Array.isArray((res.data as any).items)) {
      return {
        ...res,
        data: (res.data as any).items,
      };
    }
    return res;
  },

  async adminDecisionChangeRequest(id: string, decision: "APPROVE" | "REJECT", reason?: string) {
    return apiFetch<any>(`/admin/profiles/change-requests/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, reason }),
    });
  },
};

export interface ApiWorker {
  id: string;
  workerId?: string;
  membership_id?: string;
  userId?: string;
  user_id?: string;
  fullName: string;
  name: string;
  display_name?: string;
  email: string;
  phone: string;
  avatar?: string | null;
  avatarUrl?: string | null;
  role: string;
  status: string;
  active?: boolean;
  is_suspended?: boolean;
  suspended_until?: string | null;
  suspension_reason?: string | null;
  employeeId?: string;
  workerCode?: string;
  providerId?: string;
  providerName?: string;
  position?: string;
  skills: string[];
  specialization: string[];
  serviceDomain?: string;
  experienceYears?: number;
  availability?: {
    workingDays: string[];
    workingHours: string;
  };
  isOnline: boolean;
  rating: number;
  completedJobs: number;
  vehicleNumber?: string;
  capabilities: string[];
  lastLoginAt?: string | null;
  createdAt?: string | null;
}

export const providerApi = {
  // Get all technicians belonging to provider (Section 5)
  async getWorkers() {
    const res = await apiFetch<any>("/provider/workers");
    const rawData = res.data;
    const items = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.items)
        ? rawData.items
        : Array.isArray(rawData?.workers)
          ? rawData.workers
          : [];
    return {
      ...res,
      data: items as ApiWorker[],
    };
  },

  // Invite Worker (Section 08.2 W03: POST /provider/worker-invitations)
  async inviteWorker(data: {
    fullName: string;
    email: string;
    phone: string;
    organization_id?: string;
    employeeId?: string;
  }) {
    return apiFetch<ApiWorker>("/provider/worker-invitations", {
      method: "POST",
      body: JSON.stringify({
        recipient_email: data.email,
        email: data.email,
        fullName: data.fullName,
        phone: data.phone,
        organization_id: data.organization_id,
        employeeId: data.employeeId,
      }),
    });
  },

  // Create new technician account and send invitation (Section 6 & 7 / Section 08.2 W03)
  async createWorker(data: {
    fullName: string;
    email: string;
    phone: string;
    employeeId?: string;
    position?: string;
    skills?: string[] | string;
    specialization?: string[] | string;
    serviceDomain?: string;
    experienceYears?: number;
    workingDays?: string[];
    workingHours?: string;
    vehicleNumber?: string;
    masterServiceIds?: string[];
    capabilities?: string[];
    organization_id?: string;
  }) {
    return apiFetch<ApiWorker>("/provider/worker-invitations", {
      method: "POST",
      body: JSON.stringify({
        recipient_email: data.email,
        ...data,
      }),
    });
  },

  // Get technician detail
  async getWorker(id: string) {
    return apiFetch<ApiWorker>(`/provider/workers/${id}`);
  },

  // Update technician profile or status
  async updateWorker(
    id: string,
    data: Partial<{
      position: string;
      skills: string[];
      specialization: string[];
      serviceDomain: string;
      experienceYears: number;
      availability: { workingDays: string[]; workingHours: string };
      isOnline: boolean;
      vehicleNumber: string;
      masterServiceIds: string[];
      capabilities: unknown[];
      status: string;
    }>
  ) {
    return apiFetch<ApiWorker>(`/provider/workers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // Deactivate technician (W08)
  async deactivateWorker(id: string) {
    return apiFetch<{ message: string; data?: any }>(`/provider/workers/${id}/deactivate`, {
      method: "POST",
    });
  },

  // Suspend technician temporarily with reason and duration (W09)
  async suspendWorker(
    id: string,
    payload: { duration_days?: number; suspended_until?: string; reason: string }
  ) {
    return apiFetch<ApiWorker>(`/provider/workers/${id}/suspend`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Reactivate suspended technician early (W10)
  async reactivateWorker(id: string, payload?: { reason?: string }) {
    return apiFetch<ApiWorker>(`/provider/workers/${id}/reactivate`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  },
};

/* =========================================================================
   CANONICAL SERVICE OFFERING & CATALOG API (Modul 04)
   ========================================================================= */

export const OFFICIAL_CITIES = [
  { code: "JKT-PUSAT", name: "Kota Jakarta Pusat", province: "DKI Jakarta" },
  { code: "JKT-UTARA", name: "Kota Jakarta Utara", province: "DKI Jakarta" },
  { code: "JKT-BARAT", name: "Kota Jakarta Barat", province: "DKI Jakarta" },
  { code: "JKT-SEL", name: "Kota Jakarta Selatan", province: "DKI Jakarta" },
  { code: "JKT-TIMUR", name: "Kota Jakarta Timur", province: "DKI Jakarta" },
  { code: "KPL-SERIBU", name: "Kab. Kepulauan Seribu", province: "DKI Jakarta" },
  { code: "BGR-KOTA", name: "Kota Bogor", province: "Jawa Barat" },
  { code: "BGR-KAB", name: "Kab. Bogor", province: "Jawa Barat" },
  { code: "DPK-KOTA", name: "Kota Depok", province: "Jawa Barat" },
  { code: "TNG-KOTA", name: "Kota Tangerang", province: "Banten" },
  { code: "TNG-SEL", name: "Kota Tangerang Selatan", province: "Banten" },
  { code: "TNG-KAB", name: "Kab. Tangerang", province: "Banten" },
  { code: "BKS-KOTA", name: "Kota Bekasi", province: "Jawa Barat" },
  { code: "BKS-KAB", name: "Kab. Bekasi", province: "Jawa Barat" },
  { code: "BDG-KOTA", name: "Kota Bandung", province: "Jawa Barat" },
  { code: "BDG-KAB", name: "Kab. Bandung", province: "Jawa Barat" },
  { code: "BDG-BARAT", name: "Kab. Bandung Barat", province: "Jawa Barat" },
  { code: "CMA-KOTA", name: "Kota Cimahi", province: "Jawa Barat" },
  { code: "SMG-KOTA", name: "Kota Semarang", province: "Jawa Tengah" },
  { code: "SBY-KOTA", name: "Kota Surabaya", province: "Jawa Timur" },
  { code: "MLG-KOTA", name: "Kota Malang", province: "Jawa Timur" },
  { code: "YOG-KOTA", name: "Kota Yogyakarta", province: "DI Yogyakarta" },
  { code: "SLM-KAB", name: "Kab. Sleman", province: "DI Yogyakarta" },
  { code: "BTL-KAB", name: "Kab. Bantul", province: "DI Yogyakarta" },
  { code: "SOLO-KOTA", name: "Kota Surakarta", province: "Jawa Tengah" },
  { code: "DPS-KOTA", name: "Kota Denpasar", province: "Bali" },
  { code: "MDN-KOTA", name: "Kota Medan", province: "Sumatera Utara" },
  { code: "MKS-KOTA", name: "Kota Makassar", province: "Sulawesi Selatan" },
  { code: "PLB-KOTA", name: "Kota Palembang", province: "Sumatera Selatan" },
  { code: "BTM-KOTA", name: "Kota Batam", province: "Kepulauan Riau" },
];

export function resolveLocationToCityCode(city?: string | null): string {
  if (!city) return "JKT-SEL";
  const c = city.toLowerCase().replace(/^(kota|kabupaten|kab\.|adm\.)\s+/i, "").trim();

  if (c.includes("selatan") && c.includes("jakarta")) return "JKT-SEL";
  if (c.includes("barat") && c.includes("jakarta")) return "JKT-BARAT";
  if (c.includes("pusat") && c.includes("jakarta")) return "JKT-PUSAT";
  if (c.includes("utara") && c.includes("jakarta")) return "JKT-UTARA";
  if (c.includes("timur") && c.includes("jakarta")) return "JKT-TIMUR";
  if (c.includes("seribu")) return "KPL-SERIBU";
  if (c.includes("tangerang selatan") || c.includes("tangsel")) return "TNG-SEL";
  if (c.includes("tangerang") && c.includes("kab")) return "TNG-KAB";
  if (c.includes("tangerang")) return "TNG-KOTA";
  if (c.includes("depok")) return "DPK-KOTA";
  if (c.includes("bekasi") && c.includes("kab")) return "BKS-KAB";
  if (c.includes("bekasi")) return "BKS-KOTA";
  if (c.includes("bogor") && c.includes("kab")) return "BGR-KAB";
  if (c.includes("bogor")) return "BGR-KOTA";
  if (c.includes("bandung barat")) return "BDG-BARAT";
  if (c.includes("bandung") && c.includes("kab")) return "BDG-KAB";
  if (c.includes("bandung")) return "BDG-KOTA";
  if (c.includes("cimahi")) return "CMA-KOTA";
  if (c.includes("surabaya")) return "SBY-KOTA";
  if (c.includes("semarang")) return "SMG-KOTA";
  if (c.includes("sleman")) return "SLM-KAB";
  if (c.includes("bantul")) return "BTL-KAB";
  if (c.includes("yogyakarta") || c.includes("jogja")) return "YOG-KOTA";
  if (c.includes("solo") || c.includes("surakarta")) return "SOLO-KOTA";
  if (c.includes("malang")) return "MLG-KOTA";
  if (c.includes("denpasar") || c.includes("bali")) return "DPS-KOTA";
  if (c.includes("medan")) return "MDN-KOTA";
  if (c.includes("makassar")) return "MKS-KOTA";
  if (c.includes("palembang")) return "PLB-KOTA";
  if (c.includes("batam")) return "BTM-KOTA";

  const found = OFFICIAL_CITIES.find(
    (item) => item.name.toLowerCase().includes(c) || c.includes(item.name.toLowerCase().replace(/^(kota|kabupaten|kab\.)\s+/i, ""))
  );
  return found ? found.code : "JKT-SEL";
}

export function getCityNameByCode(cityCode?: string | null): string {
  if (!cityCode) return "Jakarta Selatan";
  const found = OFFICIAL_CITIES.find((c) => c.code === cityCode);
  return found ? found.name : cityCode;
}

export interface ApiProviderMasterService {
  id: string;
  _id?: string;
  service_definition_id?: string;
  serviceDefinitionId?: string;
  provider_organization_id?: string;
  providerId?: string;
  providerName?: string;
  categoryId?: string;
  categoryName?: string;
  categoryCode?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  subcategoryCode?: string;
  display_name?: string;
  name?: string;
  normalizedName?: string;
  description?: string;
  included_items?: string[];
  excluded_items?: string[];
  customer_requirements?: string[];
  pricing?: {
    model: "FREE" | "RANGE" | "AFTER_SURVEY";
    min_price_idr?: number | null;
    max_price_idr?: number | null;
    currency?: string;
  };
  price_model?: "FREE" | "RANGE" | "AFTER_SURVEY";
  pricingModel?: string;
  priceMin?: number;
  priceMax?: number;
  basePrice?: number;
  min_price_idr?: number | null;
  max_price_idr?: number | null;
  survey?: {
    availability: "NOT_AVAILABLE" | "AVAILABLE";
    requirement: "OPTIONAL" | "REQUIRED";
    fee_model: "FREE" | "PAID";
    fee_idr?: number | null;
  };
  survey_availability?: string;
  survey_requirement?: string;
  survey_fee_model?: string;
  survey_fee_idr?: number | null;
  surveyFee?: number;
  surveyFeeModel?: "FREE" | "PAID" | string;
  surveyAvailability?: string;
  surveyRequirement?: string;
  duration?: {
    min?: number | null;
    max?: number | null;
    unit?: "MINUTE" | "HOUR" | "DAY";
  };
  duration_min?: number | null;
  duration_max?: number | null;
  duration_unit?: string | null;
  coverage_cities?: Array<{ city_code: string; label?: string }>;
  coverage_city_codes?: string[];
  media?: Array<{
    id: string;
    url: string;
    is_primary: boolean;
    sort_order: number;
    storage_state?: string;
  }>;
  primary_media?: {
    id: string;
    url: string;
  } | null;
  capabilities?: Array<{ id: string; name: string }>;
  serviceMethods?: string[];
  status: "ACTIVE" | "INACTIVE" | "DRAFT";
  lock_version?: number;
  availability?: "AVAILABLE" | "UNAVAILABLE";
  warrantyConfig?: any;
  warranty_config?: any;
  warrantyEnabled?: boolean;
  warrantyDays?: number;
  warrantyName?: string;
  rating?: number;
  reviewCount?: number;
  thumbnailUrl?: string | null;
  definition?: {
    id: string;
    name: string;
    category_id: string;
    subcategory_id: string;
    status: string;
  };
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
}

export const providerServiceApi = {
  // GET /api/v1/provider/services
  async list(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    const res = await apiFetch<any>(`/provider/services${qs}`);
    const rawData = res.data;
    const items = Array.isArray(rawData)
      ? rawData
      : Array.isArray(rawData?.items)
        ? rawData.items
        : Array.isArray(rawData?.services)
          ? rawData.services
          : [];
    return {
      ...res,
      data: items.map((item: any) => {
        const feeModel = item.survey?.fee_model ?? item.survey_fee_model ?? item.surveyFeeModel ?? ((item.survey?.fee_idr ?? item.survey_fee_idr ?? item.surveyFee ?? 0) > 0 ? "PAID" : "FREE");
        const feeAmount = feeModel === "FREE" ? 0 : (item.survey?.fee_idr ?? item.survey_fee_idr ?? item.surveyFee ?? 0);
        return {
          ...item,
          name: item.display_name || item.name,
          priceMin: item.pricing?.min_price_idr ?? item.min_price_idr ?? item.priceMin ?? 0,
          priceMax: item.pricing?.max_price_idr ?? item.max_price_idr ?? item.priceMax ?? 0,
          surveyFee: feeAmount,
          surveyFeeModel: feeModel,
          surveyAvailability: item.survey?.availability ?? item.survey_availability ?? item.surveyAvailability ?? "AVAILABLE",
          surveyRequirement: item.survey?.requirement ?? item.survey_requirement ?? "OPTIONAL",
          pricingModel: item.pricing?.model ?? item.price_model ?? "RANGE",
          categoryId: item.service_definition?.category_id ?? item.definition?.category_id ?? item.categoryId,
          subcategoryId: item.service_definition?.subcategory_id ?? item.definition?.subcategory_id ?? item.subcategoryId,
          subcategoryName: item.service_definition?.name ?? item.definition?.name ?? item.subcategoryName,
          warrantyConfig: item.warranty_config || item.warrantyConfig,
          warranty_config: item.warranty_config || item.warrantyConfig,
          warrantyDays: item.warranty_config?.duration_days || item.warranty_config?.durationDays || item.warrantyConfig?.durationDays || item.warrantyDays || 0,
        };
      }) as ApiProviderMasterService[],
    };
  },

  // GET /api/v1/provider/services/{id}
  async get(id: string) {
    const res = await apiFetch<any>(`/provider/services/${id}`);
    const item = res.data;
    if (!item) return res;
    const feeModel = item.survey?.fee_model ?? item.survey_fee_model ?? item.surveyFeeModel ?? ((item.survey?.fee_idr ?? item.survey_fee_idr ?? item.surveyFee ?? 0) > 0 ? "PAID" : "FREE");
    const feeAmount = feeModel === "FREE" ? 0 : (item.survey?.fee_idr ?? item.survey_fee_idr ?? item.surveyFee ?? 0);
    return {
      ...res,
      data: {
        ...item,
        name: item.display_name || item.name,
        priceMin: item.pricing?.min_price_idr ?? item.min_price_idr ?? 0,
        priceMax: item.pricing?.max_price_idr ?? item.max_price_idr ?? 0,
        surveyFee: feeAmount,
        surveyFeeModel: feeModel,
        surveyAvailability: item.survey?.availability ?? item.survey_availability ?? item.surveyAvailability ?? "AVAILABLE",
        surveyRequirement: item.survey?.requirement ?? item.survey_requirement ?? "OPTIONAL",
        pricingModel: item.pricing?.model ?? item.price_model ?? "RANGE",
        warrantyConfig: item.warranty_config || item.warrantyConfig,
        warranty_config: item.warranty_config || item.warrantyConfig,
        warrantyDays: item.warranty_config?.duration_days || item.warranty_config?.durationDays || item.warrantyConfig?.durationDays || item.warrantyDays || 0,
      } as ApiProviderMasterService,
    };
  },

  // POST /api/v1/provider/services
  async create(data: {
    service_definition_id?: string;
    serviceDefinitionId?: string;
    name?: string;
    display_name?: string;
    description?: string;
    included_items?: string[];
    excluded_items?: string[];
    customer_requirements?: string[];
    pricing?: {
      model: "FREE" | "RANGE" | "AFTER_SURVEY";
      min_price_idr?: number | null;
      max_price_idr?: number | null;
    };
    pricingModel?: string;
    priceMin?: number;
    priceMax?: number;
    survey?: {
      availability: "NOT_AVAILABLE" | "AVAILABLE";
      requirement: "OPTIONAL" | "REQUIRED";
      fee_model: "FREE" | "PAID";
      fee_idr?: number | null;
    };
    surveyFee?: number;
    surveyFeeModel?: "FREE" | "PAID" | string;
    surveyAvailability?: "NOT_AVAILABLE" | "AVAILABLE" | string;
    surveyRequirement?: "OPTIONAL" | "REQUIRED" | string;
    surveyRequired?: boolean;
    duration?: {
      min?: number | null;
      max?: number | null;
      unit?: "MINUTE" | "HOUR" | "DAY";
    };
    durationMin?: number;
    durationMax?: number;
    durationUnit?: "MINUTE" | "HOUR" | "DAY";
    coverage_city_codes?: string[];
    coverageCities?: string[];
    capability_ids?: string[];
    capabilities?: string[];
  }) {
    const isFeeFree = data.survey?.fee_model === "FREE" || data.surveyFeeModel === "FREE" || (!data.survey?.fee_model && !data.surveyFeeModel && (!data.surveyFee || Number(data.surveyFee) === 0));
    const finalFee = isFeeFree ? 0 : Number(data.survey?.fee_idr ?? data.surveyFee ?? 0);

    const payload = {
      service_definition_id: data.service_definition_id || data.serviceDefinitionId,
      display_name: data.display_name || data.name,
      description: data.description || "",
      included_items: data.included_items || [],
      excluded_items: data.excluded_items || [],
      customer_requirements: data.customer_requirements || [],
      pricing: data.pricing || {
        model: data.pricingModel || (data.priceMin === 0 && data.priceMax === 0 ? "FREE" : "RANGE"),
        min_price_idr: data.priceMin !== undefined ? Number(data.priceMin) : null,
        max_price_idr: data.priceMax !== undefined ? Number(data.priceMax) : null,
      },
      survey: data.survey || {
        availability: data.surveyAvailability || "AVAILABLE",
        requirement: data.surveyRequirement || (data.surveyRequired ? "REQUIRED" : "OPTIONAL"),
        fee_model: isFeeFree ? "FREE" : "PAID",
        fee_idr: finalFee,
      },
      duration: data.duration || {
        min: data.durationMin ? Number(data.durationMin) : null,
        max: data.durationMax ? Number(data.durationMax) : null,
        unit: data.durationUnit || "HOUR",
      },
      coverage_city_codes: data.coverage_city_codes || data.coverageCities || ["JKT-BARAT"],
      capability_ids: data.capability_ids || data.capabilities || [],
      warranty_config: (data as any).warranty_config || (data as any).warrantyConfig || undefined,
    };

    return apiFetch<{ message: string; data: ApiProviderMasterService }>("/provider/services", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // PATCH /api/v1/provider/services/{id}
  async update(id: string, data: any, lockVersion = 1) {
    const payload: any = {};
    if (data.display_name || data.name) payload.display_name = data.display_name || data.name;
    if (data.description !== undefined) payload.description = data.description;
    if (data.included_items) payload.included_items = data.included_items;
    if (data.excluded_items) payload.excluded_items = data.excluded_items;
    if (data.customer_requirements) payload.customer_requirements = data.customer_requirements;
    if (data.pricing) {
      payload.pricing = data.pricing;
    } else if (data.priceMin !== undefined || data.priceMax !== undefined || data.pricingModel) {
      payload.pricing = {
        model: data.pricingModel || "RANGE",
        min_price_idr: data.priceMin !== undefined ? Number(data.priceMin) : null,
        max_price_idr: data.priceMax !== undefined ? Number(data.priceMax) : null,
      };
    }
    if (data.survey) {
      payload.survey = data.survey;
    } else if (data.surveyFee !== undefined || data.surveyFeeModel !== undefined || data.surveyAvailability !== undefined) {
      const isFree = data.surveyFeeModel === "FREE" || (!data.surveyFeeModel && Number(data.surveyFee) === 0);
      payload.survey = {
        availability: data.surveyAvailability || "AVAILABLE",
        requirement: data.surveyRequirement || (data.surveyRequired ? "REQUIRED" : "OPTIONAL"),
        fee_model: isFree ? "FREE" : "PAID",
        fee_idr: isFree ? 0 : Number(data.surveyFee || 0),
      };
    }
    if (data.duration) payload.duration = data.duration;
    if (data.warranty_config !== undefined || data.warrantyConfig !== undefined) {
      payload.warranty_config = data.warranty_config !== undefined ? data.warranty_config : data.warrantyConfig;
    }

    return apiFetch<{ message: string; data: ApiProviderMasterService }>(`/provider/services/${id}`, {
      method: "PATCH",
      headers: {
        "If-Match": `"${lockVersion}"`,
      },
      body: JSON.stringify(payload),
    });
  },

  // PATCH /api/v1/provider/services/{id}/status (DEC04-01 Direct Publication)
  async changeStatus(id: string, status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DRAFT", lockVersion = 1) {
    return apiFetch<{ message: string; data: ApiProviderMasterService }>(`/provider/services/${id}/status`, {
      method: "PATCH",
      headers: {
        "If-Match": `"${lockVersion}"`,
      },
      body: JSON.stringify({ status }),
    });
  },

  // PUT /api/v1/provider/services/{id}/coverage-cities
  async updateCoverageCities(id: string, cityCodes: string[], lockVersion = 1) {
    return apiFetch<{ message: string; data: ApiProviderMasterService }>(`/provider/services/${id}/coverage-cities`, {
      method: "PUT",
      headers: {
        "If-Match": `"${lockVersion}"`,
      },
      body: JSON.stringify({ coverage_city_codes: cityCodes }),
    });
  },

  // POST /api/v1/provider/services/{id}/media
  async uploadMedia(id: string, file: File, isPrimary = true, sortOrder = 0) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("is_primary", isPrimary ? "1" : "0");
    formData.append("sort_order", String(sortOrder));

    return apiFetch<{ message: string; data: any }>(`/provider/services/${id}/media`, {
      method: "POST",
      body: formData,
    });
  },

  // POST /api/v1/provider/services/{id}/media (Batch upload multiple photos)
  async uploadMultipleMedia(id: string, files: File[]) {
    const results = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isPrimary = i === 0;
      const res = await this.uploadMedia(id, file, isPrimary, i);
      results.push(res);
    }
    return results;
  },

  // DELETE /api/v1/provider/services/{id}/media/{media_id}
  async deleteMedia(id: string, mediaId: string) {
    return apiFetch<{ message: string; data: any }>(`/provider/services/${id}/media/${mediaId}`, {
      method: "DELETE",
    });
  },

  // DELETE /api/v1/provider/services/{id}
  async destroy(id: string, lockVersion = 1) {
    return apiFetch<{ message: string }>(`/provider/services/${id}`, {
      method: "DELETE",
      headers: {
        "If-Match": `"${lockVersion}"`,
      },
    });
  },
};

export interface ApiCatalogService {
  id: string;
  name?: string;
  display_name?: string;
  title: string;
  description?: string;
  shortDescription?: string;
  providerId?: string;
  provider_organization_id?: string;
  providerName?: string;
  isVerifiedProvider?: boolean;
  categoryId?: string;
  categoryName?: string;
  categoryCode?: string;
  category?: {
    id: string;
    name: string;
  };
  subcategory?: {
    id: string;
    name: string;
  };
  subcategoryId?: string;
  subcategoryName?: string;
  subcategoryCode?: string;
  priceMin?: number;
  priceMax?: number;
  basePrice?: number;
  pricingModel?: string;
  pricing?: {
    model: string;
    min_price_idr: number | null;
    max_price_idr: number | null;
    currency?: string;
  };
  survey_summary?: {
    available: boolean;
    required: boolean;
    fee_model: string;
    fee_idr: number | null;
  };
  surveyFee?: number;
  serviceMethods?: string[];
  serviceModes?: string[];
  status: string;
  availability?: "AVAILABLE" | "UNAVAILABLE";
  warrantyConfig?: any;
  warranty_config?: any;
  warrantyEnabled?: boolean;
  warrantyDays?: number;
  warrantyName?: string;
  duration?: {
    min: number;
    max: number;
    unit: string;
  };
  duration_min?: number;
  duration_max?: number;
  duration_unit?: string;
  rating?: number;
  reviewCount?: number;
  thumbnailUrl?: string | null;
  primary_media?: {
    id: string;
    url: string;
  } | null;
  service_area?: {
    selected_city_code?: string;
    serviceable?: boolean;
  };
  provider?: {
    organization_id: string;
    display_name: string;
    logo_url?: string | null;
    office_city?: string | null;
  };
  createdAt?: string | null;
}

export const publicCatalogApi = {
  // GET /api/v1/services
  async getCatalog(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    const res = await apiFetch<any>(`/services${qs}`);
    const catalogData = res.data;
    const rawItems = Array.isArray(catalogData?.items) ? catalogData.items : Array.isArray(catalogData) ? catalogData : [];
    const normalizedItems = rawItems.map((item: any) => ({
      id: item.id,
      title: item.display_name || item.name || item.title || "Layanan Jasa",
      name: item.display_name || item.name,
      display_name: item.display_name,
      description: item.description || "",
      shortDescription: item.description ? item.description.slice(0, 120) : "",
      providerId: item.provider?.organization_id || item.provider_organization_id,
      providerName: item.provider?.store_name || item.provider?.display_name || item.providerName || "Penyedia Jasa",
      isVerifiedProvider: true,
      categoryId: item.category?.id || item.categoryId,
      categoryName: item.category?.name || "Kategori Jasa",
      subcategoryId: item.subcategory?.id || item.subcategoryId,
      subcategoryName: item.subcategory?.name || "Subkategori Jasa",
      priceMin: item.pricing?.min_price_idr ?? item.min_price_idr ?? 0,
      priceMax: item.pricing?.max_price_idr ?? item.max_price_idr ?? 0,
      basePrice: item.pricing?.min_price_idr ?? item.min_price_idr ?? 0,
      pricingModel: item.pricing?.model ?? "RANGE",
      pricing: item.pricing,
      survey_summary: item.survey_summary,
      surveyFee: item.survey_summary?.fee_idr ?? 0,
      surveyFeeModel: item.survey_summary?.fee_model ?? ((item.survey_summary?.fee_idr !== undefined && item.survey_summary?.fee_idr > 0) ? "PAID" : "FREE"),
      duration: item.duration || {
        min: item.duration_min ?? item.service_duration_min ?? 1,
        max: item.duration_max ?? item.service_duration_max ?? 2,
        unit: item.duration_unit ?? item.service_duration_unit ?? "HOUR",
      },
      duration_min: item.duration?.min ?? item.duration_min ?? item.service_duration_min ?? 1,
      duration_max: item.duration?.max ?? item.duration_max ?? item.service_duration_max ?? 2,
      duration_unit: item.duration?.unit ?? item.duration_unit ?? item.service_duration_unit ?? "HOUR",
      thumbnailUrl: item.primary_media?.url || null,
      primary_media: item.primary_media,
      service_area: item.service_area,
      status: item.status || "ACTIVE",
      rating: item.rating ?? 0,
      reviewCount: item.reviewCount ?? 0,
      ...(() => {
        const rawWCfg = item.warranty_config || item.warrantyConfig;
        let parsedWCfg = rawWCfg;
        if (typeof rawWCfg === "string" && rawWCfg.trim().startsWith("{")) {
          try {
            parsedWCfg = JSON.parse(rawWCfg);
          } catch {
            parsedWCfg = null;
          }
        }
        const wDays = Number(parsedWCfg?.duration_days ?? parsedWCfg?.durationDays ?? item.warrantyDays ?? 0);
        const wEnabled = Boolean(
          parsedWCfg?.warrantyEnabled ??
          parsedWCfg?.warranty_enabled ??
          ((parsedWCfg?.presetId || parsedWCfg?.preset_id || parsedWCfg?.warranty_option_id || wDays > 0) && wDays > 0)
        );
        return {
          warrantyConfig: parsedWCfg,
          warranty_config: parsedWCfg,
          warrantyDays: wDays,
          warrantyEnabled: wEnabled,
          warrantyName: parsedWCfg?.presetName || parsedWCfg?.name,
        };
      })(),
    }));

    return {
      ...res,
      data: {
        ...catalogData,
        items: normalizedItems,
      },
    };
  },

  // GET /api/v1/services/{id}
  async getDetail(id: string, cityCode?: string) {
    const qs = cityCode ? `?city_code=${encodeURIComponent(cityCode)}` : "";
    const res = await apiFetch<any>(`/services/${id}${qs}`);
    return res;
  },

  // GET /api/v1/providers/{provider_org_id}/services
  async getStorefront(providerOrgId: string, cityCode?: string) {
    const qs = cityCode ? `?city_code=${encodeURIComponent(cityCode)}` : "";
    const res = await apiFetch<any>(`/providers/${providerOrgId}/services${qs}`);
    return res;
  },
};

export function sanitizeServiceDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function normalizeServiceName(name: string): string {
  return sanitizeServiceDisplayName(name).toLowerCase();
}

export const serviceDefinitionApi = {
  // GET /api/v1/service-definitions
  async list(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<any[]>(`/service-definitions${qs}`);
  },

  // GET /api/v1/service-definitions/check-availability
  async checkAvailability(name: string, excludeId?: string) {
    const params = new URLSearchParams({ name });
    if (excludeId) params.set("exclude_id", excludeId);
    return apiFetch<{
      available: boolean;
      normalized_name: string;
      conflict: {
        id: string;
        name: string;
        normalized_name: string;
        category_id: string;
        subcategory_id: string;
        status: string;
      } | null;
    }>(`/service-definitions/check-availability?${params.toString()}`);
  },

  // POST /api/v1/provider/service-definitions (immediately ACTIVE global Master)
  async providerCreate(data: {
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) {
    return apiFetch<any>("/provider/service-definitions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/admin/service-definitions
  async adminList(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<any[]>(`/admin/service-definitions${qs}`);
  },

  // POST /api/v1/admin/service-definitions
  async adminCreate(data: {
    name: string;
    category_id: string;
    subcategory_id: string;
    description?: string;
  }) {
    return apiFetch<any>("/admin/service-definitions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/admin/service-definitions/{id}
  async adminUpdate(id: string, data: any, lockVersion = 1) {
    return apiFetch<any>(`/admin/service-definitions/${id}`, {
      method: "PATCH",
      headers: { "If-Match": `"${lockVersion}"` },
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/admin/service-definitions/{id}/status
  async adminChangeStatus(id: string, status: "ACTIVE" | "INACTIVE", lockVersion = 1) {
    return apiFetch<any>(`/admin/service-definitions/${id}/status`, {
      method: "PATCH",
      headers: { "If-Match": `"${lockVersion}"` },
      body: JSON.stringify({ status }),
    });
  },

  // POST /api/v1/provider/service-definition-requests
  async requestDefinition(data: {
    category_id: string;
    subcategory_id: string;
    requested_name: string;
    reason?: string;
  }) {
    return apiFetch<any>("/provider/service-definition-requests", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/provider/service-definition-requests
  async listRequests(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<any[]>(`/provider/service-definition-requests${qs}`);
  },

  // PATCH /api/v1/admin/service-definition-requests/{id}/review
  async reviewRequest(id: string, status: "APPROVED" | "REJECTED", reviewNotes?: string, lockVersion = 1) {
    return apiFetch<any>(`/admin/service-definition-requests/${id}/review`, {
      method: "PATCH",
      headers: { "If-Match": `"${lockVersion}"` },
      body: JSON.stringify({ status, review_notes: reviewNotes }),
    });
  },
};

export const capabilityApi = {
  // GET /api/v1/capabilities
  async list() {
    return apiFetch<any[]>("/capabilities");
  },

  // GET /api/v1/admin/capabilities
  async adminList() {
    return apiFetch<any[]>("/admin/capabilities");
  },

  // POST /api/v1/admin/capabilities
  async adminCreate(data: { code: string; name: string; description?: string }) {
    return apiFetch<any>("/admin/capabilities", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const serviceGovernanceApi = {
  // GET /api/v1/governance/service-offerings
  async listOfferings(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<any>(`/governance/service-offerings${qs}`);
  },

  // GET /api/v1/governance/service-offerings/{id}
  async getOffering(id: string) {
    return apiFetch<any>(`/governance/service-offerings/${id}`);
  },

  // PATCH /api/v1/governance/service-offerings/{id}/status
  async changeStatus(id: string, status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DRAFT", reason?: string) {
    return apiFetch<any>(`/provider/services/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, reason }),
    });
  },

  // GET /api/v1/service-audit
  async audit(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<any[]>(`/service-audit${qs}`);
  },
};

/* =========================================================================
   ROLE ASSIGNMENT & SCOPE API (Level 02 Section 36)
   ========================================================================= */

export interface ApiRoleAssignment {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  roleId: string;
  roleCode: string;
  roleName?: string;
  scopeType: string;
  scopeId?: string | null;
  status: "ACTIVE" | "PENDING" | "SUSPENDED" | "EXPIRED" | "REVOKED";
  active: boolean;
  assignedBy?: string | null;
  assignedAt?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  revokedAt?: string | null;
  createdAt?: string | null;
}

export const roleAssignmentApi = {
  // List role assignments
  async list(userId?: string) {
    const q = userId ? `?userId=${userId}` : "";
    return apiFetch<ApiRoleAssignment[]>(`/role-assignments${q}`);
  },

  // Assign role to user
  async create(data: {
    userId: string;
    role: string;
    scopeType?: string;
    scopeId?: string;
    startsAt?: string;
    endsAt?: string;
  }) {
    return apiFetch<{
      message: string;
      data: {
        id: string;
        userId: string;
        roleCode: string;
        scopeType: string;
        status: string;
        active: boolean;
      };
    }>("/role-assignments", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Lifecycle state transition
  async updateStatus(id: string, status: "ACTIVE" | "SUSPENDED" | "EXPIRED" | "REVOKED") {
    return apiFetch<{
      message: string;
      data: {
        id: string;
        status: string;
        active: boolean;
        revokedAt?: string | null;
      };
    }>(`/role-assignments/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
};

/* =========================================================================
   CANONICAL SERVICE ORDERS & RESOURCE AUTHORIZATION API (Level 02 Section 37)
   ========================================================================= */

export interface ApiServiceOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  providerId?: string;
  workerId?: string;
  serviceName: string;
  serviceCategory?: string;
  state: "REQUESTED" | "ACCEPTED" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETION_PENDING" | "COMPLETED" | "DISPUTED";
  totalAmount?: number;
  notes?: string;
  completedAt?: string;
  createdAt?: string;
}

export const serviceOrderApi = {
  // List orders (filtered by active role & scope on backend)
  async list() {
    return apiFetch<ApiServiceOrder[]>("/service-orders");
  },

  // Create booking (Customer)
  async create(data: {
    providerMasterServiceId?: string;
    serviceName?: string;
    serviceCategory?: string;
    categoryId?: string;
    subcategoryId?: string;
    providerId?: string;
    totalAmount?: number;
    notes?: string;
    address?: { street: string; city: string; notes?: string };
    scheduledDate?: string;
    scheduledTimeSlot?: string;
  }) {
    return apiFetch<{ message: string; data: ApiServiceOrder }>("/service-orders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // Get order detail (Resource authorized)
  async get(id: string) {
    return apiFetch<ApiServiceOrder>(`/service-orders/${id}`);
  },

  // Provider accept
  async accept(id: string) {
    return apiFetch<{ message: string; data: ApiServiceOrder }>(`/service-orders/${id}/accept`, {
      method: "POST",
    });
  },

  // Provider assign worker
  async assign(id: string, workerId: string) {
    return apiFetch<{ message: string; data: ApiServiceOrder }>(`/service-orders/${id}/assign`, {
      method: "POST",
      body: JSON.stringify({ workerId }),
    });
  },

  // Customer confirm completion (Business state guarded: COMPLETION_PENDING)
  async confirmCompletion(id: string) {
    return apiFetch<{ message: string; data: ApiServiceOrder }>(`/service-orders/${id}/confirm-completion`, {
      method: "POST",
    });
  },
};

/* =========================================================================
   LEVEL 03 - PROFILE, ORGANIZATION, MEMBERSHIP & PARTNERSHIPS
   ========================================================================= */

export interface ApiPersonalProfile {
  id: string;
  userId: string;
  displayName: string;
  fullName: string;
  avatar?: string | null;
  bio?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  preferences?: Record<string, unknown>;
  address?: any;
  address_json?: any;
  addressData?: any;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiAddress {
  id: string;
  ownerType: "USER" | "ORGANIZATION";
  ownerId: string;
  label: string;
  recipientName?: string;
  phone?: string;
  addressLine: string;
  province?: string;
  city: string;
  district?: string;
  village?: string;
  postalCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  isDefault: boolean;
  status: string;
  createdAt?: string;
}

export interface ApiContact {
  id: string;
  organizationId: string;
  type: "EMAIL" | "PHONE" | "WHATSAPP";
  label: string;
  value: string;
  isPrimary: boolean;
  status: string;
  verifiedAt?: string | null;
}

export interface ApiMembership {
  id: string;
  userId: string;
  organizationId: string;
  membershipType: "OWNER" | "MANAGER" | "STAFF" | "WORKER" | "MEMBER";
  status: "INVITED" | "PENDING" | "ACTIVE" | "SUSPENDED" | "REMOVED";
  joinedAt?: string | null;
  endedAt?: string | null;
  user?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    role?: string;
    employeeId?: string;
  } | null;
}

export interface ApiOrganization {
  id: string;
  organizationCode: string;
  name: string;
  type: "SERVICE_PROVIDER" | "MERCHANT" | "SUPPLIER";
  status: string;
  ownerUserId: string;
  profile?: {
    id?: string;
    organizationId?: string;
    legalName?: string;
    brandName?: string;
    description?: string;
    businessType?: string;
    registrationNumber?: string;
    taxInformation?: Record<string, unknown>;
    website?: string;
    logo?: string;
    verificationStatus?: string;
  } | null;
  memberCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiPartnership {
  id: string;
  organizationAId: string;
  organizationBId: string;
  organizationPairKey: string;
  partnershipType: string;
  status: "REQUESTED" | "ACCEPTED" | "REJECTED" | "SUSPENDED" | "TERMINATED";
  initiatedByUserId?: string;
  approvedByUserId?: string;
  requestedAt?: string;
  approvedAt?: string | null;
  endedAt?: string | null;
  metadata?: Record<string, unknown>;
  organizationA?: {
    id: string;
    name: string;
    type: string;
    organizationCode: string;
  } | null;
  organizationB?: {
    id: string;
    name: string;
    type: string;
    organizationCode: string;
  } | null;
}

export const profileApi = {
  async getProfile() {
    return apiFetch<ApiPersonalProfile>("/me/profile");
  },

  async updateProfile(data: Partial<ApiPersonalProfile>) {
    return apiFetch<{ message: string; data: ApiPersonalProfile }>("/me/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async getAddresses() {
    return apiFetch<ApiAddress[]>("/me/addresses");
  },

  async createAddress(data: {
    label: string;
    recipientName?: string;
    phone?: string;
    addressLine: string;
    province?: string;
    city: string;
    district?: string;
    village?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
    isDefault?: boolean;
  }) {
    return apiFetch<{ message: string; data: ApiAddress }>("/me/addresses", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateAddress(addressId: string, data: Partial<ApiAddress>) {
    return apiFetch<{ message: string; data: ApiAddress }>(`/me/addresses/${addressId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteAddress(addressId: string) {
    return apiFetch<{ message: string }>(`/me/addresses/${addressId}`, {
      method: "DELETE",
    });
  },

  // Upload User Personal Avatar (P11)
  async uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return apiFetch<{ photo_url?: string; avatar_url?: string; message: string }>("/profiles/me/avatar", {
      method: "POST",
      body: formData,
    });
  },

  // Request Sensitive Business Legal Field Change (P03 - NIB / NPWP only)
  async requestSensitiveChange(data: {
    target_type?: "USER" | "ORGANIZATION";
    target_id?: string;
    fields: Record<string, string>;
    reason: string;
  }) {
    return apiFetch<{ id: string; status: string }>("/profiles/change-requests", {
      method: "POST",
      body: JSON.stringify({
        target_type: data.target_type || "ORGANIZATION",
        target_id: data.target_id || "org-self",
        fields: data.fields,
        reason: data.reason,
      }),
    });
  },

  // Get Detail of Sensitive Change Request (P04)
  async getChangeRequest(id: string) {
    return apiFetch<any>(`/profiles/change-requests/${id}`);
  },
};

export const organizationApi = {
  async getOrganization(id: string) {
    return apiFetch<ApiOrganization>(`/organizations/${id}`);
  },

  async updateOrganization(id: string, data: {
    name?: string;
    legalName?: string;
    brandName?: string;
    description?: string;
    businessType?: string;
    registrationNumber?: string;
    taxInformation?: Record<string, unknown>;
    website?: string;
    logo?: string;
    address?: any;
    business_email?: string;
    business_phone?: string;
    phone?: string;
    email?: string;
    nib?: string;
    npwp?: string;
    picName?: string;
    picNik?: string;
    picPosition?: string;
    picData?: any;
    settlementBank?: {
      bankName?: string;
      accountNumber?: string;
      accountHolder?: string;
    };
    operational_status?: string;
    operationalStatus?: string;
    operational_hours?: any;
    operationalHours?: any;
    service_area?: any;
    serviceArea?: any;
    competencies?: any;
  }) {
    return apiFetch<{ message: string; data: ApiOrganization }>(`/organizations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async updateOperationalStatus(id: string, status: "ONLINE_ACCEPTING" | "BUSY_DELAYED" | "TEMPORARY_CLOSED" | string) {
    return apiFetch<{ message: string; data: any }>(`/organizations/${id}/operational-status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async getAddresses(orgId: string) {
    return apiFetch<ApiAddress[]>(`/organizations/${orgId}/addresses`);
  },

  async createAddress(orgId: string, data: {
    label: string;
    recipientName?: string;
    phone?: string;
    addressLine: string;
    province?: string;
    city: string;
    district?: string;
    postalCode?: string;
    latitude?: number;
    longitude?: number;
    isDefault?: boolean;
  }) {
    return apiFetch<{ message: string; data: ApiAddress }>(`/organizations/${orgId}/addresses`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateAddress(orgId: string, addressId: string, data: Partial<ApiAddress>) {
    return apiFetch<{ message: string; data: ApiAddress }>(`/organizations/${orgId}/addresses/${addressId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteAddress(orgId: string, addressId: string) {
    return apiFetch<{ message: string }>(`/organizations/${orgId}/addresses/${addressId}`, {
      method: "DELETE",
    });
  },

  async getContacts(orgId: string) {
    return apiFetch<ApiContact[]>(`/organizations/${orgId}/contacts`);
  },

  async createContact(orgId: string, data: {
    type: "EMAIL" | "PHONE" | "WHATSAPP";
    label?: string;
    value: string;
    isPrimary?: boolean;
  }) {
    return apiFetch<{ message: string; data: ApiContact }>(`/organizations/${orgId}/contacts`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updateContact(orgId: string, contactId: string, data: Partial<ApiContact>) {
    return apiFetch<{ message: string; data: ApiContact }>(`/organizations/${orgId}/contacts/${contactId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  async deleteContact(orgId: string, contactId: string) {
    return apiFetch<{ message: string }>(`/organizations/${orgId}/contacts/${contactId}`, {
      method: "DELETE",
    });
  },

  async getMembers(orgId: string) {
    return apiFetch<ApiMembership[]>(`/organizations/${orgId}/members`);
  },

  async inviteMember(orgId: string, data: {
    email: string;
    fullName?: string;
    phone?: string;
    membershipType?: string;
  }) {
    return apiFetch<{ message: string; data: { membership: ApiMembership; invitationUrl?: string } }>(
      `/organizations/${orgId}/members/invitations`,
      {
        method: "POST",
        body: JSON.stringify(data),
      }
    );
  },

  async updateMember(orgId: string, membershipId: string, data: {
    status?: "ACTIVE" | "SUSPENDED" | "REMOVED";
    membershipType?: string;
  }) {
    return apiFetch<{ message: string; data: ApiMembership }>(
      `/organizations/${orgId}/members/${membershipId}`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      }
    );
  },

  // Level 08: Organization Coverage
  async getCoverage(orgId: string) {
    return apiFetch<{
      coverageRadiusKm: number | null;
      serviceAreas: Array<{ type: string; code: string; name: string }>;
      status: "COVERED" | "NOT_CONFIGURED" | string;
    }>(`/organizations/${orgId}/coverage`);
  },

  async updateCoverage(orgId: string, data: {
    coverageRadiusKm?: number;
    serviceAreas?: Array<{ type: string; code: string; name: string } | string>;
  }) {
    return apiFetch<{
      message: string;
      data: {
        coverageRadiusKm: number | null;
        serviceAreas: Array<{ type: string; code: string; name: string }>;
      };
    }>(`/organizations/${orgId}/coverage`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // Level 08: Organization Availability
  async getAvailability(orgId: string) {
    return apiFetch<{
      status: "AVAILABLE" | "UNAVAILABLE";
      updatedAt?: string;
      updatedBy?: string;
    }>(`/organizations/${orgId}/availability`);
  },

  async updateAvailability(orgId: string, status: "AVAILABLE" | "UNAVAILABLE") {
    return apiFetch<{
      message: string;
      data: {
        status: "AVAILABLE" | "UNAVAILABLE";
        updatedAt: string;
        updatedBy?: string;
      };
    }>(`/organizations/${orgId}/availability`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  // Level 08: Organization Schedule
  async getSchedule(orgId: string) {
    return apiFetch<{
      ownerType: string;
      ownerId: string;
      timezone: string;
      weeklyHours: Array<{
        day: string;
        isOpen: boolean;
        windows: Array<{ start: string; end: string }>;
      }>;
      exceptions: Array<{
        date: string;
        isOpen: boolean;
        windows: Array<{ start: string; end: string }>;
        reason?: string;
      }>;
    }>(`/organizations/${orgId}/schedule`);
  },

  async updateSchedule(orgId: string, data: {
    timezone?: string;
    weeklyHours?: Array<{
      day: string;
      isOpen: boolean;
      windows: Array<{ start: string; end: string }>;
    }>;
    exceptions?: Array<{
      date: string;
      isOpen: boolean;
      windows: Array<{ start: string; end: string }>;
      reason?: string;
    }>;
  }) {
    return apiFetch<{
      message: string;
      data: any;
    }>(`/organizations/${orgId}/schedule`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};

export const partnershipApi = {
  async getPartnerships(filters?: { status?: string; partnershipType?: string }) {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== "ALL") params.set("status", filters.status);
    if (filters?.partnershipType) params.set("partnershipType", filters.partnershipType);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiFetch<ApiPartnership[]>(`/partnerships${qs}`);
  },

  async requestPartnership(data: {
    targetOrganizationId: string;
    organizationAId?: string;
    partnershipType?: string;
    scope?: string;
    notes?: string;
    productCategories?: string[];
  }) {
    return apiFetch<{ message: string; data: ApiPartnership }>("/partnerships", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async updatePartnership(id: string, data: {
    status: "ACCEPTED" | "REJECTED" | "SUSPENDED" | "TERMINATED";
    notes?: string;
  }) {
    return apiFetch<{ message: string; data: ApiPartnership }>(`/partnerships/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};

/* =========================================================================
   LEVEL 04 - INTERNAL ACCOUNT & ONBOARDING
   ========================================================================= */

export interface InternalEmployment {
  id: string;
  employeeId: string;
  department: string;
  position: string;
  employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT" | "INTERN" | string;
  startDate?: string | null;
  endDate?: string | null;
  managerUserId?: string | null;
  status: "PENDING_START" | "ACTIVE" | "SUSPENDED" | "OFFBOARDED";
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface OnboardingTask {
  id: string;
  code: string;
  title: string;
  description: string;
  required: boolean;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "WAIVED" | "BLOCKED";
  completedAt?: string | null;
  metadata?: Record<string, any>;
}

export interface OperationalReadiness {
  ready: boolean;
  status: "READY" | "NOT_READY";
  reason: string;
  checks: {
    accountActive: boolean;
    membershipActive: boolean;
    roleAssignmentValid: boolean;
    employmentActive: boolean;
    onboardingCompleted: boolean;
  };
}

export interface InternalOnboarding {
  id: string;
  userId: string;
  employmentId: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED" | "CANCELLED";
  progress: number;
  startedAt?: string | null;
  completedAt?: string | null;
  blockedReason?: string | null;
  tasks: OnboardingTask[];
  employment?: {
    id?: string;
    employeeId?: string;
    department?: string;
    position?: string;
    employmentType?: string;
    startDate?: string | null;
    status?: string;
  } | null;
  profile?: {
    id?: string;
    displayName?: string;
    bio?: string;
    avatar?: string;
    gender?: string;
    dateOfBirth?: string | null;
  } | null;
  user?: {
    id?: string;
    fullName?: string;
    email?: string;
    nik?: string;
    ktpFilePath?: string;
    emergencyContact?: {
      name?: string;
      phone?: string;
    } | null;
  } | null;
  readiness?: OperationalReadiness | null;
}

export interface InternalAccountSummary {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  employeeId: string;
  role: {
    code: string;
    name: string;
  };
  department: string;
  position: string;
  employmentType?: string;
  startDate?: string | null;
  accountStatus: string;
  employmentStatus: "INVITED" | "PENDING" | "PENDING_START" | "ACTIVE" | "SUSPENDED" | "OFFBOARDED" | string;
  onboardingStatus: "INVITED" | "NOT_STARTED" | "IN_PROGRESS" | "PENDING_REVIEW" | "REVISION_REQUIRED" | "REJECTED" | "COMPLETED" | "BLOCKED" | "CANCELLED" | string;
  readiness: "READY" | "NOT_READY" | string;
  readinessReason?: string;
  password?: string | null;
  password_status?: "PENDING_INVITATION" | "CREATED" | string;
  password_label?: string;
  createdAt?: string | null;
}

export interface InternalAccountDetail {
  identity: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
    status: string;
    password?: string | null;
    password_status?: "PENDING_INVITATION" | "CREATED" | string;
    password_label?: string;
    createdAt?: string | null;
    nik?: string;
    ktpFilePath?: string;
    emergencyContact?: {
      name?: string;
      phone?: string;
    } | null;
  };
  profile?: {
    displayName: string;
    bio?: string | null;
    avatar?: string | null;
    gender?: string | null;
    dateOfBirth?: string | null;
  } | null;
  role: {
    code: string;
    name: string;
    assignmentId?: string | null;
    assignmentStatus?: string | null;
  };
  membership?: {
    id: string;
    organizationId: string;
    membershipType: string;
    status: string;
  } | null;
  employment?: InternalEmployment | null;
  onboarding?: InternalOnboarding | null;
  readiness: OperationalReadiness;
}

export const internalAccountApi = {
  // GET /api/v1/internal/accounts
  async getAccounts(filters?: {
    role?: string;
    department?: string;
    employmentStatus?: string;
    onboardingStatus?: string;
    readiness?: string;
    search?: string;
  }) {
    const params = new URLSearchParams();
    if (filters?.role) params.set("role", filters.role);
    if (filters?.department) params.set("department", filters.department);
    if (filters?.employmentStatus) params.set("employmentStatus", filters.employmentStatus);
    if (filters?.onboardingStatus) params.set("onboardingStatus", filters.onboardingStatus);
    if (filters?.readiness) params.set("readiness", filters.readiness);
    if (filters?.search) params.set("search", filters.search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiFetch<{ stats: Record<string, number>; accounts: InternalAccountSummary[] }>(
      `/internal/accounts${qs}`
    );
  },

  // POST /api/v1/internal/accounts
  async createAccount(data: {
    fullName: string;
    email: string;
    phone?: string;
    employeeId?: string;
    roleCode: string;
    department?: string;
    position?: string;
    employmentType?: string;
    startDate?: string;
    managerUserId?: string;
  }) {
    const payload = {
      ...data,
      name: data.fullName,
      role: data.roleCode,
      employee_id: data.employeeId,
      department: data.department || "Operations",
    };
    return apiFetch<{
      account: InternalAccountSummary;
      invitationToken: string;
      invitationUrl: string;
      employeeId?: string;
      employee_id?: string;
    }>("/internal/accounts", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // GET /api/v1/internal/accounts/{id}
  async getAccount(id: string) {
    const res = await apiFetch<any>(`/internal/accounts/${id}`);
    const raw = res.data;
    if (raw && !raw.identity) {
      const roleObj = typeof raw.role === "object" && raw.role ? raw.role : { code: raw.role || raw.roleCode || "STAFF", name: raw.role || raw.roleCode || "STAFF" };
      return {
        ...res,
        data: {
          identity: {
            id: raw.id,
            fullName: raw.fullName || raw.name || "Staf Internal",
            email: raw.email,
            phone: raw.phone || "",
            status: raw.status || "ACTIVE",
            password: raw.password,
            createdAt: raw.createdAt,
            nik: raw.nik,
            ktpFilePath: raw.ktpFilePath,
            emergencyContact: null,
          },
          profile: {
            displayName: raw.fullName || raw.name || "Staf Internal",
            bio: null,
            avatar: raw.avatar || raw.photo_path || null,
            gender: raw.gender || null,
            dateOfBirth: raw.dateOfBirth || raw.birth_date || null,
          },
          role: roleObj,
          membership: null,
          employment: {
            id: "emp-" + raw.id,
            employeeId: raw.employeeId,
            department: raw.department || "Operations",
            position: raw.position || roleObj.code,
            employmentType: raw.employmentType || "FULL_TIME",
            startDate: raw.startDate,
            status: raw.status,
          },
          onboarding: {
            id: "onb-" + raw.id,
            status: raw.onboardingStatus || "COMPLETED",
            progress: raw.onboardingStatus === "COMPLETED" ? 100 : 50,
            tasks: [],
          },
          readiness: {
            ready: raw.readiness === "READY",
            status: raw.readiness || "READY",
            reason: raw.readiness === "READY" ? "Siap operasional" : "Dalam proses",
            checks: {
              accountActive: raw.status === "ACTIVE",
              membershipActive: true,
              roleAssignmentValid: true,
              employmentActive: true,
              onboardingCompleted: raw.onboardingStatus === "COMPLETED",
            },
          },
        } as unknown as InternalAccountDetail,
      };
    }
    return res as { data: InternalAccountDetail; message?: string };
  },

  // GET /api/v1/internal/accounts/{id}/invitation-link
  async getInvitationLink(id: string) {
    return apiFetch<{
      user_id: string;
      staff_id: string;
      name: string;
      email: string;
      role: string;
      invitation_token: string;
      invitation_url: string;
      expires_at: string;
      status: string;
    }>(`/internal/accounts/${id}/invitation-link`);
  },

  // POST /api/v1/internal/accounts/{id}/resend-invitation
  async resendInvitation(id: string) {
    return apiFetch<{
      user_id: string;
      staff_id: string;
      email: string;
      invitation_token: string;
      invitation_url: string;
      expires_at: string;
      delivery: {
        success: boolean;
        message_id?: string;
        state?: string;
      };
    }>(`/internal/accounts/${id}/resend-invitation`, {
      method: "POST",
    });
  },

  // POST /api/v1/internal/accounts/{id}/cancel-invitation
  async cancelInvitation(id: string) {
    return apiFetch<{
      user_id: string;
      status: string;
      message: string;
    }>(`/internal/accounts/${id}/cancel-invitation`, {
      method: "POST",
    });
  },

  // PATCH /api/v1/internal/accounts/{id}/employment
  async updateEmployment(
    id: string,
    data: {
      department?: string;
      position?: string;
      employmentType?: string;
      startDate?: string;
      managerUserId?: string;
      metadata?: Record<string, unknown>;
    }
  ) {
    return apiFetch<{ message: string; data: InternalEmployment }>(
      `/internal/accounts/${id}/employment`,
      {
        method: "PATCH",
        body: JSON.stringify(data),
      }
    );
  },

  // GET /api/v1/internal/accounts/{id}/onboarding
  async getOnboarding(id: string = "me") {
    return apiFetch<InternalOnboarding>(`/internal/accounts/${id}/onboarding`);
  },

  // PATCH /api/v1/internal/accounts/{id}/onboarding/tasks/{taskId}
  async completeTask(
    id: string = "me",
    taskId: string,
    action: string = "COMPLETE",
    payload?: Record<string, unknown>
  ) {
    return apiFetch<InternalOnboarding>(
      `/internal/accounts/${id}/onboarding/tasks/${taskId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ action, payload }),
      }
    );
  },

  // POST /api/v1/internal/accounts/{id}/onboarding/complete
  async completeOnboarding(id: string = "me") {
    return apiFetch<InternalOnboarding>(
      `/internal/accounts/${id}/onboarding/complete`,
      {
        method: "POST",
      }
    );
  },

  // POST /api/v1/internal/accounts/{id}/employment/suspend
  async suspendEmployment(id: string, reason?: string) {
    return apiFetch<InternalEmployment>(
      `/internal/accounts/${id}/employment/suspend`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      }
    );
  },

  // POST /api/v1/internal/accounts/{id}/employment/offboard
  async offboardEmployment(id: string, reason?: string) {
    return apiFetch<InternalEmployment>(
      `/internal/accounts/${id}/employment/offboard`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      }
    );
  },

  // DELETE /api/v1/internal/accounts/{id}
  async deleteAccount(id: string) {
    return apiFetch<{ message: string }>(`/internal/accounts/${id}`, {
      method: "DELETE",
    });
  },

  // CR-03 Staff Onboarding Specific Endpoints
  // GET /api/v1/staff/onboarding/me
  async getMyOnboarding() {
    return apiFetch<{
      id: string;
      user_id: string;
      status: string;
      onboarding_status: string;
      revision_notes?: string | null;
      rejection_reason?: string | null;
      progress: number;
      readiness: "READY" | "NOT_READY";
      readiness_status: "READY" | "NOT_READY";
      employee: {
        employee_id: string;
        email: string;
        role: string;
        role_name: string;
        department: string;
        position: string;
      };
      profile: {
        display_name: string;
        legal_name: string;
        gender?: string;
        birth_date?: string;
        phone: string;
        photo_path?: string;
      };
      berkas: {
        nik?: string;
        nik_masked?: string;
        verification_status: string;
        document_count: number;
        ktp_url?: string;
        documents: Array<{ id: string; type: string; mime: string; size_bytes: number; download_url?: string; preview_url?: string }>;
      };
      steps: Array<{
        id: string;
        key: string;
        code: string;
        title: string;
        status: string;
        completed: boolean;
        document_version?: string;
        evidence_document_id?: string;
        completed_at?: string;
      }>;
    }>("/staff/onboarding/me");
  },

  // PATCH /api/v1/staff/onboarding/profile
  async completeProfileStep(data: {
    display_name: string;
    legal_name?: string;
    gender?: string;
    birth_date?: string;
    phone?: string;
    photo_path?: string;
  }) {
    return apiFetch<{
      step: string;
      status: string;
      profile: {
        display_name: string;
        legal_name: string;
        gender?: string;
        birth_date?: string;
        phone: string;
        photo_path?: string;
      };
    }>("/staff/onboarding/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/staff/onboarding/kyc (Pengecekan Berkas)
  async completeKycStep(data: { nik?: string; file?: File; document_id?: string } | FormData) {
    if (data instanceof FormData) {
      return apiFetch<{
        step: string;
        label: string;
        status: string;
        nik_masked: string;
        verification_request_id: string;
      }>("/staff/onboarding/kyc", {
        method: "POST",
        body: data,
      });
    }

    const formData = new FormData();
    if (data.nik) formData.append("nik", data.nik);
    if (data.file) formData.append("file", data.file);
    if (data.document_id) formData.append("document_id", data.document_id);

    return apiFetch<{
      step: string;
      label: string;
      status: string;
      nik_masked: string;
      verification_request_id: string;
    }>("/staff/onboarding/kyc", {
      method: "POST",
      body: formData,
    });
  },

  // POST /api/v1/staff/onboarding/nda
  async completeNdaStep(data: { nda_version: string; accepted: boolean }) {
    return apiFetch<{
      step: string;
      status: string;
      nda_version: string;
      completed_at: string;
    }>("/staff/onboarding/nda", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/staff/onboarding/confirm-access
  async confirmAccessStep(data: { accepted: boolean; acknowledged_permission_version?: number }) {
    return apiFetch<{
      step: string;
      status: string;
      message: string;
    }>("/staff/onboarding/confirm-access", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/staff/onboarding/submit
  async submitOnboarding() {
    return apiFetch<{
      id: string;
      status: string;
      message: string;
    }>("/staff/onboarding/submit", {
      method: "POST",
    });
  },
};

/* =========================================================================
   LEVEL 05: GOVERNANCE & POLICY API CLIENTS
   ========================================================================= */

export interface ApiPolicyDefinition {
  _id: string;
  code: string;
  domain: string;
  policyType: string;
  name: string;
  description?: string;
  ownerRole?: string;
  approvalRole?: string;
  scope?: { type: string; id: string | null };
  status: string;
  currentVersionId?: string;
  currentVersion?: ApiPolicyVersion;
  versions?: ApiPolicyVersion[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiPolicyVersion {
  _id: string;
  policyDefinitionId: string;
  version: string;
  status: string;
  effectiveFrom?: string;
  effectiveUntil?: string | null;
  scope?: { type: string; id: string | null };
  configuration: Record<string, unknown>;
  configurationDigest?: string;
  immutable?: boolean;
  createdBy?: string;
  createdAt?: string;
}

export interface ApiPolicyProposal {
  _id: string;
  id?: string;
  proposalCode: string;
  policyDefinitionId: string;
  policyDefinition?: ApiPolicyDefinition;
  baseVersionId?: string | null;
  proposedVersionId?: string | null;
  proposedVersion?: ApiPolicyVersion;
  status: string;
  submittedBy?: string;
  submittedAt?: string;
  proposedBy?: string;
  effectiveFrom?: string;
  reason: string;
  notes?: string | null;
  proposedConfiguration: Record<string, unknown>;
  impactPreview?: Record<string, unknown>;
  proposalType?: "SINGLE" | "COMBINED_AFFILIATE_PACKAGE";
  policyType?: string;
  currentValue?: number;
  proposedValue?: number;
  difference?: number;
  unit?: string;
  rejectionReason?: string | null;
  submitterName?: string;
  atomicGroupId?: string | null;
  packageProposals?: ApiPolicyProposal[];
  approvals?: Array<{
    _id: string;
    decision: string;
    decidedBy: string;
    decidedAt: string;
    reason?: string | null;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiTaxonomyCategory {
  _id: string;
  id?: string;
  code: string;
  name: string;
  normalizedName?: string;
  description?: string;
  status: string;
  iconName?: string;
  sortOrder?: number;
  subcategories?: ApiTaxonomySubcategory[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiTaxonomySubcategory {
  _id: string;
  id?: string;
  categoryId: string;
  category?: ApiTaxonomyCategory;
  code: string;
  name: string;
  normalizedName?: string;
  description?: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiTaxonomyRequest {
  _id: string;
  requestCode: string;
  domain: string;
  requestType: string;
  providerOrganizationId: string;
  requestedCategoryId: string;
  category?: ApiTaxonomyCategory;
  requestedName: string;
  normalizedName?: string;
  reason: string;
  notes?: string | null;
  status: string;
  adminReview?: {
    reviewedBy?: string;
    reviewedAt?: string;
    decision?: string;
    reason?: string | null;
  } | null;
  ceoReview?: {
    reviewedBy?: string;
    reviewedAt?: string;
    decision?: string;
    reason?: string | null;
  } | null;
  publishedSubcategoryId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiTaxonomyAnalytics {
  period: string;
  totalCategories: number;
  totalSubcategories: number;
  totalProviderMasterServices: number;
  activeProviders: number;
  validServiceOrders: number;
  pendingRequests: number;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryCode: string;
    categoryName: string;
    subcategoryCount: number;
    masterServiceCount: number;
    orderVolume: number;
    status: string;
  }>;
  generatedAt: string;
}

export const governanceApi = {
  // GET /api/v1/governance/policies
  async getPolicies(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<ApiPolicyDefinition[]>(`/governance/policies${qs}`);
  },

  // GET /api/v1/governance/policies/{id}
  async getPolicy(id: string) {
    return apiFetch<ApiPolicyDefinition>(`/governance/policies/${id}`);
  },

  // GET /api/v1/governance/policies/{id}/versions
  async getPolicyVersions(id: string) {
    return apiFetch<ApiPolicyVersion[]>(`/governance/policies/${id}/versions`);
  },

  // GET /api/v1/governance/policies/effective
  async getEffectivePolicy(type: string, atDate?: string, scopeType?: string, scopeId?: string) {
    const params: Record<string, string> = { type };
    if (atDate) params.atDate = atDate;
    if (scopeType) params.scopeType = scopeType;
    if (scopeId) params.scopeId = scopeId;
    const qs = "?" + new URLSearchParams(params).toString();
    return apiFetch<Record<string, unknown>>(`/governance/policies/effective${qs}`);
  },

  // GET /api/v1/governance/proposals
  async getProposals(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<ApiPolicyProposal[]>(`/governance/proposals${qs}`);
  },

  // GET /api/v1/governance/proposals/{id}
  async getProposal(id: string) {
    return apiFetch<ApiPolicyProposal>(`/governance/proposals/${id}`);
  },

  // GET /api/v1/governance/policies/effective?policyType=TAX (System Tax V2)
  async getEffectiveTaxPolicy(atDate?: string) {
    const qs = atDate ? `?policyType=TAX&atDate=${encodeURIComponent(atDate)}` : "?policyType=TAX";
    return apiFetch<{
      status: "NOT_USED" | "USED";
      taxStatus: "NOT_USED" | "USED";
      taxType: string;
      calculationType: string;
      rate: number | null;
      taxBasis: string;
      activeRule: string;
      effectiveFrom?: string | null;
      version?: string | null;
      configurationDigest?: string;
      configuration?: {
        status?: "NOT_USED" | "USED";
        rate?: number | null;
        taxType?: string;
        calculationType?: string;
        taxBasis?: string;
        enabled?: boolean;
      };
    }>(`/governance/policies/effective${qs}`);
  },

  // POST /api/v1/governance/proposals
  async createProposal(data: {
    proposalType?: "SINGLE" | "COMBINED_AFFILIATE_PACKAGE";
    policyDefinitionId?: string;
    policyType?: string;
    proposedConfiguration?: Record<string, unknown>;
    configuration?: Record<string, unknown>;
    effectiveFrom: string;
    reason: string;
    notes?: string;
    impactPreview?: Record<string, unknown>;
    atomicGroupId?: string;
    affiliateFee?: { value: number; calculationType?: string; currency?: string };
    providerReward?: { value: number; calculationType?: string; currency?: string };
    workerReward?: { value: number; calculationType?: string; currency?: string };
  }) {
    return apiFetch<ApiPolicyProposal>("/governance/proposals", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/governance/proposals (Tax Proposal Helper)
  async createTaxProposal(data: {
    effectiveFrom: string;
    reason: string;
    notes?: string;
    rate: number;
    taxType?: string;
    taxBasis?: string;
    calculationType?: string;
  }) {
    return apiFetch<ApiPolicyProposal>("/governance/proposals", {
      method: "POST",
      body: JSON.stringify({
        policyType: "TAX",
        effectiveFrom: data.effectiveFrom,
        reason: data.reason,
        notes: data.notes,
        configuration: {
          enabled: true,
          status: "USED",
          taxType: data.taxType || "PPN",
          calculationType: data.calculationType || "PERCENTAGE",
          rate: data.rate,
          taxBasis: data.taxBasis || "SERVICE_PRICE",
        },
      }),
    });
  },

  // PATCH /api/v1/governance/proposals/{id}
  async updateProposal(id: string, data: Partial<{
    proposedConfiguration: Record<string, unknown>;
    effectiveFrom: string;
    reason: string;
    notes?: string;
    impactPreview?: Record<string, unknown>;
  }>) {
    return apiFetch<ApiPolicyProposal>(`/governance/proposals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/governance/proposals/{id}/submit
  async submitProposal(id: string) {
    return apiFetch<{ proposalId: string; status: string; submittedAt: string }>(
      `/governance/proposals/${id}/submit`,
      { method: "POST" }
    );
  },

  // POST /api/v1/governance/proposals/{id}/approve
  async approveProposal(id: string, notes?: string) {
    return apiFetch<Record<string, unknown>>(`/governance/proposals/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    });
  },

  // POST /api/v1/governance/proposals/{id}/reject
  async rejectProposal(id: string, reason: string) {
    return apiFetch<Record<string, unknown>>(`/governance/proposals/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // GET /api/v1/governance/audit
  async getAuditLogs(params?: Record<string, string>) {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return apiFetch<Array<Record<string, unknown>>>(`/governance/audit${qs}`);
  },

  // GET /api/v1/governance/schedules
  async getSchedules() {
    return apiFetch<Array<Record<string, unknown>>>("/governance/schedules");
  },
};

export type {
  PlatformPolicyConfiguration,
  PlatformPolicyVersion,
  PlatformPolicyChangePayload,
} from "@/types/domain";

/**
 * ============================================================================
 * PLATFORM POLICY API (CEO-OWNED UNIFIED MODEL - HARDENED LEVEL 05)
 * Canonical endpoints for CEO and Finance.
 * ============================================================================
 */
export const platformPolicyApi = {
  // GET /api/v1/platform-policy (Active policy snapshot)
  async getPlatformPolicy() {
    return apiFetch<{
      id: string;
      version: string;
      status: "ACTIVE" | "SCHEDULED" | "SUPERSEDED" | "CANCELLED";
      effectiveFrom: string;
      effectiveUntil?: string | null;
      configuration: {
        applicationFee: { calculationType: string; value: number; currency?: string };
        affiliateFee: { calculationType: string; value: number; basis?: string };
        providerReward: { calculationType: string; value: number };
        workerReward: { calculationType: string; value: number };
        tax: {
          enabled: boolean;
          status: "NOT_USED" | "USED";
          taxType: string;
          calculationType: string;
          rate: number | null;
          taxBasis: string;
        };
      };
      configurationDigest: string;
      changeReason: string;
      notes?: string;
      createdBy: string;
      createdAt: string;
      appliedBy: string;
      appliedAt: string;
    }>("/platform-policy");
  },

  async getActivePolicy() {
    return this.getPlatformPolicy();
  },

  // POST /api/v1/platform-policy (Apply policy - CEO only)
  async applyPlatformPolicy(payload: {
    effectiveMode: "IMMEDIATE" | "SCHEDULED";
    effectiveFrom?: string;
    changeReason: string;
    notes?: string;
    changes: {
      applicationFee?: { calculationType?: string; value?: number; currency?: string };
      affiliateFee?: { calculationType?: string; value?: number; basis?: string };
      providerReward?: { calculationType?: string; value?: number };
      workerReward?: { calculationType?: string; value?: number };
      tax?: {
        enabled?: boolean;
        status?: "NOT_USED" | "USED";
        rate?: number | null;
        taxType?: string;
        taxBasis?: string;
      };
    };
  }) {
    return apiFetch<{
      id: string;
      version: string;
      status: string;
      effectiveFrom: string;
      configuration: Record<string, unknown>;
      configurationDigest: string;
      changeReason: string;
      notes?: string;
      appliedBy: string;
      appliedAt: string;
    }>("/platform-policy", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async applyPolicy(payload: {
    effectiveMode: "IMMEDIATE" | "SCHEDULED";
    effectiveFrom?: string;
    changeReason: string;
    notes?: string;
    changes: {
      applicationFee?: { calculationType?: string; value?: number; currency?: string };
      affiliateFee?: { calculationType?: string; value?: number; basis?: string };
      providerReward?: { calculationType?: string; value?: number };
      workerReward?: { calculationType?: string; value?: number };
      tax?: {
        enabled?: boolean;
        status?: "NOT_USED" | "USED";
        rate?: number | null;
        taxType?: string;
        taxBasis?: string;
      };
    };
  }) {
    return this.applyPlatformPolicy(payload);
  },

  // GET /api/v1/platform-policy/scheduled (Single active future scheduled deployment)
  async getScheduledPlatformPolicy() {
    return apiFetch<{
      id: string;
      version: string;
      status: "SCHEDULED";
      effectiveFrom: string;
      configuration: {
        applicationFee: { calculationType: string; value: number; currency?: string };
        affiliateFee: { calculationType: string; value: number; basis?: string };
        providerReward: { calculationType: string; value: number };
        workerReward: { calculationType: string; value: number };
        tax: {
          enabled: boolean;
          status: "NOT_USED" | "USED";
          taxType: string;
          calculationType: string;
          rate: number | null;
          taxBasis: string;
        };
      };
      configurationDigest: string;
      changeReason: string;
      notes?: string;
      createdBy: string;
      createdAt: string;
      appliedBy: string;
      appliedAt: string;
    } | null>("/platform-policy/scheduled");
  },

  async getScheduledPolicy() {
    return this.getScheduledPlatformPolicy();
  },

  // GET /api/v1/platform-policy/history (Full chronological policy audit)
  async getPlatformPolicyHistory() {
    return apiFetch<
      Array<{
        id: string;
        version: string;
        status: "ACTIVE" | "SCHEDULED" | "SUPERSEDED" | "CANCELLED";
        effectiveFrom: string;
        effectiveUntil?: string | null;
        configuration: Record<string, unknown>;
        configurationDigest: string;
        changeReason: string;
        notes?: string;
        appliedBy: string;
        appliedAt: string;
      }>
    >("/platform-policy/history");
  },

  async getPolicyHistory() {
    return this.getPlatformPolicyHistory();
  },

  // GET /api/v1/platform-policy/{version} (Version details)
  async getPlatformPolicyVersion(version: string) {
    return apiFetch<{
      id: string;
      version: string;
      status: string;
      effectiveFrom: string;
      configuration: Record<string, unknown>;
      configurationDigest: string;
      changeReason: string;
      notes?: string;
      appliedBy: string;
      appliedAt: string;
    }>(`/platform-policy/${version}`);
  },
};

export interface ApiCategoryMaster {
  id: string;
  code: "PRODUK" | "JASA";
  name: string;
  status: "ACTIVE";
  sort_order: number;
  accessible?: boolean;
}

export interface ApiCategoryNode {
  id: string;
  master_id: string;
  master_code: "PRODUK" | "JASA";
  name: string;
  code: string;
  description: string | null;
  icon_name: string | null;
  status: "ACTIVE" | "INACTIVE";
  effective_active: boolean;
  sort_order: number;
  lock_version: number;
  subcategories_count?: number;
  subcategories?: ApiSubcategoryNode[];
  created_at: string;
  updated_at: string;
}

export interface ApiSubcategoryNode {
  id: string;
  category_id: string;
  master_id: string;
  master_code: "PRODUK" | "JASA";
  name: string;
  code: string;
  description: string | null;
  icon_name: string | null;
  status: "ACTIVE" | "INACTIVE";
  effective_active: boolean;
  sort_order: number;
  lock_version: number;
  category_name?: string;
  created_at: string;
  updated_at: string;
}

export interface ApiCategoryTreeBranch {
  id: string;
  code: "PRODUK" | "JASA";
  name: string;
  status: "ACTIVE";
  sort_order: number;
  categories: ApiCategoryNode[];
}

export interface ApiCategorySuggestion {
  id: string;
  request_number: string;
  master_code: "PRODUK" | "JASA";
  request_type: "CATEGORY" | "SUBCATEGORY";
  suggested_name: string;
  proposed_parent_category_id: string | null;
  reason: string;
  business_context: string | null;
  status: "NEW" | "PROCESSING" | "APPROVED" | "FULFILLED" | "PUBLISHED" | "REJECTED";
  submitted_by_user_id: string;
  submitted_by_organization_id: string | null;
  submitted_by_role: string;
  submitted_by_name?: string;
  admin_notes: string | null;
  review_reason: string | null;
  rejection_reason?: string | null;
  fulfilled_node: { node_type: "CATEGORY" | "SUBCATEGORY"; node_id: string } | null;
  duplicate_of_request_id: string | null;
  reviewed_by_user_id: string | null;
  reviewed_at: string | null;
  lock_version: number;
  created_at: string;
  updated_at: string;
}

export interface ApiCategoryAuditLog {
  id: string;
  actor_user_id: string;
  actor_role: string;
  actor_name?: string;
  action: string;
  entity_type: "CATEGORY" | "SUBCATEGORY" | "CATEGORY_REQUEST";
  entity_id: string;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  old_safe_snapshot?: Record<string, unknown> | null;
  new_safe_snapshot?: Record<string, unknown> | null;
  reason: string | null;
  ip_address?: string | null;
  occurred_at?: string;
  created_at?: string;
}

const taxonomyReadCache = new Map<string, { expiresAt: number; data: any }>();
const taxonomyInFlight = new Map<string, Promise<any>>();

function clearTaxonomyReadCache() {
  taxonomyReadCache.clear();
  taxonomyInFlight.clear();
}

async function cachedTaxonomyFetch<T>(cacheKey: string, fetcher: () => Promise<T>, ttlMs = 60_000): Promise<T> {
  const now = Date.now();
  const cached = taxonomyReadCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }
  const existing = taxonomyInFlight.get(cacheKey);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = fetcher()
    .then((res) => {
      taxonomyReadCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, data: res });
      return res;
    })
    .finally(() => {
      taxonomyInFlight.delete(cacheKey);
    });
  taxonomyInFlight.set(cacheKey, promise);
  return promise;
}

export const taxonomyApi = {
  // C01: GET /api/v1/category-masters (Roots: PRODUK / JASA)
  async getMasters() {
    return apiFetch<ApiCategoryMaster[]>("/category-masters");
  },

  // C02: GET /api/v1/categories/tree
  async getTree(params?: { master_code?: "PRODUK" | "JASA" }) {
    const qs = params?.master_code ? `?master_code=${params.master_code}` : "";
    return apiFetch<ApiCategoryTreeBranch[]>(`/categories/tree${qs}`);
  },

  // C03: GET /api/v1/categories
  async getCategories(params?: {
    master_code?: string;
    master?: string;
    status?: string;
    search?: string;
    limit?: number;
    include_inactive?: boolean;
  }) {
    const query = new URLSearchParams();
    const masterVal = params?.master || params?.master_code;
    if (masterVal) {
      query.set("master", masterVal);
      query.set("master_code", masterVal);
    }
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    if (params?.include_inactive) query.set("include_inactive", "1");
    const limit = params?.limit ?? 100;
    query.set("limit", String(limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    if (!params?.search && !params?.include_inactive) {
      return cachedTaxonomyFetch(`categories:${qs}`, () => apiFetch<ApiCategoryNode[]>(`/categories${qs}`));
    }
    return apiFetch<ApiCategoryNode[]>(`/categories${qs}`);
  },

  // C04: GET /api/v1/categories/{id}
  async getCategory(id: string) {
    return apiFetch<ApiCategoryNode>(`/categories/${id}`);
  },

  // C05: POST /api/v1/categories (Admin Operations)
  async createCategory(data: {
    master_id: string;
    name: string;
    description?: string;
    icon_name?: string;
  }) {
    clearTaxonomyReadCache();
    return apiFetch<ApiCategoryNode>("/categories", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // C06: PATCH /api/v1/categories/{id} (Admin Operations)
  async updateCategory(
    id: string,
    data: {
      name?: string;
      description?: string;
      icon_name?: string;
    },
    lockVersion: number = 1
  ) {
    clearTaxonomyReadCache();
    return apiFetch<ApiCategoryNode>(`/categories/${id}`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(data),
    });
  },

  // C07: PATCH /api/v1/categories/{id}/status (Admin Operations)
  async changeCategoryStatus(
    id: string,
    status: "ACTIVE" | "INACTIVE",
    reason?: string,
    lockVersion?: number
  ) {
    const headers: Record<string, string> = {};
    if (lockVersion !== undefined) {
      headers["If-Match"] = String(lockVersion);
    }
    clearTaxonomyReadCache();
    return apiFetch<ApiCategoryNode>(`/categories/${id}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ status, reason }),
    });
  },

  // C08: DELETE /api/v1/categories/{id} (Guarded Hard Delete)
  async deleteCategory(id: string, lockVersion?: number, reason?: string) {
    const headers: Record<string, string> = {};
    if (lockVersion !== undefined) {
      headers["If-Match"] = String(lockVersion);
    }
    clearTaxonomyReadCache();
    return apiFetch<{ message: string; data: { category_id: string } }>(`/categories/${id}`, {
      method: "DELETE",
      headers,
      body: JSON.stringify({ reason: reason || "Penghapusan kategori oleh Administrator Operasional." }),
    });
  },

  // S01: GET /api/v1/subcategories
  async getSubcategories(params?: {
    category_id?: string;
    master_code?: string;
    master?: string;
    status?: string;
    search?: string;
    limit?: number;
    include_inactive?: boolean;
  }) {
    const query = new URLSearchParams();
    if (params?.category_id) query.set("category_id", params.category_id);
    const masterVal = params?.master || params?.master_code;
    if (masterVal) {
      query.set("master", masterVal);
      query.set("master_code", masterVal);
    }
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    if (params?.include_inactive) query.set("include_inactive", "1");
    const limit = params?.limit ?? 100;
    query.set("limit", String(limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    if (!params?.search && !params?.include_inactive) {
      return cachedTaxonomyFetch(`subcategories:${qs}`, () => apiFetch<ApiSubcategoryNode[]>(`/subcategories${qs}`));
    }
    return apiFetch<ApiSubcategoryNode[]>(`/subcategories${qs}`);
  },

  // S02: GET /api/v1/subcategories/{id}
  async getSubcategory(id: string) {
    return apiFetch<ApiSubcategoryNode>(`/subcategories/${id}`);
  },

  // S03: POST /api/v1/subcategories (Admin Operations)
  async createSubcategory(data: {
    category_id: string;
    name: string;
    description?: string;
    icon_name?: string;
  }) {
    clearTaxonomyReadCache();
    return apiFetch<ApiSubcategoryNode>("/subcategories", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // S04: PATCH /api/v1/subcategories/{id} (Admin Operations)
  async updateSubcategory(
    id: string,
    data: {
      name?: string;
      description?: string;
      icon_name?: string;
    },
    lockVersion: number = 1
  ) {
    clearTaxonomyReadCache();
    return apiFetch<ApiSubcategoryNode>(`/subcategories/${id}`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(data),
    });
  },

  // S05: PATCH /api/v1/subcategories/{id}/status (Admin Operations)
  async changeSubcategoryStatus(
    id: string,
    status: "ACTIVE" | "INACTIVE",
    reason?: string,
    lockVersion?: number
  ) {
    const headers: Record<string, string> = {};
    if (lockVersion !== undefined) {
      headers["If-Match"] = String(lockVersion);
    }
    clearTaxonomyReadCache();
    return apiFetch<ApiSubcategoryNode>(`/subcategories/${id}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ status, reason }),
    });
  },

  // S06: DELETE /api/v1/subcategories/{id} (Guarded Hard Delete)
  async deleteSubcategory(id: string, lockVersion?: number, reason?: string) {
    const headers: Record<string, string> = {};
    if (lockVersion !== undefined) {
      headers["If-Match"] = String(lockVersion);
    }
    clearTaxonomyReadCache();
    return apiFetch<{ message: string; data: { subcategory_id: string } }>(`/subcategories/${id}`, {
      method: "DELETE",
      headers,
      body: JSON.stringify({ reason: reason || "Penghapusan subkategori oleh Administrator Operasional." }),
    });
  },

  // R01: GET /api/v1/category-requests
  async getRequests(params?: {
    status?: string;
    master_code?: string;
    search?: string;
  }) {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return apiFetch<ApiCategorySuggestion[]>(`/category-requests${qs}`);
  },

  // R02: GET /api/v1/category-requests/{id}
  async getRequest(id: string) {
    return apiFetch<ApiCategorySuggestion>(`/category-requests/${id}`);
  },

  // R03: POST /api/v1/category-requests (Merchant, Provider, Supplier)
  async submitRequest(data: {
    master_code: "PRODUK" | "JASA";
    request_type: "CATEGORY" | "SUBCATEGORY";
    suggested_name: string;
    proposed_parent_category_id?: string | null;
    reason: string;
    business_context?: string;
  }) {
    return apiFetch<ApiCategorySuggestion>("/category-requests", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // R04: PATCH /api/v1/category-requests/{id}/review (Admin Operations)
  async reviewRequest(
    id: string,
    data: {
      to_status: "PROCESSING" | "APPROVED" | "FULFILLED" | "REJECTED";
      review_reason?: string;
      duplicate_of_request_id?: string | null;
      fulfilled_node?: {
        node_type: "CATEGORY" | "SUBCATEGORY";
        node_id: string;
      } | null;
    },
    lockVersion: number = 1
  ) {
    return apiFetch<ApiCategorySuggestion>(`/category-requests/${id}/review`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(data),
    });
  },

  // A01: GET /api/v1/category-audit (Admin & CEO Oversight)
  async getAuditLogs(params?: {
    entity_type?: string;
    entity_id?: string;
    actor_user_id?: string;
    limit?: number;
  }) {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return apiFetch<ApiCategoryAuditLog[]>(`/category-audit${qs}`);
  },

  // Backward-compatibility aliases
  async activateCategory(id: string, lockVersion: number = 1) {
    return this.changeCategoryStatus(id, "ACTIVE", "Diaktifkan kembali oleh Admin", lockVersion);
  },
  async deactivateCategory(id: string, lockVersion: number = 1) {
    return this.changeCategoryStatus(id, "INACTIVE", "Dinonaktifkan oleh Admin", lockVersion);
  },
  async activateSubcategory(id: string, lockVersion: number = 1) {
    return this.changeSubcategoryStatus(id, "ACTIVE", "Diaktifkan kembali oleh Admin", lockVersion);
  },
  async deactivateSubcategory(id: string, lockVersion: number = 1) {
    return this.changeSubcategoryStatus(id, "INACTIVE", "Dinonaktifkan oleh Admin", lockVersion);
  },
  async clearSubcategories() {
    return { success: true, message: "Cleared" };
  },
  async clearRequests(_statuses?: string[]) {
    return { success: true, message: "Cleared" };
  },
  async notifyProviderRequest(id: string, decision: "APPROVED" | "REJECTED", notes?: string) {
    return this.reviewRequest(id, {
      to_status: decision === "APPROVED" ? "FULFILLED" : "REJECTED",
      review_reason: notes,
    });
  },
  async publishRequest(id: string) {
    return { success: true, message: "Published", id };
  },
  async approveRequest(id: string, reason?: string) {
    return this.reviewRequest(id, {
      to_status: "FULFILLED",
      review_reason: reason,
    });
  },
  async rejectRequest(id: string, reason: string) {
    return this.reviewRequest(id, {
      to_status: "REJECTED",
      review_reason: reason,
    });
  },
  async bulkDeleteCategories(ids: string[]) {
    await Promise.all(ids.map((id) => this.deleteCategory(id)));
    return { success: true, message: "Bulk deleted" };
  },
  async getAnalytics(period?: string) {
    const qs = period ? `?period=${period}` : "";
    return apiFetch<ApiTaxonomyAnalytics>(`/taxonomy/analytics${qs}`);
  },

  // B01: GET /api/v1/brands
  async getBrands(params?: { status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    const qs = query.toString() ? `?${query.toString()}` : "";
    if (!params?.search) {
      return cachedTaxonomyFetch(`brands:${qs}`, () => apiFetch<import("@/types/domain").ApiBrand[]>(`/brands${qs}`));
    }
    return apiFetch<import("@/types/domain").ApiBrand[]>(`/brands${qs}`);
  },

  // B02: POST /api/v1/brands
  async createBrand(data: {
    name: string;
    logo_url?: string;
    description?: string;
    status?: "ACTIVE" | "INACTIVE";
  }) {
    clearTaxonomyReadCache();
    return apiFetch<import("@/types/domain").ApiBrand>("/brands", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // B03: PATCH /api/v1/brands/{id}
  async updateBrand(
    id: string,
    data: {
      name?: string;
      logo_url?: string;
      description?: string;
      status?: "ACTIVE" | "INACTIVE";
    }
  ) {
    clearTaxonomyReadCache();
    return apiFetch<import("@/types/domain").ApiBrand>(`/brands/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // B04: DELETE /api/v1/brands/{id}
  async deleteBrand(id: string) {
    clearTaxonomyReadCache();
    return apiFetch<{ message: string }>(`/brands/${id}`, {
      method: "DELETE",
    });
  },
};

export const categoryServiceApi = taxonomyApi;

export interface DatabaseStats {
  totalUsers: number;
  totalCategories: number;
  totalTaxonomyCategories: number;
  totalServiceCategories: number;
  totalSubcategories: number;
  totalTaxonomySubcategories: number;
  totalServiceSubcategories: number;
  totalOrders: number;
  totalApplications: number;
  totalOrganizations: number;
  totalMemberships: number;
  totalEmployments: number;
  ceoAccount: {
    fullName: string;
    email: string;
    role: string;
    exists: boolean;
  };
}

export interface DatabaseCleanResult {
  success: boolean;
  message: string;
  stats: {
    deletedUsersCount: number;
    deletedSubcategoriesCount: number;
    remainingUsersCount: number;
    preservedCategoriesCount: number;
  };
  preservedAccount: {
    fullName: string;
    email: string;
    passwordHint: string;
    role: string;
    status: string;
  };
}

export const executiveApi = {
  // GET /api/v1/executive/database/stats
  async getDatabaseStats() {
    return apiFetch<DatabaseStats>("/executive/database/stats");
  },

  // POST /api/v1/executive/database/clean
  async cleanDatabase(confirmText: string) {
    return apiFetch<DatabaseCleanResult>("/executive/database/clean", {
      method: "POST",
      body: JSON.stringify({ confirmText }),
    });
  },
};

export interface PaymentConfigResponse {
  message: string;
  data: Record<string, {
    _id?: string;
    code: string;
    type: string;
    name: string;
    configuration: Record<string, unknown>;
    status?: string;
    isDummy?: boolean;
    updatedAt?: string;
  }>;
}

export const paymentConfigApi = {
  // GET /api/v1/finance/payment-configuration
  async getConfigurations() {
    return apiFetch<PaymentConfigResponse>("/finance/payment-configuration");
  },

  // POST /api/v1/finance/payment-configuration/{code}
  async saveConfiguration(code: string, payload: {
    type?: string;
    name?: string;
    configuration: Record<string, unknown>;
    status?: string;
    isDummy?: boolean;
  }) {
    return apiFetch<{ message: string; data: unknown }>(`/finance/payment-configuration/${code}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

/* =========================================================================
   LEVEL 06: PLATFORM SERVICES API CLIENTS (#68 - #78)
   ========================================================================= */

export interface PlatformNotification {
  _id?: string;
  notificationId: string;
  title: string;
  body: string;
  eventCode?: string;
  notificationType?: string;
  priority?: string;
  status: string;
  readAt?: string | null;
  createdAt: string;
  data?: Record<string, unknown>;
}

export interface PlatformFileAsset {
  _id?: string;
  fileId: string;
  originalName: string;
  mimeType: string;
  size: number;
  fileKind: string;
  status: string;
  createdAt: string;
}

export interface PlatformAuditLog {
  _id?: string;
  auditId: string;
  eventCode: string;
  action: string;
  domain: string;
  actorUserId?: string;
  resourceType: string;
  resourceId: string;
  result: string;
  reason?: string;
  occurredAt: string;
  metadata?: Record<string, unknown>;
}

export interface PlatformActivityLog {
  _id?: string;
  activityId: string;
  activityCode: string;
  title: string;
  description: string;
  category: string;
  visibility: string;
  occurredAt: string;
  data?: Record<string, unknown>;
}

export const notificationsApi = {
  async getNotifications(params?: { unreadOnly?: boolean; limit?: number; page?: number }) {
    const query = new URLSearchParams();
    if (params?.unreadOnly) query.set("unreadOnly", "true");
    if (params?.limit) query.set("limit", String(params.limit));
    if (params?.page) query.set("page", String(params.page));
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<PlatformNotification[]>(`/notifications${qs}`);
  },

  async markAsRead(notificationId: string) {
    return apiFetch<{ message: string }>(`/notifications/${notificationId}/read`, {
      method: "PATCH",
    });
  },

  async markAllAsRead() {
    return apiFetch<{ message: string; data: { updatedCount: number } }>("/notifications/read-all", {
      method: "PATCH",
    });
  },
};

export const filesApi = {
  async upload(formData: FormData) {
    return apiFetch<PlatformFileAsset>("/files", {
      method: "POST",
      body: formData,
    });
  },

  async getFiles(params?: { fileKind?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.fileKind) query.set("fileKind", params.fileKind);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<PlatformFileAsset[]>(`/files${qs}`);
  },

  async deleteFile(fileId: string) {
    return apiFetch<{ message: string }>(`/files/${fileId}`, {
      method: "DELETE",
    });
  },
};

export const auditLogsApi = {
  async getLogs(params?: { domain?: string; resourceType?: string; resourceId?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.domain) query.set("domain", params.domain);
    if (params?.resourceType) query.set("resourceType", params.resourceType);
    if (params?.resourceId) query.set("resourceId", params.resourceId);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<PlatformAuditLog[]>(`/audit-logs${qs}`);
  },
};

export const activitiesApi = {
  async getActivities(params?: { category?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.category) query.set("category", params.category);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<PlatformActivityLog[]>(`/activities${qs}`);
  },
};

/* =========================================================================
   LEVEL 07 ITEM 85: PROVIDER WARRANTY CONFIGURATION API
   ========================================================================= */

export interface ApiProviderWarrantySettings {
  _id?: string;
  id?: string;
  providerId: string;
  status: "ACTIVE" | "INACTIVE";
  createdBy?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiProviderWarrantyDuration {
  _id?: string;
  id?: string;
  providerId: string;
  durationDays: number;
  status: "ACTIVE" | "ARCHIVED";
  createdBy?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiProviderWarrantySummary {
  settings: ApiProviderWarrantySettings;
  activeDurations: ApiProviderWarrantyDuration[];
}

export const providerWarrantyApi = {
  // GET /api/v1/provider/warranty
  async getSettings() {
    return apiFetch<ApiProviderWarrantySummary>("/provider/warranty");
  },

  // POST /api/v1/provider/warranty/activate
  async activateStore() {
    return apiFetch<{ message: string; data: ApiProviderWarrantySettings }>("/provider/warranty/activate", {
      method: "POST",
    });
  },

  // POST /api/v1/provider/warranty/deactivate
  async deactivateStore() {
    return apiFetch<{ message: string; data: ApiProviderWarrantySettings }>("/provider/warranty/deactivate", {
      method: "POST",
    });
  },

  // GET /api/v1/provider/warranty/durations
  async getDurations(params?: { activeOnly?: boolean }) {
    const qs = params?.activeOnly ? "?activeOnly=true" : "";
    return apiFetch<ApiProviderWarrantyDuration[]>(`/provider/warranty/durations${qs}`);
  },

  // POST /api/v1/provider/warranty/durations
  async addDuration(durationDays: number) {
    return apiFetch<{ message: string; data: ApiProviderWarrantyDuration }>("/provider/warranty/durations", {
      method: "POST",
      body: JSON.stringify({ durationDays }),
    });
  },

  // POST /api/v1/provider/warranty/durations/{id}/archive
  async archiveDuration(id: string) {
    return apiFetch<{ message: string; data: ApiProviderWarrantyDuration }>(`/provider/warranty/durations/${id}/archive`, {
      method: "POST",
    });
  },
};

/* =========================================================================
   LEVEL 07 ITEMS 86-92: SIMPLIFIED MARKETPLACE PRODUCT CLIENT APIS
   ========================================================================= */

import type {
  ApiProductCategory,
  ApiProduct,
  ApiProductVariant,
  ApiProductCompatibility,
  ApiSupplierProduct,
  ApiProductAnalytics,
  ApiShopProfile,
} from "@/types/domain";

export function mapBackendProductToApi(item: any): ApiProduct {
  if (!item) return item;
  const productId = item.id || item.productId || item._id;
  const minPrice = item.display_price?.min ?? item.min_price_idr ?? item.min_price ?? item.price_idr ?? item.minPrice ?? (item.price || 0);
  const maxPrice = item.display_price?.max ?? item.max_price_idr ?? item.max_price ?? item.maxPrice ?? minPrice;
  const merchantOrgId = item.merchant?.organization_id || item.merchant_organization_id || item.merchantOrganizationId || "";
  const merchantStoreName = item.merchant?.store_name || item.merchant_store_name || item.merchantName || "Mitra Toko SERVIO";

  let mediaList: any[] = [];
  if (Array.isArray(item.media) && item.media.length > 0) {
    mediaList = item.media.map((m: any) => ({
      id: m.id,
      url: typeof m === "string" ? m : (m.url || `/api/v1/product-media/${m.id}`),
      isPrimary: Boolean(m.is_primary || m.isPrimary),
      sortOrder: m.sort_order ?? m.sortOrder ?? 0,
      scope: m.scope || (m.variant_id || m.variantId ? "VARIANT" : "GENERAL"),
      variantId: m.variant_id ?? m.variantId ?? null,
    }));
  } else if (Array.isArray(item.general_media) && item.general_media.length > 0) {
    mediaList = item.general_media.map((m: any) => ({
      id: m.id,
      url: typeof m === "string" ? m : (m.url || `/api/v1/product-media/${m.id}`),
      isPrimary: Boolean(m.is_primary || m.isPrimary),
      sortOrder: m.sort_order ?? m.sortOrder ?? 0,
      scope: "GENERAL",
      variantId: null,
    }));
  } else if (item.primary_image?.url) {
    mediaList = [{ url: item.primary_image.url, isPrimary: true, scope: "GENERAL" }];
  } else if (item.primary_image_url) {
    mediaList = [{ url: item.primary_image_url, isPrimary: true, scope: "GENERAL" }];
  }

  const variants = Array.isArray(item.variants)
    ? item.variants.map((v: any) => ({
        _id: v.id,
        variantId: v.id || v.variantId,
        productId: productId,
        name: v.display_name || (v.attributes ? Object.values(v.attributes).join(" / ") : v.name || "Varian"),
        price: v.price_idr ?? v.price ?? minPrice,
        stock: v.stock_qty ?? v.stock ?? 0,
        soldQty: Number(v.sold_qty ?? v.soldQty ?? 0),
        status: v.status || "ACTIVE",
        lockVersion: v.lock_version ?? 1,
        attributes: v.attributes || {},
        media: Array.isArray(v.media)
          ? v.media.map((m: any) => ({
              id: m.id,
              url: typeof m === "string" ? m : (m.url || `/api/v1/product-media/${m.id}`),
              isPrimary: Boolean(m.is_primary || m.isPrimary),
              sortOrder: m.sort_order ?? m.sortOrder ?? 0,
              scope: "VARIANT",
              variantId: v.id || v.variantId,
            }))
          : [],
      }))
    : undefined;

  const totalStock = item.total_stock ?? (variants ? variants.reduce((s: number, v: any) => s + (v.stock || 0), 0) : (item.stock || 0));
  const totalSold = Number(item.total_sold ?? item.totalSold ?? (variants ? variants.reduce((s: number, v: any) => s + (v.soldQty || 0), 0) : 0));

  const priceRangeFormatted =
    minPrice === maxPrice
      ? `Rp${minPrice.toLocaleString("id-ID")}`
      : `Rp${minPrice.toLocaleString("id-ID")} - Rp${maxPrice.toLocaleString("id-ID")}`;

  return {
    _id: productId,
    productId,
    id: productId,
    merchantOrganizationId: merchantOrgId,
    merchantName: merchantStoreName,
    categoryId: item.category_id || item.categoryId || (item.category?.id ?? ""),
    categoryName: item.category_name || item.categoryName || (item.category?.name ?? ""),
    subcategoryId: item.subcategory_id || item.subcategoryId || (item.subcategory?.id ?? ""),
    subcategoryName: item.subcategory_name || item.subcategoryName || (item.subcategory?.name ?? ""),
    name: item.name || item.title || "",
    brandName: item.brand || item.brand_name || item.brandName || "",
    description: item.description || "",
    media: mediaList,
    status: item.status || "ACTIVE",
    minPrice,
    maxPrice,
    priceDisplay: priceRangeFormatted,
    priceRangeFormatted,
    totalStock,
    totalSold,
    variantCount: item.variant_count ?? (variants ? variants.length : 0),
    variants,
    lockVersion: item.lock_version ?? 1,
    activationRequirements: item.activation_requirements,
    merchantCity: item.merchant?.city || item.merchant_city || item.merchantCity || "Jakarta Selatan",
    merchantProvince: item.merchant?.province || item.merchant_province || item.merchantProvince || "DKI Jakarta",
    merchant: {
      id: merchantOrgId,
      name: merchantStoreName,
      brandName: merchantStoreName,
      status: item.merchant?.store_profile_status || item.store_profile_status,
      storefrontUrl: item.merchant?.storefront_url || `/merchants/${merchantOrgId}/storefront`,
      city: item.merchant?.city || item.merchant_city || item.merchantCity || "Jakarta Selatan",
      province: item.merchant?.province || item.merchant_province || item.merchantProvince || "DKI Jakarta",
      district: item.merchant?.district || item.merchant_district || item.merchantDistrict || "Kebayoran Baru",
      postalCode: item.merchant?.postal_code || item.merchant?.postalCode || "12150",
      streetAddress: item.merchant?.street_address || item.merchant?.streetAddress,
    },
    relatedProducts: Array.isArray(item.related_products) ? item.related_products.map(mapBackendProductToApi) : [],
    sameStoreProducts: Array.isArray(item.same_store_products) ? item.same_store_products.map(mapBackendProductToApi) : [],
    warrantyPolicy: item.warranty_policy || item.warrantyPolicy || null,
    warranty_policy: item.warranty_policy || item.warrantyPolicy || null,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  } as any;
}

export const shopsApi = {
  // GET /api/v1/merchants/{id}/storefront (Product Service canonical endpoint)
  async get(id: string) {
    const res = await apiFetch<any>(`/merchants/${id}/storefront`);
    const rawData = res.data || {};
    const merchant = rawData.merchant || {};
    const shopProfile: ApiShopProfile = {
      id: merchant.organization_id || id,
      name: merchant.store_name || "Mitra Toko SERVIO",
      productCount: rawData.active_product_count || 0,
      city: merchant.city || "Jakarta Pusat",
      district: merchant.district,
      province: merchant.province,
      postalCode: merchant.postal_code,
      streetAddress: merchant.street_address,
      address: merchant.address,
      operationalHours: merchant.operational_hours,
      operationalStatus: merchant.operational_status,
      badge: "Mitra Toko Resmi SERVIO",
      rating: 4.9,
      reviewCount: 120,
      verified: merchant.business_status === "ACTIVE",
    };
    const products: ApiProduct[] = Array.isArray(rawData.products)
      ? rawData.products.map(mapBackendProductToApi)
      : [];
    return {
      success: res.success,
      data: {
        shop: shopProfile,
        products,
        count: rawData.active_product_count || products.length,
      },
    };
  },
};

export const productCategoriesApi = {
  // GET /api/v1/product-categories
  async list(params?: { status?: string; search?: string }) {
    const query = new URLSearchParams();
    if (params?.status) query.set("status", params.status);
    if (params?.search) query.set("search", params.search);
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<ApiProductCategory[]>(`/product-categories${qs}`);
  },

  // GET /api/v1/product-categories/{id}
  async get(id: string) {
    return apiFetch<ApiProductCategory>(`/product-categories/${id}`);
  },

  // POST /api/v1/product-categories (Admin)
  async create(data: { name: string; description?: string; sortOrder?: number; status?: string }) {
    return apiFetch<ApiProductCategory>("/product-categories", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/product-categories/{id} (Admin)
  async update(id: string, data: Partial<{ name: string; description: string; sortOrder: number; status: string }>) {
    return apiFetch<ApiProductCategory>(`/product-categories/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/product-categories/{id}/activate (Admin)
  async activate(id: string) {
    return apiFetch<ApiProductCategory>(`/product-categories/${id}/activate`, {
      method: "POST",
    });
  },

  // POST /api/v1/product-categories/{id}/deactivate (Admin)
  async deactivate(id: string) {
    return apiFetch<ApiProductCategory>(`/product-categories/${id}/deactivate`, {
      method: "POST",
    });
  },
};

export const productsApi = {
  // GET /api/v1/products (Public) / /api/v1/merchant/products (Merchant) / /api/v1/governance/products (Admin)
  async list(params?: {
    scope?: "public" | "merchant" | "admin";
    categoryId?: string;
    categories?: string[] | string;
    subcategoryId?: string;
    subcategories?: string[] | string;
    brand?: string;
    brands?: string[] | string;
    search?: string;
    status?: string;
    merchantOrganizationId?: string;
    minPrice?: number;
    maxPrice?: number;
    priceMin?: number;
    priceMax?: number;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.search) query.set("search", params.search);

    if (params?.scope === "merchant") {
      if (params.status && params.status !== "ALL") query.set("status", params.status);
      if (params.categoryId && params.categoryId !== "ALL") query.set("category_id", params.categoryId);
      if (params.limit) query.set("limit", String(params.limit));
      const qs = query.toString() ? `?${query.toString()}` : "";
      const res = await apiFetch<any[]>(`/merchant/products${qs}`);
      const rawList = Array.isArray(res.data) ? res.data : [];
      return {
        ...res,
        data: rawList.map(mapBackendProductToApi),
      };
    }

    if (params?.scope === "admin") {
      if (params.status && params.status !== "ALL") query.set("status", params.status);
      if (params.categoryId && params.categoryId !== "ALL") query.set("category_id", params.categoryId);
      if (params.merchantOrganizationId) query.set("merchant_id", params.merchantOrganizationId);
      if (params.limit) query.set("limit", String(params.limit));
      const qs = query.toString() ? `?${query.toString()}` : "";
      const res = await apiFetch<any[]>(`/governance/products${qs}`);
      const rawList = Array.isArray(res.data) ? res.data : [];
      return {
        ...res,
        data: rawList.map(mapBackendProductToApi),
      };
    }

    // Public Catalog
    if (params?.categories) {
      const cats = Array.isArray(params.categories)
        ? params.categories.filter(Boolean).join(",")
        : params.categories;
      if (cats && cats !== "ALL") {
        query.set("categories", cats);
        query.set("category_id", cats);
      }
    } else if (params?.categoryId && params.categoryId !== "ALL") {
      query.set("categories", params.categoryId);
      query.set("category_id", params.categoryId);
    }

    if (params?.subcategories) {
      const subs = Array.isArray(params.subcategories)
        ? params.subcategories.filter(Boolean).join(",")
        : params.subcategories;
      if (subs && subs !== "ALL") {
        query.set("subcategories", subs);
        query.set("subcategory_id", subs);
      }
    } else if (params?.subcategoryId && params.subcategoryId !== "ALL") {
      query.set("subcategories", params.subcategoryId);
      query.set("subcategory_id", params.subcategoryId);
    }

    if (params?.brands) {
      const brs = Array.isArray(params.brands)
        ? params.brands.filter(Boolean).join(",")
        : params.brands;
      if (brs && brs !== "ALL") {
        query.set("brands", brs);
        query.set("brand", brs);
      }
    } else if (params?.brand && params.brand !== "ALL") {
      query.set("brands", params.brand);
      query.set("brand", params.brand);
    }

    if (params?.merchantOrganizationId) {
      query.set("merchant_id", params.merchantOrganizationId);
    }

    const minP = params?.priceMin ?? params?.minPrice;
    if (minP !== undefined && minP !== null) {
      query.set("price_min", String(minP));
      query.set("min_price", String(minP));
    }

    const maxP = params?.priceMax ?? params?.maxPrice;
    if (maxP !== undefined && maxP !== null) {
      query.set("price_max", String(maxP));
      query.set("max_price", String(maxP));
    }

    if (params?.sort) {
      query.set("sort", params.sort);
      query.set("sort_by", params.sort);
    }
    if (params?.limit) {
      query.set("limit", String(params.limit));
    } else {
      query.set("limit", "50");
    }

    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await apiFetch<any[]>(`/products${qs}`);
    const rawList = Array.isArray(res.data) ? res.data : [];
    return {
      ...res,
      data: rawList.map(mapBackendProductToApi),
    };
  },

  // GET /api/v1/products/{id} or /api/v1/merchant/products/{id}
  async get(id: string, options?: { scope?: "merchant" | "admin" | "public" }) {
    let endpoint = `/products/${id}?include=related,same_store`;
    if (options?.scope === "merchant") {
      endpoint = `/merchant/products/${id}`;
    } else if (options?.scope === "admin") {
      endpoint = `/governance/products/${id}`;
    }
    const res = await apiFetch<any>(endpoint);
    return {
      ...res,
      data: mapBackendProductToApi(res.data),
    };
  },

  // POST /api/v1/merchant/products (Merchant)
  async create(data: {
    categoryId?: string;
    categoryName?: string;
    subcategoryId?: string;
    subcategoryName?: string;
    name: string;
    brandName?: string;
    description?: string;
    variants?: Array<{ name: string; price: number; stock: number; status?: string }>;
    warrantyPolicy?: any;
  }) {
    const backendVariants = (data.variants || []).map((v) => ({
      attributes: { varian: v.name },
      display_name: v.name,
      price_idr: Number(v.price) || 0,
      stock_qty: Number(v.stock) || 0,
      status: v.status || "ACTIVE",
    }));

    const payload: any = {
      name: data.name,
      description: data.description || null,
      brand: data.brandName || null,
      category_id: data.categoryId || null,
      subcategory_id: data.subcategoryId || null,
      warranty_policy: data.warrantyPolicy ?? null,
      variants: backendVariants.length > 0 ? backendVariants : undefined,
    };

    const res = await apiFetch<any>("/merchant/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    return {
      ...res,
      data: mapBackendProductToApi(res.data),
    };
  },

  // PATCH /api/v1/merchant/products/{id}
  async update(
    id: string,
    data: Partial<{
      categoryId: string;
      categoryName: string;
      subcategoryId: string;
      subcategoryName: string;
      name: string;
      brandName: string;
      description: string;
      status: string;
      warrantyPolicy: any;
    }>,
    lockVersion: number = 1
  ) {
    const payload: any = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.description !== undefined) payload.description = data.description;
    if (data.brandName !== undefined) payload.brand = data.brandName;
    if (data.categoryId !== undefined) payload.category_id = data.categoryId;
    if (data.subcategoryId !== undefined) payload.subcategory_id = data.subcategoryId;
    if (data.warrantyPolicy !== undefined) payload.warranty_policy = data.warrantyPolicy;

    const res = await apiFetch<any>(`/merchant/products/${id}`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(payload),
    });

    return {
      ...res,
      data: mapBackendProductToApi(res.data),
    };
  },

  // PATCH /api/v1/merchant/products/{id}/status
  async changeStatus(id: string, status: "ACTIVE" | "INACTIVE", lockVersion: number = 1) {
    const res = await apiFetch<any>(`/merchant/products/${id}/status`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify({ status }),
    });

    return {
      ...res,
      data: mapBackendProductToApi(res.data),
    };
  },

  // POST alias to changeStatus ACTIVE
  async activate(id: string, lockVersion: number = 1) {
    return this.changeStatus(id, "ACTIVE", lockVersion);
  },

  // POST alias to changeStatus INACTIVE
  async deactivate(id: string, lockVersion: number = 1) {
    return this.changeStatus(id, "INACTIVE", lockVersion);
  },

  // DELETE /api/v1/merchant/products/{id} (Soft delete / archive)
  async archive(id: string, lockVersion: number = 1, reason?: string) {
    return apiFetch<any>(`/merchant/products/${id}`, {
      method: "DELETE",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: reason ? JSON.stringify({ reason }) : undefined,
    });
  },

  async delete(id: string, lockVersion: number = 1, reason?: string) {
    return this.archive(id, lockVersion, reason);
  },
};

export interface MerchantStockSummaryRow {
  variant_id: string;
  product_id: string;
  product_name: string;
  brand_name?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  product_status: string;
  variant_name: string;
  price_idr: number;
  available_qty: number;
  total_initial_qty: number;
  sold_qty: number;
  adjusted_out_qty: number;
  batch_count: number;
  active_batch_count: number;
  oldest_active_received_at?: string | null;
  stock_state: "AVAILABLE" | "LOW" | "OUT_OF_STOCK";
}

export interface MerchantStockBatchRow {
  id: string;
  batch_code: string;
  received_at: string;
  product_id: string;
  product_name: string;
  brand_name?: string | null;
  variant_id: string;
  variant_name: string;
  price_idr: number;
  supplier_name?: string | null;
  unit_cost_idr?: number | null;
  initial_qty: number;
  sold_qty: number;
  adjusted_out_qty: number;
  remaining_qty: number;
  status: "AVAILABLE" | "LOW" | "DEPLETED";
  note?: string | null;
  created_at?: string;
}

export interface MerchantStockMovementRow {
  id: string;
  occurred_at: string;
  product_id: string;
  product_name: string;
  variant_id: string;
  variant_name: string;
  batch_id?: string | null;
  batch_code: string;
  reason_code: string;
  before_qty: number;
  delta_qty: number;
  after_qty: number;
  operation_id?: string | null;
  note?: string | null;
}

export const merchantStockApi = {
  async summary(params?: { search?: string; stock_status?: string }) {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return apiFetch<MerchantStockSummaryRow[]>(`/merchant/stocks/summary${qs}`);
  },

  async batches(params?: { variant_id?: string; product_id?: string; status?: string; search?: string }) {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return apiFetch<MerchantStockBatchRow[]>(`/merchant/stocks/batches${qs}`);
  },

  async createBatch(data: {
    variant_id: string;
    batch_code?: string;
    qty: number;
    received_at?: string;
    supplier_name?: string;
    unit_cost_idr?: number;
    note?: string;
  }) {
    return apiFetch<MerchantStockBatchRow>("/merchant/stocks/batches", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async adjustBatch(
    batchId: string,
    data: {
      type: "DECREASE" | "INCREASE";
      qty: number;
      reason_code: "DAMAGED" | "EXPIRED" | "STOCK_OPNAME_LOSS" | "STOCK_OPNAME_GAIN" | "SUPPLIER_RETURN";
      note?: string;
    }
  ) {
    return apiFetch<MerchantStockBatchRow>(`/merchant/stocks/batches/${batchId}/adjust`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async movements(params?: { batch_id?: string; variant_id?: string; reason_code?: string; search?: string }) {
    const qs = params ? "?" + new URLSearchParams(params as Record<string, string>).toString() : "";
    return apiFetch<MerchantStockMovementRow[]>(`/merchant/stocks/movements${qs}`);
  },
};

export const productVariantsApi = {
  // GET /api/v1/merchant/products/{productId} (to retrieve current variants array)
  async list(productId: string, params?: { status?: string }) {
    const res = await apiFetch<any>(`/merchant/products/${productId}`);
    const rawVariants = res.data?.variants || [];
    const rawMedia = res.data?.media || [];
    const mapped: ApiProductVariant[] = rawVariants.map((v: any) => {
      const vMedia = (Array.isArray(v.media) && v.media.length > 0)
        ? v.media
        : rawMedia.filter((m: any) => (m.variant_id === v.id || m.variantId === v.id));
      return {
        _id: v.id,
        variantId: v.id,
        productId,
        name: v.display_name || (v.attributes ? Object.values(v.attributes).join(" / ") : "Varian"),
        price: v.price_idr ?? v.price ?? 0,
        stock: v.stock_qty ?? v.stock ?? 0,
        status: v.status || "ACTIVE",
        lockVersion: v.lock_version || 1,
        attributes: v.attributes || {},
        media: vMedia.map((m: any) => ({
          id: m.id,
          url: typeof m === "string" ? m : (m.url || `/api/v1/product-media/${m.id}`),
          isPrimary: Boolean(m.is_primary || m.isPrimary),
          sortOrder: m.sort_order ?? m.sortOrder ?? 0,
          scope: "VARIANT",
          variantId: v.id,
        })),
      };
    });
    return {
      success: res.success,
      data: mapped,
    };
  },

  // GET /api/v1/products/{productId}/variants/{variantId}
  async get(productId: string, variantId: string) {
    const res = await this.list(productId);
    const match = res.data?.find((v) => v.variantId === variantId);
    return {
      success: Boolean(match),
      data: match as ApiProductVariant,
    };
  },

  // POST /api/v1/merchant/products/{productId}/variants
  async create(productId: string, data: { name: string; price: number; stock: number; status?: string }) {
    const payload = {
      attributes: { varian: data.name },
      display_name: data.name,
      price_idr: Number(data.price),
      stock_qty: Number(data.stock),
      status: data.status || "ACTIVE",
    };
    const res = await apiFetch<any>(`/merchant/products/${productId}/variants`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const v = res.data || {};
    return {
      ...res,
      data: {
        _id: v.id,
        variantId: v.id,
        productId,
        name: v.display_name || data.name,
        price: v.price_idr ?? data.price,
        stock: v.stock_qty ?? data.stock,
        status: v.status || "ACTIVE",
        lockVersion: v.lock_version || 1,
      } as ApiProductVariant,
    };
  },

  // PATCH /api/v1/merchant/products/{productId}/variants/{variantId}
  async update(
    productId: string,
    variantId: string,
    data: Partial<{ name: string; price: number; stock: number; status: string }>,
    lockVersion: number = 1
  ) {
    const payload: any = {
      stock_change_reason: "MANUAL_ADJUSTMENT",
      stock_change_note: "Pembaruan harga dan stok suku cadang oleh merchant",
    };
    if (data.name) {
      payload.attributes = { varian: data.name };
      payload.display_name = data.name;
    }
    if (data.price !== undefined) payload.price_idr = Number(data.price);
    if (data.stock !== undefined) payload.stock_qty = Number(data.stock);

    return apiFetch<any>(`/merchant/products/${productId}/variants/${variantId}`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(payload),
    });
  },

  // PATCH /api/v1/merchant/products/{productId}/variants/{variantId}/status
  async changeStatus(productId: string, variantId: string, status: "ACTIVE" | "INACTIVE", lockVersion: number = 1) {
    return apiFetch<any>(`/merchant/products/${productId}/variants/${variantId}/status`, {
      method: "PATCH",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify({ status }),
    });
  },

  // POST alias to changeStatus ACTIVE
  async activate(productId: string, variantId: string, lockVersion: number = 1) {
    return this.changeStatus(productId, variantId, "ACTIVE", lockVersion);
  },

  // POST alias to changeStatus INACTIVE
  async deactivate(productId: string, variantId: string, lockVersion: number = 1) {
    return this.changeStatus(productId, variantId, "INACTIVE", lockVersion);
  },

  // DELETE /api/v1/merchant/products/{productId}/variants/{variantId}
  async delete(productId: string, variantId: string, lockVersion: number = 1) {
    return apiFetch<any>(`/merchant/products/${productId}/variants/${variantId}`, {
      method: "DELETE",
      headers: {
        "If-Match": String(lockVersion),
      },
    });
  },

  async archive(productId: string, variantId: string, lockVersion: number = 1) {
    return this.delete(productId, variantId, lockVersion);
  },
};

export const productMediaApi = {
  // POST /api/v1/merchant/products/{id}/media
  async upload(productId: string, file: File, scope: "GENERAL" | "VARIANT" = "GENERAL", variantId?: string) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("scope", scope);
    if (variantId) {
      formData.append("variant_id", variantId);
    }

    return apiFetch<any>(`/merchant/products/${productId}/media`, {
      method: "POST",
      body: formData,
    });
  },

  async uploadMultiple(productId: string, files: File[], scope: "GENERAL" | "VARIANT" = "GENERAL", variantId?: string) {
    const results = [];
    for (const file of files) {
      const res = await this.upload(productId, file, scope, variantId);
      results.push(res);
    }
    return results;
  },

  // PUT /api/v1/merchant/products/{id}/media/order
  async reorder(
    productId: string,
    scope: "GENERAL" | "VARIANT",
    orderedMediaIds: string[],
    lockVersion: number = 1,
    variantId?: string
  ) {
    const payload: any = {
      scope,
      ordered_media_ids: orderedMediaIds,
    };
    if (variantId) payload.variant_id = variantId;

    return apiFetch<any>(`/merchant/products/${productId}/media/order`, {
      method: "PUT",
      headers: {
        "If-Match": String(lockVersion),
      },
      body: JSON.stringify(payload),
    });
  },

  // DELETE /api/v1/merchant/products/{id}/media/{media_id}
  async delete(productId: string, mediaId: string, lockVersion: number = 1) {
    return apiFetch<any>(`/merchant/products/${productId}/media/${mediaId}`, {
      method: "DELETE",
      headers: {
        "If-Match": String(lockVersion),
      },
    });
  },
};

export const productGovernanceApi = {
  // GET /api/v1/governance/products
  async list(params?: { merchantId?: string; status?: string; categoryId?: string; search?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.merchantId) query.set("merchant_id", params.merchantId);
    if (params?.status && params.status !== "ALL") query.set("status", params.status);
    if (params?.categoryId && params.categoryId !== "ALL") query.set("category_id", params.categoryId);
    if (params?.search) query.set("search", params.search);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await apiFetch<any[]>(`/governance/products${qs}`);
    const rawList = Array.isArray(res.data) ? res.data : [];
    return {
      ...res,
      data: rawList.map(mapBackendProductToApi),
    };
  },

  // GET /api/v1/governance/products/{id}
  async get(id: string) {
    const res = await apiFetch<any>(`/governance/products/${id}`);
    return {
      ...res,
      data: mapBackendProductToApi(res.data),
    };
  },

  // GET /api/v1/product-audit
  async listAudit(params?: { productId?: string; action?: string; limit?: number }) {
    const query = new URLSearchParams();
    if (params?.productId) query.set("product_id", params.productId);
    if (params?.action) query.set("action", params.action);
    if (params?.limit) query.set("limit", String(params.limit));
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiFetch<any[]>(`/product-audit${qs}`);
  },
};

export const productCompatibilitiesApi = {
  // GET /api/v1/products/{productId}/variants/{variantId}/compatibilities
  async list(productId: string, variantId: string) {
    return apiFetch<ApiProductCompatibility[]>(`/products/${productId}/variants/${variantId}/compatibilities`);
  },

  // POST /api/v1/products/{productId}/variants/{variantId}/compatibilities (Admin)
  async create(productId: string, variantId: string, data: { targetVariantId: string; notes?: string }) {
    return apiFetch<ApiProductCompatibility>(`/products/${productId}/variants/${variantId}/compatibilities`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/products/{productId}/variants/{variantId}/compatibilities/{compatibilityId}
  async update(productId: string, variantId: string, compatibilityId: string, data: { notes?: string; status?: "ACTIVE" | "INACTIVE" }) {
    return apiFetch<ApiProductCompatibility>(`/products/${productId}/variants/${variantId}/compatibilities/${compatibilityId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};

export const supplierProductsApi = {
  // GET /api/v1/supplier/products
  async list(params?: { status?: string }) {
    const qs = params?.status ? `?status=${params.status}` : "";
    return apiFetch<ApiSupplierProduct[]>(`/supplier/products${qs}`);
  },

  // GET /api/v1/supplier/products/{id}
  async get(id: string) {
    return apiFetch<ApiSupplierProduct>(`/supplier/products/${id}`);
  },

  // POST /api/v1/supplier/products
  async create(data: {
    productId: string;
    variantId: string;
    supplierProductCode: string;
    supplierProductName?: string;
    supplierDescription?: string;
    status?: string;
  }) {
    return apiFetch<ApiSupplierProduct>("/supplier/products", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/supplier/products/{id}
  async update(id: string, data: Partial<{ supplierProductCode: string; supplierProductName: string; supplierDescription: string; status: string }>) {
    return apiFetch<ApiSupplierProduct>(`/supplier/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/supplier/products/{id}/activate
  async activate(id: string) {
    return apiFetch<ApiSupplierProduct>(`/supplier/products/${id}/activate`, {
      method: "POST",
    });
  },

  // POST /api/v1/supplier/products/{id}/deactivate
  async deactivate(id: string) {
    return apiFetch<ApiSupplierProduct>(`/supplier/products/${id}/deactivate`, {
      method: "POST",
    });
  },

  // POST /api/v1/supplier/products/{id}/archive
  async archive(id: string) {
    return apiFetch<ApiSupplierProduct>(`/supplier/products/${id}/archive`, {
      method: "POST",
    });
  },
};

export const productAnalyticsApi = {
  // GET /api/v1/products-analytics
  async get() {
    return apiFetch<ApiProductAnalytics>("/products-analytics");
  },
};

/* =========================================================================
   LEVEL 08: LOCATION, AVAILABILITY, SCHEDULE, SLOTS & TRACKING APIs
   ========================================================================= */

export const workerApi = {
  // GET /api/v1/worker/availability
  async getAvailability() {
    return apiFetch<{
      status: "AVAILABLE" | "UNAVAILABLE";
      updatedAt?: string;
      updatedBy?: string;
    }>("/worker/availability");
  },

  // PATCH /api/v1/worker/availability
  async updateAvailability(status: "AVAILABLE" | "UNAVAILABLE") {
    return apiFetch<{
      message: string;
      data: {
        status: "AVAILABLE" | "UNAVAILABLE";
        updatedAt: string;
        updatedBy: string;
      };
    }>("/worker/availability", {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  // GET /api/v1/worker/schedule
  async getSchedule() {
    return apiFetch<{
      ownerType: string;
      ownerId: string;
      timezone: string;
      weeklyHours: Array<{
        day: string;
        isOpen: boolean;
        windows: Array<{ start: string; end: string }>;
      }>;
      exceptions: Array<{
        date: string;
        isOpen: boolean;
        windows: Array<{ start: string; end: string }>;
        reason?: string;
      }>;
    }>("/worker/schedule");
  },

  // PATCH /api/v1/worker/schedule
  async updateSchedule(data: {
    timezone?: string;
    weeklyHours?: Array<{
      day: string;
      isOpen: boolean;
      windows: Array<{ start: string; end: string }>;
    }>;
    exceptions?: Array<{
      date: string;
      isOpen: boolean;
      windows: Array<{ start: string; end: string }>;
      reason?: string;
    }>;
  }) {
    return apiFetch<{
      message: string;
      data: any;
    }>("/worker/schedule", {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
};

export const locationApi = {
  // POST /api/v1/locations/evaluate
  async evaluate(data: {
    source: "SAVED_ADDRESS" | "CURRENT_LOCATION" | "MAP_PIN" | "MANUAL_ADDRESS" | string;
    addressId?: string;
    latitude: number;
    longitude: number;
    displayAddress?: string;
    providerMasterServiceId?: string;
  }) {
    return apiFetch<{
      serviceLocation: {
        source: string;
        addressId?: string;
        latitude: number;
        longitude: number;
        displayAddress?: string;
      };
      distanceKm: number | null;
      coverage: {
        status: "COVERED" | "NOT_COVERED" | "NOT_CONFIGURED" | string;
        areaMatched: boolean;
        radiusMatched: boolean;
        covered: boolean;
      };
      eligible: boolean;
      reason?: string;
    }>("/locations/evaluate", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const serviceSlotApi = {
  // GET /api/v1/service-slots
  async getSlots(params: {
    providerMasterServiceId: string;
    date: string;
    workerId?: string;
  }) {
    const query = new URLSearchParams({
      providerMasterServiceId: params.providerMasterServiceId,
      date: params.date,
    });
    if (params.workerId) query.set("workerId", params.workerId);
    return apiFetch<
      Array<{
        startAt: string | null;
        endAt: string | null;
        date: string;
        timezone: string;
        available: boolean;
        reason?: string;
      }>
    >(`/service-slots?${query.toString()}`);
  },
};

export const trackingApi = {
  // POST /api/v1/tracking/sessions
  async createSession(data: {
    actorType: "WORKER_TECHNICIAN" | "SERVICE_PROVIDER";
    role?: string;
    executionContextId?: string;
    latitude?: number;
    longitude?: number;
    accuracy?: number;
  }) {
    return apiFetch<{
      sessionId: string;
      status: string;
      startedAt: string;
      actorType: string;
    }>("/tracking/sessions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/tracking/sessions/{sessionId}
  async getSession(sessionId: string) {
    return apiFetch<{
      sessionId: string;
      actorType: string;
      actorId: string;
      status: string;
      startedAt: string;
      lastLatitude: number | null;
      lastLongitude: number | null;
      lastAccuracyMeters: number | null;
      lastLocationAt: string | null;
    }>(`/tracking/sessions/${sessionId}`);
  },

  // POST /api/v1/tracking/sessions/{sessionId}/telemetry
  async updateTelemetry(
    sessionId: string,
    data: {
      latitude: number;
      longitude: number;
      accuracy?: number;
    }
  ) {
    return apiFetch<{
      sessionId: string;
      status: string;
      lastLatitude: number;
      lastLongitude: number;
      lastAccuracyMeters?: number;
      lastLocationAt: string;
    }>(`/tracking/sessions/${sessionId}/telemetry`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/tracking/sessions/{sessionId}/stop
  async stopSession(sessionId: string) {
    return apiFetch<{
      sessionId: string;
      status: string;
      stoppedAt: string;
    }>(`/tracking/sessions/${sessionId}/stop`, {
      method: "POST",
    });
  },

  // GET /api/v1/tracking/radar
  async getRadar() {
    return apiFetch<{
      totalPersonnel: number;
      trackingActive: number;
      locationStale: number;
      trackingOff: number;
      assignedCount: number;
      workers: Array<{
        id: string;
        fullName: string;
        status: string;
        hasActiveSession: boolean;
        role?: string;
      }>;
      providers: Array<{
        id: string;
        name: string;
        type: string;
        status: string;
      }>;
    }>("/tracking/radar");
  },

  // GET /api/v1/tracking/public/{executionContextId}
  async getSafeProjection(executionContextId: string) {
    return apiFetch<{
      status: string;
      message: string;
      lastUpdated?: string;
      distanceKm?: number | null;
      eta?: number | null;
    }>(`/tracking/public/${executionContextId}`);
  },
};

/* =========================================================================
   CANONICAL PRODUCT COMMERCE SUITE (6 MASTER DOMAINS)
   ========================================================================= */

export const cartApi = {
  // GET /api/v1/cart
  async getCart() {
    return apiFetch<{
      cartId: string;
      groups: Array<{
        merchantOrganizationId: string;
        merchantName: string;
        items: Array<{
          cartItemId: string;
          productId: string;
          variantId: string;
          productName: string;
          variantName: string;
          unitPriceSnapshot: number;
          currentCatalogPrice: number;
          isPriceChanged: boolean;
          quantity: number;
          subtotalSnapshot: number;
          availableStock: number;
          isAvailable: boolean;
          productStatus: string;
          variantStatus: string;
          thumbnailUrl?: string;
          contextType: string;
          contextId?: string;
        }>;
        subtotal: number;
      }>;
      totalItemsCount: number;
      grandSubtotal: number;
    }>("/cart");
  },

  // POST /api/v1/cart/items
  async addItem(data: { productId: string; variantId: string; quantity?: number; contextType?: string; contextId?: string }) {
    return apiFetch("/cart/items", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // PATCH /api/v1/cart/items/{cartItemId}
  async updateItem(cartItemId: string, quantity: number) {
    return apiFetch(`/cart/items/${cartItemId}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    });
  },

  // DELETE /api/v1/cart/items/{cartItemId}
  async removeItem(cartItemId: string) {
    return apiFetch(`/cart/items/${cartItemId}`, {
      method: "DELETE",
    });
  },

  // POST /api/v1/cart/validate
  async validateCart() {
    return apiFetch<{
      isValid: boolean;
      issues: string[];
      cart: any;
    }>("/cart/validate", {
      method: "POST",
    });
  },

  // POST /api/v1/cart/checkout-preview
  async checkoutPreview(options?: { courierCode?: string }) {
    return apiFetch<{
      isValid: boolean;
      issues: string[];
      breakdown: {
        itemsSubtotal: number;
        shippingFee: number;
        courierName: string;
        estimatedDelivery: string;
        platformFee: number;
        taxAmount: number;
        discountAmount: number;
        grandTotal: number;
      };
      sellerOrders: Array<{
        merchantOrganizationId: string;
        merchantName: string;
        items: any[];
        subtotal: number;
        shippingAmount: number;
        totalAmount: number;
      }>;
    }>("/cart/checkout-preview", {
      method: "POST",
      body: JSON.stringify(options || {}),
    });
  },
};

export const productOrdersApi = {
  // GET /api/v1/product-orders
  async list(filters?: { status?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/product-orders${q ? `?${q}` : ""}`);
  },

  // POST /api/v1/product-orders
  async create(data: {
    courierCode?: string;
    deliveryAddress?: {
      recipientName: string;
      phone: string;
      street: string;
      city?: string;
      postalCode?: string;
    };
    paymentMethodCode?: string;
    channelCode?: string;
    bookingContext?: any;
  }) {
    return apiFetch<{
      orderGroup: any;
      orders: any[];
      paymentIntent: any;
    }>("/product-orders", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/product-orders/{id}
  async get(orderId: string) {
    return apiFetch<any>(`/product-orders/${orderId}`);
  },

  // POST /api/v1/product-orders/{id}/cancel
  async cancel(orderId: string, reason?: string) {
    return apiFetch(`/product-orders/${orderId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  },

  // POST /api/v1/product-orders/{id}/confirm-received
  async confirmReceived(orderId: string) {
    return apiFetch(`/product-orders/${orderId}/confirm-received`, {
      method: "POST",
    });
  },
};

export const paymentApi = {
  // POST /api/v1/product-orders/{orderId}/payment
  async createIntent(orderId: string, data?: { paymentMethodCode?: string; channelCode?: string }) {
    return apiFetch<any>(`/product-orders/${orderId}/payment`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },

  // GET /api/v1/payments/{paymentIntentId}
  async getIntent(paymentIntentId: string) {
    return apiFetch<any>(`/payments/${paymentIntentId}`);
  },

  // POST /api/v1/payments/{paymentIntentId}/pay
  async pay(paymentIntentId: string, data?: any) {
    return apiFetch<any>(`/payments/${paymentIntentId}/pay`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    });
  },
};

export const inventoryApi = {
  // GET /api/v1/inventory
  async list(filters?: { search?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/inventory${q ? `?${q}` : ""}`);
  },

  // GET /api/v1/inventory/{variantId}
  async get(variantId: string) {
    return apiFetch<any>(`/inventory/${variantId}`);
  },

  // POST /api/v1/inventory/adjust
  async adjust(data: { variantId: string; quantity: number; type?: string; reason?: string }) {
    return apiFetch("/inventory/adjust", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/inventory/movements
  async movements(variantId?: string) {
    return apiFetch<any[]>(`/inventory/movements${variantId ? `?variantId=${variantId}` : ""}`);
  },
};

export const fulfillmentApi = {
  // GET /api/v1/fulfillments
  async list() {
    return apiFetch<any[]>("/fulfillments");
  },

  // POST /api/v1/fulfillments/orders/{orderId}/start
  async start(orderId: string) {
    return apiFetch<any>(`/fulfillments/orders/${orderId}/start`, {
      method: "POST",
    });
  },

  // POST /api/v1/fulfillments/{id}/pack
  async pack(fulfillmentId: string) {
    return apiFetch<any>(`/fulfillments/${fulfillmentId}/pack`, {
      method: "POST",
    });
  },

  // POST /api/v1/fulfillments/{id}/qc
  async qc(fulfillmentId: string, data: { passed: boolean; checklist?: string[]; notes?: string }) {
    return apiFetch<any>(`/fulfillments/${fulfillmentId}/qc`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/fulfillments/{id}/prepare-shipment
  async prepareShipment(fulfillmentId: string, shipmentData?: any) {
    return apiFetch<any>(`/fulfillments/${fulfillmentId}/prepare-shipment`, {
      method: "POST",
      body: JSON.stringify(shipmentData || {}),
    });
  },

  // POST /api/v1/fulfillments/{id}/handover
  async handover(fulfillmentId: string) {
    return apiFetch<any>(`/fulfillments/${fulfillmentId}/handover`, {
      method: "POST",
    });
  },

  // POST /api/v1/fulfillments/{id}/ship
  async ship(fulfillmentId: string, shipmentData?: any) {
    return apiFetch<any>(`/fulfillments/${fulfillmentId}/ship`, {
      method: "POST",
      body: JSON.stringify(shipmentData || {}),
    });
  },
};

export const shipmentsApi = {
  // GET /api/v1/shipments
  async list(filters?: { direction?: string; status?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/shipments${q ? `?${q}` : ""}`);
  },

  // GET /api/v1/shipments/{id}/tracking
  async getTracking(id: string) {
    return apiFetch<any>(`/shipments/${id}/tracking`);
  },

  // POST /api/v1/shipments/{id}/handover
  async handover(shipmentId: string) {
    return apiFetch(`/shipments/${shipmentId}/handover`, {
      method: "POST",
    });
  },

  // POST /api/v1/shipments/{id}/events
  async addEvent(shipmentId: string, data: { status: string; description: string; location: string }) {
    return apiFetch(`/shipments/${shipmentId}/events`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/shipments/{id}/pod
  async recordPod(shipmentId: string, data: { receiverName: string; evidenceReference?: string; notes?: string }) {
    return apiFetch(`/shipments/${shipmentId}/pod`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const warrantiesApi = {
  // GET /api/v1/warranties
  async list(filters?: { status?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/warranties${q ? `?${q}` : ""}`);
  },

  // GET /api/v1/warranties/{id}
  async get(warrantyId: string) {
    return apiFetch<any>(`/warranties/${warrantyId}`);
  },

  // POST /api/v1/warranties/{id}/claims
  async createClaim(warrantyId: string, data: { reason: string; description?: string; evidenceMedia?: any[] }) {
    return apiFetch<any>(`/warranties/${warrantyId}/claims`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/warranty-claims/{claimId}
  async getClaim(claimId: string) {
    return apiFetch<any>(`/warranty-claims/${claimId}`);
  },

  // GET /api/v1/warranty-claims
  async listClaims(filters?: { status?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/warranty-claims${q ? `?${q}` : ""}`);
  },

  // POST /api/v1/warranty-claims/{claimId}/review
  async reviewClaim(claimId: string, status: string, rejectionReason?: string, needMoreInfoPrompt?: string) {
    return apiFetch(`/warranty-claims/${claimId}/review`, {
      method: "POST",
      body: JSON.stringify({ status, rejectionReason, needMoreInfoPrompt }),
    });
  },

  // POST /api/v1/warranty-claims/{claimId}/respond-info
  async respondNeedMoreInfo(claimId: string, data: { notes: string; additionalEvidence?: any[] }) {
    return apiFetch(`/warranty-claims/${claimId}/respond-info`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/warranty-claims/{claimId}/inspect
  async recordInspection(claimId: string, data: { result: string; notes: string; evidenceReferences?: string[] }) {
    return apiFetch(`/warranty-claims/${claimId}/inspect`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/warranty-claims/{claimId}/evidence
  async addEvidence(claimId: string, data: { fileReference: string; evidenceType?: string; description?: string }) {
    return apiFetch(`/warranty-claims/${claimId}/evidence`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/warranty-claims/{claimId}/resolve
  async resolveClaim(claimId: string, data: { resolutionType: string; amount?: number; description?: string; action?: string; immediateCompletion?: boolean }) {
    return apiFetch(`/warranty-claims/${claimId}/resolve`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const returnsApi = {
  // GET /api/v1/returns
  async list() {
    return apiFetch<any[]>("/returns");
  },

  // GET /api/v1/returns/eligibility
  async checkEligibility(
    orderId: string,
    orderItemId: string,
    options?: { quantity?: number; reason?: string; conditionClaim?: string }
  ) {
    const params = new URLSearchParams({
      orderId,
      orderItemId,
    });
    if (options?.quantity !== undefined && options.quantity !== null) {
      params.set("quantity", options.quantity.toString());
    }
    if (options?.reason) {
      params.set("reason", options.reason);
    }
    if (options?.conditionClaim) {
      params.set("conditionClaim", options.conditionClaim);
    }
    return apiFetch<{
      status: "ELIGIBLE" | "PARTIALLY_ELIGIBLE" | "NOT_ELIGIBLE" | "REQUIRES_REVIEW" | "RETURN_WINDOW_EXPIRED" | string;
      canReturn: boolean;
      canWarranty: boolean;
      reason?: string;
      message: string;
      returnWindowDays?: number;
      eligibleFrom?: string;
      eligibleUntil?: string;
      isWithinReturnWindow?: boolean;
      maxQuantity?: number;
      requestedQuantity?: number;
      eligibleQuantity?: number;
      totalPurchasedQuantity?: number;
      alreadyReturnedQuantity?: number;
      alreadyRefundedQuantity?: number;
      remainingQuantity?: number;
      selectedReason?: string;
      reasonEligibility?: string;
      conditionClaim?: string;
      evidenceRequirement?: "EVIDENCE_REQUIRED" | "EVIDENCE_NOT_REQUIRED";
      evidenceDetails?: {
        unboxingVideoRequired: boolean;
        photoRequired: boolean;
      };
      policySource?: string;
      policyVersion?: string;
    }>(`/returns/eligibility?${params.toString()}`);
  },

  // POST /api/v1/returns
  async create(data: {
    orderId: string;
    orderItemId: string;
    quantity: number;
    reason: string;
    description?: string;
    conditionClaim?: string;
    photos?: string[];
    evidence?: string[];
    unboxingVideoUrl?: string;
    returnMethod?: string;
  }) {
    return apiFetch<any>("/returns", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/returns/{id}
  async get(returnId: string) {
    return apiFetch<any>(`/returns/${returnId}`);
  },

  // POST /api/v1/returns/{id}/approve
  async approve(returnId: string) {
    return apiFetch(`/returns/${returnId}/approve`, {
      method: "POST",
    });
  },

  // POST /api/v1/returns/{id}/ship
  async ship(returnId: string, data: { trackingNumber?: string; courierName?: string; returnMethod?: string }) {
    return apiFetch(`/returns/${returnId}/ship`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/returns/{id}/reject
  async reject(returnId: string, reason?: string) {
    return apiFetch(`/returns/${returnId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason, rejectionReason: reason }),
    });
  },

  // POST /api/v1/returns/{id}/receive
  async receive(returnId: string) {
    return apiFetch(`/returns/${returnId}/receive`, {
      method: "POST",
    });
  },

  // POST /api/v1/returns/{id}/inspect
  async inspect(
    returnId: string,
    data: {
      inventoryDisposition: string;
      conditionFound?: string;
      status?: "PASSED" | "FAILED" | "PARTIALLY_PASSED";
      notes?: string;
      items?: Array<{
        orderItemId: string;
        inspectedQuantity: number;
        passedQuantity: number;
        conditionFound?: string;
      }>;
    }
  ) {
    return apiFetch(`/returns/${returnId}/inspect`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  // POST /api/v1/returns/{id}/resolve
  async resolve(returnId: string, data: { resolutionType: string; refundAmount?: number; notes?: string }) {
    return apiFetch(`/returns/${returnId}/resolve`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
};

export const refundsApi = {
  // GET /api/v1/finance/refunds
  async list(filters?: { status?: string; orderId?: string }) {
    const q = new URLSearchParams(filters as any).toString();
    return apiFetch<any[]>(`/finance/refunds${q ? `?${q}` : ""}`);
  },

  // POST /api/v1/finance/refunds
  async execute(data: { orderId: string; amount: number; reason?: string; returnId?: string; warrantyId?: string; refundId?: string; idempotencyKey?: string }) {
    const headers: Record<string, string> = {};
    if (data.idempotencyKey) {
      headers["Idempotency-Key"] = data.idempotencyKey;
    }
    return apiFetch<any>("/finance/refunds", {
      method: "POST",
      headers,
      body: JSON.stringify(data),
    });
  },

  // GET /api/v1/finance/refunds/{id}
  async get(id: string) {
    return apiFetch<any>(`/finance/refunds/${id}`);
  },
};

/**
 * ============================================================================
 * FINANCE API (MODUL 06 - FINANCE SERVICE V3 CANONICAL INTEGRATION)
 * Strictly connected to Laravel Finance Service (Port 8006).
 * ============================================================================
 */
export const financeApi = {
  // CEO Policies
  policies: {
    async getActiveCustomerFee() {
      return apiFetch<{
        has_active_policy: boolean;
        policy_name: string;
        policy_slug?: string | null;
        version_no?: number | null;
        policy_code?: string;
        fee_type: "FIXED" | "PERCENTAGE";
        fixed_amount_idr?: number | null;
        percentage_rate?: number | null;
        charge_scope?: string;
        calculation_base?: string;
        display_amount?: number | null;
        display_label?: string;
      }>("/finance/policies/active-customer-fee");
    },
    async list(params?: { status?: string; scope?: string; search?: string; page?: number; per_page?: number }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.scope) q.append("scope", params.scope);
      if (params?.search) q.append("search", params.search);
      if (params?.page) q.append("page", String(params.page));
      if (params?.per_page) q.append("per_page", String(params.per_page));
      const qs = q.toString();
      return apiFetch<{
        items: any[];
        total: number;
        page: number;
        per_page: number;
        total_pages?: number;
      }>(`/finance/policies${qs ? `?${qs}` : ""}`);
    },
    async get(groupId: string) {
      return apiFetch<any>(`/finance/policies/${groupId}`);
    },
    async create(data: {
      name: string;
      slug: string;
      description?: string;
      change_reason?: string;
      targets: Array<{
        policy_code: "CUSTOMER_PRODUCT_APP_FEE" | "MERCHANT_PRODUCT_COMMISSION";
        scope: "PRODUCT";
        payer_type: "CUSTOMER" | "MERCHANT";
        fee_type: "FIXED" | "PERCENTAGE";
        fixed_amount_idr?: number | null;
        percentage_rate?: number | null;
        charge_scope: "CHECKOUT" | "MERCHANT_ORDER";
        calculation_base: "CHECKOUT_ELIGIBLE_SUBTOTAL" | "MERCHANT_PRODUCT_SUBTOTAL";
      }>;
    }) {
      return apiFetch<{
        group_id: string;
        version_id: string;
        version_no: number;
        status: string;
        targets_count: number;
      }>("/finance/policies", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async publish(groupId: string, data?: { version_id?: string; effective_from?: string | null }) {
      return apiFetch<{
        group_id: string;
        version_id: string;
        version_no: number;
        status: string;
        effective_from?: string | null;
      }>(`/finance/policies/${groupId}/publish`, {
        method: "POST",
        body: JSON.stringify(data || {}),
      });
    },
    async updateGroup(
      groupId: string,
      data: {
        name?: string;
        display_name?: string;
        description?: string;
      }
    ) {
      return apiFetch<{
        id: string;
        display_name: string;
        slug: string;
      }>(`/finance/policies/${groupId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    async createRevision(groupId: string, data: {
      name?: string;
      display_name?: string;
      description?: string;
      change_reason: string;
      targets: Array<{
        policy_code: "CUSTOMER_PRODUCT_APP_FEE" | "MERCHANT_PRODUCT_COMMISSION";
        scope: "PRODUCT";
        payer_type: "CUSTOMER" | "MERCHANT";
        fee_type: "FIXED" | "PERCENTAGE";
        fixed_amount_idr?: number | null;
        percentage_rate?: number | null;
        charge_scope: "CHECKOUT" | "MERCHANT_ORDER";
        calculation_base: "CHECKOUT_ELIGIBLE_SUBTOTAL" | "MERCHANT_PRODUCT_SUBTOTAL";
      }>;
    }) {
      return apiFetch<{
        group_id: string;
        version_id: string;
        version_no: number;
        status: string;
        targets_count: number;
      }>(`/finance/policies/${groupId}/revisions`, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
  },

  // CEO / Ops Revenue Overview
  revenue: {
    async overview() {
      return apiFetch<{
        customer_product_app_fee_idr: number;
        merchant_product_commission_idr: number;
        total_collected_fee_idr: number;
        mock_payment_volume_idr: number;
        held_liability_idr: number;
        merchant_payable_idr: number;
        customer_refund_liability_idr: number;
        provider_service_fee: string;
        accounting_status: string;
        note: string;
      }>("/finance/revenue/overview");
    },
  },

  // Tax References
  async taxReferences() {
    return apiFetch<any[]>("/finance/tax-references");
  },

  // Operations
  ops: {
    async payments(params?: { status?: string; method?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.method && params.method !== "ALL") q.append("method", params.method);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{
        data: any[];
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
      }>(`/finance/ops/payments${qs ? `?${qs}` : ""}`);
    },
    async paymentAllocations(params?: { merchant_org_id?: string; status?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.merchant_org_id) q.append("merchant_org_id", params.merchant_org_id);
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<any>(`/finance/ops/payment-allocations${qs ? `?${qs}` : ""}`);
    },
    async refunds(params?: {
      status?: string;
      customer_id?: string;
      channel?: string;
      q?: string;
      per_page?: number;
      page?: number;
    }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.channel && params.channel !== "ALL") q.append("channel", params.channel);
      if (params?.q) q.append("q", params.q);
      if (params?.customer_id) q.append("customer_id", params.customer_id);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{
        data: any[];
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
        summary?: {
          total_count: number;
          pending_processing_count: number;
          succeeded_count: number;
          failed_count: number;
          reversed_count: number;
          total_credited_net_idr: number;
          total_credited_gross_idr: number;
          count_all: number;
          count_barang_05a: number;
          count_jasa_05b: number;
        };
      }>(`/finance/ops/refunds${qs ? `?${qs}` : ""}`);
    },
    async refundDetail(id: string) {
      return apiFetch<any>(`/finance/ops/refunds/${id}`);
    },
    async withdrawals(params?: { status?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{
        data: any[];
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
      }>(`/finance/ops/withdrawals${qs ? `?${qs}` : ""}`);
    },
    async reconciliation() {
      return apiFetch<{
        is_double_entry_balanced: boolean;
        total_debit_idr: number;
        total_credit_idr: number;
        discrepancy_idr: number;
        metrics: {
          total_paid_payments_idr: number;
          total_matured_held_released_idr: number;
          total_refunds_succeeded_idr: number;
          total_withdrawals_completed_idr: number;
        };
        audit_status: string;
      }>("/finance/ops/reconciliation");
    },
    async auditLogs(params?: { event?: string; entity_type?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.event) q.append("event", params.event);
      if (params?.entity_type) q.append("entity_type", params.entity_type);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{
        data: any[];
        current_page: number;
        last_page: number;
        total: number;
        per_page: number;
      }>(`/finance/ops/audit-logs${qs ? `?${qs}` : ""}`);
    },
  },

  // Demo Simulation (Authorized Finance Ops in Demo Mode only)
  demo: {
    async simulatePayment(paymentId: string, data: { outcome: "SUCCESS" | "PAID" | "FAILED"; provider_event_id: string; reported_amount_idr: number }) {
      const normalizedOutcome = data.outcome === "PAID" ? "SUCCESS" : data.outcome;
      return apiFetch<{
        payment_id: string;
        checkout_group_id: string;
        status: string;
        amount_idr: number;
        paid_at?: string;
        is_real_payment: boolean;
        mode: string;
      }>(`/finance/demo/payments/${paymentId}/simulate`, {
        method: "POST",
        body: JSON.stringify({ ...data, outcome: normalizedOutcome }),
      });
    },
    async simulateWithdrawal(withdrawalId: string, data: { outcome: "SUCCEEDED" | "FAILED"; provider_event_id: string }) {
      return apiFetch<{
        withdrawal_id: string;
        status: string;
        requested_amount_idr: number;
        net_to_bank_idr: number;
        completed_at?: string;
        failure_code?: string;
        is_real_transfer: boolean;
        mode: string;
      }>(`/finance/demo/withdrawals/${withdrawalId}/simulate`, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
  },
};

export { orderBarangApi } from "./orderBarangApi";
export { financeServiceApi } from "./financeServiceApi";



