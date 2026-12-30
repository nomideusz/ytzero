import { useLayoutEffect, useRef, type ReactNode } from "react";

/** A timeline's hover bubble: centred on `fraction` of the bar, but never past the bar's ends. */
export default function TimelineTooltip({ fraction, children }: { fraction: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bubble = ref.current;
    const barWidth = bubble?.parentElement?.clientWidth ?? 0;
    if (!bubble || barWidth <= 0) return;
    const half = bubble.offsetWidth / 2;
    bubble.style.left = `${Math.max(half, Math.min(barWidth - half, fraction * barWidth))}px`;
  });
  return <div ref={ref} className="lp-bar-tooltip" style={{ left: `${fraction * 100}%` }}>{children}</div>;
}
