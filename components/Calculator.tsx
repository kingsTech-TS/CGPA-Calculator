"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import SemesterCard from "./SemesterCard";
import Scoreboard from "./Scoreboard";
import SaveDialog, { type SaveRequest } from "./SaveDialog";
import SavedRecords from "./SavedRecords";
import ExportDialog from "./ExportDialog";
import ImportDialog, { type ImportPlan } from "./ImportDialog";
import { ImageIcon } from "./Icons";
import GradebookSkeleton from "./Skeleton";
import { useConfirm } from "./Confirm";
import { useToast } from "./Toaster";
import { convertGrade, DEFAULT_SCALE, formatPoints, getScale, gradeRange, SCALE_LIST } from "@/lib/grades";
import { ScaleContext } from "./ScaleContext";
import {
  cloneSemesters,
  emptySemester,
  loadDraft,
  loadRecords,
  loadStudent,
  saveDraft,
  saveRecords,
  saveStudent,
  uid,
} from "@/lib/storage";
import { imageFromDataTransfer } from "@/lib/image";
import type { GradeLetter, SavedRecord, ScaleId, Semester } from "@/lib/types";

/** Content-only fingerprint (ignores ids) used to detect unsaved changes. */
const signature = (semesters: Semester[], scale: ScaleId) =>
  JSON.stringify([
    scale,
    semesters
      .filter((s) => s.courses.length)
      .map((s) => [s.name, s.courses.map((c) => [c.code, c.title, c.units, c.grade])]),
  ]);

const rise = {
  hidden: { opacity: 0, y: -14 },
  show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 26 } },
};

