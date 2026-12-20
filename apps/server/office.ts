import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { check, Invalid } from "./domain.ts";

const run = promisify(execFile);
const binary =
  process.env.LIBREOFFICE_BIN ||
  [
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
    join(
      homedir(),
      "Library/Caches/AcadQuest/LibreOffice.app/Contents/MacOS/soffice",
    ),
  ].find((path) => existsSync(path)) ||
  "soffice";

const pending = new Map<string, Promise<Buffer>>();
export function wordPreview(id: string, bytes: Buffer) {
  const running = pending.get(id);
  if (running) return running;
  check(pending.size < 2, "The document converter is busy. Please retry.");
  const job = convert(bytes).finally(() => pending.delete(id));
  pending.set(id, job);
  return job;
}
async function convert(bytes: Buffer) {
  const dir = await mkdtemp(join(tmpdir(), "acadquest-word-"));
  try {
    await writeFile(join(dir, "lesson.docx"), bytes, { mode: 0o600 });
    // Each request gets an isolated profile so conversions cannot attach to an open Office session.
    await run(
      binary,
      [
        "-env:UserInstallation=" + pathToFileURL(join(dir, "profile")).href,
        "--headless",
        "--norestore",
        "--convert-to",
        "pdf:writer_pdf_Export",
        "--outdir",
        dir,
        join(dir, "lesson.docx"),
      ],
      {
        cwd: dir,
        timeout: 45000,
        killSignal: "SIGKILL",
        env: {
          PATH: process.env.PATH,
          HOME: dir,
          TMPDIR: dir,
          LANG: "en_US.UTF-8",
        },
      },
    );
    const output = join(dir, "lesson.pdf");
    check(
      (await stat(output)).size <= 64 * 1024 * 1024,
      "Preview exceeds the size limit.",
    );
    return await readFile(output);
  } catch (error) {
    if (error instanceof Invalid) throw error;
    throw new Invalid(
      (error as NodeJS.ErrnoException).code === "ENOENT" &&
        (error as NodeJS.ErrnoException).syscall?.startsWith("spawn")
        ? "LibreOffice is unavailable on the server. Download the original document."
        : "Could not convert this document. Download the original or try again.",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
