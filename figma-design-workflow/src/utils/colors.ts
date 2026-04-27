export interface RGBColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export function paintToRGB(paint: Paint): RGBColor | null {
  if (paint.type !== "SOLID") return null;
  const c = paint as SolidPaint;
  return {
    r: Math.round(c.color.r * 255),
    g: Math.round(c.color.g * 255),
    b: Math.round(c.color.b * 255),
    a: c.opacity ?? 1,
  };
}

export function rgbToHex(c: RGBColor): string {
  const hex = [c.r, c.g, c.b]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
  return `#${hex}`.toUpperCase();
}

export function hexToRGB(hex: string): RGBColor {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
    a: 1,
  };
}

export function colorDistance(a: RGBColor, b: RGBColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function groupSimilarColors<T extends { hex: string; color: RGBColor; count: number }>(
  colors: T[],
  threshold: number = 30
): T[][] {
  const used = new Set<number>();
  const groups: T[][] = [];

  for (let i = 0; i < colors.length; i++) {
    if (used.has(i)) continue;
    const group = [colors[i]];
    used.add(i);
    for (let j = i + 1; j < colors.length; j++) {
      if (used.has(j)) continue;
      if (colorDistance(colors[i].color, colors[j].color) < threshold) {
        group.push(colors[j]);
        used.add(j);
      }
    }
    if (group.length > 1) {
      groups.push(group);
    }
  }
  return groups;
}

export function rgbToFigma(c: RGBColor): RGB {
  return { r: c.r / 255, g: c.g / 255, b: c.b / 255 };
}
