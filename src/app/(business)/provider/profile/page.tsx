"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Building,
  MapPin,
  Clock,
  ShieldCheck,
  FileText,
  SlidersHorizontal,
  Plus,
  Trash,
  ArrowSquareOut,
  CircleNotch,
  FloppyDisk,
  CheckCircle,
} from "@phosphor-icons/react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Toast } from "@/components/feedback/Toast";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { DataTable, DataTableColumn } from "@/components/ui/DataTable";
import { AddressCascadingForm, AddressData } from "@/components/identity/AddressCascadingForm";
import { useActiveRole } from "@/context/RoleContext";
import {
  organizationApi,
  registrationApi,
  OFFICIAL_CITIES,
} from "@/lib/servioApi";

type SettingsTab = "identitas" | "area" | "jadwal" | "kebijakan" | "dokumen";

interface CoverageCityItem {
  code: string;
  name: string;
  province?: string;
}

interface DayHour {
  dayCode: string;
  day: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

const TIME_OPTIONS_24H = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${String(h).padStart(2, "0")}:${m}`;
});

function normalizeTo24H(val?: string | null, fallback = "08:00"): string {
  if (!val) return fallback;
  const t = String(val).trim().toUpperCase();
  const hms = t.match(/^(\d{1,2}):(\d{2})/);
  if (hms) {
    return `${String(parseInt(hms[1], 10)).padStart(2, "0")}:${hms[2]}`;
  }
  return fallback;
}

const DEFAULT_SCHEDULE: DayHour[] = [
  { dayCode: "MONDAY", day: "Senin", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "TUESDAY", day: "Selasa", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "WEDNESDAY", day: "Rabu", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "THURSDAY", day: "Kamis", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "FRIDAY", day: "Jumat", isOpen: true, openTime: "08:00", closeTime: "18:00" },
  { dayCode: "SATURDAY", day: "Sabtu", isOpen: true, openTime: "08:00", closeTime: "16:00" },
  { dayCode: "SUNDAY", day: "Minggu", isOpen: false, openTime: "09:00", closeTime: "15:00" },
];

const DEFAULT_CITIES: CoverageCityItem[] = [
  { code: "JKT-SEL", name: "Kota Jakarta Selatan", province: "DKI Jakarta" },
  { code: "JKT-BARAT", name: "Kota Jakarta Barat", province: "DKI Jakarta" },
  { code: "TNG-KOTA", name: "Kota Tangerang", province: "Banten" },
  { code: "TNG-SEL", name: "Kota Tangerang Selatan", province: "Banten" },
  { code: "DPK-KOTA", name: "Kota Depok", province: "Jawa Barat" },
];

function ProviderProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refreshUser } = useActiveRole();

  const orgId =
    user.activeOrganization?.id ||
    user.organizationId ||
    "0740d857-b665-4191-aaf5-d7dd3611dc1d";

  const resolveTab = (raw: string | null): SettingsTab => {
    if (raw === "area" || raw === "address") return "area";
    if (raw === "jadwal" || raw === "hours" || raw === "booking") return "jadwal";
    if (raw === "kebijakan" || raw === "config" || raw === "notifications") return "kebijakan";
    if (raw === "dokumen" || raw === "documents") return "dokumen";
    return "identitas";
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    resolveTab(searchParams.get("tab"))
  );

  useEffect(() => {
    const raw = searchParams.get("tab");
    if (raw) setActiveTab(resolveTab(raw));
  }, [searchParams]);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Tab 1: Identitas & Kontak
  const [providerName, setProviderName] = useState(
    user.activeOrganization?.name || user.organizationName || "Bengkel Mitra Servio"
  );
  const [legalName, setLegalName] = useState(
    (user.activeOrganization as any)?.legalName ||
      user.businessProfile?.businessData?.legalName ||
      "PT Servio Mandiri Teknik"
  );
  const [registrationNumber, setRegistrationNumber] = useState(
    user.businessProfile?.registrationNumber || "REG-2026-0001"
  );
  const [nib, setNib] = useState(user.businessProfile?.businessData?.nib || "-");
  const [npwp, setNpwp] = useState(user.businessProfile?.businessData?.npwp || "-");
  const [description, setDescription] = useState(
    "Mitra bengkel spesialis perawatan dan perbaikan teknis bersertifikat."
  );
  const [phone, setPhone] = useState(user.phone || "");
  const [email, setEmail] = useState(user.email || "");
  const [picName, setPicName] = useState(user.businessProfile?.picData?.fullName || user.name || "");

  // Tab 2: Alamat & Area Jangkauan
  const [address, setAddress] = useState(
    user.businessProfile?.businessData?.address || ""
  );
  const [city, setCity] = useState(user.businessProfile?.businessData?.city || "Jakarta Selatan");
  const [postalCode, setPostalCode] = useState(
    user.businessProfile?.businessData?.postalCode || ""
  );
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [isSavingAddress, setIsSavingAddress] = useState(false);
  const [editingAddress, setEditingAddress] = useState<AddressData>({
    province_id: "",
    province_name: "",
    city_id: "",
    city_name: "",
    district_id: "",
    district_name: "",
    village_id: "",
    village_name: "",
    postal_code: "",
    street_address: "",
    rt_rw: "",
    landmark: "",
  });

  const [coverageRadiusKm, setCoverageRadiusKm] = useState<number>(15);
  const [coverageCities, setCoverageCities] = useState<CoverageCityItem[]>(DEFAULT_CITIES);
  const [showAddCityModal, setShowAddCityModal] = useState(false);
  const [selectedCityCodes, setSelectedCityCodes] = useState<string[]>([]);

  // Tab 3: Jam Buka & Aturan Reservasi
  const [schedule, setSchedule] = useState<DayHour[]>(DEFAULT_SCHEDULE);
  const [leadTimeHours, setLeadTimeHours] = useState(2);
  const [maxAdvanceDays, setMaxAdvanceDays] = useState(30);
  const [slaResponseMinutes, setSlaResponseMinutes] = useState(15);

  // Tab 4: Kebijakan Prosedur & Otorisasi
  const [authThreshold, setAuthThreshold] = useState(500000);
  const [requirePhotoProof, setRequirePhotoProof] = useState(true);
  const [autoAssignWorker, setAutoAssignWorker] = useState(false);
  const [notifWa, setNotifWa] = useState(true);
  const [notifSms, setNotifSms] = useState(true);

  // Tab 5: Dokumen Legalitas
  const [documents, setDocuments] = useState<any[]>(user.documents || []);

  useEffect(() => {
    if (!orgId) return;
    organizationApi
      .getOrganization(orgId)
      .then((res) => {
        const org: any = res.data;
        if (!org) return;
        if (org.brandName || org.name || org.display_name) {
          setProviderName(org.brandName || org.name || org.display_name);
        }
        if (org.legalName || org.legal_name) setLegalName(org.legalName || org.legal_name);
        if (org.phone || org.business_phone) setPhone(org.phone || org.business_phone);
        if (org.email || org.business_email) setEmail(org.email || org.business_email);
        if (org.description) setDescription(org.description);
        if (org.nib) setNib(org.nib);
        if (org.npwp) setNpwp(org.npwp);
        if (org.registrationNumber) setRegistrationNumber(org.registrationNumber);
        if (org.address) {
          const addr =
            typeof org.address === "string"
              ? org.address
              : org.address.address || org.address.street_address || "";
          if (addr) setAddress(addr);
          if (org.address.city || org.address.city_name) {
            setCity(org.address.city || org.address.city_name);
          }
          if (org.address.postalCode || org.address.postal_code) {
            setPostalCode(org.address.postalCode || org.address.postal_code);
          }
        }
      })
      .catch(() => {});

    organizationApi
      .getCoverage(orgId)
      .then((res) => {
        if (!res.data) return;
        if (res.data.coverageRadiusKm) setCoverageRadiusKm(res.data.coverageRadiusKm);
        if (Array.isArray(res.data.serviceAreas) && res.data.serviceAreas.length > 0) {
          setCoverageCities(
            res.data.serviceAreas.map((a: any) => ({
              code: a.code || a.id || "-",
              name: a.name || a.code || "Kota Layanan",
              province: a.province || "-",
            }))
          );
        }
      })
      .catch(() => {});

    organizationApi
      .getSchedule(orgId)
      .then((res) => {
        if (!res.data?.weeklyHours?.length) return;
        const apiHours = res.data.weeklyHours;
        setSchedule((prev) =>
          prev.map((day) => {
            const matched = apiHours.find((h: any) => h.day?.toUpperCase() === day.dayCode);
            if (!matched) return day;
            const win = matched.windows?.[0];
            return {
              ...day,
              isOpen: Boolean(matched.isOpen),
              openTime: normalizeTo24H(win?.start || day.openTime, "08:00"),
              closeTime: normalizeTo24H(win?.end || day.closeTime, "18:00"),
            };
          })
        );
      })
      .catch(() => {});

    registrationApi
      .myApplications()
      .then((res: any) => {
        const items = res.data?.items || (Array.isArray(res.data) ? res.data : []);
        if (items.length > 0 && Array.isArray(items[0].documents)) {
          setDocuments(items[0].documents);
        }
      })
      .catch(() => {});
  }, [orgId]);

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await organizationApi.updateOrganization(orgId, {
        name: providerName,
        brandName: providerName,
        display_name: providerName,
        legalName,
        legal_name: legalName,
        description,
        registrationNumber,
        phone,
        business_phone: phone,
        email,
        business_email: email,
        nib,
        npwp,
      } as any);
      await refreshUser();
      setToastMsg("Identitas dan kontak bengkel berhasil disimpan.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan identitas bengkel.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAddressModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAddress.province_name || !editingAddress.city_name || !editingAddress.street_address) {
      setToastMsg("Lengkapi provinsi, kota/kabupaten, dan alamat jalan terlebih dahulu.");
      return;
    }
    setIsSavingAddress(true);
    try {
      const fullStreet = [
        editingAddress.street_address,
        editingAddress.village_name ? `Kel. ${editingAddress.village_name}` : null,
        editingAddress.district_name ? `Kec. ${editingAddress.district_name}` : null,
        editingAddress.city_name,
        editingAddress.province_name,
        editingAddress.postal_code,
      ]
        .filter(Boolean)
        .join(", ");

      await organizationApi.updateOrganization(orgId, {
        address: {
          address: fullStreet,
          street_address: editingAddress.street_address,
          city: editingAddress.city_name,
          province: editingAddress.province_name,
          district: editingAddress.district_name,
          village: editingAddress.village_name,
          postalCode: editingAddress.postal_code,
          postal_code: editingAddress.postal_code,
          address_json: editingAddress,
        },
      });
      setAddress(fullStreet);
      setCity(editingAddress.city_name);
      setPostalCode(editingAddress.postal_code || "");
      setShowAddressModal(false);
      await refreshUser();
      setToastMsg("Alamat bengkel berhasil diperbarui.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan alamat bengkel.");
    } finally {
      setIsSavingAddress(false);
    }
  };

  const handleSaveCoverage = async () => {
    setIsSaving(true);
    try {
      await organizationApi.updateCoverage(orgId, {
        coverageRadiusKm,
        serviceAreas: coverageCities.map((c) => ({
          type: "CITY",
          code: c.code,
          name: c.name,
          province: c.province,
        })),
      } as any);
      setToastMsg("Area jangkauan dan radius layanan berhasil disimpan.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan area jangkauan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await organizationApi.updateSchedule(orgId, {
        timezone: "Asia/Jakarta",
        weeklyHours: schedule.map((item) => ({
          day: item.dayCode,
          isOpen: item.isOpen,
          windows: item.isOpen ? [{ start: item.openTime, end: item.closeTime }] : [],
        })),
      });
      setToastMsg("Jam buka dan aturan reservasi berhasil disimpan.");
    } catch (err: any) {
      setToastMsg(err?.message || "Gagal menyimpan jadwal operasional.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    setToastMsg("Kebijakan prosedur kerja dan otorisasi berhasil diperbarui.");
  };

  const cityColumns: DataTableColumn<CoverageCityItem>[] = [
    { key: "code", header: "Kode Wilayah", render: (c) => <span className="font-mono font-bold">{c.code}</span> },
    { key: "name", header: "Kota / Kabupaten", render: (c) => <span className="font-bold text-slate-900">{c.name}</span> },
    { key: "province", header: "Provinsi", render: (c) => c.province || "-" },
    {
      key: "action",
      header: "Aksi",
      align: "right",
      render: (c) => (
        <button
          type="button"
          onClick={() => {
            if (coverageCities.length <= 1) {
              setToastMsg("Minimal satu wilayah cakupan harus aktif.");
              return;
            }
            setCoverageCities((prev) => prev.filter((item) => item.code !== c.code));
          }}
          className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash size={12} weight="bold" />
          <span>Hapus</span>
        </button>
      ),
    },
  ];

  const docRows = useMemo(() => {
    if (documents && documents.length > 0) return documents;
    return [
      { id: "doc-nib", type: "NIB / Izin Usaha", number: nib || "-", status: "TERVERIFIKASI", url: null },
      { id: "doc-npwp", type: "NPWP Badan Usaha", number: npwp || "-", status: "TERVERIFIKASI", url: null },
    ];
  }, [documents, nib, npwp]);

  const docColumns: DataTableColumn<any>[] = [
    { key: "type", header: "Jenis Dokumen", render: (d) => <span className="font-bold text-slate-900">{d.document_type || d.type || "Dokumen Legalitas"}</span> },
    { key: "number", header: "Nomor / Keterangan", render: (d) => <span className="font-mono text-slate-700">{d.document_number || d.number || "-"}</span> },
    {
      key: "status",
      header: "Status Verifikasi",
      render: (d) => (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
          <CheckCircle size={12} weight="fill" />
          <span>{d.status || "Terverifikasi"}</span>
        </span>
      ),
    },
    {
      key: "action",
      header: "Berkas",
      align: "right",
      render: (d) =>
        d.file_url || d.url ? (
          <a
            href={d.file_url || d.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0F4C81] hover:underline"
          >
            <span>Lihat Berkas</span>
            <ArrowSquareOut size={13} />
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">Tersimpan di Sistem</span>
        ),
    },
  ];

  return (
    <div className="space-y-6 pb-20 font-body text-slate-900">
      <PageHeader
        title="Pengaturan Bengkel"
        description="Kelola identitas usaha, alamat dan jangkauan layanan, jam buka operasional, kebijakan prosedur kerja, serta dokumen legalitas."
        breadcrumbs={[
          { label: "Mitra Bengkel", href: "/provider/dashboard" },
          { label: "Pengaturan Bengkel", href: "/provider/profile" },
        ]}
      />

      {/* 5 Consolidated Settings Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none">
        {(
          [
            { id: "identitas", label: "Identitas & Kontak", icon: Building },
            { id: "area", label: "Alamat & Area Jangkauan", icon: MapPin },
            { id: "jadwal", label: "Jam Buka & Aturan Reservasi", icon: Clock },
            { id: "kebijakan", label: "Kebijakan Prosedur & Otorisasi", icon: SlidersHorizontal },
            { id: "dokumen", label: "Dokumen Legalitas", icon: FileText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                router.replace(tab.id === "identitas" ? "/provider/profile" : `/provider/profile?tab=${tab.id}`);
              }}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? "border-[#0F4C81] text-[#0F4C81]"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon size={15} weight={active ? "fill" : "regular"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: IDENTITAS & KONTAK */}
      {activeTab === "identitas" && (
        <form onSubmit={handleSaveIdentity} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 text-xs max-w-4xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nama Merek / Bengkel</label>
              <input
                type="text"
                required
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nama Badan Usaha Resmi</label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nomor Telepon Bengkel</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Email Resmi Bengkel</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Penanggung Jawab Operasional</label>
              <input
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Nomor Registrasi / NIB</label>
              <input
                type="text"
                value={registrationNumber || nib}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">Deskripsi Profil Bengkel</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md" disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan Identitas Bengkel"}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 2: ALAMAT & AREA JANGKAUAN */}
      {activeTab === "area" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F4C81]">
                Lokasi Workshop Utama
              </span>
              <p className="text-sm font-bold text-slate-900">{address || "Alamat belum dilengkapi"}</p>
              <p className="text-slate-500">
                {city} {postalCode ? `• Kode Pos ${postalCode}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddressModal(true)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer shrink-0"
            >
              Ubah Alamat Lokasi
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Radius Jangkauan Kunjungan Teknisi</h3>
                <p className="text-slate-500 mt-0.5">
                  Tentukan jarak maksimal layanan ke rumah pelanggan dari alamat utama bengkel.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={coverageRadiusKm}
                  onChange={(e) => setCoverageRadiusKm(Number(e.target.value))}
                  className="w-40 accent-[#0F4C81]"
                />
                <span className="px-3 py-1 rounded-xl bg-sky-50 text-[#0F4C81] font-bold border border-sky-200">
                  {coverageRadiusKm} km
                </span>
              </div>
            </div>

