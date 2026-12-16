"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export function LivingEffects() {
  const glow = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let x = -1000, y = -1000;
    let current: HTMLElement | null = null;
    const render = () => {
      if (glow.current) glow.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = 0;
    };
    const move = (event: PointerEvent) => {
      if (reduced.matches || !fine.matches) return;
      x = event.clientX; y = event.clientY;
      if (!frame) frame = requestAnimationFrame(render);
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>(".btn, [data-tilt]") : null;
      if (current && current !== target) current.style.transform = "";
      current = target;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const dx = (event.clientX - rect.left) / rect.width - 0.5;
      const dy = (event.clientY - rect.top) / rect.height - 0.5;
      if (target.hasAttribute("data-tilt")) {
        target.style.transform = `perspective(900px) rotateX(${-dy * 5}deg) rotateY(${dx * 6}deg) translateY(-5px)`;
        target.style.setProperty("--light-x", `${(dx + 0.5) * 100}%`);
        target.style.setProperty("--light-y", `${(dy + 0.5) * 100}%`);
      } else target.style.transform = `translate3d(${dx * 7}px, ${dy * 7}px, 0)`;
    };
    const leave = () => { if (current) current.style.transform = ""; current = null; if (glow.current) glow.current.style.transform = "translate3d(-1000px,-1000px,0)"; };
    const scroll = () => {
      const range = document.documentElement.scrollHeight - window.innerHeight;
      if (progress.current) progress.current.style.transform = `scaleX(${range > 0 ? window.scrollY / range : 0})`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    scroll();
    return () => { window.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", leave); window.removeEventListener("scroll", scroll); cancelAnimationFrame(frame); leave(); };
  }, [pathname]);
  return <><div className="site-cursor-glow" ref={glow} aria-hidden="true" /><div className="reading-progress" ref={progress} aria-hidden="true" /></>;
}
