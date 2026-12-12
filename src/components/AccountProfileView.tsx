import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { BookingOrder, ProviderProfile, PublicUser } from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import {
  canChangeEmail,
  formatIDR,
  formatRemainingCooldown,
  validateProfileUpdateInput,
} from "../utils/marketplaceRules";
import { SafeImage } from "./SafeImage";

interface AccountProfileViewProps {
  user: PublicUser;
  provider: ProviderProfile | null;
  authToken: string;
  customerOrders: BookingOrder[];
  onBackToHome: () => void;
  onOpenRoleWorkspace: () => void;
  onProfileUpdated: (payload: { user: PublicUser; provider?: ProviderProfile }) => void;
  onLogout: () => void;
}

function getRoleLabel(role: PublicUser["role"]) {
  if (role === "admin") return "Administrator HomeExa";
  if (role === "provider") return "Penyedia Jasa HomeExa";
  return "Customer HomeExa";
}

function getAccountStatusText(user: PublicUser, provider: ProviderProfile | null) {
  if (user.role === "admin") return "Aktif · Akses Penuh Dashboard Admin";
  if (user.role === "provider" && provider) {
    if (provider.verificationStatus === "approved") return "Terverifikasi Aktif";
    if (provider.verificationStatus === "rejected") return "Ditolak / Perlu Revisi";
    return "Menunggu Verifikasi Admin";
  }
  return user.customerStatus === "suspended" ? "Ditangguhkan" : "Aktif";
}

