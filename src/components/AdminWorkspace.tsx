import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Database,
  FileCheck2,
  FolderKanban,
  History,
  Layers,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Users,
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type {
  ActivityLogEntry,
  AdminReportSummary,
  BookingOrder,
  MarketplaceService,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
  StorageSummary,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import {
  filterProvidersByVerification,
  formatIDR,
  getOrderStatusLabel,
  type ProviderVerificationFilter,
} from "../utils/marketplaceRules";
import { ProviderAdminChatPanel } from "./ProviderAdminChatPanel";
import { SecureDocumentPreview } from "./SecureDocumentPreview";

interface AdminOverviewData {
  customers: PublicUser[];
  providers: ProviderProfile[];
  categories: ServiceCategory[];
  services: MarketplaceService[];
  orders: BookingOrder[];
  report: AdminReportSummary;
  providerChatCounts: Record<string, number>;
  storage?: StorageSummary;
}

interface AdminWorkspaceProps {
  onMarketplaceMutated: () => Promise<void>;
}

export function AdminWorkspace({ onMarketplaceMutated }: AdminWorkspaceProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [menu, setMenu] = useState<
    "provider" | "customer" | "layanan" | "pesanan" | "laporan" | "aktivitas"
  >("provider");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [rejectReasonByProv, setRejectReasonByProv] = useState<Record<string, string>>({});
  const [inspectedProvider, setInspectedProvider] = useState<ProviderProfile | null>(null);
  const [verificationFilter, setVerificationFilter] =
    useState<ProviderVerificationFilter>("all");
  const [chatProvider, setChatProvider] = useState<ProviderProfile | null>(null);

  // Add category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatSummary, setNewCatSummary] = useState("");

  // Activity logs state
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>([]);
  const [activityStorage, setActivityStorage] = useState<StorageSummary | null>(null);
  const [activityRoleFilter, setActivityRoleFilter] = useState<string>("all");
  const [activityQuery, setActivityQuery] = useState<string>("");
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiRequest<AdminOverviewData>("/api/admin/overview");
      setData(payload);
      if (payload.storage) {
        setActivityStorage(payload.storage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data Admin.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadActivityLogs = useCallback(async (roleFilter: string, query: string) => {
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (query.trim()) params.set("q", query.trim());
      params.set("limit", "150");
      const res = await apiRequest<{ logs: ActivityLogEntry[]; storage: StorageSummary }>(
        `/api/admin/activity-logs?${params.toString()}`,
      );
      setActivityLogs(res.logs);
      setActivityStorage(res.storage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat log aktivitas.");
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (menu === "aktivitas") {
      void loadActivityLogs(activityRoleFilter, activityQuery);
    }
  }, [menu, activityRoleFilter, activityQuery, loadActivityLogs]);

  const handleVerifyProvider = async (
    provider: ProviderProfile,
    decision: "approved" | "rejected",
  ) => {
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/api/admin/providers/${provider.id}/verify`, {
        method: "PATCH",
        body: {
          decision,
          rejectionReason: rejectReasonByProv[provider.id],
        },
      });
      setStatusMsg(
        decision === "approved"
          ? "Akun Penyedia Jasa disetujui dan diaktifkan."
          : "Penolakan dan alasan revisi telah dikirim ke Penyedia Jasa.",
      );
      setInspectedProvider(null);
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses verifikasi.");
    }
  };

  const handleToggleCustomer = async (customer: PublicUser) => {
    try {
      const nextStatus = customer.customerStatus === "suspended" ? "active" : "suspended";
      await apiRequest(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        body: { customerStatus: nextStatus },
      });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status customer.");
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/api/admin/categories", {
        method: "POST",
        body: { name: newCatName, summary: newCatSummary },
      });
      setNewCatName("");
      setNewCatSummary("");
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat kategori.");
    }
  };

  const handleToggleCategory = async (cat: ServiceCategory) => {
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: "PATCH",
        body: { active: !cat.active },
      });
      await loadOverview();
      await onMarketplaceMutated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui kategori.");
    }
  };

  if (loading && !data) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#0099D6]" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">Dashboard Admin HomeExa</h2>
          <p className="mt-1 text-sm text-slate-500">Memuat data operasional dan verifikasi mitra...</p>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <ShieldCheck className="mx-auto h-8 w-8 text-red-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-950">Dashboard Admin HomeExa</h2>
          <p className="mt-2 text-sm text-red-700">
            {error || "Gagal memuat data Dashboard Admin. Silakan coba muat ulang."}
          </p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Dashboard Admin
          </button>
        </div>
      </section>
    );
  }

  const pendingCount = data.providers.filter(
    (p) => p.verificationStatus === "pending_verification",
  ).length;
  const approvedCount = data.providers.filter(
    (p) => p.verificationStatus === "approved",
  ).length;
  const rejectedCount = data.providers.filter(
    (p) => p.verificationStatus === "rejected",
  ).length;
  const filteredProviders = filterProvidersByVerification(data.providers, verificationFilter);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="inline-flex items-center gap-2 text-2xl font-bold text-slate-950">
            <ShieldCheck className="h-6 w-6 text-[#0099D6]" />
            Dashboard Admin HomeExa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola Customer, Kategori Layanan, Pesanan, Laporan, dan Verifikasi Penyedia Jasa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadOverview();
              if (menu === "aktivitas") {
                void loadActivityLogs(activityRoleFilter, activityQuery);
              }
            }}
            disabled={loading || loadingLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#00B4F0] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || loadingLogs ? "animate-spin" : ""}`} />
            Muat Ulang
          </button>

        {/* Flowchart 5: 5 Menu Kelola */}
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMenu("provider")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "provider" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "provider" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5" />
              Verifikasi Provider ({data.report.pendingProviders})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("customer")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "customer" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "customer" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              Customer
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("layanan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "layanan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "layanan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" />
              Layanan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("pesanan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "pesanan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "pesanan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <ClipboardList className="h-3.5 w-3.5" />
              Pesanan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("laporan")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "laporan" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "laporan" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5" />
              Laporan
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMenu("aktivitas")}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#6cddff]/80 active:text-slate-950 ${
              menu === "aktivitas" ? "text-slate-950" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {menu === "aktivitas" && (
              <motion.span
                layoutId="admin-tab-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-lg bg-[#6cddff] shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              Log Aktivitas
            </span>
          </button>
        </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}
      {statusMsg && (
        <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Menu 1: Verifikasi Provider (Flowchart 5 branch V) */}
      {menu === "provider" && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <span className="text-xs font-bold text-slate-700">Filter Status Akun Provider:</span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: `Semua (${data.providers.length})` },
                  {
                    id: "pending_verification",
                    label: `Baru Mendaftar / Belum Diverifikasi (${pendingCount})`,
                  },
                  { id: "approved", label: `Sudah Aktif (${approvedCount})` },
                  { id: "rejected", label: `Ditolak / Revisi (${rejectedCount})` },
                ] as const
              ).map((option) => {
                const active = verificationFilter === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setVerificationFilter(option.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 ease-out active:scale-95 ${
                      active
                        ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredProviders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              {verificationFilter === "pending_verification"
                ? "Belum ada pendaftaran penyedia jasa baru yang menunggu verifikasi."
                : verificationFilter === "approved"
                  ? "Belum ada akun penyedia jasa yang berstatus aktif."
                  : verificationFilter === "rejected"
                    ? "Tidak ada penyedia jasa dengan status ditolak / perlu revisi."
                    : "Belum ada data penyedia jasa."}
            </div>
          ) : (
            filteredProviders.map((prov) => {
              const chatCount = data.providerChatCounts?.[prov.id] ?? 0;
              return (
                <div
                  key={prov.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-bold text-slate-900">{prov.displayName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{prov.serviceArea}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{prov.experienceYears} Thn Pengalaman</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{prov.specialty}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{prov.bio}</p>
                      <p className="mt-2 text-xs font-medium text-slate-700">
                        Dokumen: <span className="font-mono">{prov.documentName}</span> · Tarif{" "}
                        <span className="tabular-nums">{formatIDR(prov.hourlyRate)}/jam</span>
                      </p>
                      {prov.rejectionReason && (
                        <p className="mt-1 text-xs font-medium text-red-700">
                          Alasan Penolakan: {prov.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          prov.verificationStatus === "approved"
                            ? "text-emerald-700"
                            : prov.verificationStatus === "rejected"
                              ? "text-red-700"
                              : "text-amber-700"
                        }`}
                      >
                        {prov.verificationStatus === "approved"
                          ? "Terverifikasi Aktif"
                          : prov.verificationStatus === "rejected"
                            ? "Ditolak / Revisi"
                            : "Belum Diverifikasi"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setChatProvider(prov)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#6cddff] bg-[#F2FBFF] px-3.5 py-2 text-xs font-bold text-[#020618] transition-colors hover:bg-[#DCF4FF]"
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-[#008AC4]" />
                        <span>Chat Pribadi</span>
                        {chatCount > 0 && (
                          <span className="rounded-md bg-[#00b4f0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#020618] tabular-nums">
                            {chatCount}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedProvider(prov)}
                        className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-[#00B4F0]"
                      >
                        Periksa Dokumen
                      </button>
                    </div>
                  </div>

                  {prov.verificationStatus === "pending_verification" && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <input
                        type="text"
                        value={rejectReasonByProv[prov.id] ?? ""}
                        onChange={(e) =>
                          setRejectReasonByProv((prev) => ({
                            ...prev,
                            [prov.id]: e.target.value,
                          }))
                        }
                        placeholder="Isi alasan penolakan / permintaan revisi jika data tidak sesuai..."
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleVerifyProvider(prov, "rejected")}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Tolak / Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleVerifyProvider(prov, "approved")}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui & Aktifkan Akun
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Menu 2: Customer -> Kelola Data */}
      {menu === "customer" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">Nama Customer</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Alamat</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.customers.map((cust) => (
                <tr key={cust.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{cust.name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {cust.email} · {cust.phone}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{cust.address}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {cust.customerStatus === "suspended" ? "Dinonaktifkan" : "Aktif"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => void handleToggleCustomer(cust)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:border-[#00B4F0]"
                    >
                      {cust.customerStatus === "suspended" ? "Aktifkan" : "Nonaktifkan"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Menu 3: Layanan -> Kelola Kategori & Pantau Paket Layanan */}
      {menu === "layanan" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-3 lg:col-span-2">
              <h3 className="text-sm font-bold text-slate-950">
                Kategori Layanan ({data.categories.length})
              </h3>
              {data.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-950">{cat.name}</h4>
                    <p className="mt-0.5 text-xs text-slate-600">{cat.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCategory(cat)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      cat.active
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cat.active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateCategory}
              className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
                <FolderKanban className="h-4 w-4 text-[#0099D6]" />
                Tambah Kategori Layanan
              </h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Kategori</label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Contoh: Plumbing & Electrical"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Deskripsi</label>
                <textarea
                  rows={3}
                  required
                  value={newCatSummary}
                  onChange={(e) => setNewCatSummary(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
              >
                Simpan Kategori
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-950">
              Daftar Paket Layanan Katalog ({data.services.length})
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {data.services.map((srv) => {
                const catName =
                  data.categories.find((c) => c.id === srv.categoryId)?.name ?? srv.categoryId;
                return (
                  <div
                    key={srv.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-950">{srv.name}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            srv.active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {srv.active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-[#008AC4]">{catName}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#008AC4]" />
                          {srv.location || "Jabodetabek"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {srv.rating} ({srv.reviewCount})
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-extrabold text-slate-950 tabular-nums">
                      {formatIDR(srv.price)}/{srv.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Menu 4: Pesanan -> Pantau Pesanan */}
      {menu === "pesanan" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Penyedia</th>
                <th className="px-4 py-3">Jadwal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{order.id}</td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{order.serviceName}</td>
                  <td className="px-4 py-3 text-slate-600">{order.customerName}</td>
                  <td className="px-4 py-3 text-slate-600">{order.providerName}</td>
                  <td className="px-4 py-3 text-slate-600 tabular-nums">
                    {order.bookingDate} · {order.timeSlot}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {getOrderStatusLabel(order.status)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-950 tabular-nums">
                    {formatIDR(order.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Menu 5: Laporan -> Lihat Laporan */}
      {menu === "laporan" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Total Pendapatan</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {formatIDR(data.report.totalRevenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Total Pesanan</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {data.report.totalOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Layanan Selesai</span>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                {data.report.completedOrders}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-semibold text-slate-500">Mitra Aktif / Pending</span>
              <p className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
                {data.report.approvedProviders} / {data.report.pendingProviders}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-950">Ringkasan per Kategori</h3>
            <div className="mt-4 space-y-3">
              {data.report.categoryBreakdown.map((item) => (
                <div
                  key={item.categoryId}
                  className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-sm last:border-0 last:pb-0"
                >
                  <span className="font-semibold text-slate-800">{item.categoryName}</span>
                  <div className="flex items-center gap-6 tabular-nums">
                    <span className="text-xs text-slate-500">{item.orderCount} pesanan</span>
                    <span className="font-bold text-slate-950">{formatIDR(item.revenue)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Menu 6: Log Aktivitas & Status Penyimpanan Permanen */}
      {menu === "aktivitas" && (
        <div className="mt-6 space-y-5">
          {activityStorage && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Database className="h-3.5 w-3.5 text-[#008AC4]" />
                  Mode Database Aktif
                </span>
                <p className="mt-1 text-sm font-bold text-slate-950">{activityStorage.mode}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {activityStorage.externalConnected
                    ? "Terhubung ke server database eksternal."
                    : "Mode fallback lokal aktif (siap terhubung via DATABASE_URL)."}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="text-xs font-semibold text-slate-500">
                  File Terkompresi di Database
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-950 tabular-nums">
                  {activityStorage.totalFiles} file
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  {Math.round(activityStorage.totalStoredBytes / 1024)} KB tersimpan (dari{" "}
                  {Math.round(activityStorage.totalOriginalBytes / 1024)} KB asli)
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <span className="text-xs font-semibold text-slate-500">
                  Total Riwayat Audit Log
                </span>
                <p className="mt-1 text-lg font-extrabold text-slate-950 tabular-nums">
                  {activityStorage.totalActivityLogs} aktivitas
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Semua mutasi akun, transaksi, chat, &amp; file tercatat otomatis.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Semua Peran" },
                  { id: "customer", label: "Customer" },
                  { id: "provider", label: "Penyedia Jasa" },
                  { id: "admin", label: "Admin" },
                  { id: "system", label: "Sistem" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActivityRoleFilter(opt.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    activityRoleFilter === opt.id
                      ? "bg-[#00b4f0] text-[#020618]"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#00B4F0]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder="Cari aktor, ID pesanan, atau aksi..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 focus:border-[#00B4F0] focus:outline-none"
              />
            </div>
          </div>

          {loadingLogs && activityLogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Memuat catatan aktivitas terbaru...
            </div>
          ) : activityLogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Belum ada catatan aktivitas yang sesuai filter.
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <ul className="divide-y divide-slate-100">
                {activityLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            log.actorRole === "admin"
                              ? "bg-sky-100 text-sky-900"
                              : log.actorRole === "provider"
                                ? "bg-emerald-100 text-emerald-900"
                                : log.actorRole === "customer"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {log.actorRole}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#008AC4]">
                          {log.action}
                        </span>
                        <span className="font-semibold text-slate-900">{log.actorName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {log.entityType}:{log.entityId}
                        </span>
                      </div>
                      <p className="text-slate-700">{log.summary}</p>
                    </div>
                    <time className="shrink-0 text-[11px] font-medium text-slate-400 tabular-nums">
                      {new Date(log.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Document Inspector Modal for Admin Verification */}
      <AnimatePresence>
        {inspectedProvider && (
          <motion.div
            key="admin-doc-inspector-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setInspectedProvider(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-lg font-bold text-slate-950">
                Periksa Dokumen · {inspectedProvider.displayName}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                File: {inspectedProvider.documentName} ({inspectedProvider.documentType})
              </p>
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <SecureDocumentPreview
                  src={inspectedProvider.documentPreview}
                  documentName={inspectedProvider.documentName}
                  documentType={inspectedProvider.documentType}
                  alt={`Dokumen ${inspectedProvider.displayName}`}
                />
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedProvider;
                    setInspectedProvider(null);
                    setChatProvider(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#6cddff] bg-[#F2FBFF] px-4 py-2 text-xs font-bold text-[#020618] hover:bg-[#DCF4FF]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#008AC4]" />
                  Chat Penyedia
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedProvider(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Tutup
                </button>
                {inspectedProvider.verificationStatus !== "approved" && (
                  <button
                    type="button"
                    onClick={() => void handleVerifyProvider(inspectedProvider, "approved")}
                    className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950"
                  >
                    Setujui & Aktifkan
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Private Chat Modal for Admin <-> Provider */}
      <AnimatePresence>
        {chatProvider && (
          <ProviderAdminChatPanel
            providerId={chatProvider.id}
            viewerRole="admin"
            variant="modal"
            onClose={() => setChatProvider(null)}
            onMessageSent={() => void loadOverview()}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
