import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Trash2,
  Upload,
  User,
  UserCog,
  Wrench,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type {
  BookingOrder,
  MarketplaceService,
  OrderNotification,
  ProviderProfile,
  ServiceCategory,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareCompressedImageUpload, prepareDocumentUpload } from "../utils/fileUpload";
import {
  formatCoordinatesLabel,
  formatIDR,
  getOrderStatusLabel,
} from "../utils/marketplaceRules";
import { ProviderAdminChatPanel } from "./ProviderAdminChatPanel";
import { SafeImage } from "./SafeImage";

interface ProviderWorkspaceProps {
  authToken?: string | null;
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
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [busyServiceId, setBusyServiceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Order inspection popup & completion proof modal
  const [inspectedOrder, setInspectedOrder] = useState<BookingOrder | null>(null);
  const [completingOrder, setCompletingOrder] = useState<BookingOrder | null>(null);
  const [completionProofUrl, setCompletionProofUrl] = useState<string>("");
  const [completionNote, setCompletionNote] = useState<string>("");

  // Service delete confirmation popup
  const [serviceToDelete, setServiceToDelete] = useState<MarketplaceService | null>(null);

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
  const [newSrvCategoryId, setNewSrvCategoryId] = useState("home-cleaning");
  const [newSrvLocation, setNewSrvLocation] = useState("");
  const [newSrvPrice, setNewSrvPrice] = useState("130000");
  const [newSrvUnit, setNewSrvUnit] = useState("jam");
  const [newSrvDesc, setNewSrvDesc] = useState("");
  const [newSrvImage, setNewSrvImage] = useState<string | undefined>(undefined);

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

      setNewSrvCategoryId((prev) => prev || p.categoryId);
      setNewSrvLocation((prev) => prev || p.serviceArea);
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
    extra?: { completionProofUrl?: string; completionNote?: string },
  ) => {
    setBusyOrderId(orderId);
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest(`/api/provider/orders/${orderId}`, {
        method: "PATCH",
        token: authToken,
        body: {
          nextStatus,
          rejectionReason: rejectReason[orderId],
          ...(extra?.completionProofUrl ? { completionProofUrl: extra.completionProofUrl } : {}),
          ...(extra?.completionNote ? { completionNote: extra.completionNote } : {}),
        },
      });
      setActionMsg(`Status pesanan ${orderId} diperbarui.`);
      setInspectedOrder(null);
      setCompletingOrder(null);
      setCompletionProofUrl("");
      setCompletionNote("");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui pesanan.");
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCompletionProofFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file);
      setCompletionProofUrl(prepared.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto bukti kerja.");
    } finally {
      e.target.value = "";
    }
  };

  const handleNewServicePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareCompressedImageUpload(file);
      setNewSrvImage(prepared.dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto layanan.");
    } finally {
      e.target.value = "";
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
      setNewSrvLocation(profArea);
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
          categoryId: newSrvCategoryId || data.provider.categoryId,
          location: newSrvLocation.trim() || data.provider.serviceArea,
          price: Number(newSrvPrice),
          unit: newSrvUnit,
          description: newSrvDesc,
          image: newSrvImage,
        },
      });
      setNewSrvName("");
      setNewSrvDesc("");
      setNewSrvImage(undefined);
      setActionMsg("Paket layanan baru berhasil ditambahkan dan tampil di katalog.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah layanan.");
    }
  };

  const handleToggleService = async (service: MarketplaceService) => {
    setBusyServiceId(service.id);
    setError(null);
    try {
      await apiRequest(`/api/provider/services/${service.id}`, {
        method: "PATCH",
        token: authToken,
        body: { active: !service.active },
      });
      setActionMsg(
        `Layanan "${service.name}" ${!service.active ? "diaktifkan" : "dinonaktifkan"}.`,
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status layanan.");
    } finally {
      setBusyServiceId(null);
    }
  };

  const handleConfirmDeleteService = async () => {
    if (!serviceToDelete) return;
    setBusyServiceId(serviceToDelete.id);
    setError(null);
    setActionMsg(null);
    try {
      await apiRequest(`/api/provider/services/${serviceToDelete.id}`, {
        method: "DELETE",
        token: authToken,
      });
      setActionMsg(`Layanan "${serviceToDelete.name}" berhasil dihapus permanen.`);
      setServiceToDelete(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus layanan.");
    } finally {
      setBusyServiceId(null);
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
                  Catatan Admin:{" "}
                  {provider.rejectionReason || "Silakan lengkapi dokumen dan data keahlian Anda."}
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
                <label className="block text-xs font-semibold text-slate-700">
                  Pengalaman (Thn)
                </label>
                <input
                  type="number"
                  min={0}
                  value={revExp}
                  onChange={(e) => setRevExp(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tarif / Jam (Rp)
                </label>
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
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>{provider.specialty}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#008AC4] font-semibold">
              <MapPin className="h-3.5 w-3.5" />
              {provider.serviceArea}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Rating {provider.rating.toFixed(1)} ★ ({provider.reviewCount} ulasan)
            </span>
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
            Kelola Layanan ({services.length})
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
              tab === "chat"
                ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                : "text-slate-600 hover:text-slate-950"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat Admin{(data.chatCount ?? 0) > 0 ? ` (${data.chatCount})` : ""}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}
      {actionMsg && (
        <div
          role="status"
          className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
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

      {/* TAB: ORDERS */}
      {tab === "orders" && (
        <div className="mt-6 space-y-8">
          <div>
            <h3 className="text-base font-bold text-slate-950">Pesanan Masuk &amp; Berjalan</h3>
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
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {order.id}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#008AC4]">
                            {getOrderStatusLabel(order.status)}
                          </span>
                        </div>
                        <h4 className="mt-1 text-base font-bold text-slate-950">
                          {order.serviceName} — {order.customerName}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-600">
                          Jadwal: {order.bookingDate} pukul {order.timeSlot} ({order.hours} jam) ·{" "}
                          {order.address}
                        </p>
                        {order.notes && (
                          <p className="mt-1 text-xs text-slate-500">
                            Deskripsi Tugas: {order.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <span className="text-base font-extrabold text-slate-950 tabular-nums">
                          {formatIDR(order.totalAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setInspectedOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#00b4f0] bg-[#ECF9FF] px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-[#D8F3FF]"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#008AC4]" />
                          <span>Periksa Detail Pesanan</span>
                        </button>
                      </div>
                    </div>

                    {/* Step progress indicator for accepted / in_progress */}
                    {(order.status === "accepted" || order.status === "in_progress") && (
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-[#F8FCFF] p-3 text-[11px] font-bold">
                        <div className="flex items-center gap-1.5 text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>1. Diterima</span>
                        </div>
                        <div
                          className={`flex items-center gap-1.5 ${
                            order.status === "in_progress" ? "text-[#008AC4]" : "text-slate-400"
                          }`}
                        >
                          <Wrench className="h-3.5 w-3.5 shrink-0" />
                          <span>2. Sedang Dikerjakan</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                          <Camera className="h-3.5 w-3.5 shrink-0" />
                          <span>3. Selesai + Bukti</span>
                        </div>
                      </div>
                    )}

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
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleOrderAction(order.id, "rejected_by_provider")}
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                          >
                            Tolak Pesanan
                          </button>
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleOrderAction(order.id, "accepted")}
                            className="rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-60"
                          >
                            Terima Pesanan
                          </button>
                        </>
                      )}

                      {order.status === "accepted" && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => void handleOrderAction(order.id, "in_progress")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00B4F0] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-60"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Laporkan: Sedang Dikerjakan</span>
                        </button>
                      )}

                      {order.status === "in_progress" && (
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => {
                            setCompletionProofUrl("");
                            setCompletionNote("");
                            setCompletingOrder(order);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Camera className="h-4 w-4" />
                          <span>Selesaikan &amp; Unggah Bukti Kerja</span>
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
                      <button
                        type="button"
                        onClick={() => setInspectedOrder(order)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#00b4f0]"
                      >
                        Detail
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SERVICES */}
      {tab === "services" && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-base font-bold text-slate-950">Daftar Layanan Anda</h3>
            {services.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Belum ada paket layanan terdaftar. Tambahkan paket layanan baru di formulir samping.
              </div>
            ) : (
              services.map((srv) => {
                const catName =
                  categories.find((c) => c.id === srv.categoryId)?.name ?? "Layanan Rumah";
                const srvLocation = srv.location || provider.serviceArea;
                return (
                  <div
                    key={srv.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        <SafeImage
                          src={srv.image}
                          alt={srv.name}
                          fallbackTitle={srv.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-500">
                          <span className="text-[#008AC4]">{catName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-700">
                            <MapPin className="h-3 w-3 text-[#008AC4]" />
                            {srvLocation}
                          </span>
                        </div>
                        <h4 className="mt-0.5 text-sm font-bold text-slate-950">{srv.name}</h4>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                          {srv.description}
                        </p>
                        <p className="mt-1 text-xs font-bold text-[#0099D6] tabular-nums">
                          {formatIDR(srv.price)} / {srv.unit}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={busyServiceId === srv.id}
                        onClick={() => void handleToggleService(srv)}
                        className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                          srv.active
                            ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {srv.active ? "Aktif" : "Nonaktif"}
                      </button>
                      <button
                        type="button"
                        disabled={busyServiceId === srv.id}
                        onClick={() => setServiceToDelete(srv)}
                        aria-label={`Hapus layanan ${srv.name}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleAddService}
            className="h-fit space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-950">
              <Plus className="h-4 w-4 text-[#0099D6]" />
              Tambah Paket Layanan Baru
            </h3>

            <div>
              <label htmlFor="new-srv-category" className="block text-xs font-semibold text-slate-700">
                Kategori Layanan
              </label>
              <select
                id="new-srv-category"
                value={newSrvCategoryId}
                onChange={(e) => setNewSrvCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="new-srv-name" className="block text-xs font-semibold text-slate-700">
                Nama Layanan
              </label>
              <input
                id="new-srv-name"
                type="text"
                required
                value={newSrvName}
                onChange={(e) => setNewSrvName(e.target.value)}
                placeholder="Contoh: Deep Sofa Cleaning"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-srv-location" className="block text-xs font-semibold text-slate-700">
                Lokasi / Area Layanan
              </label>
              <input
                id="new-srv-location"
                type="text"
                required
                value={newSrvLocation}
                onChange={(e) => setNewSrvLocation(e.target.value)}
                placeholder="Contoh: Jakarta Selatan & Pusat"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Terisi otomatis dari area profil Anda dan tampil di katalog pelanggan.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="new-srv-price" className="block text-xs font-semibold text-slate-700">
                  Tarif (Rp)
                </label>
                <input
                  id="new-srv-price"
                  type="number"
                  min={25000}
                  step={5000}
                  required
                  value={newSrvPrice}
                  onChange={(e) => setNewSrvPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#00B4F0] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="new-srv-unit" className="block text-xs font-semibold text-slate-700">
                  Satuan
                </label>
                <select
                  id="new-srv-unit"
                  value={newSrvUnit}
                  onChange={(e) => setNewSrvUnit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                >
                  <option value="jam">per jam</option>
                  <option value="unit">per unit</option>
                  <option value="paket">per paket</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="new-srv-desc" className="block text-xs font-semibold text-slate-700">
                Deskripsi
              </label>
              <textarea
                id="new-srv-desc"
                rows={3}
                required
                value={newSrvDesc}
                onChange={(e) => setNewSrvDesc(e.target.value)}
                placeholder="Detail cakupan pengerjaan..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-srv-photo"
                className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#00B4F0] bg-[#F2FBFF] px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-[#ECF9FF]"
              >
                <span className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[#008AC4]" />
                  <span>{newSrvImage ? "Foto layanan siap" : "Foto Katalog (Opsional)"}</span>
                </span>
                <span className="font-bold text-[#008AC4]">Pilih</span>
                <input
                  id="new-srv-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleNewServicePhoto(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#38C9FF]"
            >
              Simpan Layanan ke Katalog
            </button>
          </form>
        </div>
      )}

      {/* TAB: PROFILE */}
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

      {/* TAB: CHAT */}
      {tab === "chat" && (
        <div className="mt-6">
          <ProviderAdminChatPanel
            providerId={provider.id}
            viewerRole="provider"
            variant="inline"
            onMessageSent={() => void loadDashboard()}
          />
        </div>
      )}

      {/* POPUP 1: Order Inspection Modal (Detail Pesanan Masuk) */}
      <AnimatePresence>
        {inspectedOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-order-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busyOrderId) setInspectedOrder(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#E5F8FF] to-[#F7FCFF] px-5 py-4">
                <div>
                  <p className="font-mono text-[11px] font-bold text-[#008AC4] tabular-nums">
                    {inspectedOrder.id} · {getOrderStatusLabel(inspectedOrder.status)}
                  </p>
                  <h3 id="inspect-order-title" className="text-base font-extrabold text-slate-950">
                    Detail Pesanan Masuk
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedOrder(null)}
                  aria-label="Tutup detail pesanan"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs hover:text-slate-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
                <div className="rounded-2xl border border-slate-200 bg-[#F8FCFF] p-4">
                  <p className="text-sm font-bold text-slate-950">{inspectedOrder.serviceName}</p>
                  <p className="mt-1 text-slate-600">
                    Jadwal: {inspectedOrder.bookingDate} pukul {inspectedOrder.timeSlot} (
                    {inspectedOrder.timePeriod}) · Durasi {inspectedOrder.hours} jam
                  </p>
                </div>

                <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <User className="h-3.5 w-3.5 text-[#008AC4]" />
                      Pelanggan
                    </span>
                    <span className="font-bold text-slate-950">{inspectedOrder.customerName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Phone className="h-3.5 w-3.5 text-[#008AC4]" />
                      Telepon / WA
                    </span>
                    <span className="font-bold text-slate-950 tabular-nums">
                      {inspectedOrder.customerPhone}
                    </span>
                  </div>
                  <div className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-[#008AC4]" />
                      Alamat Kunjungan
                    </span>
                    <p className="mt-1 font-semibold leading-relaxed text-slate-950">
                      {inspectedOrder.address}
                    </p>
                    {inspectedOrder.locationCoords && (
                      <p className="mt-1 font-mono text-[11px] text-[#008AC4] tabular-nums">
                        Koordinat Maps: {formatCoordinatesLabel(inspectedOrder.locationCoords)}
                      </p>
                    )}
                  </div>
                  <div className="px-4 py-3">
                    <span className="block text-slate-500">Deskripsi Tugas &amp; Catatan</span>
                    <p className="mt-1 font-medium leading-relaxed text-slate-800">
                      {inspectedOrder.notes || "Tidak ada catatan khusus dari pelanggan."}
                    </p>
                  </div>
                  {inspectedOrder.selectedAddOns.length > 0 && (
                    <div className="px-4 py-3">
                      <span className="block text-slate-500">Layanan Tambahan</span>
                      <ul className="mt-1.5 space-y-1">
                        {inspectedOrder.selectedAddOns.map((addon) => (
                          <li
                            key={addon.id}
                            className="flex justify-between font-semibold text-slate-800"
                          >
                            <span>+ {addon.name}</span>
                            <span className="tabular-nums">{formatIDR(addon.price)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Fee Breakdown */}
                <div className="space-y-1.5 rounded-2xl border border-[#6cddff]/80 bg-[#F2FBFF] p-4">
                  <p className="mb-1 text-xs font-bold text-slate-950">Rincian Biaya &amp; Fee</p>
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal Jasa Utama ({inspectedOrder.hours} jam)</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatIDR(inspectedOrder.baseSubtotal)}
                    </span>
                  </div>
                  {inspectedOrder.addOnsSubtotal > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal Add-On</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatIDR(inspectedOrder.addOnsSubtotal)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya Platform HomeExa (5%)</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatIDR(inspectedOrder.platformFee)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-[#BDEFFF] pt-2 font-bold text-slate-950">
                    <span>Total Dibayar Pelanggan ({inspectedOrder.paymentMethod})</span>
                    <span className="tabular-nums">{formatIDR(inspectedOrder.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-emerald-800 font-extrabold">
                    <span>Estimasi Pendapatan Anda</span>
                    <span className="tabular-nums">
                      {formatIDR(inspectedOrder.baseSubtotal + inspectedOrder.addOnsSubtotal)}
                    </span>
                  </div>
                </div>

                {inspectedOrder.status === "waiting_provider" && (
                  <div className="space-y-2.5 pt-1">
                    <input
                      type="text"
                      value={rejectReason[inspectedOrder.id] ?? ""}
                      onChange={(e) =>
                        setRejectReason((prev) => ({
                          ...prev,
                          [inspectedOrder.id]: e.target.value,
                        }))
                      }
                      placeholder="Isi alasan jika ingin menolak pesanan..."
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-[#00B4F0] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyOrderId === inspectedOrder.id}
                        onClick={() =>
                          void handleOrderAction(inspectedOrder.id, "rejected_by_provider")
                        }
                        className="flex-1 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        Tolak Pesanan
                      </button>
                      <button
                        type="button"
                        disabled={busyOrderId === inspectedOrder.id}
                        onClick={() => void handleOrderAction(inspectedOrder.id, "accepted")}
                        className="flex-1 rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#38C9FF]"
                      >
                        Terima Pesanan
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POPUP 2: Completion Documentation Upload Modal */}
      <AnimatePresence>
        {completingOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="complete-order-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busyOrderId) setCompletingOrder(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#E5F8FF] to-[#F7FCFF] px-5 py-4">
                <div>
                  <p className="font-mono text-[11px] font-bold text-[#008AC4]">
                    {completingOrder.id}
                  </p>
                  <h3 id="complete-order-title" className="text-base font-extrabold text-slate-950">
                    Unggah Bukti Penyelesaian Layanan
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={busyOrderId === completingOrder.id}
                  onClick={() => setCompletingOrder(null)}
                  aria-label="Tutup modal penyelesaian"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs hover:text-slate-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <p className="text-slate-600 leading-relaxed">
                  Lampirkan foto hasil pengerjaan untuk{" "}
                  <strong className="text-slate-900">{completingOrder.serviceName}</strong> agar
                  pelanggan ({completingOrder.customerName}) dapat memeriksa bukti kerja dan memberi
                  penilaian.
                </p>

                <div>
                  <label
                    htmlFor="completion-proof-upload"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#00B4F0] bg-[#F2FBFF] p-5 text-center transition-colors hover:bg-[#ECF9FF]"
                  >
                    {completionProofUrl ? (
                      <div className="h-44 w-full overflow-hidden rounded-xl bg-white">
                        <SafeImage
                          src={completionProofUrl}
                          alt="Preview bukti pekerjaan"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <>
                        <Camera className="h-7 w-7 text-[#008AC4]" />
                        <span className="font-bold text-slate-900">
                          Pilih Foto Hasil Pengerjaan (Wajib)
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Format JPG, PNG, atau WEBP
                        </span>
                      </>
                    )}
                    <input
                      id="completion-proof-upload"
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCompletionProofFile(e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="completion-note-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Catatan Hasil Pengerjaan (Opsional)
                  </label>
                  <textarea
                    id="completion-note-input"
                    rows={2}
                    value={completionNote}
                    onChange={(e) => setCompletionNote(e.target.value)}
                    placeholder="Contoh: Ruang keluarga dan kaca jendela sudah dibersihkan rapi."
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busyOrderId === completingOrder.id}
                    onClick={() => setCompletingOrder(null)}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={!completionProofUrl || busyOrderId === completingOrder.id}
                    onClick={() =>
                      void handleOrderAction(completingOrder.id, "completed", {
                        completionProofUrl,
                        completionNote,
                      })
                    }
                    className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyOrderId === completingOrder.id ? "Menyimpan..." : "Kirim & Selesaikan"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POPUP 3: Delete Service Confirmation Modal */}
      <AnimatePresence>
        {serviceToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-service-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !busyServiceId) setServiceToDelete(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="delete-service-title" className="text-base font-extrabold text-slate-950">
                    Konfirmasi Hapus Layanan
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Apakah Anda yakin ingin menghapus layanan{" "}
                    <strong className="text-slate-900">&ldquo;{serviceToDelete.name}&rdquo;</strong>{" "}
                    dari katalog? Tindakan ini tidak dapat dibatalkan. Jika hanya ingin
                    menyembunyikan sementara, gunakan tombol Nonaktif.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={busyServiceId === serviceToDelete.id}
                  onClick={() => setServiceToDelete(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busyServiceId === serviceToDelete.id}
                  onClick={() => void handleConfirmDeleteService()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {busyServiceId === serviceToDelete.id ? "Menghapus..." : "Ya, Hapus Layanan"}
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
