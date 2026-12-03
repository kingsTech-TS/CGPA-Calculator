"use client";

import { useState } from "react";
import Modal from "./Modal";
import { cumulative, formatGpa, semesterGpa } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import type { RecordKind, SavedRecord, Semester } from "@/lib/types";

export interface SaveRequest {
  name: string;
  kind: RecordKind;
  semesterId: string | null;
  mode: "update" | "new";
}

interface Props {
  semesters: Semester[];
  activeRecord: SavedRecord | null;
  onSave: (req: SaveRequest) => void;
  onClose: () => void;
}

export default function SaveDialog({ semesters, activeRecord, onSave, onClose }: Props) {
  const graded = semesters.filter((s) => s.courses.length > 0);
  const [mode, setMode] = useState<"update" | "new">(activeRecord ? "update" : "new");
  const [kind, setKind] = useState<RecordKind>(
    activeRecord?.kind ?? (graded.length > 1 ? "cgpa" : "gpa"),
  );
  const [semesterId, setSemesterId] = useState<string>(graded[0]?.id ?? "");
  const [name, setName] = useState(activeRecord?.name ?? "");
  const [error, setError] = useState<string | null>(null);
  const scale = useScale();

  const chosen = semesters.find((s) => s.id === semesterId);
  const preview =
    mode === "update" || kind === "cgpa"
      ? cumulative(semesters, scale).gpa
      : chosen
        ? semesterGpa(chosen, scale).gpa
        : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!graded.length) return setError("Add at least one course before saving.");
    if (mode === "new" && !name.trim()) return setError("Give this record a name.");
    if (mode === "new" && kind === "gpa" && !chosen) return setError("Choose a semester.");
    onSave({ name: name.trim(), kind, semesterId: kind === "gpa" ? semesterId : null, mode });
  }

  return (
    <Modal title="Save progress" onClose={onClose}>
      <form onSubmit={submit} className="stack">
        {activeRecord && (
          <div className="segmented">
            <button type="button" className={mode === "update" ? "on" : ""} onClick={() => setMode("update")}>
              Update “{activeRecord.name}”
            </button>
            <button type="button" className={mode === "new" ? "on" : ""} onClick={() => setMode("new")}>
              Save as new
            </button>
          </div>
        )}

        {mode === "update" && activeRecord ? (
          <p className="hint">
            Overwrites the saved copy with everything currently on screen ({semesters.length} semester
            {semesters.length === 1 ? "" : "s"}).
          </p>
        ) : (
          <>
            <label className="field">
              <span>Record name</span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. 200 Level — First Semester"
              />
            </label>

            <div className="field">
              <span>What are you saving?</span>
              <div className="choice-cards">
                <button
                  type="button"
                  className={`choice${kind === "cgpa" ? " on" : ""}`}
                  onClick={() => setKind("cgpa")}
                >
                  <strong>CGPA</strong>
                  <small>All semesters, so you can keep adding to it later.</small>
                </button>
                <button
                  type="button"
                  className={`choice${kind === "gpa" ? " on" : ""}`}
                  onClick={() => setKind("gpa")}
                >
                  <strong>GPA</strong>
                  <small>Just one semester’s result.</small>
                </button>
              </div>
            </div>

            {kind === "gpa" && (
              <label className="field">
                <span>Semester</span>
                <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
                  {graded.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — GPA {formatGpa(semesterGpa(s, scale).gpa)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}

        <div className="save-preview">
          <span className="label">{mode === "new" && kind === "gpa" ? "GPA" : "CGPA"} being saved</span>
          <span className="num">{formatGpa(preview)}</span>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
