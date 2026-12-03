import type { Course, GradeLetter, Semester } from "./types";

export const GRADES: { letter: GradeLetter; points: number; range: string }[] = [
  { letter: "A", points: 5, range: "70–100" },
  { letter: "B", points: 4, range: "60–69" },
  { letter: "C", points: 3, range: "50–59" },
  { letter: "D", points: 2, range: "45–49" },
  { letter: "E", points: 1, range: "40–44" },
  { letter: "F", points: 0, range: "0–39" },
];

export const MAX_POINTS = 5;
export const MIN_SEMESTER_UNITS = 12;

export function gradePoints(letter: GradeLetter): number {
  return GRADES.find((g) => g.letter === letter)?.points ?? 0;
}

export interface Tally {
  units: number;
  points: number;
  gpa: number | null;
}

export function tallyCourses(courses: Course[]): Tally {
  let units = 0;
  let points = 0;
  for (const c of courses) {
    units += c.units;
    points += c.units * gradePoints(c.grade);
  }
  return { units, points, gpa: units > 0 ? points / units : null };
}

export function semesterGpa(semester: Semester): Tally {
  return tallyCourses(semester.courses);
}

export function cumulative(semesters: Semester[]): Tally {
  return tallyCourses(semesters.flatMap((s) => s.courses));
}

export function formatGpa(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

/** Degree classification on the 5-point scale. */
export function classify(gpa: number | null): string {
  if (gpa === null) return "No courses yet";
  if (gpa >= 4.5) return "First Class";
  if (gpa >= 3.5) return "Second Class Upper";
  if (gpa >= 2.4) return "Second Class Lower";
  if (gpa >= 1.5) return "Third Class";
  if (gpa >= 1.0) return "Pass";
  return "Fail";
}
