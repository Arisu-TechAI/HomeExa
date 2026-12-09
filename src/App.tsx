import {
  ArrowRight,
  Bot,
  ChevronDown,
  ClipboardList,
  Home,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { APP_CONFIG } from "../appConfig.js";
import { AdminWorkspace } from "./components/AdminWorkspace";
import { AiConsultantDrawer } from "./components/AiConsultantDrawer";
import { AuthModal, type AuthSuccessPayload } from "./components/AuthModal";
import { BrandLogo } from "./components/BrandLogo";
import { CustomerOrdersPanel } from "./components/CustomerOrdersPanel";
import { ProviderWorkspace } from "./components/ProviderWorkspace";
import { SafeImage } from "./components/SafeImage";
import { ServiceBookingModal } from "./components/ServiceBookingModal";
import type {
  BookingOrder,
  MarketplaceService,
  OrderNotification,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
} from "./types/marketplace";
import { apiRequest } from "./utils/apiClient";
import { filterServicesByCategoryAndQuery, formatIDR } from "./utils/marketplaceRules";

interface BootstrapResponse {
  categories: ServiceCategory[];
  services: MarketplaceService[];
  providers: ProviderProfile[];
  reviews: Array<{
    id: string;
    name: string;
    role: string;
    rating: number;
    quote: string;
  }>;
  authConfig: {
    hasEnvAdminPasscode: boolean;
    adminClaimed: boolean;
  };
}

export default function App() {
  const [categories, setCategories] = useState<ServiceCategory[]>(APP_CONFIG.categories);
  const [services, setServices] = useState<MarketplaceService[]>(
    APP_CONFIG.products.map((p) => ({ ...p, active: true })),
  );
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [dynamicReviews, setDynamicReviews] = useState<BootstrapResponse["reviews"]>([]);
  const [authConfig, setAuthConfig] = useState({
    hasEnvAdminPasscode: false,
    adminClaimed: false,
  });

  // Auth session kept strictly in React memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [currentProvider, setCurrentProvider] = useState<ProviderProfile | null>(null);
  const [notifications, setNotifications] = useState<OrderNotification[]>([]);
  const [customerOrders, setCustomerOrders] = useState<BookingOrder[]>([]);

  // View navigation
  const [activeView, setActiveView] = useState<
    "marketplace" | "customer_orders" | "provider_workspace" | "admin_workspace"
  >("marketplace");

  // Marketplace filters & modals
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedService, setSelectedService] = useState<MarketplaceService | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(APP_CONFIG.faq[0]?.id ?? null);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapResponse>("/api/bootstrap");
      setCategories(data.categories);
      setServices(data.services);
      setProviders(data.providers);
      setDynamicReviews(data.reviews);
      setAuthConfig(data.authConfig);
    } catch {
      // Initial render keeps APP_CONFIG fallback
    }
  }, []);

  const loadCustomerOrders = useCallback(async (token: string) => {
    try {
      const res = await apiRequest<{ orders: BookingOrder[] }>("/api/bookings/mine", {
        token,
      });
      setCustomerOrders(res.orders);
    } catch {
      // Ignore if not customer
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  const filteredServices = useMemo(
    () => filterServicesByCategoryAndQuery(services, selectedCategoryId, searchQuery),
    [services, selectedCategoryId, searchQuery],
  );

  const allTestimonials = useMemo(() => {
    const merged = [...dynamicReviews, ...APP_CONFIG.testimonials];
    return merged.slice(0, 3);
  }, [dynamicReviews]);

  const handleAuthSuccess = async (payload: AuthSuccessPayload) => {
    setAuthToken(payload.token);
    setCurrentUser(payload.user);
    setCurrentProvider(payload.provider ?? null);
    setNotifications(payload.notifications ?? []);
    setIsAuthOpen(false);

    if (payload.user.role === "customer") {
      await loadCustomerOrders(payload.token);
      if (!selectedService) {
        setActiveView("marketplace");
      }
    } else if (payload.user.role === "provider") {
      setSelectedService(null);
      setActiveView("provider_workspace");
    } else if (payload.user.role === "admin") {
      setSelectedService(null);
      setActiveView("admin_workspace");
    }
  };

  const handleLogout = async () => {
    if (authToken) {
      await apiRequest("/api/auth/logout", { method: "POST", token: authToken }).catch(() => {});
    }
    setAuthToken(null);
    setCurrentUser(null);
    setCurrentProvider(null);
    setNotifications([]);
    setCustomerOrders([]);
    setActiveView("marketplace");
  };

  const handleOrderPaid = async () => {
    setSelectedService(null);
    if (authToken) {
      await loadCustomerOrders(authToken);
    }
    setActiveView("customer_orders");
  };

  const handleNavMarketplaceSection = (sectionId: string) => {
    setActiveView("marketplace");
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  const scrollToServices = () => {
    handleNavMarketplaceSection("layanan");
  };

  return (
    <div className="min-h-screen bg-[#F8FCFF] pb-20 text-slate-900 md:pb-0">
      {/* Top Bar Contract: 3 clean zones (Brand wordmark — 4 concise links — 1 primary action) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView("marketplace");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex"
          >
            <button
              type="button"
              onClick={() => handleNavMarketplaceSection("layanan")}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950"
            >
              Layanan
            </button>
            <button
              type="button"
              onClick={() => handleNavMarketplaceSection("galeri")}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950"
            >
              Galeri
            </button>
            <button
              type="button"
              onClick={() => handleNavMarketplaceSection("testimoni")}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950"
            >
              Testimoni
            </button>
            <button
              type="button"
              onClick={() => handleNavMarketplaceSection("faq")}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950"
            >
              FAQ
            </button>
            {currentUser?.role === "customer" && (
              <button
                type="button"
                onClick={() => setActiveView("customer_orders")}
                className="whitespace-nowrap shrink-0 text-[#008AC4] transition-colors hover:text-slate-950"
              >
                Pesanan ({customerOrders.length})
              </button>
            )}
            {currentUser?.role === "provider" && (
              <button
                type="button"
                onClick={() => setActiveView("provider_workspace")}
                className="whitespace-nowrap shrink-0 text-[#008AC4] transition-colors hover:text-slate-950"
              >
                Dashboard Mitra
              </button>
            )}
            {currentUser?.role === "admin" && (
              <button
                type="button"
                onClick={() => setActiveView("admin_workspace")}
                className="whitespace-nowrap shrink-0 text-[#008AC4] transition-colors hover:text-slate-950"
              >
                Konsol Admin
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-[#6cddff] transition-colors hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar ({currentUser.name.split(" ")[0]})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                className="whitespace-nowrap shrink-0 rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#38C9FF]"
              >
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Switching by Active Role View */}
      <main id="top">
        {activeView === "customer_orders" && currentUser?.role === "customer" && authToken ? (
          <CustomerOrdersPanel
            orders={customerOrders}
            providers={providers}
            notifications={notifications}
            authToken={authToken}
            onRefresh={async () => {
              await loadCustomerOrders(authToken);
              await loadBootstrap();
            }}
          />
        ) : activeView === "provider_workspace" && currentUser?.role === "provider" && authToken ? (
          <ProviderWorkspace
            authToken={authToken}
            onProviderUpdated={(p) => {
              setCurrentProvider(p);
              void loadBootstrap();
            }}
          />
        ) : activeView === "admin_workspace" && currentUser?.role === "admin" && authToken ? (
          <AdminWorkspace authToken={authToken} onMarketplaceMutated={loadBootstrap} />
        ) : (
          <>
            {/* Hero Section — Balanced 2-Column Split matching Reference Design */}
            <section className="mx-auto max-w-7xl px-4 pt-4 pb-8 sm:px-6 sm:pt-8 sm:pb-12 lg:px-8 lg:pt-12 lg:pb-16">
              <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
                {/* Left Column: Editorial Headline & Direct Actions */}
                <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#fcfdff] p-5 shadow-xs sm:p-10 lg:col-span-7">
                  <div>
                    <p className="text-xs font-bold tracking-wide text-[#008AC4]">
                      {APP_CONFIG.brandName} · {APP_CONFIG.businessType}
                    </p>
                    <h1
                      className="mt-2.5 max-w-xl font-extrabold tracking-tight text-slate-950 sm:mt-3"
                      style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", lineHeight: 1.08, textWrap: "balance" }}
                    >
                      {APP_CONFIG.tagline}
                    </h1>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:mt-4 sm:text-base">
                      {APP_CONFIG.description} Pilih layanan terstandarisasi, tentukan jadwal
                      pagi hingga malam, dan pilih mitra profesional terverifikasi dalam satu alur.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-7">
                      <button
                        type="button"
                        onClick={scrollToServices}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#00B4F0] px-5 py-3 text-sm font-bold text-slate-950 shadow-sm transition-colors hover:bg-[#38C9FF] sm:px-6 sm:py-3.5"
                      >
                        <span>Jelajahi Layanan</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAiOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 transition-colors hover:border-[#00B4F0] hover:bg-[#F2FBFF] sm:px-5 sm:py-3.5"
                      >
                        <Bot className="h-4 w-4 text-[#008AC4]" />
                        <span>Konsultan Layanan AI</span>
                      </button>
                    </div>
                  </div>

                  {/* Clean Unboxed Proof Strip */}
                  <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 sm:mt-10 sm:gap-4 sm:pt-6">
                    <div>
                      <p className="text-2xl font-extrabold text-slate-950 tabular-nums">4.9 ★</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        Rata-rata kepuasan 900+ pesanan
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-950 tabular-nums">100%</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        Mitra lolos verifikasi dokumen Admin
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-950 tabular-nums">06–21</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        Pilihan slot Morning, Afternoon, Night
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Column: Sky-Cyan Specialist Visual matching Reference Screen */}
                <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-[#7FE2FF] via-[#BDEFFF] to-[#F7FCFF] p-6 shadow-sm ring-1 ring-[#6cddff]/50 lg:col-span-5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                    <span>Mitra Terverifikasi</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <ShieldCheck className="h-4 w-4 text-slate-950" />
                      Siap Dipesan Hari Ini
                    </span>
                  </div>

                  <div className="my-4 h-64 w-full overflow-hidden rounded-2xl bg-white/40 sm:h-72 lg:h-80">
                    <SafeImage
                      src={APP_CONFIG.heroImage}
                      alt="Teknisi dan spesialis layanan rumah tangga HomeExa"
                      fallbackTitle="Spesialis Rumah Tangga HomeExa"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>

                  <div className="rounded-2xl bg-white/95 p-4 shadow-xs backdrop-blur-xs">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#008AC4]">Layanan Unggulan</p>
                        <p className="text-sm font-bold text-slate-950">
                          Signature Home Cleaning
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          Mulai {formatIDR(services[0]?.price ?? 120000)} / jam
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => services[0] && setSelectedService(services[0])}
                        className="shrink-0 rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#38C9FF]"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Service Catalog Collection + Verified Providers Preview */}
            <section
              id="layanan"
              className="mx-auto max-w-7xl border-t border-slate-200/70 px-4 py-12 sm:px-6 lg:px-8"
            >
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                    Katalog Layanan Rumah Tangga
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Pilih kategori layanan untuk melihat detail cakupan, layanan tambahan, dan jadwal
                    tersedia.
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full lg:w-80">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <label htmlFor="service-search" className="sr-only">
                    Cari layanan rumah tangga
                  </label>
                  <input
                    id="service-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kebersihan, AC, balkon..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-[#00B4F0] focus:outline-none"
                  />
                </div>
              </div>

              {/* Interactive Category Filter Tabs */}
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId("all")}
                  className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    selectedCategoryId === "all"
                      ? "bg-slate-950 text-[#6cddff]"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#00B4F0]"
                  }`}
                >
                  Semua Layanan
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      selectedCategoryId === cat.id
                        ? "bg-slate-950 text-[#6cddff]"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#00B4F0]"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Service Grid */}
              {filteredServices.length === 0 ? (
                <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center">
                  <p className="text-base font-bold text-slate-900">Layanan tidak ditemukan</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Coba ubah kata kunci pencarian atau pilih kategori Semua Layanan.
                  </p>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredServices.map((srv) => {
                    const catName =
                      categories.find((c) => c.id === srv.categoryId)?.name ?? "Home Service";
                    return (
                      <article
                        key={srv.id}
                        className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-[#fcfdff] transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div>
                          <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                            <SafeImage
                              src={srv.image}
                              alt={srv.name}
                              fallbackTitle={srv.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="p-5">
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                              <span>{catName}</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                {srv.rating.toFixed(1)} ({srv.reviewCount}+)
                              </span>
                            </div>
                            <h3 className="mt-2 text-base font-bold text-slate-950">{srv.name}</h3>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {srv.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                          <div>
                            <span className="block text-[11px] font-medium text-slate-500">
                              Mulai dari
                            </span>
                            <span className="text-sm font-extrabold text-slate-950 tabular-nums">
                              {formatIDR(srv.price)}/{srv.unit}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedService(srv)}
                            className="rounded-xl bg-[#00B4F0] px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-[#38C9FF]"
                          >
                            Lihat Detail
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Verified Preferred Professionals Strip */}
              {providers.length > 0 && (
                <div className="mt-12 rounded-3xl border border-slate-200/80 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-slate-950">
                        Mitra Profesional Terverifikasi
                      </h3>
                      <p className="text-xs text-slate-600">
                        Setiap penyedia telah melewati pemeriksaan identitas dan sertifikasi oleh
                        Admin HomeExa.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAuthOpen(true)}
                      className="text-xs font-bold text-[#008AC4] hover:underline"
                    >
                      Gabung sebagai Penyedia Jasa →
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {providers.slice(0, 3).map((prov) => (
                      <div
                        key={prov.id}
                        className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FCFF] p-3.5"
                      >
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-slate-200">
                          <SafeImage
                            src={prov.avatarUrl}
                            alt={prov.displayName}
                            fallbackTitle={prov.displayName}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-950">
                            {prov.displayName}
                          </p>
                          <p className="truncate text-xs text-slate-600">{prov.specialty}</p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-800 tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span>{prov.rating.toFixed(1)}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500">{prov.experienceYears} Thn</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Section 3: Visual Gallery Showcase */}
            <section
              id="galeri"
              className="mx-auto max-w-7xl border-t border-slate-200/70 px-4 py-12 sm:px-6 lg:px-8"
            >
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                  Standar Pengerjaan di Setiap Sudut Rumah
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Dokumentasi hasil layanan dari ruang keluarga, unit pendingin udara, balkon,
                  hingga perawatan tekstil.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {APP_CONFIG.gallery.map((item) => (
                  <figure
                    key={item.id}
                    className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
                  >
                    <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                      <SafeImage
                        src={item.image}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <figcaption className="p-4">
                      <span className="text-[11px] font-bold text-[#008AC4]">{item.category}</span>
                      <h3 className="mt-1 text-sm font-bold text-slate-950">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.caption}</p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>

            {/* Section 4: Customer Testimonials & FAQ Accordion */}
            <section
              id="testimoni"
              className="mx-auto max-w-7xl border-t border-slate-200/70 px-4 py-12 sm:px-6 lg:px-8"
            >
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                {/* Testimonials */}
                <div className="lg:col-span-6">
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
                    Testimoni Pelanggan
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Pengalaman nyata keluarga dan penghuni apartemen yang menggunakan HomeExa.
                  </p>
                  <div className="mt-6 space-y-4">
                    {allTestimonials.map((t) => (
                      <blockquote
                        key={t.id}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                      >
                        <div className="flex items-center gap-1 text-amber-400">
                          {Array.from({ length: Math.round(t.rating) }).map((_, idx) => (
                            <Star key={idx} className="h-4 w-4 fill-amber-400" />
                          ))}
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-slate-700">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                        <footer className="mt-3 text-xs font-bold text-slate-950">
                          {t.name} <span className="font-normal text-slate-500">· {t.role}</span>
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>

                {/* FAQ Accordion */}
                <div id="faq" className="lg:col-span-6">
                  <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
                    Pertanyaan Umum (FAQ)
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Informasi seputar verifikasi mitra, penjadwalan, dan perlindungan pembayaran.
                  </p>
                  <div className="mt-6 space-y-3">
                    {APP_CONFIG.faq.map((item) => {
                      const isOpen = openFaqId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-slate-950 transition-colors hover:bg-slate-50"
                          >
                            <span>{item.question}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {isOpen && (
                            <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600">
                              {item.answer}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div>
            <BrandLogo variant="light" />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-400">
              {APP_CONFIG.description}
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-white">Kontak Layanan</p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[#6cddff]" />
              {APP_CONFIG.contact.email}
            </p>
            <p className="flex items-center gap-2 tabular-nums">
              <Phone className="h-3.5 w-3.5 text-[#6cddff]" />
              +{APP_CONFIG.contact.whatsapp}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#6cddff]" />
              {APP_CONFIG.contact.address}
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-white">Akses Portal</p>
            <div className="flex flex-col items-start gap-1.5">
              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                className="hover:text-[#6cddff]"
              >
                Portal Login & Registrasi Mitra
              </button>
              <button
                type="button"
                onClick={() => setIsAiOpen(true)}
                className="hover:text-[#6cddff]"
              >
                Konsultan Layanan AI
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 py-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} {APP_CONFIG.brandName}. {APP_CONFIG.tagline}.
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (<= 15% mobile height) */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        <button
          type="button"
          onClick={() => setActiveView("marketplace")}
          className={`flex flex-col items-center justify-center text-[10px] font-semibold ${
            activeView === "marketplace" ? "text-[#008AC4]" : "text-slate-600"
          }`}
        >
          <Home className="h-5 w-5" />
          <span className="mt-0.5">Beranda</span>
        </button>
        <button
          type="button"
          onClick={() => setIsAiOpen(true)}
          className="flex flex-col items-center justify-center text-[10px] font-semibold text-slate-600"
        >
          <Bot className="h-5 w-5" />
          <span className="mt-0.5">Konsultan</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!currentUser) {
              setIsAuthOpen(true);
            } else if (currentUser.role === "customer") {
              setActiveView("customer_orders");
            } else if (currentUser.role === "provider") {
              setActiveView("provider_workspace");
            } else {
              setActiveView("admin_workspace");
            }
          }}
          className={`flex flex-col items-center justify-center text-[10px] font-semibold ${
            activeView !== "marketplace" ? "text-[#008AC4]" : "text-slate-600"
          }`}
        >
          <ClipboardList className="h-5 w-5" />
          <span className="mt-0.5">
            {currentUser?.role === "admin"
              ? "Admin"
              : currentUser?.role === "provider"
                ? "Mitra"
                : "Pesanan"}
          </span>
        </button>
        <button
          type="button"
          onClick={() => (currentUser ? void handleLogout() : setIsAuthOpen(true))}
          className="flex flex-col items-center justify-center text-[10px] font-semibold text-slate-600"
        >
          <User className="h-5 w-5" />
          <span className="mt-0.5">{currentUser ? "Keluar" : "Masuk"}</span>
        </button>
      </nav>

      {/* Modals & Drawers */}
      <ServiceBookingModal
        key={selectedService?.id ?? "closed"}
        service={selectedService}
        providers={providers}
        currentUser={currentUser}
        authToken={authToken}
        onClose={() => setSelectedService(null)}
        onRequireAuth={() => setIsAuthOpen(true)}
        onOrderCompletedPayment={() => void handleOrderPaid()}
      />

      <AuthModal
        isOpen={isAuthOpen}
        categories={categories}
        authConfig={authConfig}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={(payload) => void handleAuthSuccess(payload)}
      />

      <AiConsultantDrawer isOpen={isAiOpen} onClose={() => setIsAiOpen(false)} />

      {/* Current provider badge reminder in console if pending/rejected while browsing marketplace */}
      {currentProvider && activeView === "marketplace" && (
        <div className="fixed right-4 bottom-16 z-30 md:bottom-5">
          <button
            type="button"
            onClick={() => setActiveView("provider_workspace")}
            className="rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-bold text-[#6cddff] shadow-lg"
          >
            Buka Dashboard Mitra
          </button>
        </div>
      )}
    </div>
  );
}
