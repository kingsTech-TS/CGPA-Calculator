import type { Semester, StudentDetails } from "./types";
import { classify, cumulative, formatGpa, formatPoints, gradePoints, semesterGpa, type GradingScale } from "./grades";

const INK: [number, number, number] = [29, 27, 22];
const ACCENT: [number, number, number] = [200, 68, 22];
const MUTED: [number, number, number] = [110, 104, 92];
const PAPER: [number, number, number] = [244, 239, 230];

export async function downloadResultPdf(
  semesters: Semester[],
  student: StudentDetails,
  title: string,
  scale: GradingScale,
) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 48;
  let y = margin;

  // Header band
  doc.setFillColor(...INK);
  doc.rect(0, 0, pageW, 6, "F");
  doc.setFont("times", "bolditalic");
  doc.setFontSize(26);
  doc.setTextColor(...INK);
  doc.text("Gradebook", margin, (y += 18));
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("ACADEMIC RESULT SUMMARY", pageW - margin, y, { align: "right" });
  doc.text(
    new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
    pageW - margin,
    y + 12,
    { align: "right" },
  );

  y += 22;
  doc.setDrawColor(...INK);
  doc.setLineWidth(1);
  doc.line(margin, y, pageW - margin, y);
  y += 22;

  // Student details
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK);
  doc.text(title || "Result summary", margin, y);
  y += 16;

  const details: [string, string][] = [
    ["Name", student.name],
    ["Matric No.", student.matric],
    ["Institution", student.institution],
    ["Department", student.department],
  ].filter(([, v]) => v.trim()) as [string, string][];

  doc.setFontSize(10);
  details.forEach(([label, value], i) => {
    const col = i % 2;
    const x = margin + col * ((pageW - margin * 2) / 2);
    if (col === 0 && i > 0) y += 14;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    doc.text(`${label}:`, x, y);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.text(value, x + 70, y);
  });
  y += details.length ? 24 : 6;

  // Semesters
  for (const sem of semesters) {
    const tally = semesterGpa(sem, scale);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [
        [
          { content: sem.name, colSpan: 3, styles: { halign: "left" } },
          { content: `GPA ${formatGpa(tally.gpa)}`, colSpan: 2, styles: { halign: "right" } },
        ],
        ["Code", "Course title", "Units", "Grade", "Points"],
      ],
      body: sem.courses.map((c) => [
        c.code,
        c.title || "—",
        String(c.units),
        c.grade,
        formatPoints(c.units * gradePoints(c.grade, scale)),
      ]),
      foot: [["", "Total", String(tally.units), "", formatPoints(tally.points)]],
      theme: "plain",
      styles: { font: "helvetica", fontSize: 9.5, textColor: INK, cellPadding: 5 },
      headStyles: { fillColor: PAPER, textColor: INK, fontStyle: "bold" },
      footStyles: { fontStyle: "bold", textColor: INK },
      columnStyles: {
        0: { cellWidth: 80, fontStyle: "bold" },
        2: { halign: "center", cellWidth: 50 },
        3: { halign: "center", cellWidth: 50 },
        4: { halign: "center", cellWidth: 55 },
      },
      didParseCell: (data) => {
        if (data.section === "head" && data.row.index === 0) {
          data.cell.styles.fillColor = INK;
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontSize = 10.5;
        }
        if (data.section === "head" && data.row.index === 1 && data.column.index >= 2) {
          data.cell.styles.halign = "center";
        }
        if (data.section === "body" && data.column.index === 3 && data.cell.raw === "F") {
          data.cell.styles.textColor = ACCENT;
          data.cell.styles.fontStyle = "bold";
        }
      },
      didDrawCell: (data) => {
        if (data.section === "body" || data.section === "foot") {
          doc.setDrawColor(220, 214, 202);
          doc.setLineWidth(0.5);
          doc.line(
            data.cell.x,
            data.cell.y + data.cell.height,
            data.cell.x + data.cell.width,
            data.cell.y + data.cell.height,
          );
        }
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 20;
  }

  // Summary block
  const total = cumulative(semesters, scale);
  const pageH = doc.internal.pageSize.getHeight();
  if (y + 90 > pageH - margin) {
    doc.addPage();
    y = margin;
  }
  doc.setDrawColor(...INK);
  doc.setLineWidth(1.5);
  doc.rect(margin, y, pageW - margin * 2, 74);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  const label = semesters.length > 1 ? "CUMULATIVE GPA" : "GPA";
  doc.text(label, margin + 16, y + 22);
  doc.text("TOTAL UNITS", margin + 190, y + 22);
  doc.text("CLASS", margin + 300, y + 22);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...ACCENT);
  doc.setFontSize(30);
  doc.text(formatGpa(total.gpa), margin + 16, y + 56);
  const gpaWidth = doc.getTextWidth(formatGpa(total.gpa));
  doc.setTextColor(...INK);
  doc.setFontSize(16);
  doc.text(String(total.units), margin + 190, y + 52);
  doc.text(classify(total.gpa, scale), margin + 300, y + 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(`/ ${scale.max.toFixed(2)}`, margin + 16 + gpaWidth + 6, y + 56);

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`Generated with Gradebook · ${scale.name} grading scale`, margin, pageH - 24);
    doc.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 24, { align: "right" });
  }

  const safe = (title || "result").replace(/[^a-z0-9-_ ]/gi, "").trim().replace(/\s+/g, "-");
  doc.save(`${safe || "result"}.pdf`);
}
