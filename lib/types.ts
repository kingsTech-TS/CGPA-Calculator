/** Every letter any supported scale uses; AB, BC and CD exist only on the Polytechnic scale. */
export type GradeLetter = "A" | "AB" | "B" | "BC" | "C" | "CD" | "D" | "E" | "F";

/** nuc5: 5.0 university (NUC) · uni4: 4.0 university · poly4: 4.0 polytechnic (NBTE). */
export type ScaleId = "nuc5" | "uni4" | "poly4";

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
  /** Missing on records saved before scales existed: those are 5.0. */
  scale?: ScaleId;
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
  scale?: ScaleId;
  activeRecordId: string | null;
}
