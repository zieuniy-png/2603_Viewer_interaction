const $ = (sel: string) => document.querySelector(sel) as HTMLElement;
const $$ = (sel: string) => document.querySelectorAll(sel);

let selectedColorHex: string | null = null;
let hiddenNodeIds: string[] = [];
let emptyNodeIds: string[] = [];

// ── Tab switching ──
$$(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    $$(".tab").forEach((t) => t.classList.remove("active"));
    $$(".panel").forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    const panelId = (tab as HTMLElement).dataset.tab!;
    $(`#${panelId}`).classList.add("active");
  });
});

function post(type: string, payload?: any) {
  parent.postMessage({ pluginMessage: { type, payload } }, "*");
}

function showToast(msg: string) {
  const toast = $("#toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}

// ── Consistency ──
$("#btnScanAll").addEventListener("click", () => {
  post("scan-consistency");
});

function renderColors(colors: any[]) {
  const list = $("#colorList");
  list.innerHTML = "";
  if (colors.length === 0) return;

  $("#colorsSection").style.display = "";
  $("#consistencyEmpty").style.display = "none";

  colors.slice(0, 50).forEach((c) => {
    const item = document.createElement("div");
    item.className = "color-item";
    item.innerHTML = `
      <div class="color-swatch" style="background:${c.hex}"></div>
      <span class="color-hex">${c.hex}</span>
      <span class="color-count">${c.count}</span>
    `;
    item.addEventListener("click", () => {
      $$(".color-item").forEach((el) => (el as HTMLElement).style.outline = "");
      item.style.outline = "2px solid var(--figma-color-text-brand, #0d99ff)";
      selectedColorHex = c.hex;
      $("#replaceRow").style.display = "flex";
      post("select-nodes", { nodeIds: c.nodeIds.slice(0, 20) });
    });
    list.appendChild(item);
  });
}

function renderSimilarGroups(groups: any[][]) {
  const container = $("#similarList");
  container.innerHTML = "";
  if (groups.length === 0) {
    $("#similarSection").style.display = "none";
    return;
  }

  $("#similarSection").style.display = "";
  groups.forEach((group, i) => {
    const div = document.createElement("div");
    div.className = "similar-group";
    div.innerHTML = `
      <div class="similar-group-label">그룹 ${i + 1} — 통일 추천</div>
      <div class="similar-colors">
        ${group
          .map(
            (c) =>
              `<div class="color-swatch" style="background:${c.hex}" title="${c.hex} (${c.count})"></div>`
          )
          .join("")}
      </div>
    `;
    container.appendChild(div);
  });
}

function renderFonts(fonts: any[]) {
  const container = $("#fontList");
  container.innerHTML = "";
  if (fonts.length === 0) return;

  $("#fontsSection").style.display = "";
  fonts.slice(0, 30).forEach((f) => {
    const item = document.createElement("div");
    item.className = "font-item";
    item.innerHTML = `
      <span class="font-detail">${f.family} ${f.style} / ${f.size}px</span>
      <span class="color-count">${f.count}</span>
    `;
    container.appendChild(item);
  });
}

function renderSpacings(spacings: any[]) {
  const container = $("#spacingList");
  container.innerHTML = "";
  if (spacings.length === 0) return;

  $("#spacingsSection").style.display = "";
  spacings.slice(0, 20).forEach((s) => {
    const item = document.createElement("div");
    item.className = "spacing-item";
    item.innerHTML = `
      <span class="font-detail">${s.type}: ${s.value}px</span>
      <span class="color-count">${s.count}</span>
    `;
    container.appendChild(item);
  });
}

$("#btnReplaceColor").addEventListener("click", () => {
  if (!selectedColorHex) return;
  const picker = $("#replaceColorPicker") as HTMLInputElement;
  const newHex = picker.value.toUpperCase();
  post("replace-color", { oldHex: selectedColorHex, newHex });
});

// ── Components ──
$("#btnConvert").addEventListener("click", () => post("convert-to-components"));
$("#btnCombine").addEventListener("click", () => post("combine-variants"));
$("#btnAnalyze").addEventListener("click", () => post("analyze-components"));
$("#btnDetached").addEventListener("click", () => post("find-detached"));

function renderComponentReport(report: any) {
  $("#compEmpty").style.display = "none";
  $("#compStats").style.display = "flex";
  $("#statComponents").textContent = report.totalComponents;
  $("#statInstances").textContent = report.totalInstances;
  $("#statUnused").textContent = report.unused.length;

  const list = $("#compList");
  list.innerHTML = "";

  const items = report.stats.slice(0, 50);
  items.forEach((s: any) => {
    const item = document.createElement("div");
    item.className = "comp-item";
    const unused = s.instanceCount === 0 ? ' style="color:#f24822"' : "";
    item.innerHTML = `
      <span class="comp-name"${unused}>${s.name}</span>
      <span class="comp-count">${s.instanceCount}회 사용</span>
    `;
    item.addEventListener("click", () => {
      post("select-nodes", { nodeIds: [s.id] });
    });
    list.appendChild(item);
  });
}

// ── Organizer ──
$("#btnSmartRename").addEventListener("click", () => {
  const casing = ($("#namingCase") as HTMLSelectElement).value;
  post("smart-rename", { casing });
});

$("#btnAutoRename").addEventListener("click", () => {
  const casing = ($("#namingCase") as HTMLSelectElement).value;
  post("auto-rename", { casing, usePrefix: true });
});

$("#btnFindCleanup").addEventListener("click", () => post("find-cleanup"));

$("#btnRemoveHidden").addEventListener("click", () => {
  if (hiddenNodeIds.length === 0) return;
  post("remove-nodes", { nodeIds: hiddenNodeIds });
});

$("#btnRemoveEmpty").addEventListener("click", () => {
  if (emptyNodeIds.length === 0) return;
  post("remove-nodes", { nodeIds: emptyNodeIds });
});

$("#btnSort").addEventListener("click", () => {
  const sortBy = ($("#sortBy") as HTMLSelectElement).value;
  post("sort-children", { sortBy });
});

function renderRenameResults(details: any[]) {
  const container = $("#renameResults");
  container.innerHTML = "";
  details.slice(0, 50).forEach((d) => {
    const item = document.createElement("div");
    item.className = "rename-item";
    item.innerHTML = `<span class="rename-old">${d.old}</span> → <span class="rename-new">${d.new}</span>`;
    container.appendChild(item);
  });
}

// ── Message handler ──
window.onmessage = (event) => {
  const msg = event.data.pluginMessage;
  if (!msg) return;

  switch (msg.type) {
    case "consistency-report": {
      const p = msg.payload;
      renderColors(p.colors);
      renderSimilarGroups(p.similarGroups);
      renderFonts(p.fonts);
      renderSpacings(p.spacings);
      showToast(`색상 ${p.colors.length}개, 폰트 ${p.fonts.length}개 발견`);
      break;
    }
    case "replace-color-done":
      showToast(`${msg.payload.count}개 교체 완료`);
      post("scan-consistency");
      break;
    case "convert-done":
      showToast(`${msg.payload.converted}개 변환 완료`);
      break;
    case "combine-done":
      if (msg.payload.success) showToast(`"${msg.payload.name}" 변형 세트 생성`);
      else showToast("2개 이상 컴포넌트를 선택하세요");
      break;
    case "component-report":
      renderComponentReport(msg.payload);
      showToast("컴포넌트 분석 완료");
      break;
    case "detached-result":
      showToast(`분리된 인스턴스 ${msg.payload.count}개 발견`);
      if (msg.payload.count > 0) {
        post("select-nodes", { nodeIds: msg.payload.nodeIds });
      }
      break;
    case "rename-done":
      renderRenameResults(msg.payload.details);
      showToast(`${msg.payload.renamed}개 이름 변경`);
      break;
    case "cleanup-targets": {
      const p = msg.payload;
      hiddenNodeIds = p.hiddenLayers.nodeIds;
      emptyNodeIds = p.emptyFrames.nodeIds;
      $("#cleanupResults").style.display = "";
      $("#hiddenCount").textContent = String(p.hiddenLayers.count);
      $("#emptyCount").textContent = String(p.emptyFrames.count);
      showToast(`숨겨진 ${p.hiddenLayers.count}개, 빈 프레임 ${p.emptyFrames.count}개`);
      break;
    }
    case "remove-done":
      showToast(`${msg.payload.count}개 삭제 완료`);
      post("find-cleanup");
      break;
    case "sort-done":
      showToast(`${msg.payload.count}개 레이어 정렬 완료`);
      break;
  }
};
