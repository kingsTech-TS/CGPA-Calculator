"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";

interface Props {
  value: number | null;
  decimals?: number;
  placeholder?: string;
  className?: string;
}

/** Counts smoothly from the previous value to the new one. Text is written directly to the DOM. */
export default function AnimatedNumber({ value, decimals = 2, placeholder = "—", className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || value === null) return;
    const start = from.current;
    if (reduce || start === value) {
      from.current = value;
      node.textContent = value.toFixed(decimals);
      return;
    }
    node.textContent = start.toFixed(decimals);
    const controls = animate(start, value, {
      duration: 0.7,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        from.current = v;
        node.textContent = v.toFixed(decimals);
      },
      onComplete: () => {
        from.current = value;
      },
    });
    return () => controls.stop();
  }, [value, decimals, reduce]);

  if (value === null) {
    from.current = 0;
    return <span className={className}>{placeholder}</span>;
  }
  return <span ref={ref} className={className} aria-label={value.toFixed(decimals)} />;
}
