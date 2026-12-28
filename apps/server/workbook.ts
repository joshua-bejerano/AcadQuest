import ExcelJS from "exceljs";
import yauzl from "yauzl";
import { colors } from "../../packages/shared/design.ts";
import { check, Invalid } from "./domain.ts";
import type { Preview, Draft } from "../../packages/shared/teaching.ts";
export const workbookAccent = "FF" + colors.primary.slice(1);
const headers = [
  "Question Type",
  "Question",
  "Option A",
  "Option B",
  "Option C",
  "Option D",
  "Correct Answer",
  "Points",
  "Explanation",
  "Difficulty",
  "Topic",
  "Tie Breaker",
];
export const limit = Math.min(
  100,
  Math.max(1, Number(process.env.IMPORT_ROWS) || 100),
);
export async function template(brand = "Cogni") {
  const book = new ExcelJS.Workbook();
  const help = book.addWorksheet("Instructions");
  help.getColumn(1).width = 108;
  for (const text of [
    brand + "   /   Assessment question import",
    "Enter one question per row in Questions. Leave all column headings unchanged.",
    "Blue columns are required. Teal options are conditional. Gray columns are optional.",
    "MCQ requires two to four consecutive, distinct choices. Enter A, B, C or D as the answer.",
    "TRUE_FALSE accepts TRUE or FALSE in any case. Leave options blank or enter True and False.",
    "Points must be 1. Each question is equally weighted. Tie Breaker accepts YES or NO.",
    "Question banks save Topic. Explanation and Difficulty are for your notes only.",
    "Avoid duplicate questions, formulas and blank prompts. Fully empty rows are ignored.",
    "Save as .xlsx, open your saved draft, upload, review every row and confirm the import.",
    "Import limit: " +
      limit +
      " rows. The assessment can hold 100 questions. Examples are never imported.",
  ]) {
    const row = help.addRow([text]);
    row.height = 30;
    row.font = {
      size: row.number === 1 ? 18 : 12,
      bold: row.number === 1,
      color: { argb: workbookAccent },
    };
  }
  for (const name of ["Questions", "Examples"]) {
    const sheet = book.addWorksheet(name, {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    sheet.columns = headers.map((header, i) => ({
      header,
      width: i === 1 ? 50 : 22,
      style: { alignment: { wrapText: true, vertical: "middle" } },
    }));
    sheet.getRow(1).height = 30;
    sheet.getRow(1).eachCell((cell, i) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb: i > 8 ? "FF596579" : i >= 3 && i <= 6 ? "FF107C79" : workbookAccent,
        },
      };
    });
    if (name === "Examples") {
      sheet.addRow(["MCQ", "Which number is even?", 1, 2, 3, 5, "B", 1]);
      sheet.addRow([
        "TRUE_FALSE",
        "A triangle has four sides.",
        "True",
        "False",
        "",
        "",
        "FALSE",
        1,
      ]);
    } else
      for (let i = 2; i <= limit + 1; i++) {
        sheet.getRow(i).height = 34;
        for (const [col, list] of [
          ["A", "MCQ,TRUE_FALSE"],
          ["L", "YES,NO"],
        ])
          sheet.getCell(col + i).dataValidation = {
            type: "list",
            formulae: ['"' + list + '"'],
            allowBlank: col === "L",
            showErrorMessage: true,
          };
        sheet.getCell("G" + i).numFmt = "@";
        sheet.getCell("H" + i).dataValidation = {
          type: "whole",
          operator: "equal",
          formulae: [1],
          showErrorMessage: true,
          error: "Each question is worth 1 point.",
        };
      }
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}
// Read each member under a cumulative expansion budget before handing it to ExcelJS.
async function inspect(buffer: Buffer) {
  const zip = await new Promise<yauzl.ZipFile>((ok, no) =>
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (e, z) =>
      e ? no(e) : ok(z),
    ),
  );
  try {
    check(zip.entryCount <= 128, "Too many workbook parts.");
    let budget = 16 * 1024 * 1024;
    for (let i = 0; i < zip.entryCount; i++) {
      const entry = await new Promise<yauzl.Entry>((ok, no) => {
        zip.once("error", no);
        zip.once("entry", (e) => {
          zip.off("error", no);
          ok(e);
        });
        zip.readEntry();
      });
      check(
        !entry.isEncrypted() &&
          entry.uncompressedSize <= budget &&
          !/vba|\.bin$|externalLinks|embeddings|\.\.\//i.test(entry.fileName),
        "Unsupported or oversized workbook.",
      );
      const stream = await new Promise<NodeJS.ReadableStream>((ok, no) =>
        zip.openReadStream(entry, (e, s) => (e ? no(e) : ok(s))),
      );
      const chunks: Buffer[] = [];
      for await (const bytes of stream) {
        budget -= bytes.length;
        check(budget >= 0, "Expanded workbook too large.");
        chunks.push(bytes as Buffer);
      }
      const xml = Buffer.concat(chunks).toString();
      check(
        !/<!DOCTYPE|<!ENTITY|<mergeCell\b|<hyperlink\b/i.test(xml),
        "Remove merged cells, links or unsupported XML.",
      );
    }
  } finally {
    zip.close();
  }
}
export async function parse(
  buffer: Buffer,
  draft: Pick<Draft, "questions">,
  mode: string,
): Promise<Preview> {
  const book = new ExcelJS.Workbook();
  try {
    await inspect(buffer);
    await book.xlsx.load(Uint8Array.from(buffer).buffer);
  } catch (e) {
    if (e instanceof Invalid) throw e;
    throw new Invalid("Unreadable Excel file. Use the .xlsx template.");
  }
  const sheet = book.getWorksheet("Questions");
  check(sheet, "Missing Questions worksheet.");
  check(
    sheet.rowCount <= 1001 && sheet.columnCount <= 32,
    "Worksheet is too large.",
  );
  const columns = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, index) => {
    const header = cell.text.trim();
    if (!header) return;
    check(
      headers.includes(header) && !columns.has(header),
      "Unexpected or duplicate column: " + header,
    );
    columns.set(header, index);
  });
  const missing = [
    "Question Type",
    "Question",
    "Correct Answer",
    "Points",
  ].filter((h) => !columns.has(h));
  check(
    !missing.length,
    "Restore template columns in order: " + missing.join(", "),
  );
  const prior = mode === "append" ? draft.questions || [] : [];
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  const seen = new Set(prior.map((q) => norm(q.prompt)));
  const rows: Preview["rows"] = [],
    errors: string[] = [];
  sheet.eachRow((r, row) => {
    if (row === 1) return;
    const issues: string[] = [];
    const values = headers.map((_, i) => {
      const column = columns.get(headers[i]);
      const v = column ? r.getCell(column).value : null;
      if (v && typeof v === "object") {
        issues.push("Use plain values without formulas in " + headers[i]);
        return "";
      }
      return String(v ?? "").trim();
    });

    r.eachCell((cell, index) => {
      if (cell.text.trim() && !sheet.getRow(1).getCell(index).text.trim())
        issues.push("Value under an unlabeled column.");
    });
    if (!issues.length && !values.some(Boolean)) return;
    const [type, prompt, , , , , answer, points, , , , tie] = values.map(
      (s, i) => ([0, 6, 11].includes(i) ? s.toUpperCase() : s),
    );
    if (!prompt) issues.push("Question text is required.");
    else if (seen.has(norm(prompt))) issues.push("Duplicate question.");
    seen.add(norm(prompt));
    if (values.some((s) => s.length > 5000))
      issues.push("Text exceeds 5000 characters.");
    if (Number(points) !== 1 || !/^1(\.0+)?$/.test(points))
      issues.push("Points must be 1.");
    if (!["", "YES", "NO", "TRUE", "FALSE"].includes(tie))
      issues.push("Tie Breaker must be YES or NO.");
    let choices = values.slice(2, 6),
      key = answer.charCodeAt(0) - 65;
    while (choices.length && !choices.at(-1)) choices.pop();
    if (type === "MCQ") {
      if (
        choices.length < 2 ||
        choices.includes("") ||
        new Set(choices.map(norm)).size !== choices.length
      )
        issues.push("Enter 2–4 distinct choices without gaps.");
      if (!/^[A-D]$/.test(answer) || key >= choices.length)
        issues.push("Correct Answer must reference an existing choice.");
    } else if (type === "TRUE_FALSE") {
      if (
        choices.length &&
        (choices.length !== 2 ||
          norm(choices[0]) !== "true" ||
          norm(choices[1]) !== "false")
      )
        issues.push("Use True and False in that order or leave both blank.");
      choices = ["True", "False"];
      key = ["TRUE", "FALSE"].indexOf(answer);
      if (key < 0) issues.push("Answer must be TRUE or FALSE.");
    } else issues.push("Unsupported question type.");
    rows.push({
      row,
      type,
      ...(mode === "bank" ? { topic: values[10] } : {}),
      question: { prompt, choices, key, tie: ["YES", "TRUE"].includes(tie) },
      errors: issues,
    });
  });
  if (!rows.length) errors.push("Questions worksheet is empty.");
  if (rows.length > limit || prior.length + rows.length > 100)
    errors.push("Too many questions for this draft.");
  return {
    rows,
    mode,
    errors,
    total: rows.length,
    valid: rows.filter((r) => !r.errors.length).length,
    points: prior.length + rows.length,
    mcq: rows.filter((r) => r.type === "MCQ").length,
    tf: rows.filter((r) => r.type === "TRUE_FALSE").length,
  };
}
