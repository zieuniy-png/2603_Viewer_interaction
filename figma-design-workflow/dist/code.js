"use strict";
(() => {
  // src/utils/traverse.ts
  function traverseNode(node, callback) {
    if ("children" in node) {
      for (const child of node.children) {
        callback(child);
        traverseNode(child, callback);
      }
    }
  }
  function getSelectedOrAll() {
    const sel = figma.currentPage.selection;
    if (sel.length > 0)
      return sel;
    return figma.currentPage.children;
  }
  function collectNodes(roots, filter) {
    const result = [];
    for (const root of roots) {
      if (!filter || filter(root))
        result.push(root);
      traverseNode(root, (n) => {
        if (!filter || filter(n))
          result.push(n);
      });
    }
    return result;
  }

  // src/utils/colors.ts
  function paintToRGB(paint) {
    if (paint.type !== "SOLID")
      return null;
    const c = paint;
    return {
      r: Math.round(c.color.r * 255),
      g: Math.round(c.color.g * 255),
      b: Math.round(c.color.b * 255),
      a: c.opacity ?? 1
    };
  }
  function rgbToHex(c) {
    const hex = [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("");
    return `#${hex}`.toUpperCase();
  }
  function hexToRGB(hex) {
    const h = hex.replace("#", "");
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1
    };
  }
  function colorDistance(a, b) {
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }
  function groupSimilarColors(colors, threshold = 30) {
    const used = /* @__PURE__ */ new Set();
    const groups = [];
    for (let i = 0; i < colors.length; i++) {
      if (used.has(i))
        continue;
      const group = [colors[i]];
      used.add(i);
      for (let j = i + 1; j < colors.length; j++) {
        if (used.has(j))
          continue;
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
  function rgbToFigma(c) {
    return { r: c.r / 255, g: c.g / 255, b: c.b / 255 };
  }

  // src/features/consistency.ts
  function scanColors(roots) {
    const map = /* @__PURE__ */ new Map();
    const nodes = collectNodes(roots);
    for (const node of nodes) {
      const paints = [];
      if ("fills" in node && Array.isArray(node.fills)) {
        paints.push(...node.fills);
      }
      if ("strokes" in node && Array.isArray(node.strokes)) {
        paints.push(...node.strokes);
      }
      for (const paint of paints) {
        const rgb = paintToRGB(paint);
        if (!rgb)
          continue;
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
  function scanFonts(roots) {
    const map = /* @__PURE__ */ new Map();
    const nodes = collectNodes(roots, (n) => n.type === "TEXT");
    for (const node of nodes) {
      const textNode = node;
      if (textNode.fontName === figma.mixed)
        continue;
      const font = textNode.fontName;
      const size = textNode.fontSize;
      if (size === figma.mixed)
        continue;
      const key = `${font.family}|${font.style}|${size}`;
      const entry = map.get(key);
      if (entry) {
        entry.count++;
        entry.nodeIds.push(node.id);
      } else {
        map.set(key, {
          family: font.family,
          style: font.style,
          size,
          count: 1,
          nodeIds: [node.id]
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }
  function scanSpacings(roots) {
    const map = /* @__PURE__ */ new Map();
    const nodes = collectNodes(roots, (n) => "layoutMode" in n);
    for (const node of nodes) {
      const frame = node;
      if (frame.layoutMode === "NONE")
        continue;
      const spacings = [
        { value: frame.itemSpacing, type: "gap" },
        { value: frame.paddingTop, type: "padding-top" },
        { value: frame.paddingRight, type: "padding-right" },
        { value: frame.paddingBottom, type: "padding-bottom" },
        { value: frame.paddingLeft, type: "padding-left" }
      ];
      for (const s of spacings) {
        if (s.value === 0)
          continue;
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
  function runConsistencyScan() {
    const roots = getSelectedOrAll();
    const colors = scanColors(roots);
    const similarGroups = groupSimilarColors(colors);
    const fonts = scanFonts(roots);
    const spacings = scanSpacings(roots);
    return { colors, similarGroups, fonts, spacings };
  }
  function replaceColor(oldHex, newHex) {
    const roots = getSelectedOrAll();
    const nodes = collectNodes(roots);
    const newRGB = hexToRGB(newHex);
    const newFigmaColor = rgbToFigma(newRGB);
    let count = 0;
    for (const node of nodes) {
      if ("fills" in node && Array.isArray(node.fills)) {
        const fills = [...node.fills];
        let changed = false;
        for (let i = 0; i < fills.length; i++) {
          if (fills[i].type !== "SOLID")
            continue;
          const rgb = paintToRGB(fills[i]);
          if (!rgb)
            continue;
          if (rgbToHex(rgb) === oldHex) {
            fills[i] = { ...fills[i], color: newFigmaColor };
            changed = true;
            count++;
          }
        }
        if (changed)
          node.fills = fills;
      }
      if ("strokes" in node && Array.isArray(node.strokes)) {
        const strokes = [...node.strokes];
        let changed = false;
        for (let i = 0; i < strokes.length; i++) {
          if (strokes[i].type !== "SOLID")
            continue;
          const rgb = paintToRGB(strokes[i]);
          if (!rgb)
            continue;
          if (rgbToHex(rgb) === oldHex) {
            strokes[i] = { ...strokes[i], color: newFigmaColor };
            changed = true;
            count++;
          }
        }
        if (changed)
          node.strokes = strokes;
      }
    }
    return count;
  }

  // src/features/components.ts
  function convertToComponents() {
    const selection = figma.currentPage.selection;
    if (selection.length === 0) {
      return { converted: 0, names: [] };
    }
    const names = [];
    const newSelection = [];
    for (const node of selection) {
      if (node.type === "COMPONENT" || node.type === "COMPONENT_SET")
        continue;
      if (!("children" in node))
        continue;
      const component = figma.createComponent();
      component.resize(node.width, node.height);
      component.x = node.x;
      component.y = node.y;
      component.name = node.name;
      if (node.parent) {
        const idx = node.parent.children.indexOf(node);
        node.parent.insertChild(idx, component);
      }
      const frame = node;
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
  function combineAsVariants() {
    const selection = figma.currentPage.selection;
    const components = selection.filter(
      (n) => n.type === "COMPONENT"
    );
    if (components.length < 2) {
      return { success: false, name: "" };
    }
    const componentSet = figma.combineAsVariants(components, figma.currentPage);
    componentSet.name = components[0].name.split("/")[0] || components[0].name;
    return { success: true, name: componentSet.name };
  }
  function analyzeComponents() {
    const roots = figma.currentPage.children;
    const allNodes = collectNodes(roots);
    const componentMap = /* @__PURE__ */ new Map();
    for (const node of allNodes) {
      if (node.type === "COMPONENT") {
        if (!componentMap.has(node.id)) {
          componentMap.set(node.id, {
            name: node.name,
            id: node.id,
            instanceCount: 0,
            detachedCount: 0
          });
        }
      }
    }
    let totalInstances = 0;
    for (const node of allNodes) {
      if (node.type === "INSTANCE") {
        totalInstances++;
        const inst = node;
        const mainId = inst.mainComponent?.id;
        if (mainId && componentMap.has(mainId)) {
          componentMap.get(mainId).instanceCount++;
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
      unused
    };
  }
  function findDetachedInstances() {
    const roots = getSelectedOrAll();
    const allNodes = collectNodes(roots);
    const nodeIds = [];
    for (const node of allNodes) {
      if (node.type === "INSTANCE") {
        const inst = node;
        if (!inst.mainComponent) {
          nodeIds.push(node.id);
        }
      }
    }
    return { count: nodeIds.length, nodeIds };
  }
  function selectNodes(nodeIds) {
    const nodes = [];
    for (const id of nodeIds) {
      const node = figma.getNodeById(id);
      if (node && "type" in node) {
        nodes.push(node);
      }
    }
    figma.currentPage.selection = nodes;
    if (nodes.length > 0) {
      figma.viewport.scrollAndZoomIntoView(nodes);
    }
  }

  // src/features/organizer.ts
  var TYPE_PREFIXES = {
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
    POLYGON: "polygon"
  };
  function toCase(str, casing) {
    const words = str.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_]+/g, " ").trim().toLowerCase().split(/\s+/);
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
  function autoRename(casing = "kebab", usePrefix = true) {
    const selection = figma.currentPage.selection;
    if (selection.length === 0)
      return { renamed: 0, details: [] };
    const details = [];
    const counters = /* @__PURE__ */ new Map();
    function processNode(node) {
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
        for (const child of node.children) {
          processNode(child);
        }
      }
    }
    for (const node of selection) {
      processNode(node);
    }
    return { renamed: details.length, details };
  }
  function smartRename(casing = "kebab") {
    const selection = figma.currentPage.selection;
    if (selection.length === 0)
      return { renamed: 0, details: [] };
    const details = [];
    for (const node of collectNodes(selection)) {
      const oldName = node.name;
      let baseName = oldName;
      if (node.type === "TEXT") {
        const text = node.characters;
        if (text.length > 0 && text.length <= 30) {
          baseName = text;
        }
      }
      const isDefault = /^(Frame|Group|Rectangle|Ellipse|Line|Vector|Text|Star|Polygon)\s*\d*$/i.test(oldName);
      if (!isDefault)
        continue;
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
  function findCleanupTargets() {
    const roots = getSelectedOrAll();
    const allNodes = collectNodes(roots);
    const hidden = [];
    const empty = [];
    for (const node of allNodes) {
      if (!node.visible) {
        hidden.push(node.id);
      }
      if ("children" in node && node.children.length === 0) {
        if (node.type === "FRAME" || node.type === "GROUP") {
          empty.push(node.id);
        }
      }
    }
    return {
      hiddenLayers: { count: hidden.length, nodeIds: hidden },
      emptyFrames: { count: empty.length, nodeIds: empty }
    };
  }
  function removeNodes(nodeIds) {
    let removed = 0;
    for (const id of nodeIds) {
      const node = figma.getNodeById(id);
      if (node && "remove" in node) {
        node.remove();
        removed++;
      }
    }
    return removed;
  }
  function sortChildren(sortBy = "name") {
    const selection = figma.currentPage.selection;
    if (selection.length === 0)
      return 0;
    let sorted = 0;
    for (const node of selection) {
      if (!("children" in node))
        continue;
      const parent = node;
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

  // src/code.ts
  figma.showUI(__html__, { width: 380, height: 520, themeColors: true });
  figma.ui.onmessage = (msg) => {
    switch (msg.type) {
      case "scan-consistency": {
        const report = runConsistencyScan();
        figma.ui.postMessage({ type: "consistency-report", payload: report });
        break;
      }
      case "replace-color": {
        const { oldHex, newHex } = msg.payload;
        const count = replaceColor(oldHex, newHex);
        figma.ui.postMessage({
          type: "replace-color-done",
          payload: { count, oldHex, newHex }
        });
        figma.notify(`${count}\uAC1C \uC0C9\uC0C1\uC744 ${oldHex} \u2192 ${newHex}\uB85C \uAD50\uCCB4\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
      case "convert-to-components": {
        const result = convertToComponents();
        figma.ui.postMessage({ type: "convert-done", payload: result });
        figma.notify(`${result.converted}\uAC1C \uD504\uB808\uC784\uC744 \uCEF4\uD3EC\uB10C\uD2B8\uB85C \uBCC0\uD658\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
      case "combine-variants": {
        const result = combineAsVariants();
        figma.ui.postMessage({ type: "combine-done", payload: result });
        if (result.success) {
          figma.notify(`"${result.name}" \uBCC0\uD615 \uC138\uD2B8\uB97C \uC0DD\uC131\uD588\uC2B5\uB2C8\uB2E4`);
        } else {
          figma.notify("2\uAC1C \uC774\uC0C1\uC758 \uCEF4\uD3EC\uB10C\uD2B8\uB97C \uC120\uD0DD\uD574\uC8FC\uC138\uC694", { error: true });
        }
        break;
      }
      case "analyze-components": {
        const report = analyzeComponents();
        figma.ui.postMessage({ type: "component-report", payload: report });
        break;
      }
      case "find-detached": {
        const result = findDetachedInstances();
        figma.ui.postMessage({ type: "detached-result", payload: result });
        break;
      }
      case "select-nodes": {
        selectNodes(msg.payload.nodeIds);
        break;
      }
      case "auto-rename": {
        const { casing, usePrefix } = msg.payload;
        const result = autoRename(casing, usePrefix);
        figma.ui.postMessage({ type: "rename-done", payload: result });
        figma.notify(`${result.renamed}\uAC1C \uB808\uC774\uC5B4 \uC774\uB984\uC744 \uBCC0\uACBD\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
      case "smart-rename": {
        const { casing } = msg.payload;
        const result = smartRename(casing);
        figma.ui.postMessage({ type: "rename-done", payload: result });
        figma.notify(`${result.renamed}\uAC1C \uAE30\uBCF8 \uC774\uB984 \uB808\uC774\uC5B4\uB97C \uC815\uB9AC\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
      case "find-cleanup": {
        const result = findCleanupTargets();
        figma.ui.postMessage({ type: "cleanup-targets", payload: result });
        break;
      }
      case "remove-nodes": {
        const count = removeNodes(msg.payload.nodeIds);
        figma.ui.postMessage({ type: "remove-done", payload: { count } });
        figma.notify(`${count}\uAC1C \uB178\uB4DC\uB97C \uC0AD\uC81C\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
      case "sort-children": {
        const count = sortChildren(msg.payload.sortBy);
        figma.ui.postMessage({ type: "sort-done", payload: { count } });
        figma.notify(`${count}\uAC1C \uB808\uC774\uC5B4\uB97C \uC815\uB82C\uD588\uC2B5\uB2C8\uB2E4`);
        break;
      }
    }
  };
})();
