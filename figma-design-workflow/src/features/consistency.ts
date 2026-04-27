import { collectNodes, getSelectedOrAll } from "../utils/traverse";
import { paintToRGB, rgbToHex, rgbToFigma, hexToRGB, groupSimilarColors, type RGBColor } from "../utils/colors";

export interface ColorEntry {
  hex: string;
  color: RGBColor;
  count: number;
  nodeIds: string[];
}

export interface FontEntry {
  family: string;
  style: string;
  size: number;
  count: number;
  nodeIds: string[];
}

export interface SpacingEntry {
  value: number;
  type: string;
  count: number;
  nodeIds: string[];
}

export interface ConsistencyReport {
  colors: ColorEntry[];
  similarGroups: ColorEntry[][];
  fonts: FontEntry[];
  spacings: SpacingEntry[];
}

export function scanColors(roots: readonly SceneNode[]): ColorEntry[] {
  const map = new Map<string, ColorEntry>();
  const nodes = collectNodes(roots);

  for (const node of nodes) {
    const paints: Paint[] = [];
    if ("fills" in node && Array.isArray(node.fills)) {
      paints.push(...(node.fills as Paint[]));
    }
    if ("strokes" in node && Array.isArray(node.strokes)) {
      paints.push(...(node.strokes as Paint[]));
    }
    for (const paint of paints) {
      const rgb = paintToRGB(paint);
      if (!rgb) continue;
      const hex = rgbToHex(rgb);
      const entry = map.get(hex);
      if (entry) {
        entry.count++;
        entry.nodeIds.push(node.id);
      } else {
        map.set(hex, { hex, color: rgb, count: 1, nodeIds: [node.id] });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function scanFonts(roots: readonly SceneNode[]): FontEntry[] {
  const map = new Map<string, FontEntry>();
  const nodes = collectNodes(roots, (n) => n.type === "TEXT");

  for (const node of nodes) {
    const textNode = node as TextNode;
    if (textNode.fontName === figma.mixed) continue;
    const font = textNode.fontName as FontName;
    const size = textNode.fontSize;
    if (size === figma.mixed) continue;

    const key = `${font.family}|${font.style}|${size}`;
    const entry = map.get(key);
    if (entry) {
      entry.count++;
      entry.nodeIds.push(node.id);
    } else {
      map.set(key, {
        family: font.family,
        style: font.style,
        size: size as number,
        count: 1,
        nodeIds: [node.id],
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function scanSpacings(roots: readonly SceneNode[]): SpacingEntry[] {
  const map = new Map<string, SpacingEntry>();
  const nodes = collectNodes(roots, (n) => "layoutMode" in n);

  for (const node of nodes) {
    const frame = node as FrameNode;
    if (frame.layoutMode === "NONE") continue;

    const spacings: { value: number; type: string }[] = [
      { value: frame.itemSpacing, type: "gap" },
      { value: frame.paddingTop, type: "padding-top" },
      { value: frame.paddingRight, type: "padding-right" },
      { value: frame.paddingBottom, type: "padding-bottom" },
      { value: frame.paddingLeft, type: "padding-left" },
    ];

    for (const s of spacings) {
      if (s.value === 0) continue;
      const key = `${s.value}|${s.type}`;
      const entry = map.get(key);
      if (entry) {
        entry.count++;
        entry.nodeIds.push(node.id);
      } else {
        map.set(key, { value: s.value, type: s.type, count: 1, nodeIds: [node.id] });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

export function runConsistencyScan(): ConsistencyReport {
  const roots = getSelectedOrAll();
  const colors = scanColors(roots);
  const similarGroups = groupSimilarColors(colors);
  const fonts = scanFonts(roots);
  const spacings = scanSpacings(roots);
  return { colors, similarGroups, fonts, spacings };
}

export function replaceColor(oldHex: string, newHex: string): number {
  const roots = getSelectedOrAll();
  const nodes = collectNodes(roots);
  const newRGB = hexToRGB(newHex);
  const newFigmaColor = rgbToFigma(newRGB);
  let count = 0;

  for (const node of nodes) {
    if ("fills" in node && Array.isArray(node.fills)) {
      const fills = [...(node.fills as SolidPaint[])];
      let changed = false;
      for (let i = 0; i < fills.length; i++) {
        if (fills[i].type !== "SOLID") continue;
        const rgb = paintToRGB(fills[i]);
        if (!rgb) continue;
        if (rgbToHex(rgb) === oldHex) {
          fills[i] = { ...fills[i], color: newFigmaColor };
          changed = true;
          count++;
        }
      }
      if (changed) (node as GeometryMixin).fills = fills;
    }

    if ("strokes" in node && Array.isArray(node.strokes)) {
      const strokes = [...(node.strokes as SolidPaint[])];
      let changed = false;
      for (let i = 0; i < strokes.length; i++) {
        if (strokes[i].type !== "SOLID") continue;
        const rgb = paintToRGB(strokes[i]);
        if (!rgb) continue;
        if (rgbToHex(rgb) === oldHex) {
          strokes[i] = { ...strokes[i], color: newFigmaColor };
          changed = true;
          count++;
        }
      }
      if (changed) (node as GeometryMixin).strokes = strokes;
    }
  }

  return count;
}
