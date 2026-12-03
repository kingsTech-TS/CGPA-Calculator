"use client";

import { motion } from "motion/react";
import { gradeRange } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import type { GradeLetter } from "@/lib/types";

interface Props {
  value: GradeLetter | null;
  onChange: (g: GradeLetter) => void;
  compact?: boolean;
}

export default function GradePicker({ value, onChange, compact }: Props) {
  const scale = useScale();
  return (
    <div
      className={`grade-picker${compact ? " compact" : ""}${scale.grades.length > 6 ? " many" : ""}`}
      role="radiogroup"
      aria-label="Grade"
    >
      {scale.grades.map((g) => (
        <motion.button
          key={g.letter}
          whileTap={{ scale: 0.85 }}
          whileHover={{ y: -2 }}
          animate={value === g.letter ? { scale: [1, 1.18, 1] } : { scale: 1 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          type="button"
          role="radio"
          aria-checked={value === g.letter}
          className={`grade-chip grade-${g.letter}${value === g.letter ? " on" : ""}`}
          onClick={() => onChange(g.letter)}
          title={`${g.letter} · ${g.points} points · ${gradeRange(g)}%`}
        >
          {g.letter}
        </motion.button>
      ))}
    </div>
  );
}
