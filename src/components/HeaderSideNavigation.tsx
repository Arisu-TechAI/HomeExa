import {
  ClipboardList,
  HelpCircle,
  Images,
  Layers,
  LogIn,
  LogOut,
  MessageSquareQuote,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { ProviderProfile, PublicUser } from "../types/marketplace";
import { SafeImage } from "./SafeImage";

export type SideNavItemKey =
  | "layanan"
  | "galeri"
  | "testimoni"
  | "faq"
  | "customer_orders"
  | "provider_workspace"
  | "admin_workspace"
  | "account_profile"
  | "auth"
  | "logout";

interface HeaderSideNavigationProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  activeNavKey: SideNavItemKey | null;
  onSelectNavKey: (key: SideNavItemKey) => void;
  currentUser: PublicUser | null;
  currentProvider: ProviderProfile | null;
  customerOrdersCount: number;
  onSelectSection: (section: "layanan" | "galeri" | "testimoni" | "faq") => void;
  onOpenCustomerOrders: () => void;
  onOpenProviderWorkspace: () => void;
  onOpenAdminWorkspace: () => void;
  onOpenAccountProfile: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function HeaderSideNavigation({
  isOpen,
  onToggle,
  onClose,
  activeNavKey,
  onSelectNavKey,
  currentUser,
  currentProvider,
  customerOrdersCount,
  onSelectSection,
  onOpenCustomerOrders,
  onOpenProviderWorkspace,
  onOpenAdminWorkspace,
  onOpenAccountProfile,
  onOpenAuth,
  onLogout,
}: HeaderSideNavigationProps) {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const triggerWithClickFeedback = (key: SideNavItemKey, action: () => void) => {
    onSelectNavKey(key);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      action();
      onClose();
      return;
    }
    timerRef.current = window.setTimeout(() => {
      action();
      onClose();
      timerRef.current = null;
    }, 240);
  };

  const avatarSrc = currentUser?.avatarUrl || currentProvider?.avatarUrl || "";
  const userInitials = currentUser?.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const sectionItems: Array<{
    key: "layanan" | "galeri" | "testimoni" | "faq";
    label: string;
    subtitle: string;
    icon: typeof Layers;
  }> = [
    {
      key: "layanan",
      label: "Layanan",
      subtitle: "Katalog & mitra profesional",
      icon: Layers,
    },
    {
      key: "galeri",
      label: "Galeri",
      subtitle: "Dokumentasi hasil pengerjaan",
      icon: Images,
    },
    {
      key: "testimoni",
      label: "Testimoni",
      subtitle: "Ulasan pelanggan HomeExa",
      icon: MessageSquareQuote,
    },
    {
      key: "faq",
      label: "FAQ",
      subtitle: "Pertanyaan umum & bantuan",
      icon: HelpCircle,
    },
  ];

  return (
    <>
      {/* Single consolidated Hamburger Side Navigation Trigger */}
      <motion.button
        type="button"
        onClick={onToggle}
        aria-label={isOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
        aria-expanded={isOpen}
        aria-controls="homeexa-expanding-sidenav"
        whileTap={{ scale: 0.94 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className={`relative inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 ease-out shrink-0 ${
          isOpen
            ? "border-[#00b4f0] bg-[#00b4f0] text-[#020618] shadow-sm"
            : "border-slate-200 bg-white text-slate-900 shadow-2xs hover:border-[#00b4f0] hover:bg-[#F2FBFF]"
        }`}
      >
        {currentUser && (
          <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full border border-[#00b4f0] bg-[#01c3ff]">
            {avatarSrc ? (
              <SafeImage
                src={avatarSrc}
                alt={`Foto profil ${currentUser.name}`}
                fallbackTitle={currentUser.name}
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-[10px] font-extrabold text-[#020618]">
                {userInitials || <User className="h-3 w-3" />}
              </span>
            )}
          </span>
        )}
        <span className="hidden sm:inline">{isOpen ? "Tutup" : "Menu"}</span>
        <span className="relative flex h-4 w-4 flex-col items-center justify-center" aria-hidden="true">
          <motion.span
            animate={isOpen ? { rotate: 45, y: 0 } : { rotate: 0, y: -4.5 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="absolute h-0.5 w-4 rounded-full bg-current"
          />
          <motion.span
            animate={isOpen ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="absolute h-0.5 w-4 rounded-full bg-current"
          />
          <motion.span
            animate={isOpen ? { rotate: -45, y: 0 } : { rotate: 0, y: 4.5 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="absolute h-0.5 w-4 rounded-full bg-current"
          />
        </span>
      </motion.button>

      {/* Expanding Side Navigation Drawer (portaled to body so header backdrop-blur never clips it) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <div className="fixed inset-0 z-50 flex justify-end">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24, ease: "easeOut" }}
                  onClick={onClose}
                  className="fixed inset-0 bg-slate-950/35 backdrop-blur-[2px]"
                  aria-hidden="true"
                />

                <motion.aside
                  id="homeexa-expanding-sidenav"
                  aria-label="Navigasi samping HomeExa"
                  initial={{ clipPath: "inset(0% 0% 100% 100% round 20px)", opacity: 0.7 }}
                  animate={{ clipPath: "inset(0% 0% 0% 0% round 0px)", opacity: 1 }}
                  exit={{ clipPath: "inset(0% 0% 100% 100% round 20px)", opacity: 0 }}
                  transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: "top right" }}
                  className="relative z-10 flex h-dvh w-80 max-w-[88vw] flex-col border-l border-slate-200 bg-white shadow-2xl sm:w-96"
                >
              {/* Side Nav Header */}
              <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#F2FBFF] to-white px-5 py-4">
                <div>
                  <p className="text-[11px] font-bold tracking-wider text-[#008AC4] uppercase">
                    Navigasi HomeExa
                  </p>
                  <p className="text-sm font-extrabold text-slate-950">Menu Utama & Akun</p>
                </div>
                <motion.button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup panel navigasi"
                  whileTap={{ scale: 0.9 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-[#00b4f0] hover:bg-[#00b4f0] hover:text-[#020618]"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              {/* Expanding Menu Body */}
              <div className="flex-1 space-y-6 overflow-y-auto px-4 py-5">
                {/* Account Block */}
                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.24, delay: 0.05, ease: "easeOut" }}
                  className="space-y-2"
                >
                  <p className="px-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Akun Pengguna
                  </p>

                  {currentUser ? (
                    <motion.button
                      type="button"
                      onClick={() => triggerWithClickFeedback("account_profile", onOpenAccountProfile)}
                      aria-pressed={activeNavKey === "account_profile"}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                        activeNavKey === "account_profile"
                          ? "border-[#00b4f0] bg-[#00b4f0] text-[#020618] shadow-sm"
                          : "border-slate-200 bg-slate-50/70 text-slate-900 hover:border-[#00b4f0]/60 hover:bg-[#00b4f0]/12"
                      }`}
                    >
                      {activeNavKey === "account_profile" && (
                        <motion.span
                          layoutId="header-sidenav-active-bg"
                          initial={{ scaleX: 0.88, opacity: 0.7 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ transformOrigin: "left center" }}
                          className="absolute inset-0 bg-[#00b4f0]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 h-10 w-10 shrink-0 overflow-hidden rounded-full border border-white/80 bg-[#01c3ff] shadow-xs">
                        {avatarSrc ? (
                          <SafeImage
                            src={avatarSrc}
                            alt={`Foto profil ${currentUser.name}`}
                            fallbackTitle={currentUser.name}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-xs font-extrabold text-[#020618]">
                            {userInitials || <User className="h-4 w-4" />}
                          </span>
                        )}
                      </span>
                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold">
                          {currentUser.name}
                        </span>
                        <span
                          className={`block truncate text-[11px] font-medium ${
                            activeNavKey === "account_profile"
                              ? "text-[#020618]/80"
                              : "text-slate-500"
                          }`}
                        >
                          Informasi Akun · {currentUser.role}
                        </span>
                      </span>
                    </motion.button>
                  ) : (
                    <motion.button
                      type="button"
                      onClick={() => triggerWithClickFeedback("auth", onOpenAuth)}
                      aria-pressed={activeNavKey === "auth"}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border px-4 py-3 text-left text-sm font-bold transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                        activeNavKey === "auth"
                          ? "border-[#00b4f0] bg-[#00b4f0] text-[#020618] shadow-sm"
                          : "border-slate-200 bg-slate-50 text-slate-900 hover:border-[#00b4f0]/60 hover:bg-[#00b4f0]/15"
                      }`}
                    >
                      {activeNavKey === "auth" && (
                        <motion.span
                          layoutId="header-sidenav-active-bg"
                          initial={{ scaleX: 0.88, opacity: 0.7 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ transformOrigin: "left center" }}
                          className="absolute inset-0 bg-[#00b4f0]"
                          aria-hidden="true"
                        />
                      )}
                      <LogIn className="relative z-10 h-4 w-4 shrink-0" />
                      <span className="relative z-10">Masuk / Daftar</span>
                    </motion.button>
                  )}
                </motion.div>

                {/* Main Navigation Links */}
                <nav aria-label="Navigasi utama" className="space-y-1.5">
                  <p className="px-2 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Jelajahi Halaman
                  </p>
                  {sectionItems.map((item, idx) => {
                    const Icon = item.icon;
                    const isActive = activeNavKey === item.key;
                    return (
                      <motion.button
                        key={item.key}
                        type="button"
                        onClick={() => triggerWithClickFeedback(item.key, () => onSelectSection(item.key))}
                        aria-pressed={isActive}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: 0.08 + idx * 0.035,
                          ease: "easeOut",
                        }}
                        whileTap={{ scale: 0.96 }}
                        className={`relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3.5 py-3 text-left transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                          isActive
                            ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                            : "text-slate-700 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="header-sidenav-active-bg"
                            initial={{ scaleX: 0.85, opacity: 0.7 }}
                            animate={{ scaleX: 1, opacity: 1 }}
                            transition={{ duration: 0.25, ease: "easeOut" }}
                            style={{ transformOrigin: "left center" }}
                            className="absolute inset-0 rounded-xl bg-[#00b4f0]"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                            isActive ? "bg-white/35 text-[#020618]" : "bg-slate-100 text-[#008AC4]"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="relative z-10 min-w-0 flex-1">
                          <span className="block text-sm font-bold">{item.label}</span>
                          <span
                            className={`block truncate text-[11px] ${
                              isActive ? "text-[#020618]/80" : "text-slate-500"
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        </span>
                      </motion.button>
                    );
                  })}

                  {/* Role Workspace Button */}
                  {currentUser?.role === "customer" && (
                    <motion.button
                      type="button"
                      onClick={() => triggerWithClickFeedback("customer_orders", onOpenCustomerOrders)}
                      aria-pressed={activeNavKey === "customer_orders"}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: 0.22, ease: "easeOut" }}
                      whileTap={{ scale: 0.96 }}
                      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3.5 py-3 text-left transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                        activeNavKey === "customer_orders"
                          ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                          : "text-slate-800 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
                      }`}
                    >
                      {activeNavKey === "customer_orders" && (
                        <motion.span
                          layoutId="header-sidenav-active-bg"
                          initial={{ scaleX: 0.85, opacity: 0.7 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ transformOrigin: "left center" }}
                          className="absolute inset-0 rounded-xl bg-[#00b4f0]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          activeNavKey === "customer_orders"
                            ? "bg-white/35 text-[#020618]"
                            : "bg-[#E6F7FE] text-[#008AC4]"
                        }`}
                      >
                        <ClipboardList className="h-4 w-4" />
                      </span>
                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block text-sm font-bold">
                          Pesanan ({customerOrdersCount})
                        </span>
                        <span
                          className={`block truncate text-[11px] ${
                            activeNavKey === "customer_orders"
                              ? "text-[#020618]/80"
                              : "text-slate-500"
                          }`}
                        >
                          Pantau status layanan Anda
                        </span>
                      </span>
                    </motion.button>
                  )}

                  {currentUser?.role === "provider" && (
                    <motion.button
                      type="button"
                      onClick={() => triggerWithClickFeedback("provider_workspace", onOpenProviderWorkspace)}
                      aria-pressed={activeNavKey === "provider_workspace"}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: 0.22, ease: "easeOut" }}
                      whileTap={{ scale: 0.96 }}
                      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3.5 py-3 text-left transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                        activeNavKey === "provider_workspace"
                          ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                          : "text-slate-800 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
                      }`}
                    >
                      {activeNavKey === "provider_workspace" && (
                        <motion.span
                          layoutId="header-sidenav-active-bg"
                          initial={{ scaleX: 0.85, opacity: 0.7 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ transformOrigin: "left center" }}
                          className="absolute inset-0 rounded-xl bg-[#00b4f0]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          activeNavKey === "provider_workspace"
                            ? "bg-white/35 text-[#020618]"
                            : "bg-[#E6F7FE] text-[#008AC4]"
                        }`}
                      >
                        <ClipboardList className="h-4 w-4" />
                      </span>
                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block text-sm font-bold">Dashboard Mitra</span>
                        <span
                          className={`block truncate text-[11px] ${
                            activeNavKey === "provider_workspace"
                              ? "text-[#020618]/80"
                              : "text-slate-500"
                          }`}
                        >
                          Kelola jadwal & pesanan masuk
                        </span>
                      </span>
                    </motion.button>
                  )}

                  {currentUser?.role === "admin" && (
                    <motion.button
                      type="button"
                      onClick={() => triggerWithClickFeedback("admin_workspace", onOpenAdminWorkspace)}
                      aria-pressed={activeNavKey === "admin_workspace"}
                      initial={{ opacity: 0, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: 0.22, ease: "easeOut" }}
                      whileTap={{ scale: 0.96 }}
                      className={`relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3.5 py-3 text-left transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                        activeNavKey === "admin_workspace"
                          ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                          : "text-slate-800 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
                      }`}
                    >
                      {activeNavKey === "admin_workspace" && (
                        <motion.span
                          layoutId="header-sidenav-active-bg"
                          initial={{ scaleX: 0.85, opacity: 0.7 }}
                          animate={{ scaleX: 1, opacity: 1 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          style={{ transformOrigin: "left center" }}
                          className="absolute inset-0 rounded-xl bg-[#00b4f0]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          activeNavKey === "admin_workspace"
                            ? "bg-white/35 text-[#020618]"
                            : "bg-[#E6F7FE] text-[#008AC4]"
                        }`}
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      <span className="relative z-10 min-w-0 flex-1">
                        <span className="block text-sm font-bold">Dashboard Admin</span>
                        <span
                          className={`block truncate text-[11px] ${
                            activeNavKey === "admin_workspace"
                              ? "text-[#020618]/80"
                              : "text-slate-500"
                          }`}
                        >
                          Verifikasi mitra & katalog
                        </span>
                      </span>
                    </motion.button>
                  )}
                </nav>
              </div>

              {/* Footer Action inside Side Nav */}
              {currentUser && (
                <div className="border-t border-slate-100 p-4">
                  <motion.button
                    type="button"
                    onClick={() => triggerWithClickFeedback("logout", onLogout)}
                    aria-pressed={activeNavKey === "logout"}
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className={`relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border px-4 py-3 text-xs font-bold transition-all duration-200 ease-out active:bg-[#00b4f0] active:text-[#020618] ${
                      activeNavKey === "logout"
                        ? "border-[#00b4f0] bg-[#00b4f0] text-[#020618] shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-800 hover:border-[#00b4f0]/60 hover:bg-[#00b4f0]/15 hover:text-[#020618]"
                    }`}
                  >
                    {activeNavKey === "logout" && (
                      <motion.span
                        layoutId="header-sidenav-active-bg"
                        initial={{ scaleX: 0.85, opacity: 0.7 }}
                        animate={{ scaleX: 1, opacity: 1 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        style={{ transformOrigin: "left center" }}
                        className="absolute inset-0 bg-[#00b4f0]"
                        aria-hidden="true"
                      />
                    )}
                    <LogOut className="relative z-10 h-4 w-4" />
                    <span className="relative z-10">Keluar</span>
                  </motion.button>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
