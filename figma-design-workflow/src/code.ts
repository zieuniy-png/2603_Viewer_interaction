import { runConsistencyScan, replaceColor } from "./features/consistency";
import {
  convertToComponents,
  combineAsVariants,
  analyzeComponents,
  findDetachedInstances,
  selectNodes,
} from "./features/components";
import {
  autoRename,
  smartRename,
  findCleanupTargets,
  removeNodes,
  sortChildren,
} from "./features/organizer";

figma.showUI(__html__, { width: 380, height: 520, themeColors: true });

figma.ui.onmessage = (msg: { type: string; payload?: any }) => {
  switch (msg.type) {
    // ── Consistency ──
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
        payload: { count, oldHex, newHex },
      });
      figma.notify(`${count}개 색상을 ${oldHex} → ${newHex}로 교체했습니다`);
      break;
    }

    // ── Components ──
    case "convert-to-components": {
      const result = convertToComponents();
      figma.ui.postMessage({ type: "convert-done", payload: result });
      figma.notify(`${result.converted}개 프레임을 컴포넌트로 변환했습니다`);
      break;
    }
    case "combine-variants": {
      const result = combineAsVariants();
      figma.ui.postMessage({ type: "combine-done", payload: result });
      if (result.success) {
        figma.notify(`"${result.name}" 변형 세트를 생성했습니다`);
      } else {
        figma.notify("2개 이상의 컴포넌트를 선택해주세요", { error: true });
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

    // ── Organizer ──
    case "auto-rename": {
      const { casing, usePrefix } = msg.payload;
      const result = autoRename(casing, usePrefix);
      figma.ui.postMessage({ type: "rename-done", payload: result });
      figma.notify(`${result.renamed}개 레이어 이름을 변경했습니다`);
      break;
    }
    case "smart-rename": {
      const { casing } = msg.payload;
      const result = smartRename(casing);
      figma.ui.postMessage({ type: "rename-done", payload: result });
      figma.notify(`${result.renamed}개 기본 이름 레이어를 정리했습니다`);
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
      figma.notify(`${count}개 노드를 삭제했습니다`);
      break;
    }
    case "sort-children": {
      const count = sortChildren(msg.payload.sortBy);
      figma.ui.postMessage({ type: "sort-done", payload: { count } });
      figma.notify(`${count}개 레이어를 정렬했습니다`);
      break;
    }
  }
};
