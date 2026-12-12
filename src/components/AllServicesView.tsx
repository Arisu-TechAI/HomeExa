import { ArrowLeft, Clock, MapPin, Search, Star } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import type { MarketplaceService, ServiceCategory } from "../types/marketplace";
import { filterServicesByCategoryAndQuery, formatIDR } from "../utils/marketplaceRules";
import { SafeImage } from "./SafeImage";

interface AllServicesViewProps {
  services: MarketplaceService[];
  categories: ServiceCategory[];
  selectedCategoryId: string;
  searchQuery: string;
  onSelectCategory: (categoryId: string) => void;
  onSearchChange: (query: string) => void;
  onSelectService: (service: MarketplaceService) => void;
  onBackToHome: () => void;
}

export function AllServicesView({
  services,
  categories,
  selectedCategoryId,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onSelectService,
  onBackToHome,
}: AllServicesViewProps) {
  const activeServices = useMemo(
    () => services.filter((s) => s.active !== false),
    [services],
  );

  const filteredServices = useMemo(
    () => filterServicesByCategoryAndQuery(activeServices, selectedCategoryId, searchQuery),
    [activeServices, selectedCategoryId, searchQuery],
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Top Return Navigation */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-[#00b4f0] hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </button>

        <p className="text-xs font-semibold text-slate-600 tabular-nums">
          Menampilkan <span className="font-extrabold text-slate-950">{filteredServices.length}</span>{" "}
          dari {activeServices.length} layanan tersedia
        </p>
      </div>

      {/* Header & Search */}
      <div className="flex flex-col justify-between gap-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold tracking-wide text-[#008AC4]">
            Direktori Layanan HomeExa
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Daftar Semua Layanan Tersedia
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Jelajahi seluruh layanan rumah tangga terstandarisasi, filter berdasarkan kategori
            kebutuhan, dan lihat detail paket serta estimasi biayanya.
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <label htmlFor="all-services-search" className="sr-only">
            Cari semua layanan
          </label>
          <input
            id="all-services-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari layanan atau deskripsi..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 focus:border-[#00b4f0] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div
        role="group"
        aria-label="Filter kategori layanan"
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          onClick={() => onSelectCategory("all")}
          className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#00b4f0] active:text-[#020618] ${
            selectedCategoryId === "all"
              ? "border border-[#00b4f0] text-[#020618]"
              : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
          }`}
        >
          {selectedCategoryId === "all" && (
            <motion.span
              layoutId="all-services-category-indicator"
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="absolute inset-0 rounded-xl bg-[#00b4f0] shadow-xs"
              aria-hidden="true"
            />
          )}
          <span className="relative z-10">Semua Layanan</span>
        </button>

        {categories
          .filter((cat) => cat.active !== false)
          .map((cat) => {
            const isActive = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition-all duration-300 ease-out active:scale-95 active:bg-[#00b4f0] active:text-[#020618] ${
                  isActive
                    ? "border border-[#00b4f0] text-[#020618]"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="all-services-category-indicator"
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

      {/* Full Service Cards Grid */}
      {filteredServices.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-900">
            Tidak ada layanan yang cocok dengan filter
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Coba kata kunci lain atau klik Semua Layanan untuk menampilkan seluruh layanan.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategory("all");
              onSearchChange("");
            }}
            className="mt-4 rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-colors hover:bg-[#38C9FF]"
          >
            Tampilkan Semua Layanan
          </button>
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {filteredServices.map((srv, idx) => {
            const catName =
              categories.find((c) => c.id === srv.categoryId)?.name ?? "Home Service";
            return (
              <motion.article
                key={srv.id}
                layout
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.36,
                  delay: Math.min(idx * 0.04, 0.2),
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
                    <h2 className="mt-2 text-base font-bold text-slate-950">{srv.name}</h2>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                      {srv.description}
                    </p>
                    <div className="mt-2.5 space-y-1 text-[11px] font-medium text-slate-500">
                      {srv.location && (
                        <p className="inline-flex items-center gap-1.5 font-semibold text-[#008AC4]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="line-clamp-1">{srv.location}</span>
                        </p>
                      )}
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#008AC4]" />
                        <span>
                          Estimasi {srv.durationHours} {srv.unit}
                          {srv.addOns.length > 0 ? ` · ${srv.addOns.length} opsi tambahan` : ""}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-500">Mulai dari</span>
                    <span className="text-sm font-extrabold text-slate-950 tabular-nums">
                      {formatIDR(srv.price)}/{srv.unit}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectService(srv)}
                    className="rounded-xl bg-[#00b4f0] px-4 py-2.5 text-xs font-bold text-[#020618] transition-all duration-200 ease-out hover:bg-[#38C9FF] active:scale-95"
                  >
                    Lihat Detail
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
