export type Bounds = { x: number; y: number; width: number; height: number };

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(value, high));

// All positions are window coordinates. Scale around the original card center
// so that text, images and percentage widths retain the source layout.
export function previewLayout(
  card: Bounds,
  area: Bounds,
  contentHeight: number,
) {
  const gap = 10;
  const height = Math.min(contentHeight, (area.height - gap) * 0.55);
  const width = Math.min(280, area.width);
  const scale = Math.min(
    1.035,
    area.width / card.width,
    (area.height - gap - height) / card.height,
  );
  const w = card.width * scale;
  const h = card.height * scale;
  const left = clamp(
    card.x + (card.width - w) / 2,
    area.x,
    area.x + area.width - w,
  );
  const bottom = area.y + area.height;
  const above = card.y - area.y > bottom - card.y - card.height;
  const space = height + gap;
  const top = clamp(
    card.y + (card.height - h) / 2,
    area.y + (above ? space : 0),
    bottom - h - (above ? 0 : space),
  );
  return {
    scale,
    card: {
      left: left + (w - card.width) / 2,
      top: top + (h - card.height) / 2,
    },
    menu: {
      width,
      height,
      left: clamp(left + (w - width) / 2, area.x, area.x + area.width - width),
      top: above ? top - space : top + h + gap,
    },
  };
}
