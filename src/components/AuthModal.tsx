import { AlertCircle, CheckCircle2, FileText, ShieldCheck, Upload, X } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type {
  OrderNotification,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
} from "../types/marketplace";
import { apiRequest } from "../utils/apiClient";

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
  const [mode, setMode] = useState<"login" | "register" | "admin-claim">(initialMode);
  const [registerRole, setRegisterRole] = useState<"customer" | "provider">("customer");

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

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

  if (!isOpen) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocumentName(file.name);
    setDocumentType(file.type || "application/octet-stream");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDocumentPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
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

  const handleQuickDemo = async (userId: string) => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const payload = await apiRequest<AuthSuccessPayload>("/api/auth/demo-session", {
        method: "POST",
        body: { userId },
      });
      onAuthSuccess(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuka sesi pratinjau.");
    } finally {
      setLoading(false);
    }
  };

  const showAdminSetupTab = !authConfig.hasEnvAdminPasscode && !authConfig.adminClaimed;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#fcfdff] p-6 shadow-2xl ring-1 ring-slate-200 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-slate-950">
              {mode === "login"
                ? "Masuk ke HomeExa"
                : mode === "register"
                  ? "Daftar Akun Baru"
                  : "Setup Awal Admin HomeExa"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {mode === "login"
                ? "Pilih login akun terdaftar atau coba pratinjau alur Customer dan Penyedia Jasa."
                : mode === "register"
                  ? "Lengkapi data diri untuk mengakses layanan sebagai Customer atau Penyedia Jasa."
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
              mode === "login"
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
                  placeholder="nama@email.com atau admin@homeexa.id"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                  Kata Sandi
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none focus:ring-2 focus:ring-[#6cddff]/40"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#00B4F0] px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
              >
                {loading ? "Memvalidasi..." : "Masuk ke Akun"}
              </button>
            </form>

            {/* Quick Role Preview per Flowchart Testing */}
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-semibold text-slate-500">
                Akses Pratinjau Cepat (Customer & Penyedia Jasa)
              </p>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("cust-siti")}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                >
                  <span className="text-sm font-bold text-slate-900">Siti Rahma</span>
                  <span className="text-xs text-slate-500">Customer · Pesan & Beri Rating</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("prov-user-regina")}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                >
                  <span className="text-sm font-bold text-slate-900">Regina Putri</span>
                  <span className="text-xs text-slate-500">Provider Aktif · Kelola Pesanan</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemo("prov-user-hendra")}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF]"
                >
                  <span className="text-sm font-bold text-slate-900">Hendra Kusuma</span>
                  <span className="text-xs text-slate-500">Provider · Menunggu Verifikasi</span>
                </button>
                {showAdminSetupTab && (
                  <button
                    type="button"
                    onClick={() => setMode("admin-claim")}
                    className="flex flex-col items-start rounded-xl border border-slate-200 bg-slate-900 p-3 text-left text-white transition-colors hover:bg-slate-800"
                  >
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                      <ShieldCheck className="h-4 w-4 text-[#6cddff]" />
                      Setup Akses Admin
                    </span>
                    <span className="text-xs text-slate-300">Klaim kata sandi Admin pertama</span>
                  </button>
                )}
              </div>
            </div>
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
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-[#00B4F0] focus:outline-none"
                />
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
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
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
              Konsol Admin HomeExa (verifikasi penyedia, kelola kategori, pantau pesanan, dan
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
              <input
                id="claim-password"
                type="password"
                required
                minLength={6}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Buat kata sandi Admin"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#00B4F0] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-[#6cddff] transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? "Menyimpan Akses Admin..." : "Aktifkan & Masuk sebagai Admin"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
