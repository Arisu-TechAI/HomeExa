import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  LogIn,
  ShieldCheck,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type {
  OrderNotification,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareDocumentUpload } from "../utils/fileUpload";

export interface AuthSuccessPayload {
  token?: string;
  user: PublicUser;
  provider?: ProviderProfile;
  notifications?: OrderNotification[];
}

interface AuthModalProps {
  isOpen: boolean;
  categories: ServiceCategory[];
  authConfig: {
    hasEnvAdminPasscode: boolean;
    adminClaimed: boolean;
  };
  onClose: () => void;
  onAuthSuccess: (payload: AuthSuccessPayload) => Promise<void> | void;
}

export function AuthModal({
  isOpen,
  categories,
  authConfig,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register" | "admin_claim" | "forgot">("login");

  // Login state (supports email or username)
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register state
  const [role, setRole] = useState<"customer" | "provider">("customer");
  const [regUsername, setRegUsername] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Provider extra fields
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "home-cleaning");
  const [specialty, setSpecialty] = useState("");
  const [experienceYears, setExperienceYears] = useState("2");
  const [hourlyRate, setHourlyRate] = useState("120000");
  const [serviceArea, setServiceArea] = useState("Jakarta Selatan");
  const [bio, setBio] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [documentPreview, setDocumentPreview] = useState<string | undefined>(undefined);

  // Admin first-run claim state
  const [adminUsername, setAdminUsername] = useState("admin");
  const [adminEmail, setAdminEmail] = useState("arizkysaputra229@gmail.com");
  const [adminName, setAdminName] = useState("Administrator HomeExa");
  const [adminPassword, setAdminPassword] = useState("");

  // Forgot password state
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotEmailResolved, setForgotEmailResolved] = useState("");
  const [forgotPreviewCode, setForgotPreviewCode] = useState<string | null>(null);
  const [forgotCode, setForgotCode] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const showAdminClaimTab = !authConfig.hasEnvAdminPasscode && !authConfig.adminClaimed;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>("/api/auth/login", {
        method: "POST",
        body: {
          identifier: identifier.trim(),
          password: loginPassword,
        },
      });
      await onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke akun.");
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareDocumentUpload(file);
      setDocumentName(prepared.name);
      setDocumentType(prepared.type);
      setDocumentPreview(prepared.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membaca file dokumen.");
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload & { message?: string }>(
        "/api/auth/register",
        {
          method: "POST",
          body: {
            role,
            username: regUsername.trim(),
            name: regName.trim(),
            email: regEmail.trim(),
            phone: regPhone.trim(),
            address: regAddress.trim(),
            password: regPassword,
            ...(role === "provider"
              ? {
                  categoryId,
                  specialty: specialty.trim(),
                  experienceYears: Number(experienceYears),
                  hourlyRate: Number(hourlyRate),
                  serviceArea: serviceArea.trim(),
                  bio: bio.trim(),
                  documentName,
                  documentType,
                  documentPreview,
                }
              : {}),
          },
        },
      );
      await onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mendaftarkan akun.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>("/api/auth/admin-claim", {
        method: "POST",
        body: {
          username: adminUsername.trim(),
          email: adminEmail.trim(),
          name: adminName.trim(),
          password: adminPassword,
        },
      });
      await onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengatur akun Admin.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        email: string;
        maskedEmail: string;
        previewCode: string;
        expiresInMinutes: number;
      }>("/api/auth/forgot-password/request", {
        method: "POST",
        body: { identifier: forgotIdentifier.trim() },
      });
      setForgotEmailResolved(res.email);
      setForgotPreviewCode(res.previewCode);
      setInfoMsg(
        `Kode verifikasi untuk ${res.maskedEmail} berlaku ${res.expiresInMinutes} menit.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal meminta kode verifikasi.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; email: string }>(
        "/api/auth/forgot-password/reset",
        {
          method: "POST",
          body: {
            email: forgotEmailResolved,
            code: forgotCode.trim(),
            newPassword: forgotNewPassword,
            confirmPassword: forgotConfirmPassword,
          },
        },
      );
      setIdentifier(res.email);
      setLoginPassword("");
      setForgotEmailResolved("");
      setForgotPreviewCode(null);
      setForgotCode("");
      setForgotNewPassword("");
      setForgotConfirmPassword("");
      setTab("login");
      setInfoMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah kata sandi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="auth-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-[#fcfdff] p-6 shadow-2xl ring-1 ring-slate-200 sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold tracking-wide text-[#008AC4]">
                  Portal Akun HomeExa
                </p>
                <h2 id="auth-modal-title" className="text-xl font-extrabold text-slate-950">
                  {tab === "login"
                    ? "Masuk dengan Email atau Username"
                    : tab === "register"
                      ? "Daftar Akun HomeExa"
                      : tab === "admin_claim"
                        ? "Setup Akun Admin Pertama Kali"
                        : "Atur Ulang Kata Sandi"}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  {tab === "login"
                    ? "Login sebagai Customer atau Provider melalui Email atau Username"
                    : tab === "register"
                      ? "Daftar sebagai Customer untuk memesan layanan atau Provider untuk menawarkan jasa."
                      : tab === "admin_claim"
                        ? "Pengaturan akun administrator untuk verifikasi mitra dan katalog."
                        : "Masukkan email atau username Anda untuk menerima kode verifikasi pemulihan sandi."}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup portal autentikasi"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:text-slate-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Primary Mode Tabs */}
            <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  tab === "login"
                    ? "bg-[#00B4F0] text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                  tab === "register"
                    ? "bg-[#00B4F0] text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-950"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Daftar Akun</span>
              </button>
              {showAdminClaimTab && (
                <button
                  type="button"
                  onClick={() => {
                    setTab("admin_claim");
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                    tab === "admin_claim"
                      ? "bg-slate-950 text-[#6cddff] shadow-xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Setup Admin</span>
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{infoMsg}</span>
              </div>
            )}

            {tab === "login" && (
              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-800">
                    Email atau Username
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="contoh: budi.santoso atau budi@email.com"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800">Kata Sandi</label>
                    <button
                      type="button"
                      onClick={() => {
                        setTab("forgot");
                        setForgotIdentifier(identifier);
                        setError(null);
                        setInfoMsg(null);
                      }}
                      className="text-[11px] font-bold text-[#008AC4] hover:underline"
                    >
                      Lupa password?
                    </button>
                  </div>
                  <div className="relative mt-1">
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#38C9FF] disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{loading ? "Memverifikasi..." : "Masuk ke Akun"}</span>
                </button>

                {showAdminClaimTab && (
                  <div className="rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3.5 text-xs text-slate-700">
                    <p className="font-bold text-slate-950">Belum mengatur akun Admin?</p>
                    <p className="mt-0.5">
                      Gunakan tab{" "}
                      <button
                        type="button"
                        onClick={() => setTab("admin_claim")}
                        className="font-bold text-[#008AC4] underline"
                      >
                        Setup Admin
                      </button>{" "}
                      untuk membuat username dan kata sandi Admin pertama kali.
                    </p>
                  </div>
                )}
              </form>
            )}

            {tab === "register" && (
              <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-800">Daftar Sebagai</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("customer")}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                        role === "customer"
                          ? "border-[#00B4F0] bg-[#E8F9FF] text-slate-950"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Customer (Pemesanan)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("provider")}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                        role === "provider"
                          ? "border-[#00B4F0] bg-[#E8F9FF] text-slate-950"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Penyedia Jasa (Mitra)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-slate-800">Username</label>
                    <input
                      type="text"
                      required
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="misal: budi.santoso"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800">Nama Lengkap</label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Nama sesuai identitas"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800">Alamat Email</label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800">Nomor WhatsApp / HP</label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-800">Kata Sandi</label>
                  <div className="relative mt-1">
                    <input
                      type={showRegPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showRegPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-800">Alamat Lengkap</label>
                  <textarea
                    required
                    rows={2}
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Jalan, nomor rumah/apartemen, kecamatan, dan kota"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                {role === "provider" && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-xs font-bold text-slate-900">
                      Informasi Keahlian & Verifikasi Penyedia Jasa
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="text-xs font-bold text-slate-700">Kategori Layanan</label>
                        <select
                          value={categoryId}
                          onChange={(e) => setCategoryId(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                        >
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700">Area Layanan / Lokasi</label>
                        <input
                          type="text"
                          required
                          value={serviceArea}
                          onChange={(e) => setServiceArea(e.target.value)}
                          placeholder="Jakarta Selatan & Pusat"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700">Spesialisasi</label>
                        <input
                          type="text"
                          required
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                          placeholder="Deep Cleaning / Teknisi AC"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs font-bold text-slate-700">Pengalaman (Thn)</label>
                          <input
                            type="number"
                            min={0}
                            max={50}
                            required
                            value={experienceYears}
                            onChange={(e) => setExperienceYears(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-700">Tarif/Jam (Rp)</label>
                          <input
                            type="number"
                            min={25000}
                            step={5000}
                            required
                            value={hourlyRate}
                            onChange={(e) => setHourlyRate(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700">Bio Singkat</label>
                      <textarea
                        rows={2}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Pengalaman dan standar kerja Anda..."
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700">
                        Dokumen KTP / Sertifikat Keahlian
                      </label>
                      <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#00B4F0] bg-white p-3 text-xs font-bold text-[#008AC4] hover:bg-[#F2FBFF]">
                        <Upload className="h-4 w-4" />
                        <span>
                          {documentName ? documentName : "Unggah Foto / PDF Dokumen Pendukung"}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleDocumentChange(e)}
                          className="sr-only"
                        />
                      </label>
                      {documentName && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <FileText className="h-3.5 w-3.5" />
                          Siap dikirim: {documentName}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (role === "provider" && !documentName)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3 text-sm font-bold text-slate-950 shadow-xs transition-colors hover:bg-[#38C9FF] disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{loading ? "Menyimpan ke Database..." : "Buat Akun & Masuk"}</span>
                </button>
              </form>
            )}

            {tab === "admin_claim" && showAdminClaimTab && (
              <form onSubmit={handleAdminClaimSubmit} className="mt-5 space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-[#F2FBFF] p-3.5 text-xs text-slate-700">
                  <p className="font-bold text-slate-950">Pengaturan Awal Akun Admin</p>
                  <p className="mt-0.5">
                    Tetapkan username, email, dan kata sandi Admin utama. Kredensial akan
                    di-hash dengan bcrypt dan disimpan langsung ke tabel{" "}
                    <span className="font-mono font-semibold">users</span> PostgreSQL.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-slate-800">Username Admin</label>
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-800">Nama Tampilan</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-800">Email Admin</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-800">Kata Sandi Admin</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-[#6cddff] transition-colors hover:bg-slate-800 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{loading ? "Menyimpan Admin..." : "Simpan & Masuk sebagai Admin"}</span>
                </button>
              </form>
            )}

            {tab === "forgot" && (
              <div className="mt-5 space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-950"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Kembali ke halaman Masuk
                </button>

                {!forgotEmailResolved ? (
                  <form onSubmit={handleRequestResetCode} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-800">
                        Email atau Username Terdaftar
                      </label>
                      <input
                        type="text"
                        required
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="Masukkan email atau username"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3 text-sm font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-50"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>{loading ? "Memproses..." : "Kirim Kode Verifikasi"}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                    {forgotPreviewCode && (
                      <div className="rounded-2xl border border-[#6cddff] bg-[#F2FBFF] p-3.5 text-xs text-slate-800">
                        <p className="font-bold text-slate-950">Kode Verifikasi Pratinjau</p>
                        <p className="mt-1 font-mono text-lg font-extrabold tracking-widest text-[#008AC4]">
                          {forgotPreviewCode}
                        </p>
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-bold text-slate-800">
                        Kode Verifikasi 6 Digit
                      </label>
                      <input
                        type="text"
                        required
                        value={forgotCode}
                        onChange={(e) => setForgotCode(e.target.value)}
                        placeholder="6 digit angka"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-800">Password Baru</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-800">
                        Konfirmasi Password Baru
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        placeholder="Ulangi password baru"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3 text-sm font-bold text-slate-950 hover:bg-[#38C9FF] disabled:opacity-50"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>{loading ? "Menyimpan..." : "Simpan Password Baru"}</span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
