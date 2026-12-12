import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiIsLoaded,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import {
  AlertCircle,
  Check,
  Crosshair,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatCoordinatesLabel,
  sanitizeLocationCoords,
  type LocationCoords,
} from "../utils/marketplaceRules";

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "").trim();
const DEFAULT_CENTER: LocationCoords = { lat: -6.208763, lng: 106.845599 };

interface GoogleMapsAddressPickerProps {
  initialAddress: string;
  initialCoords: LocationCoords | null;
  onSelectLocation: (payload: { address: string; coords: LocationCoords }) => void;
  onClose?: () => void;
}

function isQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err ?? "");
  return (
    text.includes("RESOURCE_EXHAUSTED") ||
    text.includes("OVER_QUERY_LIMIT") ||
    text.includes("QuotaExceeded") ||
    text.includes("429")
  );
}

function dispatchQuotaExceeded(): void {
  window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
}

export function GoogleMapsAddressPicker({
  initialAddress,
  initialCoords,
  onSelectLocation,
  onClose,
}: GoogleMapsAddressPickerProps) {
  if (!MAPS_API_KEY) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Google Maps belum aktif</p>
              <p className="mt-0.5 leading-relaxed">
                Kunci Google Maps belum tersedia pada konfigurasi aplikasi. Anda tetap dapat mengetik
                alamat kunjungan lengkap secara manual pada kolom di atas.
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup peta lokasi"
              className="rounded-lg p-1 text-amber-800 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language="id"
      region="ID"
      libraries={["places", "marker"]}
    >
      <MapsPickerInner
        initialAddress={initialAddress}
        initialCoords={initialCoords}
        onSelectLocation={onSelectLocation}
        onClose={onClose}
      />
    </APIProvider>
  );
}

