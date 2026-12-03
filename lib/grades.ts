import type { Course, GradeLetter, ScaleId, Semester } from "./types";

export interface GradeDef {
  letter: GradeLetter;
  points: number;
  /** Score range (out of 100) the grade covers, inclusive. */
  min: number;
  max: number;
}

export interface GradingScale {
  id: ScaleId;
  /** Full name, e.g. "5.0 University (NUC)". */
  name: string;
  /** Short label for compact controls. */
  short: string;
  /** Who uses it. */
  description: string;
  max: number;
  /** Highest grade first. */
  grades: GradeDef[];
  /** Highest class first; a GPA below the last band gets `failLabel`. */
  classes: { min: number; label: string }[];
  failLabel: string;
}

export const SCALES: Record<ScaleId, GradingScale> = {
  nuc5: {
    id: "nuc5",
    name: "5.0 University (NUC)",
    short: "5.0 University",
    description: "Nigerian universities (NUC 5-point scale)",
    max: 5,
    grades: [
      { letter: "A", points: 5, min: 70, max: 100 },
      { letter: "B", points: 4, min: 60, max: 69 },
      { letter: "C", points: 3, min: 50, max: 59 },
      { letter: "D", points: 2, min: 45, max: 49 },
      { letter: "E", points: 1, min: 40, max: 44 },
      { letter: "F", points: 0, min: 0, max: 39 },
    ],
    classes: [
      { min: 4.5, label: "First Class" },
      { min: 3.5, label: "Second Class Upper" },
      { min: 2.4, label: "Second Class Lower" },
      { min: 1.5, label: "Third Class" },
      { min: 1.0, label: "Pass" },
    ],
    failLabel: "Fail",
  },
  uni4: {
    id: "uni4",
    name: "4.0 University",
    short: "4.0 University",
    description: "Universities on the 4-point scale",
    max: 4,
    grades: [
      { letter: "A", points: 4, min: 70, max: 100 },
      { letter: "B", points: 3, min: 60, max: 69 },
      { letter: "C", points: 2, min: 50, max: 59 },
      { letter: "D", points: 1, min: 45, max: 49 },
      { letter: "F", points: 0, min: 0, max: 44 },
    ],
    classes: [
      { min: 3.5, label: "First Class" },
      { min: 3.0, label: "Second Class Upper" },
      { min: 2.0, label: "Second Class Lower" },
      { min: 1.0, label: "Third Class" },
    ],
    failLabel: "Fail",
  },
  poly4: {
    id: "poly4",
    name: "4.0 Polytechnic (NBTE)",
    short: "4.0 Polytechnic",
    description: "Nigerian polytechnics (NBTE 4-point scale)",
    max: 4,
    grades: [
      { letter: "A", points: 4, min: 75, max: 100 },
      { letter: "AB", points: 3.5, min: 70, max: 74 },
      { letter: "B", points: 3.25, min: 65, max: 69 },
      { letter: "BC", points: 3, min: 60, max: 64 },
      { letter: "C", points: 2.75, min: 55, max: 59 },
      { letter: "CD", points: 2.5, min: 50, max: 54 },
      { letter: "D", points: 2.25, min: 45, max: 49 },
      { letter: "E", points: 2, min: 40, max: 44 },
      { letter: "F", points: 0, min: 0, max: 39 },
    ],
    classes: [
      { min: 3.5, label: "Distinction" },
      { min: 3.0, label: "Upper Credit" },
      { min: 2.5, label: "Lower Credit" },
      { min: 2.0, label: "Pass" },
    ],
    failLabel: "Fail",
  },
};

export const SCALE_LIST: GradingScale[] = [SCALES.nuc5, SCALES.uni4, SCALES.poly4];
export const DEFAULT_SCALE: ScaleId = "nuc5";

/** Look up a scale; unknown or missing ids (e.g. data saved before scales existed) mean the 5.0 scale. */
export function getScale(id?: string | null): GradingScale {
  return (id && SCALES[id as ScaleId]) || SCALES[DEFAULT_SCALE];
}

export const MIN_SEMESTER_UNITS = 12;

export const gradeRange = (g: GradeDef) => `${g.min}–${g.max}`;

export function isGradeIn(letter: string | null | undefined, scale: GradingScale): letter is GradeLetter {
  return !!letter && scale.grades.some((g) => g.letter === letter);
}

export function gradePoints(letter: GradeLetter, scale: GradingScale): number {
  return scale.grades.find((g) => g.letter === letter)?.points ?? 0;
}

/** Quality points: whole numbers stay whole, Polytechnic quarter points show up to 2 decimals. */
export function formatPoints(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export interface Tally {
  units: number;
  points: number;
  /** GPA cut off (not rounded) at 2 decimal places: the same figure is shown and used for the class. */
  gpa: number | null;
}

/**
 * Cut points ÷ units off at 2 decimal places, never rounding up (3.499 → 3.49), as schools do when
 * deciding classes. Points are whole or quarter numbers, so points × 100 is an integer and the
 * division is done in integers: no float drift.
 */
function truncateGpa(points: number, units: number): number {
  const hundredths = Math.round(points * 100);
  return (hundredths - (hundredths % units)) / units / 100;
}

export function tallyCourses(courses: Course[], scale: GradingScale): Tally {
  let units = 0;
  let points = 0;
  for (const c of courses) {
    units += c.units;
    points += c.units * gradePoints(c.grade, scale);
  }
  return { units, points, gpa: units > 0 ? truncateGpa(points, units) : null };
}

export function semesterGpa(semester: Semester, scale: GradingScale): Tally {
  return tallyCourses(semester.courses, scale);
}

export function cumulative(semesters: Semester[], scale: GradingScale): Tally {
  return tallyCourses(
    semesters.flatMap((s) => s.courses),
    scale,
  );
}

export function formatGpa(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

/** Degree / diploma classification. Expects the cut-off GPA from a Tally. */
export function classify(gpa: number | null, scale: GradingScale): string {
  if (gpa === null) return "No courses yet";
  return scale.classes.find((c) => gpa >= c.min)?.label ?? scale.failLabel;
}

/** Letter grade for a score out of 100 on this scale. */
export function scoreToGrade(score: number, scale: GradingScale): GradeLetter {
  const s = Math.round(score);
  return (scale.grades.find((g) => s >= g.min) ?? scale.grades[scale.grades.length - 1]).letter;
}

/**
 * Carry a grade over to another scale. A letter the new scale also has is kept (it's what the
 * result slip prints); otherwise it maps by score range, e.g. Polytechnic AB (70–74) → A on 5.0.
 */
export function convertGrade(letter: GradeLetter, from: GradingScale, to: GradingScale): GradeLetter {
  if (isGradeIn(letter, to)) return letter;
  const def = from.grades.find((g) => g.letter === letter);
  return def ? scoreToGrade(def.min, to) : to.grades[to.grades.length - 1].letter;
}
