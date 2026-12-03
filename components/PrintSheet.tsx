import { classify, cumulative, formatGpa, formatPoints, gradePoints, semesterGpa } from "@/lib/grades";
import { useScale } from "./ScaleContext";
import type { Semester, StudentDetails } from "@/lib/types";

interface Props {
  semesters: Semester[];
  student: StudentDetails;
  title: string;
}

export default function PrintSheet({ semesters, student, title }: Props) {
  const scale = useScale();
  const total = cumulative(semesters, scale);
  const details: [string, string][] = [
    ["Name", student.name],
    ["Matric No.", student.matric],
    ["Institution", student.institution],
    ["Department", student.department],
  ];
  const filled = details.filter(([, v]) => v.trim());

  return (
    <article className="sheet">
      <header className="sheet-head">
        <span className="sheet-brand">Gradebook</span>
        <div className="sheet-meta">
          <span>Academic result summary</span>
          <span>
            {new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
          </span>
        </div>
      </header>

      <h1 className="sheet-title">{title || "Result summary"}</h1>
      {filled.length > 0 && (
        <dl className="sheet-details">
          {filled.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {semesters.map((s) => {
        const t = semesterGpa(s, scale);
        return (
          <table className="sheet-table" key={s.id}>
            <thead>
              <tr className="sheet-sem">
                <th colSpan={3}>{s.name}</th>
                <th colSpan={2} className="r">
                  GPA {formatGpa(t.gpa)}
                </th>
              </tr>
              <tr>
                <th>Code</th>
                <th>Course title</th>
                <th className="c">Units</th>
                <th className="c">Grade</th>
                <th className="c">Points</th>
              </tr>
            </thead>
            <tbody>
              {s.courses.map((c) => (
                <tr key={c.id}>
                  <td className="b">{c.code}</td>
                  <td>{c.title || "—"}</td>
                  <td className="c">{c.units}</td>
                  <td className={`c${c.grade === "F" ? " fail" : ""}`}>{c.grade}</td>
                  <td className="c">{formatPoints(c.units * gradePoints(c.grade, scale))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td />
                <td>Total</td>
                <td className="c">{t.units}</td>
                <td />
                <td className="c">{formatPoints(t.points)}</td>
              </tr>
            </tfoot>
          </table>
        );
      })}

      <section className="sheet-summary">
        <div>
          <span className="k">{semesters.length > 1 ? "Cumulative GPA" : "GPA"}</span>
          <span className="v big">
            {formatGpa(total.gpa)}
            <small> / {scale.max.toFixed(2)}</small>
          </span>
        </div>
        <div>
          <span className="k">Total units</span>
          <span className="v">{total.units}</span>
        </div>
        <div>
          <span className="k">Class</span>
          <span className="v">{classify(total.gpa, scale)}</span>
        </div>
      </section>

      <footer className="sheet-foot">Generated with Gradebook · {scale.name} grading scale</footer>
    </article>
  );
}
