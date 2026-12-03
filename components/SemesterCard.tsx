"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import GradePicker from "./GradePicker";
import { CheckIcon, PencilIcon, TrashIcon, XIcon } from "./Icons";
import AnimatedNumber from "./AnimatedNumber";
import { useConfirm } from "./Confirm";
import { useToast } from "./Toaster";
import { formatPoints, gradePoints, MIN_SEMESTER_UNITS, semesterGpa } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import { uid } from "@/lib/storage";
import type { Course, GradeLetter, Semester } from "@/lib/types";

interface Props {
  semester: Semester;
  index: number;
  canRemove: boolean;
  onChange: (s: Semester) => void;
  onRemove: () => void;
}

interface CourseForm {
  code: string;
  title: string;
  units: string;
  grade: GradeLetter | null;
}

const blankForm: CourseForm = { code: "", title: "", units: "", grade: null };

function validate(f: CourseForm): string | null {
  if (!f.code.trim()) return "Enter a course code.";
  const u = Number(f.units);
  if (!Number.isInteger(u) || u < 1 || u > 30) return "Units must be a whole number from 1 to 30.";
  if (!f.grade) return "Pick a grade.";
  return null;
}

export default function SemesterCard({ semester, index, canRemove, onChange, onRemove }: Props) {
  const [form, setForm] = useState<CourseForm>(blankForm);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<CourseForm>(blankForm);
  const [editError, setEditError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const lastToggled = useRef<number | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [formScope, animateForm] = useAnimate<HTMLFormElement>();
  const confirm = useConfirm();
  const toast = useToast();

  const shake = () => animateForm(formScope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.4 });

  const scale = useScale();
  const tally = semesterGpa(semester, scale);
  const lowLoad = tally.units > 0 && tally.units < MIN_SEMESTER_UNITS;

  const setCourses = (courses: Course[]) => onChange({ ...semester, courses });

  // Only count ids that still exist (courses can be removed by other actions).
  const selectedCourses = semester.courses.filter((c) => selected.has(c.id));
  const nSelected = selectedCourses.length;
  const allSelected = nSelected > 0 && nSelected === semester.courses.length;

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = nSelected > 0 && !allSelected;
  }, [nSelected, allSelected]);

  /** Toggle one row; Shift+click selects the whole range from the last row toggled. */
  function toggleRow(index: number, shift: boolean) {
    const id = semester.courses[index].id;
    // Read the anchor now: the updater below runs later, after lastToggled has moved on.
    const anchor = shift ? lastToggled.current : null;
    const from = anchor !== null ? Math.min(anchor, index) : index;
    const to = anchor !== null ? Math.max(anchor, index) : index;
    setSelected((prev) => {
      const next = new Set(prev);
      const on = !prev.has(id);
      for (let i = from; i <= to; i++) {
        const cid = semester.courses[i]?.id;
        if (!cid) continue;
        if (on) next.add(cid);
        else next.delete(cid);
      }
      return next;
    });
    lastToggled.current = index;
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(semester.courses.map((c) => c.id)));
    lastToggled.current = null;
  }

  async function deleteSelected() {
    const doomed = selectedCourses;
    const n = doomed.length;
    if (!n) return;
    const shown = doomed.slice(0, 6).map((c) => c.code);
    const ok = await confirm({
      title: `Delete ${n} course${n === 1 ? "" : "s"}?`,
      message: (
        <>
          <strong>{shown.join(", ")}</strong>
          {n > shown.length ? ` and ${n - shown.length} more` : ""} will be removed from {semester.name}.
        </>
      ),
      confirmLabel: `Delete ${n} course${n === 1 ? "" : "s"}`,
    });
    if (!ok) return;
    const ids = new Set(doomed.map((c) => c.id));
    if (editingId && ids.has(editingId)) setEditingId(null);
    setCourses(semester.courses.filter((c) => !ids.has(c.id)));
    setSelected(new Set());
    lastToggled.current = null;
    toast.info(`Deleted ${n} course${n === 1 ? "" : "s"}`, semester.name);
  }

  function addCourse(e: React.FormEvent) {
    e.preventDefault();
    const err = validate(form);
    if (err) {
      setError(err);
      shake();
      return;
    }
    const code = form.code.trim().toUpperCase();
    setCourses([
      ...semester.courses,
      {
        id: uid(),
        code,
        title: form.title.trim(),
        units: Number(form.units),
        grade: form.grade!,
      },
    ]);
    toast.success(`${code} added`, `${form.units} units · grade ${form.grade} · ${semester.name}`);
    setForm(blankForm);
    setError(null);
    codeRef.current?.focus();
  }

  function startEdit(c: Course) {
    setEditingId(c.id);
    setEdit({ code: c.code, title: c.title, units: String(c.units), grade: c.grade });
    setEditError(null);
  }

  function saveEdit() {
    const err = validate(edit);
    if (err) return setEditError(err);
    setCourses(
      semester.courses.map((c) =>
        c.id === editingId
          ? {
              ...c,
              code: edit.code.trim().toUpperCase(),
              title: edit.title.trim(),
              units: Number(edit.units),
              grade: edit.grade!,
            }
          : c,
      ),
    );
    setEditingId(null);
    toast.success(`${edit.code.trim().toUpperCase()} updated`);
  }

  async function removeCourse(c: Course) {
    const ok = await confirm({
      title: `Delete ${c.code}?`,
      message: (
        <>
          <strong>{c.code}</strong>
          {c.title ? ` (${c.title})` : ""}, {c.units} units, grade {c.grade}, will be removed from {semester.name}.
        </>
      ),
      confirmLabel: "Delete course",
    });
    if (!ok) return;
    if (editingId === c.id) setEditingId(null);
    setCourses(semester.courses.filter((x) => x.id !== c.id));
    toast.info(`${c.code} deleted`);
  }

  async function clearAll() {
    const n = semester.courses.length;
    if (!n) return;
    const ok = await confirm({
      title: "Clear all courses?",
      message: `All ${n} course${n === 1 ? "" : "s"} in ${semester.name} will be removed. The semester itself stays.`,
      confirmLabel: "Clear courses",
    });
    if (!ok) return;
    setEditingId(null);
    setSelected(new Set());
    setCourses([]);
    toast.info(`Cleared ${n} course${n === 1 ? "" : "s"} from ${semester.name}`);
  }

  async function deleteSemester() {
    const n = semester.courses.length;
    const ok = await confirm({
      title: `Delete ${semester.name || "this semester"}?`,
      message: n
        ? `The semester and its ${n} course${n === 1 ? "" : "s"} will be removed, and your CGPA will be recalculated.`
        : "This empty semester will be removed.",
      confirmLabel: "Delete semester",
    });
    if (ok) onRemove();
  }

  const editKeys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveEdit();
    } else if (e.key === "Escape") {
      setEditingId(null);
    }
  };

  return (
    <motion.section
      className="sem-card"
      layout="position"
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: -10, transition: { duration: 0.22 } }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 28,
        delay: Math.min(index * 0.07, 0.35),
        layout: { type: "spring", stiffness: 300, damping: 32, delay: 0 },
      }}
    >
      <header className="sem-head">
        <span className="sem-tab">{String(index + 1).padStart(2, "0")}</span>
        <input
          className="sem-name"
          value={semester.name}
          onChange={(e) => onChange({ ...semester, name: e.target.value })}
          aria-label="Semester name"
        />
        <div className="sem-gpa">
          <span className="label">GPA</span>
          <AnimatedNumber className="num" value={tally.gpa} />
        </div>
      </header>

      <AnimatePresence initial={false}>
        {nSelected > 0 && (
          <motion.div
            className="sel-bar"
            role="toolbar"
            aria-label="Selected courses"
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 10 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            <div className="sel-bar-inner">
              <span className="sel-count">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.b
                    key={nSelected}
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -10, opacity: 0 }}
                  >
                    {nSelected}
                  </motion.b>
                </AnimatePresence>{" "}
                selected
              </span>
              <button className="link-btn" onClick={() => setSelected(new Set())}>
                Clear
              </button>
              <button className="btn small danger" onClick={deleteSelected}>
                <TrashIcon /> Delete {nSelected}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {semester.courses.length > 0 ? (
        <div className="table-wrap">
          <table className="ledger">
            <thead>
              <tr>
                <th className="sel">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label={allSelected ? "Deselect all courses" : "Select all courses"}
                    title={allSelected ? "Deselect all" : "Select all"}
                  />
                </th>
                <th>Code</th>
                <th>Title</th>
                <th className="c">Units</th>
                <th className="c">Grade</th>
                <th className="c">Pts</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
              {semester.courses.map((c, i) =>
                editingId === c.id ? (
                  <motion.tr
                    key={c.id}
                    className="editing"
                    initial={{ opacity: 0.4 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, x: 40 }}
                  >
                    <td className="sel" />
                    <td className="e-code">
                      <input
                        autoFocus
                        value={edit.code}
                        onChange={(e) => setEdit({ ...edit, code: e.target.value })}
                        onKeyDown={editKeys}
                        aria-label="Course code"
                      />
                    </td>
                    <td className="e-title">
                      <input
                        value={edit.title}
                        placeholder="Optional"
                        onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                        onKeyDown={editKeys}
                        aria-label="Course title"
                      />
                    </td>
                    <td className="c e-units">
                      <input
                        className="units"
                        type="number"
                        min={1}
                        max={30}
                        value={edit.units}
                        onChange={(e) => setEdit({ ...edit, units: e.target.value })}
                        onKeyDown={editKeys}
                        aria-label="Units"
                      />
                    </td>
                    <td className="c e-grade" colSpan={2}>
                      <GradePicker compact value={edit.grade} onChange={(g) => setEdit({ ...edit, grade: g })} />
                    </td>
                    <td className="actions">
                      <button className="icon-btn ok" onClick={saveEdit} title="Save changes" aria-label="Save changes">
                        <CheckIcon />
                      </button>
                      <button className="icon-btn" onClick={() => setEditingId(null)} title="Cancel" aria-label="Cancel edit">
                        <XIcon />
                      </button>
                    </td>
                  </motion.tr>
                ) : (
                  <motion.tr
                    key={c.id}
                    className={selected.has(c.id) ? "selected" : undefined}
                    layout="position"
                    initial={{ opacity: 0, x: -24, backgroundColor: "rgba(224,165,38,0.35)" }}
                    animate={{ opacity: 1, x: 0, backgroundColor: "rgba(224,165,38,0)" }}
                    exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }}
                    transition={{ type: "spring", stiffness: 380, damping: 30, backgroundColor: { duration: 1.2 } }}
                  >
                    <td className="sel">
                      <input
                        type="checkbox"
                        checked={selected.has(c.id)}
                        onChange={() => {}}
                        onClick={(e) => toggleRow(i, e.shiftKey)}
                        aria-label={`Select ${c.code}`}
                      />
                    </td>
                    <td className="code">{c.code}</td>
                    <td className="title">{c.title || <span className="muted">—</span>}</td>
                    <td className="c mono units-cell">{c.units}</td>
                    <td className="c grade-cell">
                      <span className={`grade-badge grade-${c.grade}`}>{c.grade}</span>
                    </td>
                    <td className="c mono pts-cell">{formatPoints(c.units * gradePoints(c.grade, scale))}</td>
                    <td className="actions">
                      <button className="icon-btn" onClick={() => startEdit(c)} title="Edit course" aria-label={`Edit ${c.code}`}>
                        <PencilIcon />
                      </button>
                      <button className="icon-btn danger" onClick={() => removeCourse(c)} title="Delete course" aria-label={`Delete ${c.code}`}>
                        <TrashIcon />
                      </button>
                    </td>
                  </motion.tr>
                ),
              )}
              </AnimatePresence>
            </tbody>
            <tfoot>
              <tr>
                <td className="f-gap" />
                <td colSpan={2} className="f-count">
                  {semester.courses.length} course{semester.courses.length === 1 ? "" : "s"}
                </td>
                <td className="c mono f-units">{tally.units}</td>
                <td className="f-gap" />
                <td className="c mono f-pts">{formatPoints(tally.points)}</td>
                <td className="f-gap" />
              </tr>
            </tfoot>
          </table>
          <AnimatePresence>
            {editError && editingId && (
              <motion.p className="error" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {editError}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <motion.p className="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          No courses yet. Add your first one below.
          <span className="empty-tip">
            Have a screenshot of your result? Press <kbd>Ctrl</kbd> + <kbd>V</kbd> to paste it and fill this in
            automatically.
          </span>
        </motion.p>
      )}

      <AnimatePresence>
        {lowLoad && (
          <motion.p
            className="notice"
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: "auto", marginTop: 12 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
          >
            Heads up: {tally.units} units is below the usual minimum load of {MIN_SEMESTER_UNITS}.
          </motion.p>
        )}
      </AnimatePresence>

      <form className="add-form" onSubmit={addCourse} ref={formScope}>
        <div className="fields">
          <label className="field code-field">
            <span>Code</span>
            <input
              ref={codeRef}
              value={form.code}
              placeholder="MTH101"
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
          <label className="field title-field">
            <span>Title (optional)</span>
            <input
              value={form.title}
              placeholder="Elementary Mathematics"
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>
          <label className="field units-field">
            <span>Units</span>
            <input
              type="number"
              min={1}
              max={30}
              value={form.units}
              placeholder="3"
              onChange={(e) => setForm({ ...form, units: e.target.value })}
            />
          </label>
        </div>
        <div className="grade-row">
          <div className="field">
            <span>Grade</span>
            <GradePicker value={form.grade} onChange={(g) => setForm({ ...form, grade: g })} />
          </div>
          <button type="submit" className="btn primary">
            + Add course
          </button>
        </div>
        <AnimatePresence>
          {error && (
            <motion.p className="error" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </form>

      <footer className="sem-foot">
        <button className="link-btn" onClick={clearAll} disabled={!semester.courses.length}>
          Clear courses
        </button>
        {canRemove && (
          <button className="link-btn danger" onClick={deleteSemester}>
            Delete semester
          </button>
        )}
      </footer>
    </motion.section>
  );
}
