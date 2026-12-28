import ExcelJS from "exceljs";
import { workbookAccent } from "./workbook.ts";
import {
  attendanceCounts,
  attendanceStatuses,
} from "../../packages/shared/attendance.ts";
import type { Room, AttendanceStatus } from "../../packages/shared/index.ts";

type Filters = { date?: string; student?: string };
type ReportRow = {
  date: string;
  time: string;
  student: string;
  status: AttendanceStatus;
  updated: string;
};

function rows(room: Room, filters: Filters): ReportRow[] {
  const names = new Map(room.members.map((member) => [member.id, member.name]));
  return (room.attendance || [])
    .filter((record) => !filters.date || record.date === filters.date)
    .flatMap((record) =>
      record.marks
        .filter((mark) => !filters.student || mark.student === filters.student)
        .map((mark) => ({
          date: record.date,
          time: record.slot.start + "–" + record.slot.end,
          student: names.get(mark.student) || "Former student",
          status: mark.status,
          updated: new Date(record.updatedAt).toISOString(),
        })),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        a.time.localeCompare(b.time) ||
        a.student.localeCompare(b.student),
    );
}

function summary(data: ReportRow[]) {
  const counts = attendanceCounts(data);
  return attendanceStatuses.map((s) => s + " " + counts[s]).join("    ");
}

export async function attendanceWorkbook(
  room: Room,
  filters: Filters,
  brand = "Cogni",
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = brand;
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Attendance", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  sheet.columns = [
    { header: "Date", key: "date", width: 16 },
    { header: "Class time", key: "time", width: 18 },
    { header: "Student", key: "student", width: 30 },
    { header: "Status", key: "status", width: 16 },
    { header: "Last updated", key: "updated", width: 28 },
  ];
  sheet.mergeCells("A1:E1");
  sheet.getCell("A1").value = brand + " · Attendance report";
  sheet.getCell("A1").font = {
    bold: true,
    size: 18,
    color: { argb: workbookAccent },
  };
  sheet.mergeCells("A2:E2");
  sheet.getCell("A2").value =
    room.name +
    (filters.date ? " · " + filters.date : " · All dates") +
    (filters.student
      ? " · " +
        (room.members.find((member) => member.id === filters.student)?.name ||
          "Student")
      : "");
  sheet.getRow(4).values = [
    "Date",
    "Class time",
    "Student",
    "Status",
    "Last updated",
  ];
  sheet.getRow(4).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(4).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: workbookAccent },
  };
  const data = rows(room, filters);
  sheet.mergeCells("A3:E3");
  sheet.getCell("A3").value = summary(data);
  for (const row of data) sheet.addRow(row);
  sheet.autoFilter = { from: "A4", to: "E4" };
  sheet.eachRow((row, number) => {
    if (number > 4)
      row.eachCell((cell) => {
        cell.alignment = { vertical: "middle" };
        cell.border = {
          bottom: { style: "hair", color: { argb: "FFE1E7EF" } },
        };
      });
  });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function pdfString(value: string) {
  // Keep the PDF stream ASCII while encoding Latin names in Courier's WinAnsi map.
  return value
    .normalize("NFC")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7e\xa0-\xff]/gu, "?")
    .replace(/[\\()]/g, "\\$&")
    .replace(/[\xa0-\xff]/g, (ch) => "\\" + ch.charCodeAt(0).toString(8));
}

export function attendancePdf(
  room: Room,
  filters: Filters,
  brand = "Cogni",
) {
  const data = rows(room, filters);
  const heading =
    room.name +
    (filters.date ? " · " + filters.date : " · All dates") +
    (filters.student
      ? " · " +
        (room.members.find((member) => member.id === filters.student)?.name ||
          "Student")
      : "");
  const tableHead = "DATE         CLASS TIME      STATUS    STUDENT";
  const contentPages: string[] = [];
  const chunks: string[][] = [[]];
  // Keep wrapped names with their status when a page fills up.
  for (const row of data) {
    const prefix =
      row.date.padEnd(13) + row.time.padEnd(16) + row.status.padEnd(10);
    const names = row.student.normalize("NFC").match(/.{1,54}/gsu) || [""];
    if (chunks.at(-1)!.length + names.length > 44) chunks.push([]);
    names.forEach((part, i) =>
      chunks.at(-1)!.push((i ? " ".repeat(prefix.length) : prefix) + part),
    );
  }
  const totals = summary(data);
  for (const [pageIndex, pageRows] of chunks.entries()) {
    const lines = [
      brand + " | Attendance report",
      heading.slice(0, 86),
      totals,
      tableHead,
      "-".repeat(tableHead.length),
      ...(pageRows.length
        ? pageRows
        : ["No attendance records match these filters."]),
      " ",
      "Page " + (pageIndex + 1) + " of " + chunks.length,
    ];
    const commands = ["BT"];
    lines.forEach((line, i) => {
      commands.push(
        i === 0 ? "/F1 16 Tf" : i === 1 ? "/F1 10 Tf" : "/F1 9 Tf",
        "1 0 0 1 40 " + (755 - i * 14) + " Tm",
        "(" + pdfString(line) + ") Tj",
      );
    });
    commands.push("ET");
    contentPages.push(commands.join("\n"));
  }
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [" +
      contentPages.map((_, i) => 4 + i * 2 + " 0 R").join(" ") +
      "] /Count " +
      contentPages.length +
      " >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
  ];
  contentPages.forEach((content, i) => {
    const pageId = 4 + i * 2;
    const streamId = pageId + 1;
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        streamId +
        " 0 R >>",
      "<< /Length " +
        Buffer.byteLength(content, "ascii") +
        " >>\nstream\n" +
        content +
        "\nendstream",
    );
  });
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(output, "ascii"));
    output += i + 1 + " 0 obj\n" + object + "\nendobj\n";
  });
  const xref = Buffer.byteLength(output, "ascii");
  output += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  for (const offset of offsets.slice(1))
    output += String(offset).padStart(10, "0") + " 00000 n \n";
  output +=
    "trailer\n<< /Size " +
    (objects.length + 1) +
    " /Root 1 0 R >>\nstartxref\n" +
    xref +
    "\n%%EOF";
  return Buffer.from(output, "ascii");
}
