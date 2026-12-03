"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Modal from "./Modal";
import { useToast } from "./Toaster";
import PrintSheet from "./PrintSheet";
import { formatGpa, semesterGpa } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import { downloadResultPdf } from "@/lib/pdf";
import { loadStudent, saveStudent } from "@/lib/storage";
import type { Semester, StudentDetails } from "@/lib/types";

interface Props {
  semesters: Semester[];
  defaultTitle: string;
  onClose: () => void;
}

export default function ExportDialog({ semesters, defaultTitle, onClose }: Props) {
  const graded = semesters.filter((s) => s.courses.length > 0);
  const [student, setStudent] = useState<StudentDetails>(loadStudent);
  const [title, setTitle] = useState(defaultTitle);
  const [included, setIncluded] = useState<Set<string>>(() => new Set(graded.map((s) => s.id)));
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const scale = useScale();
  const toast = useToast();

  useEffect(() => setMounted(true), []);
  useEffect(() => saveStudent(student), [student]);

  const selected = graded.filter((s) => included.has(s.id));

  const toggle = (id: string) =>
    setIncluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function download() {
    setBusy(true);
    try {
      await downloadResultPdf(selected, student, title, scale);
      toast.success("PDF downloaded", `${selected.length} semester${selected.length === 1 ? "" : "s"} · check your downloads folder.`);
    } catch (err) {
      console.error(err);
      toast.error("Couldn’t create the PDF", "Please try again, or use Print → Save as PDF.");
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof StudentDetails, label: string, placeholder: string) => (
    <label className="field">
      <span>{label}</span>
      <input
        value={student[key]}
        placeholder={placeholder}
        onChange={(e) => setStudent({ ...student, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <>
      <Modal title="Print or download" onClose={onClose} wide>
        <div className="export-grid">
          <div className="stack">
            <label className="field">
              <span>Document title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <div className="two-col">
              {field("name", "Student name", "Optional")}
              {field("matric", "Matric no.", "Optional")}
              {field("institution", "Institution", "Optional")}
              {field("department", "Department", "Optional")}
            </div>

            <div className="field">
              <span>Include semesters</span>
              <div className="check-list">
                {graded.map((s) => (
                  <label key={s.id} className="check">
                    <input type="checkbox" checked={included.has(s.id)} onChange={() => toggle(s.id)} />
                    <span>{s.name}</span>
                    <span className="mono muted">{formatGpa(semesterGpa(s, scale).gpa)}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn ghost" onClick={() => window.print()} disabled={!selected.length}>
                🖨 Print
              </button>
              <button className="btn primary" onClick={download} disabled={!selected.length || busy}>
                {busy ? "Preparing…" : "⬇ Download PDF"}
              </button>
            </div>
            {!selected.length && <p className="error">Select at least one semester.</p>}
          </div>

          <div className="preview-frame" aria-label="Preview">
            <div className="preview-scale">
              <PrintSheet semesters={selected} student={student} title={title} />
            </div>
          </div>
        </div>
      </Modal>

      {mounted &&
        createPortal(
          <div className="print-root">
            <PrintSheet semesters={selected} student={student} title={title} />
          </div>,
          document.body,
        )}
    </>
  );
}
