import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Fades and lifts its content in the first time it scrolls into view. Shows immediately when motion is reduced or unsupported. */
export function Reveal({ className, delay = 0, style, ...props }: HTMLAttributes<HTMLDivElement> & { delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const node = ref.current;
    if (!node || visible) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);
  return <div ref={ref} className={cn("reveal", visible && "is-visible", className)} style={{ ...style, transitionDelay: delay ? `${delay}ms` : undefined }} {...props} />;
}
