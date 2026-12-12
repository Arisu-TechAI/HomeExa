import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Upload,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type {
  OrderNotification,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";
import { prepareDocumentUpload } from "../utils/fileUpload";

export interface AuthSuccessPayload {
  token: string;
  user: PublicUser;
  provider?: ProviderProfile;
  notifications: OrderNotification[];
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: "login" | "register";
  categories: ServiceCategory[];
  authConfig: {
    hasEnvAdminPasscode: boolean;
    adminClaimed: boolean;
  };
  onClose: () => void;
  onAuthSuccess: (payload: AuthSuccessPayload) => void;
}

export function AuthModal({
  isOpen,
  initialMode = "login",
  categories,
  authConfig,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register" | "admin-claim" | "forgot-password">(
    initialMode,
  );
  const [registerRole, setRegisterRole] = useState<"customer" | "provider">("customer");

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [showClaimPassword, setShowClaimPassword] = useState(false);

  // Forgot password state (Customer, Provider, Admin)
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetPreviewCode, setResetPreviewCode] = useState("");
  const [resetMaskedEmail, setResetMaskedEmail] = useState("");
  const [resetRole, setResetRole] = useState<"customer" | "provider" | "admin" | null>(null);

  // Admin claim state
  const [claimEmail, setClaimEmail] = useState("admin@homeexa.id");
  const [claimPassword, setClaimPassword] = useState("");

  // Registration state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("");

  // Provider extra fields (Flowchart 1 & 3)
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "home-cleaning");
  const [specialty, setSpecialty] = useState("");
  const [experienceYears, setExperienceYears] = useState("2");
  const [hourlyRate, setHourlyRate] = useState("120000");
  const [serviceArea, setServiceArea] = useState("Jakarta Selatan");
  const [bio, setBio] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [documentPreview, setDocumentPreview] = useState<string | undefined>(undefined);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const prepared = await prepareDocumentUpload(file);
      setDocumentName(prepared.name);
      setDocumentType(prepared.type);
      setDocumentPreview(prepared.preview);
    } catch (err) {
      setDocumentName("");
      setDocumentType("");
      setDocumentPreview(undefined);
      setError(err instanceof Error ? err.message : "Gagal memproses file dokumen.");
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>("/api/auth/login", {
        method: "POST",
        body: { email: loginEmail, password: loginPassword },
      });
      onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke akun.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string; email: string }>("/api/auth/register", {
        method: "POST",
        body: {
          role: registerRole,
          name,
          email,
          phone,
          password,
          address,
          categoryId: registerRole === "provider" ? categoryId : undefined,
          specialty: registerRole === "provider" ? specialty : undefined,
          experienceYears: registerRole === "provider" ? Number(experienceYears) : undefined,
          hourlyRate: registerRole === "provider" ? Number(hourlyRate) : undefined,
          serviceArea: registerRole === "provider" ? serviceArea : undefined,
          bio: registerRole === "provider" ? bio : undefined,
          documentName: registerRole === "provider" ? documentName : undefined,
          documentType: registerRole === "provider" ? documentType : undefined,
          documentPreview: registerRole === "provider" ? documentPreview : undefined,
        },
      });
      setSuccessMsg(res.message);
      setLoginEmail(res.email);
      setLoginPassword("");
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registrasi gagal.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaim = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>("/api/auth/admin-claim", {
        method: "POST",
        body: { email: claimEmail, password: claimPassword },
      });
      onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengklaim akses Admin.");
    } finally {
      setLoading(false);
    }
  };



  const openForgotPassword = () => {
    setError(null);
    setSuccessMsg(null);
    setResetStep("request");
    setResetEmail(loginEmail.trim());
    setResetCode("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setResetPreviewCode("");
    setResetMaskedEmail("");
    setResetRole(null);
    setMode("forgot-password");
  };

  const handleForgotPasswordRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        role: "customer" | "provider" | "admin";
        email: string;
        maskedEmail: string;
        previewCode: string;
        expiresInMinutes: number;
      }>("/api/auth/forgot-password/request", {
        method: "POST",
        body: { email: resetEmail },
      });
      setResetEmail(res.email);
      setResetMaskedEmail(res.maskedEmail);
      setResetPreviewCode(res.previewCode);
      setResetRole(res.role);
      setResetStep("confirm");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal meminta kode verifikasi reset password.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (resetNewPassword !== resetConfirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        role: "customer" | "provider" | "admin";
        email: string;
        message: string;
      }>("/api/auth/forgot-password/reset", {
        method: "POST",
        body: {
          email: resetEmail,
          code: resetCode,
          newPassword: resetNewPassword,
          confirmPassword: resetConfirmPassword,
        },
      });
      setSuccessMsg(res.message);
      setLoginEmail(res.email);
      setLoginPassword("");
      setResetCode("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setResetPreviewCode("");
      setResetStep("request");
      setMode("login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah kata sandi.");
    } finally {
      setLoading(false);
    }
  };

  const showAdminSetupTab = !authConfig.hasEnvAdminPasscode && !authConfig.adminClaimed;
  const resetRoleLabel =
    resetRole === "admin" ? "Admin" : resetRole === "provider" ? "Penyedia Jasa" : "Customer";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="auth-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#fcfdff] p-6 shadow-2xl ring-1 ring-slate-200 sm:p-8"
          >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-slate-950">
              {mode === "login"
                ? "Masuk ke HomeExa"
                : mode === "register"
                  ? "Daftar Akun Baru"
                  : mode === "forgot-password"
                    ? "Atur Ulang Kata Sandi"
                    : "Setup Awal Admin HomeExa"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === "login"
                ? "Silakan masuk ke akun terdaftar Anda atau lakukan registrasi untuk membuat akun baru."
                : mode === "register"
                  ? "Lengkapi data diri untuk mengakses layanan sebagai Customer atau Penyedia Jasa."
                  : mode === "forgot-password"
                    ? "Ubah kata sandi untuk semua jenis akun: Customer, Penyedia Jasa, maupun Admin."
                    : "Tetapkan kata sandi Admin pertama kali untuk mengakses konsol verifikasi dan laporan."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela autentikasi"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-5 flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === "login" || mode === "forgot-password"
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === "register"
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Registrasi
          </button>
          {showAdminSetupTab && (
            <button
              type="button"
              onClick={() => {
                setMode("admin-claim");
                setError(null);
              }}
              className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                mode === "admin-claim"
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Setup Admin
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === "login" && (
          <div className="mt-5 space-y-6">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700">
                  Email Akun
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-xs font-bold text-[#008AC4] transition-colors hover:text-slate-950 hover:underline"
                  >
                    Lupa Password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showLoginPassword ? "text" : "password"}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-xl border border-slate-200 bg-white pr-11 pl-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    title={showLoginPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition-colors hover:text-slate-700"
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
                className="w-full rounded-xl bg-[#01c3ff] px-4 py-3 text-sm font-bold text-[#2e282b] transition-colors hover:bg-[#33d0ff] disabled:opacity-60"
              >
                {loading ? "Memvalidasi..." : "Masuk ke Akun"}
              </button>
            </form>
          </div>
        )}

        {mode === "forgot-password" && (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setSuccessMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 transition-colors hover:text-slate-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Kembali ke Login</span>
              </button>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#008AC4]">
                <KeyRound className="h-3.5 w-3.5" />
                Semua Jenis Akun
              </span>
            </div>

            {resetStep === "request" ? (
              <form onSubmit={handleForgotPasswordRequest} className="space-y-4">
                <div className="rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3.5 text-xs leading-relaxed text-slate-700">
                  Masukkan email akun <strong>Customer</strong>, <strong>Penyedia Jasa</strong>,
                  atau <strong>Admin</strong> yang terdaftar untuk mendapatkan kode verifikasi 6
                  digit penggantian kata sandi.
                </div>
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700">
                    Email Akun Terdaftar
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#00b4f0] px-4 py-3 text-sm font-bold text-[#020618] transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
                >
                  {loading ? "Mengirim Kode Verifikasi..." : "Kirim Kode Verifikasi"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotPasswordReset} className="space-y-4">
                <div className="rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3.5 text-xs leading-relaxed text-slate-700">
                  <p>
                    Akun <strong>{resetRoleLabel}</strong> ({resetMaskedEmail}) terverifikasi.
                    Kode verifikasi berlaku 10 menit dan hanya dapat digunakan satu kali.
                  </p>
                  {resetPreviewCode && (
                    <p className="mt-2 rounded-xl border border-[#00B4F0]/30 bg-white px-3 py-2 text-xs text-slate-900">
                      Mode pratinjau — gunakan kode verifikasi:{" "}
                      <strong className="font-mono text-sm tracking-widest text-[#008AC4]">
                        {resetPreviewCode}
                      </strong>
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reset-code" className="block text-xs font-semibold text-slate-700">
                    Kode Verifikasi 6 Digit
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="Masukkan 6 digit kode"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password Baru (Min. 6 karakter)
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reset-new-password"
                        type={showResetNewPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetNewPassword((prev) => !prev)}
                        aria-label={showResetNewPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 transition-colors hover:text-slate-700"
                      >
                        {showResetNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Konfirmasi Password Baru
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="reset-confirm-password"
                        type={showResetConfirmPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetConfirmPassword((prev) => !prev)}
                        aria-label={showResetConfirmPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 transition-colors hover:text-slate-700"
                      >
                        {showResetConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 rounded-xl bg-[#00b4f0] px-4 py-3 text-sm font-bold text-[#020618] transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
                  >
                    {loading ? "Menyimpan Password..." : "Simpan Password Baru"}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setResetStep("request");
                      setResetCode("");
                      setError(null);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Minta Ulang Kode
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {mode === "register" && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            {/* Account Type Selector (Flowchart 1: Pilih Jenis Akun) */}
            <div>
              <span className="block text-xs font-semibold text-slate-700">Pilih Jenis Akun</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRegisterRole("customer")}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    registerRole === "customer"
                      ? "border-[#00B4F0] bg-[#ECF9FF] text-slate-950"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="block text-sm font-bold">Customer</span>
                  <span className="block text-xs text-slate-500">Pesan layanan rumah</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRegisterRole("provider")}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    registerRole === "provider"
                      ? "border-[#00B4F0] bg-[#ECF9FF] text-slate-950"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="block text-sm font-bold">Penyedia Jasa</span>
                  <span className="block text-xs text-slate-500">Butuh verifikasi Admin</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700">
                  Nama Lengkap
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700">
                  Nomor WhatsApp / HP
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700">
                  Alamat Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@domain.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700">
                  Kata Sandi (Min. 6 karakter)
                </label>
                <div className="relative mt-1">
                  <input
                    id="reg-password"
                    type={showRegisterPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegisterPassword((prev) => !prev)}
                    aria-label={showRegisterPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 transition-colors hover:text-slate-700"
                  >
                    {showRegisterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="reg-address" className="block text-xs font-semibold text-slate-700">
                Alamat Lengkap
              </label>
              <input
                id="reg-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Merdeka No. 10, Jakarta Selatan"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
            </div>

            {/* Flowchart 3: Provider Additional Data & Supporting Document Upload */}
            {registerRole === "provider" && (
              <div className="space-y-3 rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-4">
                <p className="text-xs font-bold text-slate-800">
                  Data Tambahan Penyedia Jasa & Dokumen Verifikasi
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="prov-cat"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Kategori Keahlian
                    </label>
                    <select
                      id="prov-cat"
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
                    <label
                      htmlFor="prov-specialty"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Spesialisasi Layanan
                    </label>
                    <input
                      id="prov-specialty"
                      type="text"
                      required
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="Contoh: Teknisi AC Split & Inverter"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="prov-exp"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Pengalaman (Thn)
                    </label>
                    <input
                      id="prov-exp"
                      type="number"
                      min={0}
                      max={40}
                      required
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prov-rate"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Tarif / Jam (Rp)
                    </label>
                    <input
                      id="prov-rate"
                      type="number"
                      min={25000}
                      step={5000}
                      required
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="prov-area"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Area Layanan
                    </label>
                    <input
                      id="prov-area"
                      type="text"
                      required
                      value={serviceArea}
                      onChange={(e) => setServiceArea(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="prov-bio" className="block text-xs font-semibold text-slate-700">
                    Deskripsi Singkat Pengalaman
                  </label>
                  <textarea
                    id="prov-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Ceritakan pengalaman kerja dan sertifikasi Anda..."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="prov-doc"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Upload Dokumen Pendukung (KTP / Sertifikat Keahlian)
                  </label>
                  <label
                    htmlFor="prov-doc"
                    className="mt-1.5 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-[#00B4F0] bg-white px-4 py-3 text-sm text-slate-700 transition-colors hover:bg-[#ECF9FF]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      {documentName ? (
                        <>
                          <FileText className="h-4 w-4 shrink-0 text-[#0099D6]" />
                          <span className="truncate font-medium">{documentName}</span>
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 shrink-0 text-[#0099D6]" />
                          <span>Pilih file JPG, PNG, atau PDF</span>
                        </>
                      )}
                    </span>
                    <span className="ml-2 shrink-0 text-xs font-bold text-[#0099D6]">Unggah</span>
                    <input
                      id="prov-doc"
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => void handleFileChange(e)}
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Format JPG, PNG, WEBP, atau PDF (maksimal 10 MB).
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#00B4F0] px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
            >
              {loading
                ? "Mengirim Pendaftaran..."
                : registerRole === "provider"
                  ? "Kirim Pendaftaran untuk Verifikasi Admin"
                  : "Buat Akun Customer"}
            </button>
          </form>
        )}

        {mode === "admin-claim" && showAdminSetupTab && (
          <form onSubmit={handleAdminClaim} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#6cddff]/60 bg-[#F2FBFF] p-3.5 text-xs text-slate-700">
              Mode pratinjau pertama kali: tentukan email dan kata sandi Admin untuk mengaktifkan
              Dashboard Admin HomeExa (verifikasi penyedia, kelola kategori, pantau pesanan, dan
              laporan).
            </div>
            <div>
              <label htmlFor="claim-email" className="block text-xs font-semibold text-slate-700">
                Email Admin
              </label>
              <input
                id="claim-email"
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="claim-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Kata Sandi Admin Baru (Min. 6 karakter)
              </label>
              <div className="relative mt-1.5">
                <input
                  id="claim-password"
                  type={showClaimPassword ? "text" : "password"}
                  required
                  minLength={6}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Buat kata sandi Admin"
                  className="w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowClaimPassword((prev) => !prev)}
                  aria-label={showClaimPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 transition-colors hover:text-slate-700"
                >
                  {showClaimPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#01c3ff] px-4 py-3 text-sm font-bold text-[#2e282b] transition-colors hover:bg-[#33d0ff] disabled:opacity-60"
            >
              {loading ? "Menyimpan Akses Admin..." : "Aktifkan & Masuk sebagai Admin"}
            </button>
          </form>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