export default function Calculator() {
  const [hydrated, setHydrated] = useState(false);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [scaleId, setScaleId] = useState<ScaleId>(DEFAULT_SCALE);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [dialog, setDialog] = useState<"save" | "records" | "export" | "import" | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const confirm = useConfirm();
  const toast = useToast();

  // Load from localStorage after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    const draft = loadDraft();
    const recs = loadRecords();
    setRecords(recs);
    setScaleId(getScale(draft?.scale).id);
    if (draft?.semesters?.length) {
      setSemesters(draft.semesters);
      setActiveRecordId(recs.some((r) => r.id === draft.activeRecordId) ? draft.activeRecordId : null);
    } else {
      setSemesters([emptySemester(1)]);
    }
    setHydrated(true);
  }, []);

  // Autosave the working draft.
  useEffect(() => {
    if (hydrated) saveDraft({ semesters, activeRecordId, scale: scaleId });
  }, [semesters, activeRecordId, scaleId, hydrated]);

  // Paste or drop a result image anywhere to import it.
  useEffect(() => {
    if (!hydrated) return;
    const busy = () => dialog !== null && dialog !== "import";
    const openWith = (f: File) => {
      setImportFile(f);
      setDialog("import");
    };
    const onPaste = (e: ClipboardEvent) => {
      if (busy()) return;
      const f = imageFromDataTransfer(e.clipboardData);
      if (f) {
        e.preventDefault();
        openWith(f);
      }
    };
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    let depth = 0;
    const onDragEnter = (e: DragEvent) => {
      if (busy() || dialog === "import" || !hasFiles(e)) return;
      depth++;
      setDragOver(true);
    };
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragOver(false);
    };
    const onDragOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      depth = 0;
      setDragOver(false);
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (busy()) return;
      const f = imageFromDataTransfer(e.dataTransfer);
      if (f) openWith(f);
      else toast.error("That isn’t an image", "Drop a PNG or JPEG of your result.");
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [hydrated, dialog, toast]);

  const activeRecord = records.find((r) => r.id === activeRecordId) ?? null;
  const hasCourses = semesters.some((s) => s.courses.length);
  const dirty = useMemo(
    () =>
      activeRecord
        ? signature(activeRecord.semesters, getScale(activeRecord.scale).id) !== signature(semesters, scaleId)
        : hasCourses,
    [activeRecord, semesters, scaleId, hasCourses],
  );
  const scale = getScale(scaleId);

  /** Switch grading scale, converting any grade letter the new scale doesn't have. */
  async function switchScale(id: ScaleId) {
    if (id === scaleId) return;
    const from = scale;
    const to = getScale(id);
    const changes = new Map<string, number>(); // "AB → A" -> count
    for (const c of semesters.flatMap((s) => s.courses)) {
      const next = convertGrade(c.grade, from, to);
      if (next !== c.grade) {
        const key = `${c.grade} → ${next}`;
        changes.set(key, (changes.get(key) ?? 0) + 1);
      }
    }
    if (changes.size) {
      const n = [...changes.values()].reduce((a, b) => a + b, 0);
      const ok = await confirm({
        title: `Switch to ${to.name}?`,
        message: (
          <>
            {n} grade{n === 1 ? "" : "s"} {n === 1 ? "doesn’t" : "don’t"} exist on this scale and will be converted
            by score range:{" "}
            <strong>
              {[...changes].map(([k, count]) => (count > 1 ? `${k} (×${count})` : k)).join(", ")}
            </strong>
            . Check them against your result afterwards.
          </>
        ),
        confirmLabel: "Switch & convert",
        tone: "warning",
      });
      if (!ok) return;
      setSemesters((prev) =>
        prev.map((s) => ({
          ...s,
          courses: s.courses.map((c) => ({ ...c, grade: convertGrade(c.grade, from, to) as GradeLetter })),
        })),
      );
    }
    setScaleId(id);
    toast.success(`Switched to ${to.name}`, hasCourses ? "GPA and class recalculated." : to.description);
  }

  const closeDialog = useCallback(() => {
    setDialog(null);
    setImportFile(null);
  }, []);

  function applyImport(plan: ImportPlan) {
    setSemesters((prev) => {
      let next = [...prev];
      for (const g of plan.groups) {
        const courses = g.courses.map((c) => ({ ...c, id: uid() }));
        const existing = g.target !== "new" ? next.find((s) => s.id === g.target) : undefined;
        if (existing) {
          // An empty semester still called "Semester N" takes the heading printed on the result.
          const rename =
            existing.courses.length === 0 && /^Semester \d+$/.test(existing.name.trim()) && g.name !== "Imported results";
          next = next.map((s) =>
            s.id === existing.id ? { ...s, name: rename ? g.name : s.name, courses: [...s.courses, ...courses] } : s,
          );
        } else {
          next.push({ id: uid(), name: g.name, courses });
        }
      }
      return next;
    });
    if (plan.student) saveStudent({ ...loadStudent(), ...plan.student });
    const total = plan.groups.reduce((n, g) => n + g.courses.length, 0);
    toast.success(
      `Imported ${total} course${total === 1 ? "" : "s"}`,
      `Into ${plan.groups.length} semester${plan.groups.length === 1 ? "" : "s"}. Check them over, then save.`,
    );
    setDialog(null);
    setImportFile(null);
  }

  function persistRecords(next: SavedRecord[]) {
    setRecords(next);
    saveRecords(next);
  }

  function updateSemester(id: string, next: Semester) {
    setSemesters((prev) => prev.map((s) => (s.id === id ? next : s)));
  }

  function addSemester() {
    const sem = emptySemester(semesters.length + 1);
    setSemesters((prev) => [...prev, sem]);
    toast.info(`${sem.name} added`);
    setTimeout(
      () => document.querySelector(".sem-card:last-of-type")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      60,
    );
  }

  function removeSemester(id: string) {
    const sem = semesters.find((s) => s.id === id);
    setSemesters((prev) => prev.filter((x) => x.id !== id));
    toast.info(`${sem?.name || "Semester"} deleted`);
  }

  function handleSave(req: SaveRequest) {
    const now = Date.now();
    const withCourses = semesters.filter((s) => s.courses.length);

    if (req.mode === "update" && activeRecord) {
      const updated: SavedRecord = {
        ...activeRecord,
        semesters: cloneSemesters(withCourses),
        kind: withCourses.length > 1 ? "cgpa" : activeRecord.kind,
        scale: scaleId,
        updatedAt: now,
      };
      persistRecords(records.map((r) => (r.id === updated.id ? updated : r)));
      toast.success(`Updated “${updated.name}”`, "Your saved record now matches what’s on screen.");
    } else {
      const chosen = semesters.find((s) => s.id === req.semesterId);
      const saved = req.kind === "gpa" && chosen ? [chosen] : withCourses;
      const record: SavedRecord = {
        id: uid(),
        name: req.name,
        kind: req.kind,
        semesters: cloneSemesters(saved),
        scale: scaleId,
        createdAt: now,
        updatedAt: now,
      };
      persistRecords([...records, record]);
      // Link the workspace to the new record only when it represents the whole workspace.
      if (req.kind === "cgpa" || withCourses.length === 1) setActiveRecordId(record.id);
      toast.success(`Saved “${record.name}”`, `${req.kind.toUpperCase()} record · open it any time from Saved.`);
    }
    setDialog(null);
  }

  async function continueRecord(r: SavedRecord) {
    if (r.id !== activeRecordId && dirty && hasCourses) {
      const ok = await confirm({
        title: "Replace unsaved work?",
        message: `What’s on screen hasn’t been saved. Opening “${r.name}” will discard it.`,
        confirmLabel: "Discard & open",
        tone: "warning",
      });
      if (!ok) return;
    }
    setSemesters(cloneSemesters(r.semesters));
    setScaleId(getScale(r.scale).id);
    setActiveRecordId(r.id);
    setDialog(null);
    toast.info(`Continuing “${r.name}”`, getScale(r.scale).name);
  }

  async function deleteRecord(r: SavedRecord) {
    const ok = await confirm({
      title: `Delete “${r.name}”?`,
      message: `This saved ${r.kind.toUpperCase()} record will be permanently removed. This can’t be undone.`,
      confirmLabel: "Delete record",
    });
    if (!ok) return;
    persistRecords(records.filter((x) => x.id !== r.id));
    if (r.id === activeRecordId) setActiveRecordId(null);
    toast.info(`Deleted “${r.name}”`);
  }

  async function startNew() {
    if (dirty && hasCourses) {
      const ok = await confirm({
        title: "Start fresh?",
        message: "Unsaved changes on screen will be lost. Save first if you want to keep them.",
        confirmLabel: "Discard & start new",
        tone: "warning",
      });
      if (!ok) return;
    }
    setSemesters([emptySemester(1)]);
    setActiveRecordId(null);
    toast.info("Started a new gradebook");
  }

  if (!hydrated) return <GradebookSkeleton />;

  return (
    <ScaleContext.Provider value={scale}>
    <motion.div className="app" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }}>
      <motion.header className="topbar" variants={rise}>
        <div className="brand">
          <motion.span
            className="brand-mark"
            initial={{ rotate: -180, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            whileHover={{ rotate: [0, -14, 12, -6, 0], transition: { duration: 0.5 } }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
          >
            G
          </motion.span>
          <div>
            <h1>Gradebook</h1>
            <p>GPA &amp; CGPA · {scale.short} scale</p>
          </div>
        </div>
        <nav className="top-actions">
          <button className="btn ghost" onClick={startNew}>
            New
          </button>
          <button className="btn ghost" onClick={() => setDialog("import")} title="Paste, drop or pick a photo of your result">
            <ImageIcon /> Import
          </button>
          <button className="btn ghost" onClick={() => setDialog("records")}>
            Saved
            <AnimatePresence>
              {records.length > 0 && (
                <motion.span
                  key={records.length}
                  className="count"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 600, damping: 18 }}
                >
                  {records.length}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <button className="btn ghost" onClick={() => setDialog("export")} disabled={!hasCourses}>
            Print / PDF
          </button>
          <button className="btn primary" onClick={() => setDialog("save")} disabled={!hasCourses}>
            Save
          </button>
        </nav>
      </motion.header>

      <motion.div className="status-strip" variants={rise}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeRecord?.id ?? "draft"}
            className="status-inner"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.2 }}
          >
            {activeRecord ? (
              <>
                <span className={`kind kind-${activeRecord.kind}`}>{activeRecord.kind.toUpperCase()}</span>
                <span>
                  Continuing <strong>{activeRecord.name}</strong>
                </span>
                <motion.span
                  className={`dot${dirty ? " warn" : ""}`}
                  animate={dirty ? { scale: [1, 1.5, 1] } : { scale: 1 }}
                  transition={dirty ? { repeat: Infinity, duration: 1.6 } : {}}
                />
                <span className="muted">{dirty ? "Unsaved changes" : "All changes saved"}</span>
              </>
            ) : (
              <>
                <span className="kind">DRAFT</span>
                <span className="muted">
                  Your work is kept in this browser automatically. Save it to name it and come back later.
                </span>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="scale-switch" role="radiogroup" aria-label="Grading scale">
          <span className="scale-switch-label">Scale</span>
          {SCALE_LIST.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={s.id === scaleId}
              className={s.id === scaleId ? "on" : undefined}
              onClick={() => switchScale(s.id)}
              title={s.description}
            >
              {s.id === scaleId && (
                <motion.span
                  layoutId="scale-pill"
                  className="scale-pill"
                  transition={{ type: "spring", stiffness: 500, damping: 36 }}
                />
              )}
              <span className="scale-text">{s.short}</span>
            </button>
          ))}
        </div>
      </motion.div>

      <main className="layout">
        <div className="semesters">
          <AnimatePresence initial={true}>
            {semesters.map((s, i) => (
              <SemesterCard
                key={s.id}
                semester={s}
                index={i}
                canRemove={semesters.length > 1}
                onChange={(next) => updateSemester(s.id, next)}
                onRemove={() => removeSemester(s.id)}
              />
            ))}
          </AnimatePresence>
          <motion.button
            layout="position"
            className="add-semester"
            onClick={addSemester}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            whileTap={{ scale: 0.98 }}
          >
            <motion.span whileHover={{ rotate: 90 }}>+</motion.span> Add another semester
          </motion.button>
        </div>

        <div className="side">
          <Scoreboard semesters={semesters} />
          <motion.div
            className="scale-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 220, damping: 24 }}
          >
            <p className="eyebrow">Grading scale · {scale.name}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={scale.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
              >
                <ul>
                  {scale.grades.map((g, i) => (
                    <motion.li
                      key={g.letter}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.05 + i * 0.03 }}
                    >
                      <span className={`grade-badge grade-${g.letter}`}>{g.letter}</span>
                      <span className="mono">{formatPoints(g.points)} pts</span>
                      <span className="muted">{gradeRange(g)}%</span>
                    </motion.li>
                  ))}
                </ul>
                <p className="eyebrow class-head">Classes</p>
                <ul className="class-list">
                  {scale.classes.map((c, i) => (
                    <li key={c.label}>
                      <span>{c.label}</span>
                      <span className="mono muted">
                        {c.min.toFixed(2)}–{(i === 0 ? scale.max : scale.classes[i - 1].min - 0.01).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </main>

      <AnimatePresence>
        {dialog === "save" && (
          <SaveDialog
            key="save"
            semesters={semesters}
            activeRecord={activeRecord}
            onSave={handleSave}
            onClose={closeDialog}
          />
        )}
        {dialog === "records" && (
          <SavedRecords
            key="records"
            records={records}
            activeRecordId={activeRecordId}
            onContinue={continueRecord}
            onDelete={deleteRecord}
            onRename={(r, name) => {
              persistRecords(records.map((x) => (x.id === r.id ? { ...x, name } : x)));
              toast.success(`Renamed to “${name}”`);
            }}
            onClose={closeDialog}
          />
        )}
        {dialog === "import" && (
          <ImportDialog
            key="import"
            file={importFile}
            semesters={semesters}
            onPickFile={setImportFile}
            onApply={applyImport}
            onClose={closeDialog}
          />
        )}
        {dialog === "export" && (
          <ExportDialog
            key="export"
            semesters={semesters}
            defaultTitle={activeRecord?.name ?? "Result summary"}
            onClose={closeDialog}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dragOver && (
          <motion.div
            className="drop-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="drop-card"
              initial={{ scale: 0.9, rotate: -2 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
            >
              <ImageIcon />
              <p>Drop your result image to import it</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
    </ScaleContext.Provider>
  );
}
