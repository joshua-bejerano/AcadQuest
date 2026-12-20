import JSZip from "jszip";

export const lessonAccept = ".pdf,.docx";
export const lessonMime =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function documentContentsIssue(
  name: string,
  input: ArrayBuffer | Uint8Array,
) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (/\.pdf$/i.test(name)) {
    const header = new TextDecoder().decode(bytes.subarray(0, 5));
    const tail = new TextDecoder().decode(bytes.subarray(-1024));
    return header === "%PDF-" && tail.includes("%%EOF")
      ? ""
      : "This file is not a valid PDF.";
  }
  if (!/\.docx$/i.test(name)) return "Choose a PDF or DOCX lesson document.";
  try {
    const archive = await JSZip.loadAsync(bytes);
    const entries = Object.values(archive.files);
    if (entries.length > 1000) throw Error();
    const total = entries.reduce((sum, entry) => {
      if (entry.dir) return sum;
      const size = (
        entry as JSZip.JSZipObject & {
          _data?: { uncompressedSize?: number };
        }
      )._data?.uncompressedSize;
      if (!Number.isSafeInteger(size) || size! < 0 || size! > 16 * 1024 * 1024)
        throw Error();
      return sum + size!;
    }, 0);
    if (total > 32 * 1024 * 1024) throw Error();
    const types = archive.file("[Content_Types].xml");
    const document = archive.file("word/document.xml");
    if (!types || !document) throw Error();
    const [contentTypes, body] = await Promise.all([
      types.async("string"),
      document.async("string"),
    ]);
    const root = body.match(/<([A-Za-z_][\w.-]*:)?document\b([^>]*)>/);
    const prefix = root?.[1]?.slice(0, -1);
    const namespace = prefix ? `xmlns:${prefix}` : "xmlns";
    const namespaceDeclaration = root?.[2]?.match(
      new RegExp(
        `\\b${namespace.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*=\\s*["']http://schemas\\.openxmlformats\\.org/wordprocessingml/2006/main["']`,
      ),
    );
    const bodyTag = prefix
      ? new RegExp(`<${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:body(?:\\s|>)`)
      : /<body(?:\s|>)/;
    if (
      !contentTypes.includes(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
      ) ||
      !root ||
      !namespaceDeclaration ||
      !bodyTag.test(body)
    )
      throw Error();
    return "";
  } catch {
    return "This file is not a valid Microsoft Word document.";
  }
}
