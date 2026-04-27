"use strict";
(() => {
  // src/ui.ts
  var $ = (sel) => document.querySelector(sel);
  var $$ = (sel) => document.querySelectorAll(sel);
  var selectedColorHex = null;
  var hiddenNodeIds = [];
  var emptyNodeIds = [];
  $$(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".tab").forEach((t) => t.classList.remove("active"));
      $$(".panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      const panelId = tab.dataset.tab;
      $(`#${panelId}`).classList.add("active");
    });
  });
  function post(type, payload) {
    parent.postMessage({ pluginMessage: { type, payload } }, "*");
  }
  function showToast(msg) {
    const toast = $("#toast");
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2e3);
  }
  $("#btnScanAll").addEventListener("click", () => {
    post("scan-consistency");
  });
  function renderColors(colors) {
    const list = $("#colorList");
    list.innerHTML = "";
    if (colors.length === 0)
      return;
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
        $$(".color-item").forEach((el) => el.style.outline = "");
        item.style.outline = "2px solid var(--figma-color-text-brand, #0d99ff)";
        selectedColorHex = c.hex;
        $("#replaceRow").style.display = "flex";
        post("select-nodes", { nodeIds: c.nodeIds.slice(0, 20) });
      });
      list.appendChild(item);
    });
  }
  function renderSimilarGroups(groups) {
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
      <div class="similar-group-label">\uADF8\uB8F9 ${i + 1} \u2014 \uD1B5\uC77C \uCD94\uCC9C</div>
      <div class="similar-colors">
        ${group.map(
        (c) => `<div class="color-swatch" style="background:${c.hex}" title="${c.hex} (${c.count})"></div>`
      ).join("")}
      </div>
    `;
      container.appendChild(div);
    });
  }
  function renderFonts(fonts) {
    const container = $("#fontList");
    container.innerHTML = "";
    if (fonts.length === 0)
      return;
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
  function renderSpacings(spacings) {
    const container = $("#spacingList");
    container.innerHTML = "";
    if (spacings.length === 0)
      return;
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
    if (!selectedColorHex)
      return;
    const picker = $("#replaceColorPicker");
    const newHex = picker.value.toUpperCase();
    post("replace-color", { oldHex: selectedColorHex, newHex });
  });
  $("#btnConvert").addEventListener("click", () => post("convert-to-components"));
  $("#btnCombine").addEventListener("click", () => post("combine-variants"));
  $("#btnAnalyze").addEventListener("click", () => post("analyze-components"));
  $("#btnDetached").addEventListener("click", () => post("find-detached"));
  function renderComponentReport(report) {
    $("#compEmpty").style.display = "none";
    $("#compStats").style.display = "flex";
    $("#statComponents").textContent = report.totalComponents;
    $("#statInstances").textContent = report.totalInstances;
    $("#statUnused").textContent = report.unused.length;
    const list = $("#compList");
    list.innerHTML = "";
    const items = report.stats.slice(0, 50);
    items.forEach((s) => {
      const item = document.createElement("div");
      item.className = "comp-item";
      const unused = s.instanceCount === 0 ? ' style="color:#f24822"' : "";
      item.innerHTML = `
      <span class="comp-name"${unused}>${s.name}</span>
      <span class="comp-count">${s.instanceCount}\uD68C \uC0AC\uC6A9</span>
    `;
      item.addEventListener("click", () => {
        post("select-nodes", { nodeIds: [s.id] });
      });
      list.appendChild(item);
    });
  }
  $("#btnSmartRename").addEventListener("click", () => {
    const casing = $("#namingCase").value;
    post("smart-rename", { casing });
  });
  $("#btnAutoRename").addEventListener("click", () => {
    const casing = $("#namingCase").value;
    post("auto-rename", { casing, usePrefix: true });
  });
  $("#btnFindCleanup").addEventListener("click", () => post("find-cleanup"));
  $("#btnRemoveHidden").addEventListener("click", () => {
    if (hiddenNodeIds.length === 0)
      return;
    post("remove-nodes", { nodeIds: hiddenNodeIds });
  });
  $("#btnRemoveEmpty").addEventListener("click", () => {
    if (emptyNodeIds.length === 0)
      return;
    post("remove-nodes", { nodeIds: emptyNodeIds });
  });
  $("#btnSort").addEventListener("click", () => {
    const sortBy = $("#sortBy").value;
    post("sort-children", { sortBy });
  });
  function renderRenameResults(details) {
    const container = $("#renameResults");
    container.innerHTML = "";
    details.slice(0, 50).forEach((d) => {
      const item = document.createElement("div");
      item.className = "rename-item";
      item.innerHTML = `<span class="rename-old">${d.old}</span> \u2192 <span class="rename-new">${d.new}</span>`;
      container.appendChild(item);
    });
  }
  window.onmessage = (event) => {
    const msg = event.data.pluginMessage;
    if (!msg)
      return;
    switch (msg.type) {
      case "consistency-report": {
        const p = msg.payload;
        renderColors(p.colors);
        renderSimilarGroups(p.similarGroups);
        renderFonts(p.fonts);
        renderSpacings(p.spacings);
        showToast(`\uC0C9\uC0C1 ${p.colors.length}\uAC1C, \uD3F0\uD2B8 ${p.fonts.length}\uAC1C \uBC1C\uACAC`);
        break;
      }
      case "replace-color-done":
        showToast(`${msg.payload.count}\uAC1C \uAD50\uCCB4 \uC644\uB8CC`);
        post("scan-consistency");
        break;
      case "convert-done":
        showToast(`${msg.payload.converted}\uAC1C \uBCC0\uD658 \uC644\uB8CC`);
        break;
      case "combine-done":
        if (msg.payload.success)
          showToast(`"${msg.payload.name}" \uBCC0\uD615 \uC138\uD2B8 \uC0DD\uC131`);
        else
          showToast("2\uAC1C \uC774\uC0C1 \uCEF4\uD3EC\uB10C\uD2B8\uB97C \uC120\uD0DD\uD558\uC138\uC694");
        break;
      case "component-report":
        renderComponentReport(msg.payload);
        showToast("\uCEF4\uD3EC\uB10C\uD2B8 \uBD84\uC11D \uC644\uB8CC");
        break;
      case "detached-result":
        showToast(`\uBD84\uB9AC\uB41C \uC778\uC2A4\uD134\uC2A4 ${msg.payload.count}\uAC1C \uBC1C\uACAC`);
        if (msg.payload.count > 0) {
          post("select-nodes", { nodeIds: msg.payload.nodeIds });
        }
        break;
      case "rename-done":
        renderRenameResults(msg.payload.details);
        showToast(`${msg.payload.renamed}\uAC1C \uC774\uB984 \uBCC0\uACBD`);
        break;
      case "cleanup-targets": {
        const p = msg.payload;
        hiddenNodeIds = p.hiddenLayers.nodeIds;
        emptyNodeIds = p.emptyFrames.nodeIds;
        $("#cleanupResults").style.display = "";
        $("#hiddenCount").textContent = String(p.hiddenLayers.count);
        $("#emptyCount").textContent = String(p.emptyFrames.count);
        showToast(`\uC228\uACA8\uC9C4 ${p.hiddenLayers.count}\uAC1C, \uBE48 \uD504\uB808\uC784 ${p.emptyFrames.count}\uAC1C`);
        break;
      }
      case "remove-done":
        showToast(`${msg.payload.count}\uAC1C \uC0AD\uC81C \uC644\uB8CC`);
        post("find-cleanup");
        break;
      case "sort-done":
        showToast(`${msg.payload.count}\uAC1C \uB808\uC774\uC5B4 \uC815\uB82C \uC644\uB8CC`);
        break;
    }
  };
})();
