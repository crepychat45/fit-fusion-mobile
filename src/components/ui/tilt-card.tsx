import { useCallback, useEffect, useRef, type CSSProperties, type HTMLAttributes, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

function motionReduced() {
  if (typeof window === "undefined") return true;
  return document.documentElement.classList.contains("ff-reduce-motion")
    || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Card wrapper with a pointer-following light and a gentle 3D tilt.
 * Mouse pointers tilt; touches only show the light under the finger. `index` staggers the entrance.
 */
export function TiltCard({ className, style, index, max = 5, onPointerMove, onPointerLeave, onPointerDown, ...props }:
  HTMLAttributes<HTMLDivElement> & { index?: number; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const place = useCallback((event: PointerEvent<HTMLDivElement>, tilt: boolean) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      node.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      node.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      if (tilt) {
        node.style.setProperty("--ry", `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
        node.style.setProperty("--rx", `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
        node.classList.add("is-tilting");
      }
    });
  }, [max]);

  const reset = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    cancelAnimationFrame(frame.current);
    node.classList.remove("is-tilting");
    node.style.setProperty("--rx", "0deg");
    node.style.setProperty("--ry", "0deg");
  }, []);

  return (
    <div
      ref={ref}
      className={cn("tilt-card rounded-lg", index != null && "card-rise", className)}
      style={index != null ? ({ ...style, "--i": index } as CSSProperties) : style}
      onPointerMove={(event) => { if (event.pointerType === "mouse" && !motionReduced()) place(event, true); onPointerMove?.(event); }}
      onPointerDown={(event) => { place(event, false); onPointerDown?.(event); }}
      onPointerLeave={(event) => { reset(); onPointerLeave?.(event); }}
      {...props}
    />
  );
}
