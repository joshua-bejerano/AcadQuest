import { SaxesParser } from "saxes";
import {
  normalize,
  questionIssue,
  type Kind,
  type Format,
} from "../../packages/shared/banks.ts";
import type { Preview } from "../../packages/shared/teaching.ts";
import { limit, parse, template } from "./workbook.ts";
import { check, Invalid } from "./domain.ts";
const examples = {
  txt: "Which number is even?\nA. 3\nB. 4\nANSWER: B\n\nA triangle has three sides.\nA. True\nB. False\nANSWER: A\n",
  xml: '<?xml version="1.0" encoding="UTF-8"?>\n<quiz>\n<question type="multichoice"><name><text>Even numbers</text></name><questiontext><text>Which number is even?</text></questiontext><single>true</single><answer fraction="0"><text>3</text></answer><answer fraction="100"><text>4</text></answer></question>\n<question type="truefalse"><name><text>Triangles</text></name><questiontext><text>A triangle has three sides.</text></questiontext><answer fraction="100"><text>true</text></answer><answer fraction="0"><text>false</text></answer></question>\n</quiz>',
};
export async function bankTemplate(format: Format) {
  return format === "xlsx" ? template() : Buffer.from(examples[format]);
}
type Row = Preview["rows"][number];
function aiken(text: string) {
  const rows: Row[] = [];
  let row: Row | undefined;
  function finish() {
    if (!row) return;
    if (row.question.key === -1)
      row.errors.push(
        "End the question with ANSWER: followed by a choice letter.",
      );
    if (row.question.choices.map(normalize).join("|") === "true|false")
      row.type = "TRUE_FALSE";
    rows.push(row);
    row = undefined;
    check(
      rows.length <= limit,
      "Split this file into groups of " + limit + " questions.",
    );
  }
  text.split(/\r\n?|\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) {
      finish();
      return;
    }
    if (!row) {
      row = {
        row: i + 1,
        type: "MCQ",
        errors: [],
        question: { prompt: line, key: -1, tie: false, choices: [] },
      };
      if (/^ANSWER\s*:|^[A-J][.)]\s/.test(line))
        row.errors.push("Start with a question on its own line.");
      return;
    }
    const key = /^ANSWER:\s*([A-J])\s*$/.exec(line);
    if (key) {
      row.question.key = key[1].charCodeAt(0) - 65;
      finish();
      return;
    }
    const option = /^([A-J])[.)]\s+(.+)$/.exec(line);
    if (
      !option ||
      option[1].charCodeAt(0) - 65 !== row.question.choices.length
    ) {
      if (row.errors.length < 5)
        row.errors.push(
          "Line " +
            (i + 1) +
            " needs the next choice, such as A. Text, or ANSWER: B.",
        );
    } else row.question.choices.push(option[2].trim());
  });
  finish();
  return rows;
}
function plain(s: string) {
  return s
    .replace(/<\/?(?:p|div|br)\b[^>]*>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}
function moodle(text: string) {
  check(
    !/<!DOCTYPE|<!ENTITY/i.test(text),
    "External definitions are unsupported. Export Moodle XML without a DTD.",
  );
  const rows: Row[] = [];
  const parser = new SaxesParser();
  const path: string[] = [];
  let row: Row | undefined,
    content = "",
    fraction = "",
    category = "",
    n = 0,
    single = "",
    html = false,
    attachments = false;
  parser.on("opentag", (tag) => {
    path.push(tag.name);
    check(path.length < 40, "XML nesting is too deep.");
    if (path.length === 1)
      check(tag.name === "quiz", "Use a Moodle XML document with a quiz root.");
    const p = path.join("/");
    if (p === "quiz/question") {
      n++;
      const type = String(tag.attributes.type);
      row = {
        row: n,
        type,
        question: { prompt: "", choices: [], key: -1, tie: false },
        errors: [],
      };
      single = "";
      attachments = false;
      check(n <= limit * 3, "Too many XML entries.");
    }
    if (p === "quiz/question/answer")
      fraction = String(tag.attributes.fraction ?? "");
    if (p === "quiz/question/answer" || p === "quiz/question/questiontext")
      html = tag.attributes.format === "html";
    if (tag.name === "file") attachments = true;
    if (tag.name === "text" || tag.name === "single") content = "";
  });
  const append = (s: string) => {
    if (path.at(-1) === "text" || path.at(-1) === "single") content += s;
  };
  parser.on("text", append);
  parser.on("cdata", append);
  parser.on("closetag", () => {
    const p = path.join("/");
    path.pop();
    if (!row) return;
    const q = row.question;
    if (p === "quiz/question/category/text" && row.type === "category")
      category = content.trim().split("/").at(-1) || "";
    if (p === "quiz/question/questiontext/text")
      q.prompt = html ? plain(content) : content.trim();
    if (p === "quiz/question/single") single = content.trim().toLowerCase();
    if (p === "quiz/question/answer/text") {
      if (q.choices.length >= 10) {
        check(false, "Question " + n + " exceeds the 10-choice limit.");
      }
      if (!fraction.trim() || ![0, 100].includes(+fraction))
        row.errors.push("Use 100 for the correct answer and 0 for all others.");
      if (+fraction === 100) {
        if (q.key !== -1) row.errors.push("Only one answer may be correct.");
        q.key = q.choices.length;
      }
      q.choices.push(html ? plain(content) : content.trim());
    }
    if (p === "quiz/question") {
      if (row.type !== "category") {
        if (!["truefalse", "multichoice"].includes(row.type))
          row.errors.push(
            "Unsupported Moodle type " +
              row.type +
              ". Use single-answer multichoice or truefalse.",
          );
        if (single === "false" || single === "0")
          row.errors.push("Multiple correct answers are unsupported.");
        if (attachments)
          row.errors.push("Remove embedded files before importing.");
        if (
          row.type === "truefalse" &&
          q.choices.map(normalize).join("|") === "false|true"
        ) {
          q.choices.reverse();
          q.key = 1 - q.key;
        }
        row.type = row.type === "truefalse" ? "TRUE_FALSE" : "MCQ";
        row.topic = category;
        rows.push(row);
      }
      row = undefined;
    }
  });
  try {
    parser.write(text).close();
  } catch (e) {
    if (e instanceof Invalid) throw e;
    throw new Invalid(
      "Malformed Moodle XML near line " +
        parser.line +
        ". Check closing tags and special characters.",
    );
  }
  return rows;
}
export async function parseBank(file: Express.Multer.File) {
  const ext = file.originalname.split(".").pop()?.toLowerCase();
  check(
    ["txt", "xml", "xlsx"].includes(ext || "") && file.size > 0,
    "Choose a non-empty Aiken .txt, Moodle .xml or Excel .xlsx file.",
  );
  if (ext === "xlsx") return parse(file.buffer, { questions: [] }, "bank");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer);
  } catch {
    throw new Invalid("Save this file as UTF-8.");
  }
  check(!text.includes("\0"), "Use UTF-8 plain text.");
  const rows = ext === "xml" ? moodle(text) : aiken(text);
  check(
    rows.length > 0 && rows.length <= limit,
    "Import 1–" + limit + " questions at a time.",
  );
  const seen = new Set<string>();
  for (const r of rows) {
    const key = normalize(r.question.prompt);
    if (seen.has(key)) r.errors.push("Duplicate question in this file.");
    seen.add(key);
    const issue = questionIssue(r.question, r.type as Kind);
    if (issue) r.errors.push(issue);
  }
  const mcq = rows.filter((x) => x.type === "MCQ").length;
  return {
    rows,
    mode: "bank",
    total: rows.length,
    mcq,
    tf: rows.length - mcq,
    points: rows.length,
    valid: 0,
    errors: [],
  } as Preview;
}
