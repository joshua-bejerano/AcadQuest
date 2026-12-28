// Run with node --import tsx scripts/brand-assets.ts from the repository root.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import { cogni, logoSvg } from "../apps/mobile/src/cogni.ts";

const dir = "apps/mobile/assets/";
for (const part of ["mark", "wordmark", "logo"] as const) {
  for (const tone of ["light", "dark", "mono"] as const) {
    const svg = logoSvg(part, tone);
    const name = dir + "brand/" + part + "-" + tone;
    await writeFile(name + ".svg", svg);
    await sharp(Buffer.from(svg), { density: 400 })
      .resize(1200)
      .png()
      .toFile(name + ".png");
  }
}
async function tile(
  name: string,
  tone: Parameters<typeof logoSvg>[1],
  scale: number,
  background?: string,
  size = 1024,
) {
  const width = Math.round(scale * size);
  const height = Math.round((width * 164) / 259);
  const mark = logoSvg("mark", tone).replace(
    "<svg ",
    `<svg x="${(size - width) / 2}" y="${(size - height) / 2}" width="${width}" height="${height}" `,
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${background ? `<rect width="100%" height="100%" fill="${background}"/>` : ""}${scale ? mark : ""}</svg>`;
  const image = sharp(Buffer.from(svg));
  if (background) image.removeAlpha();
  await image.png().toFile(dir + name + ".png");
}
await tile("icon", "navy", 0.73, cogni.neutral);
await tile("icon-dark", "dark", 0.73, cogni.navy);
await tile("android-icon-background", "white", 0, cogni.navy);
await tile("android-icon-foreground", "dark", 0.57);
await tile("android-icon-monochrome", "white", 0.57);
await tile("notification-icon", "white", 0.94, undefined, 96);
await tile("splash-icon", "light", 0.92);
await tile("splash-icon-dark", "dark", 0.92);
await tile("favicon", "light", 1, undefined, 64);
const images = await Promise.all(
  ["light", "dark"].map(async (tone, index) => ({
    input: await sharp(dir + "brand/logo-" + tone + ".png")
      .resize(660)
      .flatten({ background: index ? cogni.navy : cogni.neutral })
      .png()
      .toBuffer(),
    top: index * 165,
    left: 0,
  })),
);
await sharp({
  create: { width: 660, height: 330, channels: 3, background: cogni.neutral },
})
  .composite(images)
  .png()
  .toFile(dir + "brand/preview.png");
