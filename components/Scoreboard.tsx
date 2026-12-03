"use client";

import { AnimatePresence, motion } from "motion/react";
import AnimatedNumber from "./AnimatedNumber";
import { classify, cumulative, formatGpa, semesterGpa } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import type { Semester } from "@/lib/types";

export default function Scoreboard({ semesters }: { semesters: Semester[] }) {
  const scale = useScale();
  const total = cumulative(semesters, scale);
  const pct = total.gpa === null ? 0 : total.gpa / scale.max;
  const r = 78;
  const circ = 2 * Math.PI * r;
  const arc = circ * 0.75; // 270° gauge
  const graded = semesters.filter((s) => s.courses.length > 0);
  const courseCount = semesters.reduce((n, s) => n + s.courses.length, 0);
  const className = classify(total.gpa, scale);

  return (
    <motion.aside
      className="scoreboard"
      initial={{ opacity: 0, x: 30, rotate: 1.5 }}
      animate={{ opacity: 1, x: 0, rotate: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 24, delay: 0.15 }}
    >
      <p className="eyebrow">Cumulative</p>
      <div className="dial">
        <svg viewBox="0 0 200 200" aria-hidden>
          <circle
            cx="100"
            cy="100"
            r={r}
            className="dial-track"
            strokeDasharray={`${arc} ${circ}`}
            transform="rotate(135 100 100)"
          />
          <motion.circle
            cx="100"
            cy="100"
            r={r}
            className="dial-fill"
            transform="rotate(135 100 100)"
            initial={{ strokeDasharray: `0 ${circ}` }}
            animate={{ strokeDasharray: `${arc * pct} ${circ}` }}
            transition={{ type: "spring", stiffness: 60, damping: 16, delay: 0.3 }}
          />
        </svg>
        <div className="dial-center">
          <AnimatedNumber className="dial-num" value={total.gpa} />
          <span className="dial-max">of {scale.max.toFixed(2)}</span>
        </div>
      </div>
      <div className="class-wrap">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={className}
            className="class-name"
            initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -14, filter: "blur(4px)" }}
            transition={{ duration: 0.28 }}
          >
            {className}
          </motion.p>
        </AnimatePresence>
      </div>

      <dl className="stats">
        <div>
          <dt>Units</dt>
          <dd>
            <AnimatedNumber value={total.units} decimals={0} />
          </dd>
        </div>
        <div>
          <dt>Courses</dt>
          <dd>
            <AnimatedNumber value={courseCount} decimals={0} />
          </dd>
        </div>
        <div>
          <dt>Semesters</dt>
          <dd>
            <AnimatedNumber value={graded.length} decimals={0} />
          </dd>
        </div>
      </dl>

      <AnimatePresence initial={false}>
        {graded.length > 0 && (
          <motion.div
            className="trend"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <p className="eyebrow">Semester trend</p>
            <div className="bars">
              <AnimatePresence initial={false}>
                {semesters.map((s, i) => {
                  const g = semesterGpa(s, scale).gpa;
                  return (
                    <motion.div
                      layout
                      className="bar-col"
                      key={s.id}
                      title={`${s.name}: ${formatGpa(g)}`}
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                    >
                      <span className="bar-val">{formatGpa(g)}</span>
                      <div className="bar-track">
                        <motion.div
                          className="bar"
                          initial={{ height: 0 }}
                          animate={{ height: `${((g ?? 0) / scale.max) * 100}%` }}
                          transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.35 + i * 0.06 }}
                        />
                      </div>
                      <span className="bar-label">S{i + 1}</span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
}
