"use client";
import { useEffect, useMemo, useRef } from "react";
import { animate, useInView } from "framer-motion";

export function CountUp({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const format = useMemo(
    () =>
      new Intl.NumberFormat("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    [decimals],
  );
  useEffect(() => {
    const el = ref.current;
    if (!el || !visible || !value || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duration = parseFloat(getComputedStyle(el).getPropertyValue("--slow")) / 1000;
    const controls = animate(0, value, {
      duration,
      ease: "easeOut",
      onUpdate: (current) => {
        el.textContent = format.format(current) + suffix;
      },
    });
    return () => {
      controls.stop();
    };
  }, [visible, value, format, suffix]);
  return (
    <span className="counter">
      <span aria-hidden="true" ref={ref}>
        {format.format(value)}{suffix}
      </span>
      <span className="sr-only">{format.format(value)}{suffix}</span>
    </span>
  );
}
