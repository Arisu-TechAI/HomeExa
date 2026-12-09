import { APP_CONFIG } from "../../appConfig.js";

interface BrandLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md";
}

export function BrandLogo({ variant = "dark", size = "md" }: BrandLogoProps) {
  const isLightText = variant === "light";
  const boxSize = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`${boxSize} relative inline-flex items-center justify-center rounded-xl bg-slate-950 shadow-sm ring-1 ring-[#6cddff]/40`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 36 36"
          className="h-5 w-5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M18 3L31 10.5V25.5L18 33L5 25.5V10.5L18 3Z"
            stroke="#6cddff"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 18.5L18 12.5L24.5 18.5V25H20.5V20.5H15.5V25H11.5V18.5Z"
            fill="#6cddff"
          />
        </svg>
      </span>
      <span className={`${textSize} font-extrabold tracking-tight leading-none`} aria-hidden="true">
        <span className={isLightText ? "text-white" : "text-slate-950"}>Home</span>
        <span className="text-[#0099D6]">Exa</span>
      </span>
      <span className="sr-only">{APP_CONFIG.brandName}</span>
    </span>
  );
}
