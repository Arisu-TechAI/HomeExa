import { Home } from "lucide-react";
import { useState } from "react";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({
  src,
  alt,
  className = "h-full w-full object-cover",
  fallbackTitle,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#E6F8FF] via-[#CFF2FF] to-[#9BE4FF] p-4 text-center text-slate-800"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/90 text-[#0099D6] shadow-sm">
          <Home className="h-5 w-5" />
        </div>
        <span className="text-xs font-semibold text-slate-700 line-clamp-2">
          {fallbackTitle ?? alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
