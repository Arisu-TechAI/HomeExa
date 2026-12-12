import {
  ArrowRight,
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
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP_CONFIG } from "../appConfig.js";
import { AdminWorkspace } from "./components/AdminWorkspace";
import { AccountProfileView } from "./components/AccountProfileView";
import { AllServicesView } from "./components/AllServicesView";
import { AuthModal, type AuthSuccessPayload } from "./components/AuthModal";
import { BrandLogo } from "./components/BrandLogo";
import { CustomerOrdersPanel } from "./components/CustomerOrdersPanel";
import { GalleryModal } from "./components/GalleryModal";
import { HeaderSideNavigation, type SideNavItemKey } from "./components/HeaderSideNavigation";
import { ProviderWorkspace } from "./components/ProviderWorkspace";
import { SafeImage } from "./components/SafeImage";
import { ScrollRevealTitle } from "./components/ScrollRevealTitle";
import { ServiceBookingModal } from "./components/ServiceBookingModal";
import { ensureGsapRegistered } from "./utils/scrollAnimation";
import type {
  BookingOrder,
  GalleryDocumentationItem,
  MarketplaceService,
  OrderNotification,
  ProviderProfile,
  PublicUser,
  ServiceCategory,
} from "./types/marketplace";
import { apiRequest, setApiAuthToken } from "./utils/apiClient";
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
    photoUrl?: string;
  }>;
  galleryItems?: GalleryDocumentationItem[];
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
  const [galleryItems, setGalleryItems] = useState<GalleryDocumentationItem[]>(
    APP_CONFIG.gallery.map((g) => ({ ...g, isWorkDocumentation: false })),
  );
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
    | "marketplace"
    | "all_services"
    | "customer_orders"
    | "provider_workspace"
    | "admin_workspace"
    | "account_profile"
  >("marketplace");

  // Marketplace filters & modals
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedService, setSelectedService] = useState<MarketplaceService | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSideNavOpen, setIsSideNavOpen] = useState(false);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [selectedGalleryId, setSelectedGalleryId] = useState<string | null>(null);
  const [activeSideNavKey, setActiveSideNavKey] = useState<SideNavItemKey | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(APP_CONFIG.faq[0]?.id ?? null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setMapsQuotaExceeded(true);
    };
    window.addEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    return () => {
      window.removeEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    ensureGsapRegistered();

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (selectedService || isAuthOpen || isSideNavOpen || isGalleryOpen) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [selectedService, isAuthOpen, isSideNavOpen, isGalleryOpen]);

  useEffect(() => {
    if (activeView !== "marketplace") return;
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeView, providers.length, services.length, selectedCategoryId, searchQuery]);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await apiRequest<BootstrapResponse>("/api/bootstrap");
      setCategories(data.categories);
      setServices(data.services);
      setProviders(data.providers);
      setDynamicReviews(data.reviews);
      if (Array.isArray(data.galleryItems) && data.galleryItems.length > 0) {
        setGalleryItems(data.galleryItems);
      }
      setAuthConfig(data.authConfig);
    } catch {
      // Initial render keeps APP_CONFIG fallback
    }
  }, []);

  const loadCustomerOrders = useCallback(async (token?: string | null) => {
    try {
      const res = await apiRequest<{ orders: BookingOrder[] }>("/api/bookings/mine", {
        token: token ?? undefined,
      });
      setCustomerOrders(res.orders);
    } catch {
      // Ignore if not customer
    }
  }, []);

  const logoutOnUnloadSentRef = useRef(false);

  useEffect(() => {
    void loadBootstrap();
    // Always start logged-out when the website is newly opened and clear any stale cookie
    setApiAuthToken(null);
    void fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
    }).catch(() => {});
  }, [loadBootstrap]);

  useEffect(() => {
    if (!authToken) {
      logoutOnUnloadSentRef.current = false;
      return;
    }

    const triggerAutoLogout = () => {
      if (logoutOnUnloadSentRef.current) return;
      logoutOnUnloadSentRef.current = true;
      setApiAuthToken(null);
      void fetch("/api/auth/logout", {
        method: "POST",
        keepalive: true,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          Authorization: `Bearer ${authToken}`,
        },
      }).catch(() => {});
    };

    window.addEventListener("pagehide", triggerAutoLogout);
    window.addEventListener("beforeunload", triggerAutoLogout);
    return () => {
      window.removeEventListener("pagehide", triggerAutoLogout);
      window.removeEventListener("beforeunload", triggerAutoLogout);
    };
  }, [authToken]);

  const filteredServices = useMemo(
    () => filterServicesByCategoryAndQuery(services, selectedCategoryId, searchQuery),
    [services, selectedCategoryId, searchQuery],
  );

  const allTestimonials = useMemo(() => {
    const merged = [...dynamicReviews, ...APP_CONFIG.testimonials];
    return merged.slice(0, 3);
  }, [dynamicReviews]);

  const totalRatingsCount = useMemo(() => {
    return services.reduce((acc, s) => acc + (s.reviewCount || 0), 0);
  }, [services]);

  const averageRating = useMemo(() => {
    const rated = services.filter((s) => (s.reviewCount || 0) > 0);
    if (rated.length === 0) return "4.9";
    const totalReviews = rated.reduce((acc, s) => acc + (s.reviewCount || 0), 0);
    const totalScore = rated.reduce(
      (acc, s) => acc + (s.rating || 0) * (s.reviewCount || 0),
      0,
    );
    return (totalScore / totalReviews).toFixed(1);
  }, [services]);

  const handleAuthSuccess = async (payload: AuthSuccessPayload) => {
    logoutOnUnloadSentRef.current = false;
    const nextToken = payload.token ?? null;
    setApiAuthToken(nextToken);
    setAuthToken(nextToken);
    setCurrentUser(payload.user);
    setCurrentProvider(payload.provider ?? null);
    setNotifications(payload.notifications ?? []);
    setIsAuthOpen(false);

    if (payload.user.role === "customer") {
      await loadCustomerOrders(nextToken);
      if (!selectedService) {
        setActiveView("marketplace");
      }
    } else if (payload.user.role === "provider") {
      setSelectedService(null);
      setActiveSideNavKey("provider_workspace");
      setActiveView("provider_workspace");
    } else if (payload.user.role === "admin") {
      setSelectedService(null);
      setActiveSideNavKey("admin_workspace");
      setActiveView("admin_workspace");
    }
  };

  const handleLogout = async () => {
    await apiRequest("/api/auth/logout", {
      method: "POST",
      token: authToken ?? undefined,
    }).catch(() => {});
    setApiAuthToken(null);
    setAuthToken(null);
    setCurrentUser(null);
    setCurrentProvider(null);
    setNotifications([]);
    setCustomerOrders([]);
    setIsSideNavOpen(false);
    setActiveSideNavKey(null);
    setActiveView("marketplace");
  };

  const handleOrderPaid = async () => {
    setSelectedService(null);
    await loadCustomerOrders(authToken);
    setActiveSideNavKey("customer_orders");
    setActiveView("customer_orders");
  };

  const handleNavMarketplaceSection = (sectionId: "layanan" | "galeri" | "testimoni" | "faq") => {
    setActiveSideNavKey(sectionId);
    setActiveView("marketplace");
    window.setTimeout(() => {
      const target = document.getElementById(sectionId);
      if (!target) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, { offset: -72 });
      } else {
        target.scrollIntoView({ behavior: "smooth" });
      }
    }, 60);
  };

  const scrollToServices = () => {
    handleNavMarketplaceSection("layanan");
  };

  const openAllServicesPage = () => {
    setActiveSideNavKey("layanan");
    setActiveView("all_services");
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#F8FCFF] pb-20 text-slate-900 md:pb-0">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{" "}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{" "}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Top Bar Contract: 3 clean zones (Brand wordmark — 4 concise links — 1 primary action) */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSideNavKey(null);
              setActiveView("marketplace");
              if (lenisRef.current) {
                lenisRef.current.scrollTo(0);
              } else {
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
          </a>

          <HeaderSideNavigation
            isOpen={isSideNavOpen}
            onToggle={() => setIsSideNavOpen((prev) => !prev)}
            onClose={() => setIsSideNavOpen(false)}
            activeNavKey={activeSideNavKey}
            onSelectNavKey={setActiveSideNavKey}
            currentUser={currentUser}
            currentProvider={currentProvider}
            customerOrdersCount={customerOrders.length}
            onSelectSection={(section) => handleNavMarketplaceSection(section)}
            onOpenCustomerOrders={() => {
              setActiveSideNavKey("customer_orders");
              setActiveView("customer_orders");
            }}
            onOpenProviderWorkspace={() => {
              setActiveSideNavKey("provider_workspace");
              setActiveView("provider_workspace");
            }}
            onOpenAdminWorkspace={() => {
              setActiveSideNavKey("admin_workspace");
              setActiveView("admin_workspace");
            }}
            onOpenAccountProfile={() => {
              setActiveSideNavKey("account_profile");
              setActiveView("account_profile");
            }}
            onOpenAuth={() => {
              setActiveSideNavKey("auth");
              setIsAuthOpen(true);
            }}
            onLogout={() => void handleLogout()}
          />
        </div>
      </header>

      {/* Main Content Switching by Active Role View */}
      <main id="top">
        {activeView === "account_profile" && currentUser ? (
          <AccountProfileView
            user={currentUser}
            provider={currentProvider}
            customerOrders={customerOrders}
            onProfileUpdated={({ user, provider }) => {
              setCurrentUser(user);
              if (provider !== undefined) {
                setCurrentProvider(provider);
              }
              if (user.role === "provider" || provider !== undefined) {
                void loadBootstrap();
              }
            }}
            onBackToHome={() => setActiveView("marketplace")}
            onOpenRoleWorkspace={() => {
              if (currentUser.role === "admin") {
                setActiveView("admin_workspace");
              } else if (currentUser.role === "provider") {
                setActiveView("provider_workspace");
              } else {
                setActiveView("customer_orders");
              }
            }}
            onLogout={() => void handleLogout()}
          />
        ) : activeView === "customer_orders" && currentUser?.role === "customer" ? (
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
        ) : activeView === "provider_workspace" && currentUser?.role === "provider" ? (
          <ProviderWorkspace
            authToken={authToken}
            onProviderUpdated={(p) => {
              setCurrentProvider(p);
              void loadBootstrap();
            }}
          />
        ) : activeView === "all_services" ? (
          <AllServicesView
            services={services}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            searchQuery={searchQuery}
            onSelectCategory={setSelectedCategoryId}
            onSearchChange={setSearchQuery}
            onSelectService={setSelectedService}
            onBackToHome={() => setActiveView("marketplace")}
          />
        ) : activeView === "admin_workspace" && currentUser?.role === "admin" ? (
          <AdminWorkspace onMarketplaceMutated={loadBootstrap} />
        ) : (
          <>
            {/* Hero Section — Balanced 2-Column Split matching Reference Design */}
            <section className="mx-auto max-w-7xl px-4 pt-4 pb-8 sm:px-6 sm:pt-8 sm:pb-12 lg:px-8 lg:pt-12 lg:pb-16">
              <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-8 lg:grid-cols-12">
                {/* Left Column: Editorial Headline & Direct Actions */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-[#fcfdff] p-5 shadow-xs sm:p-10 lg:col-span-7"
                >
                  <div>
                    <p className="text-xs font-bold tracking-wide text-[#008AC4]">
                      {APP_CONFIG.brandName} · {APP_CONFIG.businessType}
                    </p>
                    <ScrollRevealTitle
                      as="h1"
                      text={APP_CONFIG.tagline}
                      start="top 98%"
                      className="mt-2.5 max-w-xl font-extrabold tracking-tight text-slate-950 sm:mt-3"
                      style={{ fontSize: "clamp(2rem, 4vw, 3.5rem)", lineHeight: 1.08, textWrap: "balance" }}
                    />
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
                    </div>
                  </div>

                  {/* Clean Unboxed Proof Strip */}
                  <div className="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 sm:mt-10 sm:gap-4 sm:pt-6">
                    <div>
                      <p className="text-2xl font-extrabold text-slate-950 tabular-nums">
                        {averageRating} ★
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-500">
                        Rata-rata kepuasan dari {totalRatingsCount} rating pelanggan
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
                </motion.div>

                {/* Right Column: Sky-Cyan Specialist Visual matching Reference Screen */}
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -4, transition: { duration: 0.18, ease: "easeOut" } }}
                  className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-[#7FE2FF] via-[#BDEFFF] to-[#F7FCFF] p-6 shadow-sm ring-1 ring-[#6cddff]/50 transition-shadow duration-200 hover:shadow-lg lg:col-span-5"
                >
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

                  <motion.div
                    whileHover={{ y: -2, transition: { duration: 0.16, ease: "easeOut" } }}
                    className="rounded-2xl bg-white/95 p-4 shadow-xs backdrop-blur-xs"
                  >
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
                  </motion.div>
                </motion.div>
              </div>
            </section>

            {/* Section 2: Service Catalog Collection + Verified Providers Preview */}
            <section
              id="layanan"
              className="mx-auto max-w-7xl border-t border-slate-200/70 px-4 py-12 sm:px-6 lg:px-8"
            >
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div>
                  <ScrollRevealTitle
                    as="h2"
                    text="Katalog Layanan Rumah Tangga"
                    className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl"
                  />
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
                  className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#00b4f0] active:text-[#020618] ${
                    selectedCategoryId === "all"
                      ? "border border-[#00b4f0] text-[#020618]"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                  }`}
                >
                  {selectedCategoryId === "all" && (
                    <motion.span
                      layoutId="catalog-category-indicator"
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="absolute inset-0 rounded-xl bg-[#00b4f0] shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">Semua Layanan</span>
                </button>
                {categories.map((cat) => {
                  const isActive = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#00b4f0] active:text-[#020618] ${
                        isActive
                          ? "border border-[#00b4f0] text-[#020618]"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="catalog-category-indicator"
                          transition={{ duration: 0.3, ease: "easeOut" }}
                          className="absolute inset-0 rounded-xl bg-[#00b4f0] shadow-xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{cat.name}</span>
                    </button>
                  );
                })}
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
                  {filteredServices.map((srv, idx) => {
                    const catName =
                      categories.find((c) => c.id === srv.categoryId)?.name ?? "Home Service";
                    return (
                      <motion.article
                        key={srv.id}
                        initial={{ opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: 0.42,
                          delay: Math.min(idx * 0.055, 0.22),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -6, transition: { duration: 0.18, ease: "easeOut" } }}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-[#fcfdff] transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-lg"
                      >
                        <div>
                          <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                            <SafeImage
                              src={srv.image}
                              alt={srv.name}
                              fallbackTitle={srv.name}
                              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                            />
                          </div>
                          <div className="p-5">
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                              <span>{catName}</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                                {srv.rating.toFixed(1)} ({srv.reviewCount})
                              </span>
                            </div>
                            <h3 className="mt-2 text-base font-bold text-slate-950">{srv.name}</h3>
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                              {srv.description}
                            </p>
                            {srv.location && (
                              <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#008AC4]">
                                <MapPin className="h-3.5 w-3.5 shrink-0" />
                                <span className="line-clamp-1">{srv.location}</span>
                              </p>
                            )}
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
                      </motion.article>
                    );
                  })}
                </div>
              )}

              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={openAllServicesPage}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00b4f0] px-6 py-3 text-sm font-bold text-[#020618] shadow-xs transition-all duration-300 ease-out hover:bg-[#38C9FF] active:scale-95"
                >
                  <span>Lihat Semua Layanan</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Verified Preferred Professionals Strip */}
              {providers.length > 0 && (
                <div className="mt-12 rounded-3xl border border-slate-200/80 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <ScrollRevealTitle
                        as="h3"
                        text="Mitra Profesional Terverifikasi"
                        className="text-lg font-bold text-slate-950"
                      />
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
                    {providers.slice(0, 3).map((prov, idx) => (
                      <motion.div
                        key={prov.id}
                        initial={{ opacity: 0, y: 16 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.15 }}
                        transition={{
                          duration: 0.38,
                          delay: idx * 0.06,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -4, transition: { duration: 0.18, ease: "easeOut" } }}
                        className="flex items-center gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FCFF] p-3.5 transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-sm"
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
                      </motion.div>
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
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <ScrollRevealTitle
                    as="h2"
                    text="Standar Pengerjaan di Setiap Sudut Rumah"
                    className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl"
                  />
                  <p className="mt-1.5 text-sm text-slate-600">
                    Dokumentasi hasil layanan dari ruang keluarga, unit pendingin udara, balkon,
                    hingga perawatan tekstil.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGalleryId(null);
                    setIsGalleryOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#00b4f0] bg-white px-4 py-2.5 text-xs font-bold text-slate-950 shadow-2xs transition-colors hover:bg-[#ECF9FF] whitespace-nowrap shrink-0"
                >
                  <span>Lihat Semua</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#008AC4]" />
                </button>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {galleryItems.slice(0, 4).map((item, idx) => (
                  <motion.figure
                    key={item.id}
                    initial={{ opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.42,
                      delay: idx * 0.06,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -6, transition: { duration: 0.18, ease: "easeOut" } }}
                    onClick={() => {
                      setSelectedGalleryId(item.id);
                      setIsGalleryOpen(true);
                    }}
                    className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-lg"
                  >
                    <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                      <SafeImage
                        src={item.image}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                    </div>
                    <figcaption className="p-4">
                      <span className="text-[11px] font-bold text-[#008AC4]">{item.category}</span>
                      <h3 className="mt-1 text-sm font-bold text-slate-950">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {item.caption}
                      </p>
                    </figcaption>
                  </motion.figure>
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
                  <ScrollRevealTitle
                    as="h2"
                    text="Testimoni Pelanggan"
                    className="text-2xl font-extrabold tracking-tight text-slate-950"
                  />
                  <p className="mt-1.5 text-sm text-slate-600">
                    Pengalaman nyata keluarga dan penghuni apartemen yang menggunakan HomeExa.
                  </p>
                  <div className="mt-6 space-y-4">
                    {allTestimonials.map((t, idx) => (
                      <motion.blockquote
                        key={t.id}
                        initial={{ opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: 0.4,
                          delay: idx * 0.06,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -4, transition: { duration: 0.18, ease: "easeOut" } }}
                        className="rounded-2xl border border-slate-200 bg-white p-5 transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-md"
                      >
                        <div className="flex items-center gap-1 text-amber-400">
                          {Array.from({ length: Math.round(t.rating) }).map((_, starIdx) => (
                            <Star key={starIdx} className="h-4 w-4 fill-amber-400" />
                          ))}
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-slate-700">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                        {"photoUrl" in t && typeof t.photoUrl === "string" && t.photoUrl.length > 0 ? (
                          <div className="mt-3 h-20 w-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                            <SafeImage
                              src={t.photoUrl}
                              alt={`Foto ulasan ${t.name}`}
                              fallbackTitle={t.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : null}
                        <footer className="mt-3 text-xs font-bold text-slate-950">
                          {t.name} <span className="font-normal text-slate-500">· {t.role}</span>
                        </footer>
                      </motion.blockquote>
                    ))}
                  </div>
                </div>

                {/* FAQ Accordion */}
                <div id="faq" className="lg:col-span-6">
                  <ScrollRevealTitle
                    as="h2"
                    text="Pertanyaan Umum (FAQ)"
                    className="text-2xl font-extrabold tracking-tight text-slate-950"
                  />
                  <p className="mt-1.5 text-sm text-slate-600">
                    Informasi seputar verifikasi mitra, penjadwalan, dan perlindungan pembayaran.
                  </p>
                  <div className="mt-6 space-y-3">
                    {APP_CONFIG.faq.map((item, idx) => {
                      const isOpen = openFaqId === item.id;
                      return (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, y: 16 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.12 }}
                          transition={{
                            duration: 0.36,
                            delay: idx * 0.05,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          whileHover={{ y: -2, transition: { duration: 0.16, ease: "easeOut" } }}
                          className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-xs"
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
                        </motion.div>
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
      <footer className="border-t border-[#86d7f0] bg-[#a8e9fc] text-slate-900">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between rounded-2xl border border-white/80 bg-white/75 p-6 shadow-xs backdrop-blur-xs">
            <div>
              <BrandLogo variant="dark" />
              <p className="mt-3.5 text-xs leading-relaxed font-medium text-slate-700">
                {APP_CONFIG.description}
              </p>
            </div>
            <p className="mt-4 text-[11px] font-semibold text-[#007ba6]">
              {APP_CONFIG.businessType}
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/80 bg-white/75 p-6 text-xs text-slate-800 shadow-xs backdrop-blur-xs">
            <p className="text-sm font-extrabold tracking-tight text-slate-950">Kontak Layanan</p>
            <div className="space-y-2.5">
              <p className="flex items-center gap-2.5 font-medium text-slate-700">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#a8e9fc] text-[#006e9c]">
                  <Mail className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{APP_CONFIG.contact.email}</span>
              </p>
              <p className="flex items-center gap-2.5 font-medium tabular-nums text-slate-700">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#a8e9fc] text-[#006e9c]">
                  <Phone className="h-3.5 w-3.5" />
                </span>
                <span>{APP_CONFIG.contact.whatsapp}</span>
              </p>
              <p className="flex items-start gap-2.5 font-medium text-slate-700">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#a8e9fc] text-[#006e9c]">
                  <MapPin className="h-3.5 w-3.5" />
                </span>
                <span className="line-clamp-2 leading-relaxed">{APP_CONFIG.contact.address}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-[#86d7f0] bg-[#97e3f8]/70 px-4 py-4 text-center text-[11px] font-semibold text-slate-700">
          © {new Date().getFullYear()} {APP_CONFIG.brandName}. {APP_CONFIG.tagline}.
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (<= 15% mobile height) */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-3 gap-1 border-t border-slate-200 bg-white/95 px-1.5 py-1 backdrop-blur-md md:hidden"
      >
        {(
          [
            {
              id: "home",
              active: !isAuthOpen && activeView === "marketplace",
              onClick: () => {
                setIsAuthOpen(false);
                setActiveView("marketplace");
              },
              icon: <Home className="relative z-10 h-5 w-5" />,
              label: "Beranda",
            },
            {
              id: "workspace",
              active:
                !isAuthOpen &&
                (activeView === "customer_orders" ||
                  activeView === "provider_workspace" ||
                  activeView === "admin_workspace"),
              onClick: () => {
                if (!currentUser) {
                  setIsAuthOpen(true);
                } else if (currentUser.role === "customer") {
                  setActiveView("customer_orders");
                } else if (currentUser.role === "provider") {
                  setActiveView("provider_workspace");
                } else {
                  setActiveView("admin_workspace");
                }
              },
              icon: <ClipboardList className="relative z-10 h-5 w-5" />,
              label:
                currentUser?.role === "admin"
                  ? "Admin"
                  : currentUser?.role === "provider"
                    ? "Mitra"
                    : "Pesanan",
            },
            {
              id: "auth",
              active: isAuthOpen,
              onClick: () =>
                currentUser ? void handleLogout() : setIsAuthOpen(true),
              icon: currentUser ? (
                <LogOut className="relative z-10 h-4 w-4" />
              ) : (
                <User className="relative z-10 h-4 w-4" />
              ),
              label: currentUser ? "Keluar" : "Masuk",
            },
          ] as const
        ).map((item) => (
          <motion.button
            key={item.id}
            type="button"
            onClick={item.onClick}
            whileTap={{ scale: 0.94, transition: { duration: 0.16, ease: "easeOut" } }}
            className={`relative flex flex-col items-center justify-center rounded-xl text-[10px] font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#00b4f0] active:text-[#020618] ${
              item.active
                ? "text-[#020618]"
                : "text-slate-600 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
            }`}
          >
            {item.active && (
              <motion.span
                layoutId="mobile-nav-active-indicator"
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="absolute inset-0 rounded-xl bg-[#00b4f0] shadow-xs"
                aria-hidden="true"
              />
            )}
            {item.icon}
            <span className="relative z-10 mt-0.5">{item.label}</span>
          </motion.button>
        ))}
      </nav>

      {/* Modals & Drawers */}
      <ServiceBookingModal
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

      <GalleryModal
        isOpen={isGalleryOpen}
        items={galleryItems}
        categories={categories}
        initialItemId={selectedGalleryId}
        onClose={() => {
          setIsGalleryOpen(false);
          setSelectedGalleryId(null);
        }}
      />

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
    </MotionConfig>
  );
}
