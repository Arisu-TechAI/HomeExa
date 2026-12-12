import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  MessageSquare,
  Plus,
  Upload,
  UserCog,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type {
  BookingOrder,
  MarketplaceService,
  OrderNotification,
  ProviderProfile,
  ServiceCategory,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareDocumentUpload } from "../utils/fileUpload";
import { formatIDR, getOrderStatusLabel } from "../utils/marketplaceRules";
import { ProviderAdminChatPanel } from "./ProviderAdminChatPanel";

interface ProviderWorkspaceProps {
  authToken: string;
  onProviderUpdated: (provider: ProviderProfile) => void;
}

interface ProviderDashboardPayload {
  provider: ProviderProfile;
  orders: BookingOrder[];
  services: MarketplaceService[];
  categories: ServiceCategory[];
  notifications: OrderNotification[];
  chatCount?: number;
}

export function ProviderWorkspace({ authToken, onProviderUpdated }: ProviderWorkspaceProps) {
  const [data, setData] = useState<ProviderDashboardPayload | null>(null);
  const [tab, setTab] = useState<"orders" | "services" | "profile" | "chat">("orders");
  const [showChatModal, setShowChatModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Rejection reason per order
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});

  // Resubmission state for rejected providers (Flowchart 3: Perbaiki Data -> Kirim Ulang)
  const [revSpecialty, setRevSpecialty] = useState("");
  const [revCategoryId, setRevCategoryId] = useState("home-cleaning");
  const [revExp, setRevExp] = useState("2");
  const [revRate, setRevRate] = useState("120000");
  const [revArea, setRevArea] = useState("");
  const [revBio, setRevBio] = useState("");
  const [revDocName, setRevDocName] = useState("");
  const [revDocType, setRevDocType] = useState("");
  const [revDocPreview, setRevDocPreview] = useState<string | undefined>(undefined);

  // Profile edit state (Flowchart 4: Kelola Profil Jasa)
  const [profName, setProfName] = useState("");
  const [profSpecialty, setProfSpecialty] = useState("");
  const [profRate, setProfRate] = useState("120000");
  const [profArea, setProfArea] = useState("");
  const [profBio, setProfBio] = useState("");
  const [profAvailable, setProfAvailable] = useState(true);

  // Add new service state (Flowchart 4: Kelola Layanan)
  const [newSrvName, setNewSrvName] = useState("");
  const [newSrvPrice, setNewSrvPrice] = useState("130000");
  const [newSrvDesc, setNewSrvDesc] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await apiRequest<ProviderDashboardPayload>("/api/provider/dashboard", {
        token: authToken,
      });
      setData(payload);
      onProviderUpdated(payload.provider);

      const p = payload.provider;
      setRevSpecialty(p.specialty);
      setRevCategoryId(p.categoryId);
      setRevExp(String(p.experienceYears));
      setRevRate(String(p.hourlyRate));
      setRevArea(p.serviceArea);
      setRevBio(p.bio);
      setRevDocName(p.documentName);
      setRevDocType(p.documentType);

      setProfName(p.displayName);
      setProfSpecialty(p.specialty);
      setProfRate(String(p.hourlyRate));
      setProfArea(p.serviceArea);
      setProfBio(p.bio);
      setProfAvailable(p.available);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat dashboard penyedia jasa.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [authToken]);

  const handleRevisionFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareDocumentUpload(file);
      setRevDocName(prepared.name);
      setRevDocType(prepared.type);
      setRevDocPreview(prepared.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses file dokumen.");
    }
  };

  const handleResubmitVerification = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest("/api/provider/resubmit", {
        method: "POST",
        token: authToken,
        body: {
          specialty: revSpecialty,
          categoryId: revCategoryId,
          experienceYears: Number(revExp),
          hourlyRate: Number(revRate),
          serviceArea: revArea,
          bio: revBio,
          documentName: revDocName,
          documentType: revDocType,
          documentPreview: revDocPreview,
        },
      });
      setActionMsg("Perbaikan data berhasil dikirim ulang untuk verifikasi Admin.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim ulang pendaftaran.");
    }
  };

  const handleOrderAction = async (
    orderId: string,
    nextStatus: "accepted" | "rejected_by_provider" | "in_progress" | "completed",
  ) => {
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest(`/api/provider/orders/${orderId}`, {
        method: "PATCH",
        token: authToken,
        body: {
          nextStatus,
          rejectionReason: rejectReason[orderId],
        },
      });
      setActionMsg(`Status pesanan ${orderId} diperbarui.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui pesanan.");
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest("/api/provider/profile", {
        method: "PUT",
        token: authToken,
        body: {
          displayName: profName,
          specialty: profSpecialty,
          hourlyRate: Number(profRate),
          serviceArea: profArea,
          bio: profBio,
          available: profAvailable,
        },
      });
      setActionMsg("Profil penyedia jasa berhasil diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan profil.");
    }
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest("/api/provider/services", {
        method: "POST",
        token: authToken,
        body: {
          name: newSrvName,
          categoryId: data.provider.categoryId,
          price: Number(newSrvPrice),
          description: newSrvDesc,
        },
      });
      setNewSrvName("");
      setNewSrvDesc("");
      setActionMsg("Layanan baru berhasil ditambahkan.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah layanan.");
    }
  };

  const handleToggleService = async (service: MarketplaceService) => {
    try {
      await apiRequest(`/api/provider/services/${service.id}`, {
        method: "PATCH",
        token: authToken,
        body: { active: !service.active },
      });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status layanan.");
    }
  };

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-500">
        Memuat ruang kerja Penyedia Jasa...
      </div>
    );
  }

  if (!data) return null;
  const { provider, orders, services, categories, notifications } = data;

  // Flowchart 3: Waiting Admin Verification State
  if (provider.verificationStatus === "pending_verification") {
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-[#6cddff] bg-white p-8 text-center shadow-sm">
          <Clock className="mx-auto h-12 w-12 text-[#0099D6]" />
          <h2 className="mt-4 text-2xl font-bold text-slate-950">
            Menunggu Verifikasi Admin
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Halo <span className="font-semibold">{provider.displayName}</span>, data dan dokumen{" "}
            <span className="font-mono text-xs">{provider.documentName}</span> sedang diperiksa oleh
            tim Admin HomeExa. Akun akan aktif segera setelah disetujui.
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setShowChatModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00b4f0] px-5 py-2.5 text-xs font-bold text-[#020618] shadow-xs transition-all duration-200 ease-out hover:bg-[#38C9FF] active:scale-95"
            >
              <MessageSquare className="h-4 w-4" />
              <span>
                Chat Pribadi dengan Admin
                {(data.chatCount ?? 0) > 0 ? ` (${data.chatCount})` : ""}
              </span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showChatModal && (
            <ProviderAdminChatPanel
              authToken={authToken}
              providerId={provider.id}
              viewerRole="provider"
              variant="modal"
              onClose={() => setShowChatModal(false)}
              onMessageSent={() => void loadDashboard()}
            />
          )}
        </AnimatePresence>
      </section>
    );
  }

  // Flowchart 1 (D) & 3 (B): Rejected -> Perbaiki Data & Kirim Ulang Pendaftaran
  if (provider.verificationStatus === "rejected") {
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-red-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <h2 className="font-bold">Pendaftaran Ditolak / Perlu Perbaikan Data</h2>
                <p className="mt-1 text-xs">
                  Catatan Admin: {provider.rejectionReason || "Silakan lengkapi dokumen dan data keahlian Anda."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowChatModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#00b4f0] px-4 py-2 text-xs font-bold text-[#020618] transition-all hover:bg-[#38C9FF]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>
                Chat Pribadi Admin
                {(data.chatCount ?? 0) > 0 ? ` (${data.chatCount})` : ""}
              </span>
            </button>
          </div>

          <form onSubmit={handleResubmitVerification} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Kategori</label>
                <select
                  value={revCategoryId}
                  onChange={(e) => setRevCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Spesialisasi</label>
                <input
                  type="text"
                  required
                  value={revSpecialty}
                  onChange={(e) => setRevSpecialty(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Pengalaman (Thn)</label>
                <input
                  type="number"
                  min={0}
                  value={revExp}
                  onChange={(e) => setRevExp(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Tarif / Jam (Rp)</label>
                <input
                  type="number"
                  min={25000}
                  value={revRate}
                  onChange={(e) => setRevRate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Area Layanan</label>
                <input
                  type="text"
                  value={revArea}
                  onChange={(e) => setRevArea(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Bio Singkat</label>
              <textarea
                rows={2}
                value={revBio}
                onChange={(e) => setRevBio(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="rev-doc"
                className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#00B4F0] bg-[#F2FBFF] px-4 py-3 text-sm"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <FileText className="h-4 w-4 text-[#0099D6]" />
                  {revDocName || "Unggah Dokumen Baru"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0099D6]">
                  <Upload className="h-3.5 w-3.5" />
                  Ganti File
                </span>
                <input
                  id="rev-doc"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => void handleRevisionFile(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#00B4F0] px-4 py-3 text-sm font-bold text-slate-950 hover:bg-[#38C9FF]"
            >
              Kirim Ulang Pendaftaran ke Admin
            </button>
          </form>
        </div>

        <AnimatePresence>
          {showChatModal && (
            <ProviderAdminChatPanel
              authToken={authToken}
              providerId={provider.id}
              viewerRole="provider"
              variant="modal"
              onClose={() => setShowChatModal(false)}
              onMessageSent={() => void loadDashboard()}
            />
          )}
        </AnimatePresence>
      </section>
    );
  }

  // Flowchart 4: Approved Active Provider Dashboard
  const incomingOrders = orders.filter(
    (o) =>
      o.status === "waiting_provider" ||
      o.status === "accepted" ||
      o.status === "in_progress",
  );
  const historyOrders = orders.filter(
    (o) =>
      o.status === "completed" ||
      o.status === "rejected_by_provider" ||
      o.status === "cancelled",
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-950">
            Dashboard Penyedia Jasa · {provider.displayName}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {provider.specialty} · Rating {provider.rating.toFixed(1)} ★ ({provider.reviewCount}{" "}
            ulasan)
          </p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === "orders" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Pesanan ({incomingOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("services")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === "services" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Kelola Layanan
          </button>
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === "profile" ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
            }`}
          >
            <UserCog className="h-3.5 w-3.5" />
            Kelola Profil Jasa
          </button>
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === "chat" ? "bg-[#00b4f0] text-[#020618] shadow-xs" : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat Admin{(data.chatCount ?? 0) > 0 ? ` (${data.chatCount})` : ""}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          {error}
        </div>
      )}
      {actionMsg && (
        <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
          {actionMsg}
        </div>
      )}

      {notifications.length > 0 && tab === "orders" && (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {notifications.slice(0, 2).map((n) => (
            <div key={n.id} className="rounded-xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3 text-xs">
              <p className="font-bold text-slate-900">{n.title}</p>
              <p className="text-slate-600">{n.message}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "orders" && (
        <div className="mt-6 space-y-8">
          <div>
            <h3 className="text-base font-bold text-slate-950">Pesanan Masuk & Berjalan</h3>
            {incomingOrders.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada pesanan baru saat ini.
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {incomingOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {order.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getOrderStatusLabel(order.status)}</span>
                        </div>
                        <h4 className="mt-1 text-base font-bold text-slate-950">
                          {order.serviceName} — {order.customerName}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Jadwal: {order.bookingDate} pukul {order.timeSlot} ({order.hours} jam) ·{" "}
                          {order.address}
                        </p>
                        {order.notes && (
                          <p className="mt-1 text-xs text-slate-500">Catatan: {order.notes}</p>
                        )}
                      </div>
                      <span className="text-base font-extrabold text-slate-950 tabular-nums">
                        {formatIDR(order.totalAmount)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      {order.status === "waiting_provider" && (
                        <>
                          <input
                            type="text"
                            value={rejectReason[order.id] ?? ""}
                            onChange={(e) =>
                              setRejectReason((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            placeholder="Alasan jika menolak pesanan..."
                            className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => void handleOrderAction(order.id, "rejected_by_provider")}
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                          >
                            Tolak Pesanan
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOrderAction(order.id, "accepted")}
                            className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                          >
                            Terima Pesanan
                          </button>
                        </>
                      )}

                      {order.status === "accepted" && (
                        <button
                          type="button"
                          onClick={() => void handleOrderAction(order.id, "in_progress")}
                          className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                        >
                          Kerjakan Pesanan (Update Status)
                        </button>
                      )}

                      {order.status === "in_progress" && (
                        <button
                          type="button"
                          onClick={() => void handleOrderAction(order.id, "completed")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Tandai Layanan Selesai
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-base font-bold text-slate-950">Riwayat Pesanan</h3>
            <div className="mt-3 space-y-2.5">
              {historyOrders.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada riwayat pesanan selesai/ditolak.</p>
              ) : (
                historyOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-slate-900">{order.id}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="font-semibold text-slate-800">{order.serviceName}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-slate-600">{order.customerName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-slate-700">
                        {getOrderStatusLabel(order.status)}
                      </span>
                      <span className="font-bold text-slate-950 tabular-nums">
                        {formatIDR(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "services" && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-base font-bold text-slate-950">Daftar Layanan Anda</h3>
            {services.map((srv) => (
              <div
                key={srv.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <h4 className="text-sm font-bold text-slate-950">{srv.name}</h4>
                  <p className="mt-0.5 text-xs text-slate-600">{srv.description}</p>
                  <p className="mt-1 text-xs font-bold text-[#0099D6] tabular-nums">
                    {formatIDR(srv.price)} / {srv.unit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleService(srv)}
                  className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    srv.active
                      ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {srv.active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddService}
            className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
              <Plus className="h-4 w-4 text-[#0099D6]" />
              Tambah Paket Layanan Baru
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Nama Layanan</label>
              <input
                type="text"
                required
                value={newSrvName}
                onChange={(e) => setNewSrvName(e.target.value)}
                placeholder="Contoh: Deep Sofa Cleaning"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tarif (Rp/jam)</label>
              <input
                type="number"
                min={25000}
                step={5000}
                required
                value={newSrvPrice}
                onChange={(e) => setNewSrvPrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Deskripsi</label>
              <textarea
                rows={3}
                required
                value={newSrvDesc}
                onChange={(e) => setNewSrvDesc(e.target.value)}
                placeholder="Detail cakupan pengerjaan..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
            >
              Simpan Layanan
            </button>
          </form>
        </div>
      )}

      {tab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <h3 className="text-base font-bold text-slate-950">Kelola Profil Jasa</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Nama Tampilan</label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Spesialisasi</label>
              <input
                type="text"
                required
                value={profSpecialty}
                onChange={(e) => setProfSpecialty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tarif / Jam (Rp)</label>
              <input
                type="number"
                min={25000}
                step={5000}
                value={profRate}
                onChange={(e) => setProfRate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Area Layanan</label>
              <input
                type="text"
                value={profArea}
                onChange={(e) => setProfArea(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Bio Profesional</label>
            <textarea
              rows={3}
              value={profBio}
              onChange={(e) => setProfBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={profAvailable}
              onChange={(e) => setProfAvailable(e.target.checked)}
              className="h-4 w-4 rounded accent-[#00B4F0]"
            />
            Tersedia untuk menerima pesanan baru
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#00B4F0] px-6 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
          >
            Simpan Perubahan Profil
          </button>
        </form>
      )}

      {tab === "chat" && (
        <div className="mt-6">
          <ProviderAdminChatPanel
            authToken={authToken}
            providerId={provider.id}
            viewerRole="provider"
            variant="inline"
            onMessageSent={() => void loadDashboard()}
          />
        </div>
      )}
    </section>
  );
}
