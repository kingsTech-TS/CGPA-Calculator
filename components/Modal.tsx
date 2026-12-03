"use client";

import { useEffect } from "react";
import { motion } from "motion/react";
import { XIcon } from "./Icons";

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}

/** Render inside <AnimatePresence> so the exit animation plays. */
export default function Modal({ title, onClose, children, wide }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className={`modal${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        initial={{ opacity: 0, y: 36, scale: 0.96, rotate: -0.6 }}
        animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
        exit={{ opacity: 0, y: 18, scale: 0.97, transition: { duration: 0.16 } }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <motion.button
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
            whileHover={{ rotate: 90 }}
            transition={{ type: "spring", stiffness: 400, damping: 18 }}
          >
            <XIcon />
          </motion.button>
        </header>
        <div className="modal-body">{children}</div>
      </motion.div>
    </motion.div>
  );
}
