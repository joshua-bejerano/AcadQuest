import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import reader from "zxing-wasm/reader/zxing_reader.wasm?url";

prepareZXingModule({ overrides: { locateFile: () => reader } });
export async function readInvitation(image: ImageData | File) {
  // The instructor portal downloads SVG invitations. Decode as a static
  // image without inserting untrusted markup in the document.
  if (image instanceof File && image.type === "image/svg+xml") {
    // Earlier downloads used HTML serialization without the XML namespace.
    const markup = (await image.text()).replace(
      /<svg\b(?![^>]*\bxmlns\s*=)/,
      '<svg xmlns="http://www.w3.org/2000/svg"',
    );
    const svg = new Image();
    svg.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
    await svg.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0, 0, 512, 512);
    context.drawImage(svg, 16, 16, 480, 480);
    image = context.getImageData(0, 0, 512, 512);
  }
  const [result] = await readBarcodes(image, {
    formats: ["QRCode"],
    maxNumberOfSymbols: 1,
  });
  return result?.text;
}
