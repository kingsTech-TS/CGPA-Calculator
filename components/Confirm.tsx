"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertIcon, TrashIcon } from "./Icons";

export interface ConfirmOptions {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for deletes; "warning" for discarding unsaved work. */
  tone?: "danger" | "warning";
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
}

interface Pending {
  opts: ConfirmOptions;
  resolve: (ok: boolean) => void;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (opts) =>
      new Promise<boolean>((resolve) => {
        setPending((prev) => {
          prev?.resolve(false); // a newer request supersedes an unanswered one
          return { opts, resolve };
        });
      }),
    [],
  );

  const settle = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok);
      setPending(null);
    },
    [pending],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {pending && <ConfirmDialog key="confirm" opts={pending.opts} onSettle={settle} />}
      </AnimatePresence>
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ opts, onSettle }: { opts: ConfirmOptions; onSettle: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const tone = opts.tone ?? "danger";
  const Icon = tone === "danger" ? TrashIcon : AlertIcon;

  useEffect(() => {
    cancelRef.current?.focus();
    // Capture phase + stopPropagation so Escape closes only this dialog, not a drawer beneath it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onSettle(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onSettle]);

  return (
    <motion.div
      className="modal-backdrop confirm-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={(e) => e.target === e.currentTarget && onSettle(false)}
    >
      <motion.div
        className={`modal confirm confirm-${tone}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10, transition: { duration: 0.15 } }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
      >
        <motion.div
          className="confirm-icon"
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: [0, -12, 10, -6, 0] }}
          transition={{ scale: { type: "spring", stiffness: 500, damping: 15, delay: 0.05 }, rotate: { delay: 0.2, duration: 0.5 } }}
        >
          <Icon />
        </motion.div>
        <h2 id="confirm-title">{opts.title}</h2>
        {opts.message && <div className="confirm-msg">{opts.message}</div>}
        <div className="confirm-actions">
          <button ref={cancelRef} className="btn ghost" onClick={() => onSettle(false)}>
            {opts.cancelLabel ?? "Cancel"}
          </button>
          <button className={`btn ${tone === "danger" ? "danger" : "primary"}`} onClick={() => onSettle(true)}>
            {opts.confirmLabel ?? "Delete"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
