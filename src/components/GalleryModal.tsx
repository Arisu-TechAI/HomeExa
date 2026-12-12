import { Camera, ChevronLeft, ChevronRight, Images, User, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import type { GalleryDocumentationItem, ServiceCategory } from "../types/marketplace";
import { SafeImage } from "./SafeImage";

interface GalleryModalProps {
  isOpen: boolean;
  items: GalleryDocumentationItem[];
  categories: ServiceCategory[];
  initialItemId?: string | null;
  onClose: () => void;
}

export function GalleryModal({
  isOpen,
  items,
  categories,
  initialItemId = null,
  onClose,
}: GalleryModalProps) {
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
  const [focusedItemId, setFocusedItemId] = useState<string | null>(initialItemId);

  useEffect(() => {
    if (isOpen) {
      setFocusedItemId(initialItemId ?? null);
    }
  }, [isOpen, initialItemId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (focusedItemId) {
          setFocusedItemId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, focusedItemId, onClose]);

  const categoryTabs = useMemo(() => {
    const names = new Set<string>();
    for (const cat of categories) {
      if (cat.active !== false) names.add(cat.name);
    }
    for (const item of items) {
      if (item.category) names.add(item.category);
    }
    return Array.from(names);
  }, [categories, items]);

  const filteredItems = useMemo(() => {
    if (selectedFilter === "all") return items;
    if (selectedFilter === "work_docs") {
      return items.filter((item) => Boolean(item.isWorkDocumentation));
    }
    return items.filter((item) => item.category === selectedFilter);
  }, [items, selectedFilter]);

  const focusedIndex = useMemo(() => {
    if (!focusedItemId) return -1;
    return filteredItems.findIndex((i) => i.id === focusedItemId);
  }, [filteredItems, focusedItemId]);

  const focusedItem =
    focusedIndex >= 0
      ? filteredItems[focusedIndex]
      : focusedItemId
        ? items.find((i) => i.id === focusedItemId) ?? null
        : null;

  const workDocCount = useMemo(
    () => items.filter((item) => Boolean(item.isWorkDocumentation)).length,
    [items],
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="gallery-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-[#fcfdff] shadow-2xl sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-[#E5F8FF] to-[#F7FCFF] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00b4f0] text-[#020618]">
                  <Images className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="gallery-modal-title" className="text-base font-extrabold text-slate-950 sm:text-lg">
                    Galeri &amp; Dokumentasi Pengerjaan Layanan
                  </h2>
                  <p className="text-xs text-slate-600 tabular-nums">
                    Menampilkan {filteredItems.length} dokumentasi foto hasil pengerjaan layanan HomeExa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup galeri"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs transition-colors hover:text-slate-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Category Filters */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-white px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setSelectedFilter("all")}
                className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  selectedFilter === "all"
                    ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                }`}
              >
                Semua ({items.length})
              </button>

              {workDocCount > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedFilter("work_docs")}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    selectedFilter === "work_docs"
                      ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Hasil Kerja Mitra ({workDocCount})</span>
                </button>
              )}

              {categoryTabs.map((catName) => (
                <button
                  key={catName}
                  type="button"
                  onClick={() => setSelectedFilter(catName)}
                  className={`whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    selectedFilter === catName
                      ? "bg-[#00b4f0] text-[#020618] shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[#00b4f0]"
                  }`}
                >
                  {catName}
                </button>
              ))}
            </div>

            {/* Photo Grid */}
            <div data-lenis-prevent className="flex-1 overflow-y-auto p-5 sm:p-6">
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <Images className="mx-auto h-10 w-10 text-[#008AC4]" />
                  <p className="mt-3 text-sm font-bold text-slate-900">
                    Belum ada foto dokumentasi pada kategori ini
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Pilih filter Semua untuk melihat seluruh dokumentasi pengerjaan HomeExa.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => (
                    <motion.figure
                      key={item.id}
                      whileHover={{ y: -4, transition: { duration: 0.16, ease: "easeOut" } }}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-[border-color,box-shadow] duration-200 hover:border-[#6cddff] hover:shadow-md"
                      onClick={() => setFocusedItemId(item.id)}
                    >
                      <div className="aspect-4/3 w-full overflow-hidden bg-slate-100">
                        <SafeImage
                          src={item.image}
                          alt={item.title}
                          fallbackTitle={item.title}
                          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                        />
                      </div>
                      <figcaption className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#008AC4]">
                            <span>{item.category}</span>
                            {item.isWorkDocumentation && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="text-emerald-700">Dokumentasi Selesai</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-slate-950">{item.title}</h3>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                            {item.caption}
                          </p>
                        </div>
                        {item.providerName && (
                          <p className="mt-3 inline-flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-500">
                            <User className="h-3.5 w-3.5 text-[#008AC4]" />
                            <span>Oleh {item.providerName}</span>
                          </p>
                        )}
                      </figcaption>
                    </motion.figure>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Enlarged Lightbox Preview */}
          <AnimatePresence>
            {focusedItem && (
              <motion.div
                key="gallery-lightbox"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setFocusedItemId(null);
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#008AC4]">
                        {focusedItem.category}
                        {focusedItem.isWorkDocumentation ? " · Dokumentasi Hasil Kerja" : ""}
                      </p>
                      <h3 className="truncate text-sm font-extrabold text-slate-950">
                        {focusedItem.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFocusedItemId(null)}
                      aria-label="Tutup perbesaran foto"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="relative flex max-h-[60vh] items-center justify-center bg-slate-950">
                    <SafeImage
                      src={focusedItem.image}
                      alt={focusedItem.title}
                      fallbackTitle={focusedItem.title}
                      className="max-h-[60vh] w-auto max-w-full object-contain"
                    />
                    {filteredItems.length > 1 && focusedIndex >= 0 && (
                      <>
                        <button
                          type="button"
                          aria-label="Foto sebelumnya"
                          onClick={() => {
                            const prevIdx =
                              (focusedIndex - 1 + filteredItems.length) % filteredItems.length;
                            setFocusedItemId(filteredItems[prevIdx].id);
                          }}
                          className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Foto berikutnya"
                          onClick={() => {
                            const nextIdx = (focusedIndex + 1) % filteredItems.length;
                            setFocusedItemId(filteredItems[nextIdx].id);
                          }}
                          className="absolute right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="space-y-1.5 bg-white p-5">
                    <p className="text-sm leading-relaxed text-slate-700">{focusedItem.caption}</p>
                    {focusedItem.providerName && (
                      <p className="text-xs font-semibold text-slate-500">
                        Dikerjakan oleh {focusedItem.providerName}
                        {focusedItem.serviceName ? ` · ${focusedItem.serviceName}` : ""}
                      </p>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
