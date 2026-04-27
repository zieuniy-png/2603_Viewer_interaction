export function traverseNode(
  node: BaseNode,
  callback: (node: SceneNode) => void
): void {
  if ("children" in node) {
    for (const child of (node as ChildrenMixin).children) {
      callback(child as SceneNode);
      traverseNode(child, callback);
    }
  }
}

export function getSelectedOrAll(): readonly SceneNode[] {
  const sel = figma.currentPage.selection;
  if (sel.length > 0) return sel;
  return figma.currentPage.children;
}

export function collectNodes(
  roots: readonly SceneNode[],
  filter?: (node: SceneNode) => boolean
): SceneNode[] {
  const result: SceneNode[] = [];
  for (const root of roots) {
    if (!filter || filter(root)) result.push(root);
    traverseNode(root, (n) => {
      if (!filter || filter(n)) result.push(n);
    });
  }
  return result;
}