function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file foto."));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        reject(new Error("File foto kosong."));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak dapat diproses."));
      img.onload = () => {
        const maxSide = 400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          if (result.length > 1_500_000) {
            reject(new Error("Ukuran foto profil setelah diproses masih terlalu besar (maks. 1,5 MB)."));
            return;
          }
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function AccountProfileView({
  user,
  provider,
  authToken,
  customerOrders,
  onBackToHome,
  onOpenRoleWorkspace,
  onProfileUpdated,
  onLogout,
}: AccountProfileViewProps) {
  const effectiveAvatar = user.avatarUrl || provider?.avatarUrl || "";

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address);
  const [avatarDraft, setAvatarDraft] = useState(effectiveAvatar);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setAddress(user.address);
    setAvatarDraft(user.avatarUrl || provider?.avatarUrl || "");
  }, [user, provider]);

  const emailCooldown = canChangeEmail(user.emailUpdatedAt);

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const joinedDate = new Date(user.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const workspaceLabel =
    user.role === "admin"
      ? "Buka Dashboard Admin"
      : user.role === "provider"
        ? "Buka Dashboard Mitra"
        : `Lihat Pesanan Saya (${customerOrders.length})`;

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      setError("Foto profil harus berformat PNG, JPG, WEBP, atau GIF.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Ukuran file foto maksimal 8 MB.");
      return;
    }
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarDraft(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto profil.");
    }
  };

  const handleCancelEdit = () => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setAddress(user.address);
    setAvatarDraft(effectiveAvatar);
    setError(null);
    setIsEditing(false);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail !== user.email.toLowerCase() && !emailCooldown.allowed) {
      setError(
        `Email hanya dapat diubah setiap 1x24 jam. Anda dapat mengubah email kembali dalam ${formatRemainingCooldown(emailCooldown.remainingMs)}.`,
      );
      return;
    }

    const validationErrors = validateProfileUpdateInput({
      name,
      email: trimmedEmail,
      phone,
      address,
      role: user.role,
    });
    if (validationErrors.length > 0) {
      setError(validationErrors[0]);
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest<{ user: PublicUser; provider?: ProviderProfile }>(
        "/api/account/profile",
        {
          method: "PUT",
          token: authToken,
          body: {
            name: name.trim(),
            email: trimmedEmail,
            phone: phone.trim(),
            address: address.trim(),
            avatarUrl: avatarDraft,
          },
        },
      );
      onProfileUpdated(res);
      setIsEditing(false);
      setSuccessMsg(
        trimmedEmail !== user.email.toLowerCase()
          ? "Informasi akun dan email berhasil diperbarui. Perubahan email berikutnya dapat dilakukan dalam 1x24 jam."
          : "Informasi akun berhasil diperbarui.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan perubahan akun.");
    } finally {
      setSaving(false);
    }
  };

  const shownAvatar = isEditing ? avatarDraft : effectiveAvatar;

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#01c3ff] hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Beranda
        </button>

        <button
          type="button"
          onClick={onOpenRoleWorkspace}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-[#01c3ff] hover:bg-[#F2FBFF]"
        >
          {workspaceLabel}
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        {/* Profile Banner */}
        <div className="bg-gradient-to-r from-[#6cddff]/35 via-[#DAF6F6]/60 to-[#fcfdff] px-6 py-8 sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0">
                <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-white bg-[#6cddff] shadow-sm">
                  {shownAvatar ? (
                    <SafeImage
                      src={shownAvatar}
                      alt={`Foto profil ${user.name}`}
                      fallbackTitle={user.name}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#01c3ff] text-xl font-extrabold text-[#2e282b]">
                      {initials || <User className="h-8 w-8" />}
                    </div>
                  )}
                </div>
                {isEditing && (
                  <label
                    htmlFor="profile-photo-input"
                    title="Ubah foto profil"
                    className="absolute -right-1 -bottom-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#00b4f0] text-[#020618] shadow-sm transition-colors hover:bg-[#33c6f6]"
                  >
                    <Camera className="h-4 w-4" />
                    <input
                      id="profile-photo-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => void handlePhotoUpload(e)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
              <div>
                <p className="text-xs font-bold tracking-wide text-[#008AC4]">
                  {getRoleLabel(user.role)}
                </p>
                <h1 className="mt-0.5 text-2xl font-extrabold text-slate-950">{user.name}</h1>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <BadgeCheck className="h-4 w-4 text-[#008AC4]" />
                  {getAccountStatusText(user, provider)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-[#01c3ff] px-5 py-2.5 text-xs font-bold text-[#2e282b] transition-colors hover:bg-[#33d0ff] sm:self-center"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Core Account Details */}
        <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2 sm:p-8">
          <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-950">Informasi Akun Pengguna</h2>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 transition-colors hover:border-[#00B4F0] hover:text-slate-950"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#008AC4]" />
                  Ubah Data
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
                <div>
                  <span className="block font-semibold text-slate-600">Foto Profil</span>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="profile-photo-btn-input"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-800 transition-colors hover:border-[#00B4F0]"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#008AC4]" />
                      Pilih Foto Baru
                      <input
                        id="profile-photo-btn-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => void handlePhotoUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    {avatarDraft && (
                      <button
                        type="button"
                        onClick={() => setAvatarDraft("")}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Foto
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-profile-name" className="block font-semibold text-slate-600">
                    Nama Akun
                  </label>
                  <input
                    id="edit-profile-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-profile-email" className="block font-semibold text-slate-600">
                    Email Terdaftar
                  </label>
                  <input
                    id="edit-profile-email"
                    type="email"
                    required
                    disabled={!emailCooldown.allowed}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                  />
                  {!emailCooldown.allowed ? (
                    <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-amber-800">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        Perubahan email dibatasi 1x24 jam. Dapat diubah lagi dalam{" "}
                        {formatRemainingCooldown(emailCooldown.remainingMs)}.
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Batas penggantian email: maksimal 1 kali setiap 24 jam.
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="edit-profile-phone" className="block font-semibold text-slate-600">
                    Nomor Telepon
                  </label>
                  <input
                    id="edit-profile-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-profile-address"
                    className="block font-semibold text-slate-600"
                  >
                    Alamat Utama
                  </label>
                  <textarea
                    id="edit-profile-address"
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    aria-busy={saving}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#33c6f6] disabled:opacity-60"
                  >
                    {saving && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                    <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCancelEdit}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    Batal
                  </button>
                </div>
              </form>
            ) : (
              <dl className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Nama Lengkap</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">{user.name}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Email Terdaftar</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{user.email}</dd>
                    {!emailCooldown.allowed && (
                      <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                        Email dapat diubah kembali dalam{" "}
                        {formatRemainingCooldown(emailCooldown.remainingMs)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Nomor Telepon</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                      {user.phone || "Belum dilengkapi"}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Alamat Utama</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {user.address || "Belum dilengkapi"}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#008AC4]" />
                  <div>
                    <dt className="font-semibold text-slate-500">Terdaftar Sejak</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{joinedDate}</dd>
                  </div>
                </div>
              </dl>
            )}
          </div>

          {/* Role-Specific Summary */}
          <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
            {user.role === "provider" && provider ? (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <Briefcase className="h-4 w-4 text-[#008AC4]" />
                  Profil Mitra Penyedia Jasa
                </h2>
                <dl className="space-y-3 text-xs">
                  <div>
                    <dt className="font-semibold text-slate-500">Spesialisasi</dt>
                    <dd className="mt-0.5 font-bold text-slate-900">{provider.specialty}</dd>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="font-semibold text-slate-500">Tarif Layanan</dt>
                      <dd className="mt-0.5 font-bold text-slate-900 tabular-nums">
                        {formatIDR(provider.hourlyRate)}/jam
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-500">Rating & Ulasan</dt>
                      <dd className="mt-0.5 inline-flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {provider.rating.toFixed(1)} ({provider.reviewCount})
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500">Area Layanan</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{provider.serviceArea}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-slate-500">Dokumen Verifikasi</dt>
                    <dd className="mt-0.5 font-mono text-slate-800">{provider.documentName}</dd>
                  </div>
                </dl>
              </>
            ) : user.role === "admin" ? (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <ShieldCheck className="h-4 w-4 text-[#008AC4]" />
                  Ringkasan Akses Administrator
                </h2>
                <p className="text-xs leading-relaxed text-slate-600">
                  Akun Administrator memiliki wewenang penuh untuk memverifikasi dokumen mitra
                  penyedia jasa, mengelola akun pelanggan, memperbarui kategori layanan, memantau
                  pesanan, dan melihat laporan pendapatan marketplace HomeExa.
                </p>
              </>
            ) : (
              <>
                <h2 className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-950">
                  <ShieldCheck className="h-4 w-4 text-[#008AC4]" />
                  Aktivitas Akun Pelanggan
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Total Pesanan</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-950 tabular-nums">
                      {customerOrders.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">Layanan Selesai</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-950 tabular-nums">
                      {customerOrders.filter((o) => o.status === "completed").length}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Kelola jadwal kunjungan, pantau konfirmasi penyedia jasa, dan berikan ulasan
                  layanan melalui halaman Pesanan Saya.
                </p>
              </>
            )}

            <button
              type="button"
              onClick={onOpenRoleWorkspace}
              className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#33c6f6]"
            >
              {workspaceLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
