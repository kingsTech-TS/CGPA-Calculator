"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Modal from "./Modal";
import GradePicker from "./GradePicker";
import { AlertIcon, CameraIcon, ImageIcon } from "./Icons";
import { formatPoints, gradePoints, isGradeIn, type GradingScale } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import { imageFromDataTransfer, prepareImage } from "@/lib/image";
import { readTextFromImage } from "@/lib/ocr";
import type { ExtractionResult, GradeLetter, Semester, StudentDetails } from "@/lib/types";

export interface ImportGroup {
  target: "new" | string; // "new" or an existing semester id
  name: string;
  courses: { code: string; title: string; units: number; grade: GradeLetter }[];
}
export interface ImportPlan {
  groups: ImportGroup[];
  student: Partial<StudentDetails> | null;
}

interface Row {
  key: number;
  include: boolean;
  code: string;
  title: string;
  units: string;
  grade: GradeLetter | null;
}
interface Group {
  key: number;
  name: string;
  target: string;
  rows: Row[];
}

interface Props {
  file: File | null;
  semesters: Semester[];
  onPickFile: (f: File) => void;
  onApply: (plan: ImportPlan) => void;
  onClose: () => void;
}

/** The server names a group this when the image had no semester heading. */
const FALLBACK_NAME = "Imported results";

const STAGE_LABEL = {
  load: "Getting the text reader ready…",
  ocr: "Reading the text in your image…",
  parse: "Organising courses, units and grades…",
} as const;
type Stage = keyof typeof STAGE_LABEL;

const isRowValid = (r: Row, scale: GradingScale) => {
  const u = Number(r.units);
  return r.code.trim() !== "" && Number.isInteger(u) && u >= 1 && u <= 30 && isGradeIn(r.grade, scale);
};