function MapsPickerInner({
  initialAddress,
  initialCoords,
  onSelectLocation,
  onClose,
}: GoogleMapsAddressPickerProps) {
  const map = useMap();
  const isLoaded = useApiIsLoaded();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary("places");

  const [pinPos, setPinPos] = useState<LocationCoords>(initialCoords ?? DEFAULT_CENTER);
  const [resolvedAddress, setResolvedAddress] = useState<string>(initialAddress);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastSearchKeyRef = useRef<string | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const onSelectLocationRef = useRef(onSelectLocation);

  useEffect(() => {
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      dispatchQuotaExceeded();
    }
  }, [loadingStatus]);

  const reverseGeocodeCoords = useCallback(async (coords: LocationCoords) => {
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    setIsResolvingAddress(true);
    setMapNotice(null);

    try {
      const res = await fetch(
        `/api/maps/reverse-geocode?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}`,
        { signal: controller.signal },
      );
      const data = (await res.json().catch(() => null)) as {
        formattedAddress?: string | null;
        error?: string;
        status?: string;
      } | null;

      if (res.status === 429 || data?.status === "RESOURCE_EXHAUSTED") {
        dispatchQuotaExceeded();
        setMapNotice("Kuota pencarian alamat Google Maps sedang penuh. Silakan ketik alamat manual.");
        return;
      }

      if (!res.ok) {
        setMapNotice(
          data?.error ||
            "Koordinat pin tersimpan, namun alamat otomatis belum ditemukan. Anda dapat melengkapi detail alamat secara manual.",
        );
        return;
      }

      const nextAddress = data?.formattedAddress?.trim();
      if (nextAddress) {
        setResolvedAddress(nextAddress);
        onSelectLocationRef.current({ address: nextAddress, coords });
      } else {
        setMapNotice(
          "Alamat rinci tidak tersedia di titik ini. Anda dapat menggeser pin atau melengkapi alamat manual.",
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setMapNotice(
        "Koordinat pin dipilih. Gagal memuat nama jalan otomatis, silakan lengkapi detail alamat secara manual.",
      );
    } finally {
      if (!controller.signal.aborted) {
        setIsResolvingAddress(false);
      }
    }
  }, []);

  // Debounced Places (New) AutocompleteSuggestion with session tokens & error latching
  useEffect(() => {
    if (!placesLib) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      lastSearchKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const requestKey = `${trimmed}::${retryTick}`;
    if (lastSearchKeyRef.current === requestKey) return;

    let cancelled = false;
    let settled = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastSearchKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsSearching(true);
      setSearchError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        includedRegionCodes: ["id"],
        language: "id",
        region: "ID",
        sessionToken: sessionTokenRef.current,
      })
        .then((res) => {
          if (cancelled) return;
          settled = true;
          setSuggestions(res.suggestions ?? []);
          setIsSearching(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          settled = true;
          setSuggestions([]);
          setIsSearching(false);
          if (isQuotaError(err)) {
            dispatchQuotaExceeded();
            setSearchError("Kuota pencarian Google Maps tercapai.");
          } else {
            setSearchError("Gagal mencari lokasi. Coba ketik kata kunci lain atau geser pin di peta.");
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!settled) {
        if (lastSearchKeyRef.current === requestKey) {
          lastSearchKeyRef.current = null;
        }
        setIsSearching(false);
      }
    };
  }, [placesLib, searchQuery, retryTick]);

  const handleSelectPrediction = async (
    suggestion: google.maps.places.AutocompleteSuggestion,
  ) => {
    if (!suggestion.placePrediction) return;
    setIsResolvingAddress(true);
    setMapNotice(null);

    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ["displayName", "formattedAddress", "location", "viewport"],
      });

      const loc = place.location;
      const coords = loc
        ? sanitizeLocationCoords({ lat: loc.lat(), lng: loc.lng() })
        : undefined;

      if (place.viewport && map) {
        map.fitBounds(place.viewport);
      } else if (coords && map) {
        map.panTo(coords);
        map.setZoom(16);
      }

      const displayLabel = [place.displayName, place.formattedAddress]
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .filter((v, idx, arr) => idx === 0 || !arr[0].includes(v) && !v.includes(arr[0]))
        .join(", ");
      const chosenAddress =
        place.formattedAddress?.trim() ||
        displayLabel ||
        suggestion.placePrediction.text.text;

      if (coords) {
        setPinPos(coords);
        setResolvedAddress(chosenAddress);
        onSelectLocationRef.current({ address: chosenAddress, coords });
      } else {
        setResolvedAddress(chosenAddress);
      }

      setSearchQuery("");
      setSuggestions([]);
      sessionTokenRef.current = null;
      lastSearchKeyRef.current = null;
    } catch (err) {
      if (isQuotaError(err)) {
        dispatchQuotaExceeded();
      }
      setMapNotice("Gagal mengambil detail lokasi tersebut. Silakan pilih titik langsung di peta.");
    } finally {
      setIsResolvingAddress(false);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setMapNotice("Browser Anda tidak mendukung deteksi lokasi GPS.");
      return;
    }
    setIsLocatingGps(true);
    setMapNotice(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocatingGps(false);
        const coords = sanitizeLocationCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        if (!coords) {
          setMapNotice("Koordinat GPS tidak valid.");
          return;
        }
        setPinPos(coords);
        if (map) {
          map.panTo(coords);
          map.setZoom(16);
        }
        void reverseGeocodeCoords(coords);
      },
      (geoErr) => {
        setIsLocatingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setMapNotice(
            "Izin akses lokasi ditolak browser. Anda tetap bisa mencari atau klik titik di peta.",
          );
        } else {
          setMapNotice(
            "Lokasi GPS belum dapat dideteksi. Silakan cari nama lokasi atau klik langsung di peta.",
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const handleMapClick = (latLng: google.maps.LatLngLiteral | null) => {
    if (!latLng) return;
    const coords = sanitizeLocationCoords(latLng);
    if (!coords) return;
    setPinPos(coords);
    if (map) {
      map.panTo(coords);
    }
    void reverseGeocodeCoords(coords);
  };

  const handleMarkerDragEnd = (ev: google.maps.MapMouseEvent) => {
    if (!ev.latLng) return;
    const coords = sanitizeLocationCoords({
      lat: ev.latLng.lat(),
      lng: ev.latLng.lng(),
    });
    if (!coords) return;
    setPinPos(coords);
    void reverseGeocodeCoords(coords);
  };

  const handleApplyCurrentSelection = () => {
    const finalAddress =
      resolvedAddress.trim() || `Lokasi Peta (${formatCoordinatesLabel(pinPos)})`;
    onSelectLocationRef.current({ address: finalAddress, coords: pinPos });
    onClose?.();
  };

  return (
    <div
      data-testid="google-maps-address-picker"
      className="space-y-3 rounded-2xl border border-[#6cddff]/80 bg-[#F4FBFF] p-3.5 shadow-xs"
    >
      {/* Top Toolbar: Place Search + GPS */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <label htmlFor="gmp-address-search" className="sr-only">
            Cari alamat atau titik lokasi di Google Maps
          </label>
          <input
            id="gmp-address-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari jalan, apartemen, atau area di Google Maps..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-9 text-xs text-slate-900 focus:border-[#00B4F0] focus:outline-none"
          />
          {isSearching && (
            <Loader2 className="absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#008AC4]" />
          )}

          {/* Autocomplete Dropdown */}
          {suggestions.length > 0 && (
            <ul
              role="listbox"
              aria-label="Saran lokasi Google Maps"
              className="absolute right-0 left-0 z-30 mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
            >
              {suggestions.map((item) => {
                const pred = item.placePrediction;
                if (!pred) return null;
                return (
                  <li key={pred.placeId || pred.text.text}>
                    <button
                      type="button"
                      onClick={() => void handleSelectPrediction(item)}
                      className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-800 transition-colors hover:bg-[#ECF9FF]"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#008AC4]" />
                      <span className="line-clamp-2">{pred.text.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseCurrentGps}
          disabled={isLocatingGps}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#00B4F0] bg-white px-3 py-2 text-xs font-bold text-slate-900 transition-colors hover:bg-[#E7F8FF] disabled:opacity-60"
        >
          {isLocatingGps ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#008AC4]" />
          ) : (
            <Crosshair className="h-3.5 w-3.5 text-[#008AC4]" />
          )}
          <span>{isLocatingGps ? "Mendeteksi..." : "Lokasi Saya"}</span>
        </button>
      </div>

      {searchError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800"
        >
          <span>{searchError}</span>
          <button
            type="button"
            onClick={() => {
              lastSearchKeyRef.current = null;
              setRetryTick((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 font-bold text-red-900 underline"
          >
            <RefreshCw className="h-3 w-3" />
            Coba Lagi
          </button>
        </div>
      )}

      {/* Map Viewport (CF2: explicit height so map never collapses to 0x0) */}
      <div className="relative h-60 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-64">
        {loadingStatus === APILoadingStatus.FAILED ||
        loadingStatus === APILoadingStatus.AUTH_FAILURE ? (
          <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-slate-600">
            <AlertCircle className="mb-1.5 h-5 w-5 text-amber-500" />
            <p className="font-bold text-slate-800">Peta Google Maps gagal dimuat</p>
            <p className="mt-1 max-w-sm">
              Periksa koneksi internet Anda atau ketik alamat kunjungan lengkap secara langsung pada
              kolom alamat.
            </p>
          </div>
        ) : (
          <>
            {!isLoaded && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-100/80 text-xs font-semibold text-slate-600">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#008AC4]" />
                Memuat peta Google Maps...
              </div>
            )}
            <GoogleMap
              defaultCenter={pinPos}
              defaultZoom={15}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              streetViewControl={false}
              mapTypeControl={false}
              fullscreenControl={false}
              internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
              onClick={(ev) => handleMapClick(ev.detail.latLng)}
              style={{ width: "100%", height: "100%" }}
            >
              <AdvancedMarker
                position={pinPos}
                draggable
                onDragEnd={handleMarkerDragEnd}
                title="Lokasi Kunjungan HomeExa"
              >
                <Pin
                  background="#00B4F0"
                  borderColor="#020618"
                  glyphColor="#020618"
                  scale={1.15}
                />
              </AdvancedMarker>
            </GoogleMap>
          </>
        )}
      </div>

      {/* Selected Location Summary & Action */}
      <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#008AC4]">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isResolvingAddress
                ? "Mengambil alamat dari Google Maps..."
                : "Titik Lokasi Dipilih (klik peta atau geser pin)"}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-slate-900">
            {resolvedAddress.trim() || "Ketuk area di peta untuk menentukan alamat otomatis."}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            Koordinat: {formatCoordinatesLabel(pinPos)}
          </p>
          {mapNotice && <p className="mt-1 text-[11px] text-amber-700">{mapNotice}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Tutup
            </button>
          )}
          <button
            type="button"
            onClick={handleApplyCurrentSelection}
            disabled={isResolvingAddress}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00B4F0] px-3.5 py-2 text-xs font-bold text-[#020618] transition-colors hover:bg-[#38C9FF] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Gunakan Lokasi Ini</span>
          </button>
        </div>
      </div>
    </div>
  );
}
