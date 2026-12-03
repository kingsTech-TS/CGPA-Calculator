"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import AnimatedNumber from "./AnimatedNumber";
import { CheckIcon, XIcon } from "./Icons";
import { cumulative, getScale } from "@/lib/grades";
import type { SavedRecord } from "@/lib/types";

interface Props {
  records: SavedRecord[];
  activeRecordId: string | null;
  onContinue: (r: SavedRecord) => void;
  onDelete: (r: SavedRecord) => void;
  onRename: (r: SavedRecord, name: string) => void;
  onClose: () => void;
}

export default function SavedRecords({ records, activeRecordId, onContinue, onDelete, onRename, onClose }: Props) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !renamingId && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, renamingId]);

  const sorted = [...records].sort((a, b) => b.updatedAt - a.updatedAt);

  function commitRename(r: SavedRecord) {
    const name = draftName.trim();
    if (name && name !== r.name) onRename(r, name);
    setRenamingId(null);
  }

  return (
    <motion.div
      className="drawer-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.aside
        className="drawer"
        aria-label="Saved records"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%", transition: { duration: 0.22, ease: "easeIn" } }}
        transition={{ type: "spring", stiffness: 320, damping: 34 }}
      >
        <header className="modal-head">
          <h2>Saved records</h2>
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

        {sorted.length === 0 ? (
          <motion.div
            className="drawer-empty"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <motion.div
              className="empty-stack"
              animate={{ y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              aria-hidden
            >
              <span />
              <span />
              <span />
            </motion.div>
            <p>Nothing saved yet.</p>
            <p className="muted">Use “Save” to keep a GPA or CGPA and pick it back up any time.</p>
          </motion.div>
        ) : (
          <motion.ul
            className="record-list"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.12 } } }}
          >
            <AnimatePresence initial={false}>
              {sorted.map((r) => {
                const recordScale = getScale(r.scale);
                const t = cumulative(r.semesters, recordScale);
                const renaming = renamingId === r.id;
                return (
                  <motion.li
                    key={r.id}
                    layout
                    className={`record${r.id === activeRecordId ? " active" : ""}`}
                    variants={{ hidden: { opacity: 0, x: 40 }, show: { opacity: 1, x: 0 } }}
                    exit={{ opacity: 0, x: 60, height: 0, marginBottom: -14, paddingTop: 0, paddingBottom: 0 }}
                    transition={{ type: "spring", stiffness: 360, damping: 32 }}
                  >
                    <div className="record-top">
                      <span className={`kind kind-${r.kind}`}>{r.kind.toUpperCase()}</span>
                      <span className="scale-tag" title={recordScale.description}>
                        {recordScale.short}
                      </span>
                      {r.id === activeRecordId && <span className="open-tag">Open now</span>}
                      <AnimatedNumber className="record-gpa" value={t.gpa} />
                    </div>
                    {renaming ? (
                      <form
                        className="rename-row"
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(r);
                        }}
                      >
                        <input
                          autoFocus
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          onKeyDown={(e) => e.key === "Escape" && setRenamingId(null)}
                          aria-label="New record name"
                        />
                        <button type="submit" className="icon-btn ok" aria-label="Save name">
                          <CheckIcon />
                        </button>
                        <button type="button" className="icon-btn" onClick={() => setRenamingId(null)} aria-label="Cancel rename">
                          <XIcon />
                        </button>
                      </form>
                    ) : (
                      <p className="record-name">{r.name}</p>
                    )}
                    <p className="record-meta">
                      {r.semesters.length} semester{r.semesters.length === 1 ? "" : "s"} · {t.units} units · updated{" "}
                      {new Date(r.updatedAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <div className="record-actions">
                      <button className="btn small primary" onClick={() => onContinue(r)}>
                        Continue →
                      </button>
                      <button
                        className="link-btn"
                        onClick={() => {
                          setRenamingId(r.id);
                          setDraftName(r.name);
                        }}
                      >
                        Rename
                      </button>
                      <button className="link-btn danger" onClick={() => onDelete(r)}>
                        Delete
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </motion.aside>
    </motion.div>
  );
}