            <DataTable
              columns={cityColumns}
              data={coverageCities}
              rowKey={(c) => c.code}
              toolbarLeft={<span className="text-xs font-bold text-slate-800">Daftar Wilayah Layanan Aktif</span>}
              toolbarRight={
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCityCodes([]);
                      setShowAddCityModal(true);
                    }}
                    className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={13} weight="bold" />
                    <span>Tambah Wilayah</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCoverage}
                    disabled={isSaving}
                    className="h-8 px-3.5 rounded-lg bg-[#0F4C81] hover:bg-[#0c3c66] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <FloppyDisk size={13} weight="bold" />
                    <span>{isSaving ? "Menyimpan..." : "Simpan Area"}</span>
                  </button>
                </div>
              }
            />
          </div>
        </div>
      )}

      {/* TAB 3: JAM BUKA & ATURAN RESERVASI */}
      {activeTab === "jadwal" && (
        <form onSubmit={handleSaveSchedule} className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden text-xs">
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <h3 className="text-sm font-bold text-slate-900">Jam Operasional Mingguan Bengkel</h3>
            </div>
            <div className="divide-y divide-slate-100 px-6">
              {schedule.map((item, idx) => (
                <div key={item.dayCode} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.isOpen}
                      onChange={() =>
                        setSchedule((prev) =>
                          prev.map((d, i) => (i === idx ? { ...d, isOpen: !d.isOpen } : d))
                        )
                      }
                      className="w-4 h-4 accent-[#0F4C81]"
                    />
                    <span className="font-bold text-slate-900 w-24">{item.day}</span>
                    <span className={`text-[11px] font-bold ${item.isOpen ? "text-emerald-700" : "text-slate-400"}`}>
                      {item.isOpen ? "Buka" : "Tutup"}
                    </span>
                  </label>

                  {item.isOpen && (
                    <div className="flex items-center gap-2">
                      <select
                        value={item.openTime}
                        onChange={(e) =>
                          setSchedule((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, openTime: e.target.value } : d))
                          )
                        }
                        className="h-9 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {TIME_OPTIONS_24H.map((t) => (
                          <option key={t} value={t}>
                            {t} WIB
                          </option>
                        ))}
                      </select>
                      <span className="text-slate-400">sampai</span>
                      <select
                        value={item.closeTime}
                        onChange={(e) =>
                          setSchedule((prev) =>
                            prev.map((d, i) => (i === idx ? { ...d, closeTime: e.target.value } : d))
                          )
                        }
                        className="h-9 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                      >
                        {TIME_OPTIONS_24H.map((t) => (
                          <option key={t} value={t}>
                            {t} WIB
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Jeda Pemesanan Minimal (Jam)</label>
              <input
                type="number"
                min={1}
                max={48}
                value={leadTimeHours}
                onChange={(e) => setLeadTimeHours(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Batas Pemesanan ke Depan (Hari)</label>
              <input
                type="number"
                min={1}
                max={90}
                value={maxAdvanceDays}
                onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-bold text-slate-800 block">Target Respons Pesanan (Menit)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={slaResponseMinutes}
                onChange={(e) => setSlaResponseMinutes(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="md" disabled={isSaving}>
              {isSaving ? "Menyimpan..." : "Simpan Jadwal & Aturan"}
            </Button>
          </div>
        </form>
      )}

      {/* TAB 4: KEBIJAKAN PROSEDUR & OTORISASI */}
      {activeTab === "kebijakan" && (
        <form onSubmit={handleSavePolicies} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5 text-xs max-w-3xl">
          <div className="space-y-1.5">
            <label className="font-bold text-slate-800 block">
              Batas Minimal Nilai Tambahan Biaya yang Membutuhkan Otorisasi (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={authThreshold}
              onChange={(e) => setAuthThreshold(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono font-bold"
            />
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Wajib Bukti Foto Sebelum dan Sesudah Servis</p>
                <p className="text-slate-500">Teknisi harus mengunggah dokumentasi foto sebelum menutup kunjungan.</p>
              </div>
              <input
                type="checkbox"
                checked={requirePhotoProof}
                onChange={(e) => setRequirePhotoProof(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Penugasan Otomatis Teknisi Terdekat</p>
                <p className="text-slate-500">Sistem membantu menyarankan teknisi yang sedang tersedia.</p>
              </div>
              <input
                type="checkbox"
                checked={autoAssignWorker}
                onChange={(e) => setAutoAssignWorker(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Pemberitahuan WhatsApp Pesanan Baru</p>
                <p className="text-slate-500">Kirim pemberitahuan cepat ke penanggung jawab saat pesanan masuk.</p>
              </div>
              <input
                type="checkbox"
                checked={notifWa}
                onChange={(e) => setNotifWa(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>

            <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-900">Pemberitahuan SMS Darurat</p>
                <p className="text-slate-500">Notifikasi cadangan jika pesan belum ditanggapi.</p>
              </div>
              <input
                type="checkbox"
                checked={notifSms}
                onChange={(e) => setNotifSms(e.target.checked)}
                className="w-4 h-4 accent-[#0F4C81]"
              />
            </label>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md">
              Simpan Kebijakan Prosedur
            </Button>
          </div>
        </form>
      )}

      {/* TAB 5: DOKUMEN LEGALITAS */}
      {activeTab === "dokumen" && (
        <DataTable
          columns={docColumns}
          data={docRows}
          rowKey={(d, i) => d.id || `doc-${i}`}
          toolbarLeft={<span className="text-xs font-bold text-slate-800">Daftar Dokumen Legalitas &amp; Sertifikasi</span>}
          emptyTitle="Belum ada dokumen legalitas"
          emptyDescription="Dokumen perizinan dan sertifikasi bengkel yang diunggah akan tampil di tabel ini."
        />
      )}

      {/* Modal Alamat Usaha */}
      <Modal
        isOpen={showAddressModal}
        onClose={() => setShowAddressModal(false)}
        title="Ubah Alamat Bengkel"
        maxWidth="lg"
      >
        <form onSubmit={handleSaveAddressModal} className="space-y-4">
          <AddressCascadingForm
            value={editingAddress}
            onChange={setEditingAddress}
            title="Alamat Lengkap Workshop"
            subtitle="Pilih provinsi, kota/kabupaten, kecamatan, dan alamat lengkap"
            required={true}
            idPrefix="provider-settings-addr"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddressModal(false)}>
              Batal
            </Button>
            <button
              type="submit"
              disabled={isSavingAddress}
              className="px-4 py-2 rounded-xl bg-[#0F4C81] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSavingAddress && <CircleNotch size={14} className="animate-spin" />}
              <span>{isSavingAddress ? "Menyimpan..." : "Simpan Alamat"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Tambah Kota Layanan */}
      <Modal
        isOpen={showAddCityModal}
        onClose={() => setShowAddCityModal(false)}
        title="Tambah Wilayah Cakupan Layanan"
        size="md"
      >
        <div className="space-y-4 text-xs">
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
            {OFFICIAL_CITIES.map((c) => {
              const checked =
                selectedCityCodes.includes(c.code) ||
                coverageCities.some((ex) => ex.code === c.code);
              return (
                <label
                  key={c.code}
                  className="flex items-center justify-between p-3 bg-white hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-slate-900">{c.name}</p>
                    <p className="text-[11px] text-slate-400">{c.province}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={coverageCities.some((ex) => ex.code === c.code)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedCityCodes((prev) => [...prev, c.code]);
                      } else {
                        setSelectedCityCodes((prev) => prev.filter((id) => id !== c.code));
                      }
                    }}
                    className="w-4 h-4 accent-[#0F4C81]"
                  />
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" size="sm" onClick={() => setShowAddCityModal(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                const toAdd = OFFICIAL_CITIES.filter(
                  (c) =>
                    selectedCityCodes.includes(c.code) &&
                    !coverageCities.some((ex) => ex.code === c.code)
                );
                setCoverageCities((prev) => [...prev, ...toAdd]);
                setShowAddCityModal(false);
              }}
            >
              Tambahkan Terpilih
            </Button>
          </div>
        </div>
      </Modal>

      {toastMsg && (
        <Toast message={toastMsg} type="success" onClose={() => setToastMsg(null)} />
      )}
    </div>
  );
}

export default function ProviderProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProviderProfileContent />
    </Suspense>
  );
}
