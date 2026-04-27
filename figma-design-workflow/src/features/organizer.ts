import { collectNodes, getSelectedOrAll } from "../utils/traverse";

export type NamingCase = "kebab" | "camel" | "snake" | "pascal";

const TYPE_PREFIXES: Record<string, string> = {
  FRAME: "frame",
  GROUP: "group",
  TEXT: "text",
  RECTANGLE: "rect",
  ELLIPSE: "ellipse",
  LINE: "line",
  VECTOR: "vector",
  COMPONENT: "comp",
  INSTANCE: "inst",
  BOOLEAN_OPERATION: "bool",
  STAR: "star",
  POLYGON: "polygon",
};

function toCase(str: string, casing: NamingCase): string {
  const words = str
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .trim()
    .toLowerCase()
    .split(/\s+/);

  switch (casing) {
    case "kebab":
      return words.join("-");
    case "snake":
      return words.join("_");
    case "camel":
      return words[0] + words.slice(1).map((w) => w[0].toUpperCase() + w.slice(1)).join("");
    case "pascal":
      return words.map((w) => w[0].toUpperCase() + w.slice(1)).join("");
  }
}

export function autoRename(
  casing: NamingCase = "kebab",
  usePrefix: boolean = true
): { renamed: number; details: { old: string; new: string }[] } {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) return { renamed: 0, details: [] };

  const details: { old: string; new: string }[] = [];
  const counters = new Map<string, number>();

  function processNode(node: SceneNode) {
    const prefix = usePrefix ? TYPE_PREFIXES[node.type] || node.type.toLowerCase() : "";
    const baseName = prefix || "layer";
    const count = (counters.get(baseName) || 0) + 1;
    counters.set(baseName, count);

    const rawName = `${baseName} ${count}`;
    const newName = toCase(rawName, casing);
    const oldName = node.name;
    node.name = newName;
    details.push({ old: oldName, new: newName });

    if ("children" in node) {
      for (const child of (node as FrameNode).children) {
        processNode(child);
      }
    }
  }

  for (const node of selection) {
    processNode(node);
  }

  return { renamed: details.length, details };
}

export function smartRename(casing: NamingCase = "kebab"): {
  renamed: number;
  details: { old: string; new: string }[];
} {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) return { renamed: 0, details: [] };

  const details: { old: string; new: string }[] = [];

  for (const node of collectNodes(selection)) {
    const oldName = node.name;
    let baseName = oldName;

    if (node.type === "TEXT") {
      const text = (node as TextNode).characters;
      if (text.length > 0 && text.length <= 30) {
        baseName = text;
      }
    }

    const isDefault =
      /^(Frame|Group|Rectangle|Ellipse|Line|Vector|Text|Star|Polygon)\s*\d*$/i.test(oldName);
    if (!isDefault) continue;

    const prefix = TYPE_PREFIXES[node.type] || "layer";
    const newBase = node.type === "TEXT" ? baseName : prefix;
    const newName = toCase(newBase, casing);

    if (newName !== oldName) {
      node.name = newName;
      details.push({ old: oldName, new: newName });
    }
  }

  return { renamed: details.length, details };
}

export interface CleanupResult {
  hiddenLayers: { count: number; nodeIds: string[] };
  emptyFrames: { count: number; nodeIds: string[] };
}

export function findCleanupTargets(): CleanupResult {
  const roots = getSelectedOrAll();
  const allNodes = collectNodes(roots);

  const hidden: string[] = [];
  const empty: string[] = [];

  for (const node of allNodes) {
    if (!node.visible) {
      hidden.push(node.id);
    }
    if ("children" in node && (node as FrameNode).children.length === 0) {
      if (node.type === "FRAME" || node.type === "GROUP") {
        empty.push(node.id);
      }
    }
  }

  return {
    hiddenLayers: { count: hidden.length, nodeIds: hidden },
    emptyFrames: { count: empty.length, nodeIds: empty },
  };
}

export function removeNodes(nodeIds: string[]): number {
  let removed = 0;
  for (const id of nodeIds) {
    const node = figma.getNodeById(id);
    if (node && "remove" in node) {
      (node as SceneNode).remove();
      removed++;
    }
  }
  return removed;
}

export type SortBy = "name" | "type" | "x" | "y";

export function sortChildren(sortBy: SortBy = "name"): number {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) return 0;

  let sorted = 0;

  for (const node of selection) {
    if (!("children" in node)) continue;
    const parent = node as FrameNode;
    const children = [...parent.children];

    children.sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "type":
          return a.type.localeCompare(b.type);
        case "x":
          return a.x - b.x;
        case "y":
          return a.y - b.y;
      }
    });

    for (let i = 0; i < children.length; i++) {
      parent.insertChild(i, children[i]);
    }
    sorted += children.length;
  }

  return sorted;
}
