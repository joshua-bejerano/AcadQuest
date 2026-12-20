import JSZip from "jszip";
export const sizes = [
  [595.3, 841.9, "A4"],
  [792, 612, "Landscape Letter"],
  [612, 1008, "Legal"],
  [420, 330, "Custom"],
  [612, 792, "Letter"],
] as const;

export async function mixedWord() {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  const content = sizes
    .map(([w, h, label], i) => {
      const properties =
        '<w:sectPr><w:pgSz w:w="' +
        Math.round(w * 20) +
        '" w:h="' +
        Math.round(h * 20) +
        '" w:orient="' +
        (w > h ? "landscape" : "portrait") +
        '"/><w:pgMar w:top="960" w:bottom="960" w:left="960" w:right="960"/></w:sectPr>';
      return (
        '<w:p><w:r><w:rPr><w:b/><w:sz w:val="44"/></w:rPr><w:t>' +
        label +
        "</w:t></w:r></w:p><w:p><w:r><w:t>Page " +
        (i + 1) +
        " of 5</w:t></w:r></w:p>" +
        (i === sizes.length - 1
          ? properties
          : "<w:p><w:pPr>" + properties + "</w:pPr></w:p>")
      );
    })
    .join("");
  zip.file(
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      content +
      "</w:body></w:document>",
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

export function mixedPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 5 /Kids [4 0 R 6 0 R 8 0 R 10 0 R 12 0 R] >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const [w, h, label] of sizes) {
    const stream =
      "0.85 0.05 0.23 rg 45 " +
      (h - 50) +
      " 36 5 re f 0.15 g BT /F1 24 Tf 45 " +
      (h - 95) +
      " Td (" +
      label +
      ") Tj ET\n";
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " +
        w +
        " " +
        h +
        "] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        (objects.length + 2) +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
    );
  }
  let data = "%PDF-1.7\n",
    table = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    table += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return Buffer.from(
    data +
      table +
      "trailer\n<< /Root 1 0 R /Size " +
      (objects.length + 1) +
      " >>\nstartxref\n" +
      data.length +
      "\n%%EOF",
  );
}
