import { collectNodes, getSelectedOrAll } from "../utils/traverse";

export interface ComponentStats {
  name: string;
  id: string;
  instanceCount: number;
  detachedCount: number;
}

export interface ComponentReport {
  totalComponents: number;
  totalInstances: number;
  stats: ComponentStats[];
  unused: ComponentStats[];
}

export function convertToComponents(): { converted: number; names: string[] } {
  const selection = figma.currentPage.selection;
  if (selection.length === 0) {
    return { converted: 0, names: [] };
  }

  const names: string[] = [];
  const newSelection: SceneNode[] = [];

  for (const node of selection) {
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") continue;
    if (!("children" in node)) continue;

    const component = figma.createComponent();
    component.resize(node.width, node.height);
    component.x = node.x;
    component.y = node.y;
    component.name = node.name;

    if (node.parent) {
      const idx = node.parent.children.indexOf(node as SceneNode);
      node.parent.insertChild(idx, component);
    }

    const frame = node as FrameNode;
    for (const child of [...frame.children]) {
      component.appendChild(child);
    }

    node.remove();
    names.push(component.name);
    newSelection.push(component);
  }

  figma.currentPage.selection = newSelection;
  return { converted: names.length, names };
}

export function combineAsVariants(): { success: boolean; name: string } {
  const selection = figma.currentPage.selection;
  const components = selection.filter(
    (n): n is ComponentNode => n.type === "COMPONENT"
  );

  if (components.length < 2) {
    return { success: false, name: "" };
  }

  const componentSet = figma.combineAsVariants(components, figma.currentPage);
  componentSet.name = components[0].name.split("/")[0] || components[0].name;
  return { success: true, name: componentSet.name };
}

export function analyzeComponents(): ComponentReport {
  const roots = figma.currentPage.children;
  const allNodes = collectNodes(roots);

  const componentMap = new Map<string, ComponentStats>();

  for (const node of allNodes) {
    if (node.type === "COMPONENT") {
      if (!componentMap.has(node.id)) {
        componentMap.set(node.id, {
          name: node.name,
          id: node.id,
          instanceCount: 0,
          detachedCount: 0,
        });
      }
    }
  }

  let totalInstances = 0;
  for (const node of allNodes) {
    if (node.type === "INSTANCE") {
      totalInstances++;
      const inst = node as InstanceNode;
      const mainId = inst.mainComponent?.id;
      if (mainId && componentMap.has(mainId)) {
        componentMap.get(mainId)!.instanceCount++;
      }
    }
  }

  const stats = Array.from(componentMap.values()).sort(
    (a, b) => b.instanceCount - a.instanceCount
  );
  const unused = stats.filter((s) => s.instanceCount === 0);

  return {
    totalComponents: stats.length,
    totalInstances,
    stats,
    unused,
  };
}

export function findDetachedInstances(): { count: number; nodeIds: string[] } {
  const roots = getSelectedOrAll();
  const allNodes = collectNodes(roots);
  const nodeIds: string[] = [];

  for (const node of allNodes) {
    if (node.type === "INSTANCE") {
      const inst = node as InstanceNode;
      if (!inst.mainComponent) {
        nodeIds.push(node.id);
      }
    }
  }

  return { count: nodeIds.length, nodeIds };
}

export function selectNodes(nodeIds: string[]): void {
  const nodes: SceneNode[] = [];
  for (const id of nodeIds) {
    const node = figma.getNodeById(id);
    if (node && "type" in node) {
      nodes.push(node as SceneNode);
    }
  }
  figma.currentPage.selection = nodes;
  if (nodes.length > 0) {
    figma.viewport.scrollAndZoomIntoView(nodes);
  }
}
