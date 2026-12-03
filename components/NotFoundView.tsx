"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeftIcon } from "./Icons";

const FLOATERS = [
  { ch: "A", x: "8%", y: "14%", size: 110, dur: 9, rot: -12 },
  { ch: "B", x: "84%", y: "10%", size: 80, dur: 11, rot: 10 },
  { ch: "C", x: "90%", y: "62%", size: 130, dur: 10, rot: -6 },
  { ch: "D", x: "4%", y: "70%", size: 90, dur: 12, rot: 14 },
  { ch: "E", x: "70%", y: "86%", size: 70, dur: 8, rot: -18 },
  { ch: "F", x: "22%", y: "88%", size: 100, dur: 13, rot: 8 },
];

const digit = {
  hidden: { y: -160, opacity: 0, rotate: -20 },
  show: (i: number) => ({
    y: 0,
    opacity: 1,
    rotate: 0,
    transition: { type: "spring" as const, stiffness: 320, damping: 14, delay: 0.15 + i * 0.12 },
  }),
};

export default function NotFoundView() {
  return (
    <main className="nf">
      {FLOATERS.map((f, i) => (
        <motion.span
          key={f.ch}
          className="nf-floater"
          style={{ left: f.x, top: f.y, fontSize: f.size }}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{
            opacity: 0.13,
            scale: 1,
            y: [0, -22, 0],
            rotate: [f.rot, f.rot + 8, f.rot],
          }}
          transition={{
            opacity: { delay: 0.4 + i * 0.08, duration: 0.6 },
            scale: { delay: 0.4 + i * 0.08, type: "spring", stiffness: 120 },
            y: { repeat: Infinity, duration: f.dur, ease: "easeInOut" },
            rotate: { repeat: Infinity, duration: f.dur * 1.3, ease: "easeInOut" },
          }}
          aria-hidden
        >
          {f.ch}
        </motion.span>
      ))}

      <div className="nf-inner">
        <motion.div className="nf-digits" initial="hidden" animate="show" aria-label="404">
          <motion.span className="nf-digit" custom={0} variants={digit}>
            4
          </motion.span>
          <motion.span className="nf-digit nf-zero" custom={1} variants={digit}>
            <svg viewBox="0 0 120 120" aria-hidden>
              <circle cx="60" cy="60" r="46" className="nf-ring-track" />
              <motion.circle
                cx="60"
                cy="60"
                r="46"
                className="nf-ring"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: [0, 0.75, 0.02, 0.6, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
              />
            </svg>
            <motion.span
              className="nf-zero-label"
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              0.00
            </motion.span>
          </motion.span>
          <motion.span className="nf-digit" custom={2} variants={digit}>
            4
          </motion.span>
        </motion.div>

        <motion.section
          className="nf-card"
          initial={{ opacity: 0, y: 40, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: -1 }}
          transition={{ type: "spring", stiffness: 160, damping: 18, delay: 0.55 }}
        >
          <header className="nf-card-head">
            <span className="sem-tab">404</span>
            <h1>Page not found</h1>
          </header>

          <div className="nf-row">
            <span className="code">PAGE404</span>
            <span className="title">The page you asked for</span>
            <span className="mono">0 u</span>
            <motion.span
              className="grade-badge grade-F"
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.4, 1] }}
              transition={{ delay: 1.1, duration: 0.45 }}
            >
              F
            </motion.span>
          </div>

          <p className="nf-copy">
            This page isn’t on your transcript. The link may be mistyped, or the page has moved. Your saved
            records are safe.
          </p>

          <motion.div whileHover={{ x: -4 }} whileTap={{ scale: 0.97 }} className="nf-cta-wrap">
            <Link href="/" className="btn primary nf-cta">
              <ArrowLeftIcon /> Back to Gradebook
            </Link>
          </motion.div>

          <motion.div
            className="nf-stamp"
            initial={{ opacity: 0, scale: 3, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: -12 }}
            transition={{ delay: 1.35, type: "spring", stiffness: 500, damping: 22 }}
            aria-hidden
          >
            Not found
          </motion.div>
        </motion.section>
      </div>
    </main>
  );
}