export default function ImportDialog({ file, semesters, onPickFile, onApply, onClose }: Props) {
  const [phase, setPhase] = useState<"pick" | "scanning" | "review" | "error">(file ? "scanning" : "pick");
  const scale = useScale();
  const rowValid = (r: Row) => isRowValid(r, scale);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [student, setStudent] = useState<Partial<StudentDetails> | null>(null);
  const [fillStudent, setFillStudent] = useState(true);
  const [stage, setStage] = useState<Stage>("load");
  const [progress, setProgress] = useState(0);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  // Run extraction whenever a new file arrives.
  useEffect(() => {
    if (!file) return;
    const ctrl = new AbortController();
    let url: string | null = null;
    setPhase("scanning");
    setError(null);
    setStage("load");
    setProgress(0);

    (async () => {
      try {
        const img = await prepareImage(file);
        url = img.previewUrl;
        setPreview(img.previewUrl);

        // 1. OCR in the browser: the image never leaves the device.
        let text: string;
        try {
          text = await readTextFromImage(
            img.blob,
            (f) => {
              if (ctrl.signal.aborted) return;
              setStage(f < 0.3 ? "load" : "ocr");
              setProgress(Math.round(f * 85));
            },
            img.enlarge,
          );
        } catch (ocrError) {
          // tesseract.js rejects with plain strings; most failures are its first-use download.
          console.error("OCR failed:", ocrError);
          throw new Error(
            "The text reader couldn’t start. It downloads on first use, so check your internet connection and try again.",
          );
        }
        if (ctrl.signal.aborted) return;
        if (text.trim().length < 10) {
          throw new Error("No readable text was found in that image. Try a sharper, well-lit, straight-on photo.");
        }

        // 2. Send only the text to be organised into courses.
        setStage("parse");
        setProgress(90);
        let res: Response;
        try {
          res = await fetch("/api/extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, scale: scale.id }),
            signal: ctrl.signal,
          });
        } catch (netError) {
          if (ctrl.signal.aborted) return;
          console.error("extract request failed:", netError);
          throw new Error("Couldn’t reach the server. Check your connection and try again.");
        }
        const body = (await res.json().catch(() => ({}))) as Partial<ExtractionResult> & { error?: string };
        if (!res.ok || !body.semesters) {
          throw new Error(body.error ?? `The server couldn’t sort the results (error ${res.status}). Please try again.`);
        }

        // Default destination for each imported group: a semester with the same printed heading,
        // else the next empty semester (e.g. one the user just added), else a new semester.
        // "Imported results" is the name used when the image had no heading, so it never matches.
        const used = new Set<string>();
        const pickTarget = (name: string) => {
          const key = name.trim().toLowerCase();
          const sameName =
            key && key !== FALLBACK_NAME.toLowerCase()
              ? semesters.find((x) => !used.has(x.id) && x.name.trim().toLowerCase() === key)
              : undefined;
          const target = sameName ?? semesters.find((x) => !used.has(x.id) && x.courses.length === 0);
          if (target) used.add(target.id);
          return target?.id ?? "new";
        };

        let k = 0;
        setGroups(
          body.semesters.map((s) => {
            return {
              key: k++,
              name: s.name,
              target: pickTarget(s.name),
              rows: s.courses.map((c) => {
                const row: Row = {
                  key: k++,
                  include: true,
                  code: c.code,
                  title: c.title,
                  units: c.units === null ? "" : String(c.units),
                  grade: c.grade,
                };
                return { ...row, include: rowValid(row) };
              }),
            };
          }),
        );
        setWarnings(body.warnings ?? []);
        setStudent(body.student && Object.keys(body.student).length ? body.student : null);
        setPhase("review");
      } catch (e) {
        if (ctrl.signal.aborted) return;
        if (!(e instanceof Error)) console.error("import failed:", e);
        setError(e instanceof Error ? e.message : "Couldn’t read that image. Please try again.");
        setPhase("error");
      }
    })();

    return () => {
      ctrl.abort();
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only for a new file
  }, [file]);

  const updateRow = (gKey: number, rKey: number, patch: Partial<Row>) =>
    setGroups((gs) =>
      gs.map((g) =>
        g.key !== gKey
          ? g
          : {
              ...g,
              rows: g.rows.map((r) => {
                if (r.key !== rKey) return r;
                const next = { ...r, ...patch };
                // Auto-tick a row once the user fixes what was missing.
                if (!("include" in patch) && !rowValid(r) && rowValid(next)) next.include = true;
                return next;
              }),
            },
      ),
    );

  const included = groups.flatMap((g) => g.rows.filter((r) => r.include));
  const broken = included.filter((r) => !rowValid(r)).length;
  const needsFix = groups.flatMap((g) => g.rows).filter((r) => !rowValid(r)).length;

  function apply() {
    if (!included.length) return setApplyError("Tick at least one course to import.");
    if (broken) return setApplyError(`Fix the ${broken} highlighted row${broken === 1 ? "" : "s"}, or untick them.`);
    onApply({
      groups: groups
        .map((g) => ({
          target: g.target,
          name: g.name.trim() || "Imported results",
          courses: g.rows
            .filter((r) => r.include)
            .map((r) => ({
              code: r.code.trim().toUpperCase(),
              title: r.title.trim(),
              units: Number(r.units),
              grade: r.grade!,
            })),
        }))
        .filter((g) => g.courses.length),
      student: fillStudent ? student : null,
    });
  }

  function pickFrom(input: HTMLInputElement | null) {
    const f = input?.files?.[0];
    if (f) onPickFile(f);
    if (input) input.value = "";
  }

  return (
    <Modal title="Import from image" onClose={onClose} wide>
      <AnimatePresence mode="wait">
        {phase === "pick" && (
          <motion.div key="pick" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div
              className={`dropzone${dragging ? " over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragging(false);
                const f = imageFromDataTransfer(e.dataTransfer);
                if (f) onPickFile(f);
              }}
            >
              <motion.div
                className="dropzone-icon"
                animate={{ y: [0, -8, 0], rotate: [0, -4, 4, 0] }}
                transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
              >
                <ImageIcon />
              </motion.div>
              <h3>Got a screenshot or photo of your result?</h3>
              <p>
                <kbd>Ctrl</kbd> + <kbd>V</kbd> to paste it anywhere on the page, drop it here, or pick a file. Courses,
                units and grades are filled in for you to check.
              </p>
              <div className="dropzone-actions">
                <button className="btn primary" onClick={() => fileInput.current?.click()}>
                  <ImageIcon /> Choose image
                </button>
                <button className="btn ghost camera-btn" onClick={() => cameraInput.current?.click()}>
                  <CameraIcon /> Take photo
                </button>
              </div>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pickFrom(e.target)} />
              <input
                ref={cameraInput}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(e) => pickFrom(e.target)}
              />
            </div>
            <p className="privacy-note">
              Your image is read on this device and never uploaded. Only the text found in it is sent to NVIDIA
              Nemotron (via Vercel AI Gateway) to sort into courses, and it isn’t stored.
            </p>
          </motion.div>
        )}

        {phase === "scanning" && (
          <motion.div
            key="scan"
            className="scan-wrap"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="scan-frame">
              {preview ? <img src={preview} alt="Your result image" /> : <div className="scan-placeholder" />}
              <motion.div
                className="scan-line"
                animate={{ top: ["0%", "100%", "0%"] }}
                transition={{ repeat: Infinity, duration: 2.4, ease: "easeInOut" }}
              />
              <div className="scan-tint" />
            </div>
            <div className="scan-status" aria-live="polite">
              <span className="spinner" />
              <AnimatePresence mode="wait">
                <motion.span
                  key={stage}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  {STAGE_LABEL[stage]}
                </motion.span>
              </AnimatePresence>
            </div>
            <div
              className="scan-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Import progress"
            >
              <motion.span animate={{ width: `${progress}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
            </div>
            {stage === "load" && <p className="scan-hint">The first import downloads the text reader (about 10 MB). Later imports start right away.</p>}
          </motion.div>
        )}

        {phase === "error" && (
          <motion.div
            key="err"
            className="import-error"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, x: [0, -8, 8, -4, 4, 0] }}
            exit={{ opacity: 0 }}
            transition={{ x: { duration: 0.4 } }}
          >
            <div className="confirm-icon">
              <AlertIcon />
            </div>
            <h3>Couldn’t import that image</h3>
            <p>{error}</p>
            <div className="dropzone-actions">
              <button className="btn primary" onClick={() => fileInput.current?.click()}>
                Try another image
              </button>
              <button className="btn ghost" onClick={() => setPhase("pick")}>
                Back
              </button>
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pickFrom(e.target)} />
          </motion.div>
        )}

        {phase === "review" && (
          <motion.div key="review" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <div className="review-grid">
              <aside className="review-side">
                {preview && <img className="review-thumb" src={preview} alt="Your result image" />}
                <p className="review-summary">
                  Found <strong>{groups.reduce((n, g) => n + g.rows.length, 0)}</strong> courses in{" "}
                  <strong>{groups.length}</strong> semester{groups.length === 1 ? "" : "s"}.
                  {needsFix > 0 && (
                    <>
                      {" "}
                      <span className="needs">{needsFix} need checking.</span>
                    </>
                  )}
                </p>
                {warnings.length > 0 && (
                  <ul className="review-warnings">
                    {warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}
                {student && (
                  <label className="check">
                    <input type="checkbox" checked={fillStudent} onChange={(e) => setFillStudent(e.target.checked)} />
                    <span>
                      Use student details for PDF
                      <small>{[student.name, student.matric].filter(Boolean).join(" · ")}</small>
                    </span>
                    <span />
                  </label>
                )}
              </aside>

              <div className="review-groups">
                {groups.map((g, gi) => (
                  <motion.section
                    key={g.key}
                    className="review-group"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: gi * 0.08 }}
                  >
                    <header>
                      <input
                        className="review-name"
                        value={g.name}
                        onChange={(e) =>
                          setGroups((gs) => gs.map((x) => (x.key === g.key ? { ...x, name: e.target.value } : x)))
                        }
                        aria-label="Semester name"
                      />
                      <select
                        value={g.target}
                        onChange={(e) =>
                          setGroups((gs) => gs.map((x) => (x.key === g.key ? { ...x, target: e.target.value } : x)))
                        }
                        aria-label="Where to add these courses"
                      >
                        <option value="new">Add as a new semester</option>
                        {semesters.map((s) => (
                          <option key={s.id} value={s.id}>
                            Add to {s.name || "Untitled semester"}
                            {s.courses.length === 0 ? " (empty)" : ""}
                          </option>
                        ))}
                      </select>
                    </header>
                    <div className="review-rows">
                      {g.rows.map((r, ri) => {
                        const ok = rowValid(r);
                        return (
                          <motion.div
                            key={r.key}
                            className={`review-row${ok ? "" : " bad"}${r.include ? "" : " off"}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: gi * 0.08 + ri * 0.03 }}
                          >
                            <input
                              type="checkbox"
                              checked={r.include}
                              onChange={(e) => updateRow(g.key, r.key, { include: e.target.checked })}
                              aria-label={`Import ${r.code}`}
                            />
                            <input
                              className="rv-code"
                              value={r.code}
                              onChange={(e) => updateRow(g.key, r.key, { code: e.target.value })}
                              aria-label="Course code"
                            />
                            <input
                              className="rv-title"
                              value={r.title}
                              placeholder="Title"
                              onChange={(e) => updateRow(g.key, r.key, { title: e.target.value })}
                              aria-label="Course title"
                            />
                            <input
                              className="rv-units"
                              type="number"
                              min={1}
                              max={30}
                              value={r.units}
                              placeholder="?"
                              onChange={(e) => updateRow(g.key, r.key, { units: e.target.value })}
                              aria-label="Units"
                            />
                            <GradePicker compact value={r.grade} onChange={(gr) => updateRow(g.key, r.key, { grade: gr })} />
                            <span className="rv-pts mono">
                              {ok ? formatPoints(Number(r.units) * gradePoints(r.grade!, scale)) : "—"}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.section>
                ))}
              </div>
            </div>

            {applyError && <p className="error">{applyError}</p>}
            <div className="modal-actions review-actions">
              <button className="btn ghost" onClick={() => setPhase("pick")}>
                Use a different image
              </button>
              <button className="btn primary" onClick={apply}>
                Import {included.length} course{included.length === 1 ? "" : "s"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
