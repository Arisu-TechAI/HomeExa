import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type CSSProperties, useLayoutEffect, useMemo, useRef } from "react";
import { ensureGsapRegistered, splitHeadlineWords } from "../utils/scrollAnimation";

interface ScrollRevealTitleProps {
  as?: "h1" | "h2" | "h3";
  text: string;
  className?: string;
  style?: CSSProperties;
  start?: string;
}

export function ScrollRevealTitle({
  as = "h2",
  text,
  className = "",
  style,
  start = "top 88%",
}: ScrollRevealTitleProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const words = useMemo(() => splitHeadlineWords(text), [text]);

  useLayoutEffect(() => {
    const headingEl = headingRef.current;
    if (!headingEl || words.length === 0) return;

    ensureGsapRegistered();

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const wordNodes = headingEl.querySelectorAll<HTMLElement>("[data-reveal-word]");
    if (wordNodes.length === 0) return;

    if (prefersReducedMotion) {
      gsap.set(wordNodes, { yPercent: 0, opacity: 1, clearProps: "transform" });
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordNodes,
        {
          yPercent: 110,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.58,
          stagger: 0.065,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: headingEl,
            start,
            once: true,
          },
        },
      );

      // Ensure trigger positions account for layout after mount
      ScrollTrigger.refresh();
    }, headingRef);

    return () => {
      ctx.revert();
    };
  }, [words, start]);

  const Tag = as;

  return (
    <Tag ref={headingRef} aria-label={text} className={className} style={style}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} aria-hidden="true">
          <span className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]">
            <span data-reveal-word className="inline-block will-change-transform">
              {word}
            </span>
          </span>
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}
