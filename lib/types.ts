export type GradeLetter = "A" | "B" | "C" | "D" | "E" | "F";

export interface Course {
  id: string;
  code: string;
  title: string;
  units: number;
  grade: GradeLetter;
}

export interface Semester {
  id: string;
  name: string;
  courses: Course[];
}

export type RecordKind = "gpa" | "cgpa";

export interface SavedRecord {
  id: string;
  name: string;
  kind: RecordKind;
  semesters: Semester[];
  createdAt: number;
  updatedAt: number;
}

export interface StudentDetails {
  name: string;
  matric: string;
  institution: string;
  department: string;
}

/** A course read from a result image; units/grade are null when they couldn't be read. */
export interface ExtractedCourse {
  code: string;
  title: string;
  units: number | null;
  grade: GradeLetter | null;
}

export interface ExtractedSemester {
  name: string;
  courses: ExtractedCourse[];
}

export interface ExtractionResult {
  semesters: ExtractedSemester[];
  student: Partial<StudentDetails>;
  warnings: string[];
}

export interface Draft {
  semesters: Semester[];
  activeRecordId: string | null;
}
