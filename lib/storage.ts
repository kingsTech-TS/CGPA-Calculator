import type { Draft, SavedRecord, Semester, StudentDetails } from "./types";

const KEYS = {
  draft: "gradebook:draft",
  records: "gradebook:records",
  student: "gradebook:student",
};

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: ignore */
  }
}

export const emptySemester = (index: number): Semester => ({
  id: uid(),
  name: `Semester ${index}`,
  courses: [],
});

export const loadDraft = (): Draft | null => read<Draft | null>(KEYS.draft, null);
export const saveDraft = (draft: Draft) => write(KEYS.draft, draft);

export const loadRecords = (): SavedRecord[] => read<SavedRecord[]>(KEYS.records, []);
export const saveRecords = (records: SavedRecord[]) => write(KEYS.records, records);

export const emptyStudent: StudentDetails = {
  name: "",
  matric: "",
  institution: "",
  department: "",
};
export const loadStudent = (): StudentDetails => ({ ...emptyStudent, ...read(KEYS.student, {}) });
export const saveStudent = (s: StudentDetails) => write(KEYS.student, s);

/** Deep copy with fresh ids, so a loaded record never shares identity with the workspace. */
export function cloneSemesters(semesters: Semester[]): Semester[] {
  return semesters.map((s) => ({
    ...s,
    id: uid(),
    courses: s.courses.map((c) => ({ ...c, id: uid() })),
  }));
}
