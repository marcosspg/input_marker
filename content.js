(() => {
  const STORAGE_KEY = "markersByPage";
  const VISIBLE_KEY = "markersVisible";
  const ALLOWED_SELECTOR = "input, button, div, a";
  const HOVER_CLASS = "im-hover-highlight";
  const OVERLAY_ROOT_ID = "im-overlay-root";
  const RECONCILE_INTERVAL_MS = 2000;
  const PAGE_URL = `${location.origin}${location.pathname}${location.search}`;

  const MARKER_COLORS = {
    verde: "#16a34a",
    rojo: "#dc2626",
    amarillo: "#eab308"
  };

  let selectionMode = false;
  let hoveredElement = null;
  let selectedElement = null;
  let activeSelectionOutline = null;
  let markersVisible = true;

  const overlays = new Map();
  const overlayHoverBindings = new Map();
  let pageMarkers = [];

  injectStyles();

  init().catch(() => {
    // Se ignora para evitar romper la página ante errores de inicialización.
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "START_SELECTION_MODE") {
      startSelectionMode();
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === "GET_PAGE_MARKERS") {
      sendResponse({ ok: true, markers: pageMarkers.slice() });
      return;
    }

    if (message?.type === "GET_MARKERS_VISIBILITY") {
      sendResponse({ ok: true, visible: markersVisible });
      return;
    }

    if (message?.type === "TOGGLE_MARKERS_VISIBILITY") {
      setMarkersVisibility(!markersVisible)
        .then((visible) => sendResponse({ ok: true, visible }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }

    if (message?.type === "DELETE_MARKER") {
      deleteMarker(message.markerId)
        .then((ok) => sendResponse({ ok }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }
  });

  window.addEventListener("scroll", refreshAllOverlays, true);
  window.addEventListener("resize", refreshAllOverlays);

  async function init() {
    const storage = await chrome.storage.local.get([STORAGE_KEY, VISIBLE_KEY]);
    const markersByPage = storage[STORAGE_KEY] || {};
    pageMarkers = markersByPage[PAGE_URL] || [];
    markersVisible = storage[VISIBLE_KEY] !== false;
    renderAllMarkers();
    window.setInterval(reconcileMarkers, RECONCILE_INTERVAL_MS);
  }

  function injectStyles() {
    if (document.getElementById("im-styles")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "im-styles";
    style.textContent = `
      .${HOVER_CLASS} {
        outline: 3px solid #1d4ed8 !important;
        outline-offset: 2px !important;
        cursor: crosshair !important;
      }

      #${OVERLAY_ROOT_ID} {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 2147483646;
      }

      .im-marker-wrap {
        position: absolute;
        pointer-events: none;
        box-sizing: border-box;
      }

      .im-marker-border {
        position: relative;
        width: 100%;
        height: 100%;
        border: 5px solid;
        border-radius: 18px;
        background: transparent;
        box-sizing: border-box;
        pointer-events: none;
      }

      .im-marker-delete-btn {
        position: absolute;
        top: -12px;
        left: 50%;
        width: 24px;
        height: 24px;
        border: 2px solid #dc2626;
        border-radius: 999px;
        background: #ffffff;
        color: #dc2626;
        font-size: 14px;
        font-weight: 700;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        opacity: 0;
        visibility: hidden;
        transform: translateX(-50%) scale(0.9);
        transition: opacity 120ms ease, transform 120ms ease, visibility 120ms ease;
        pointer-events: none;
      }

      .im-marker-wrap.im-show-delete .im-marker-delete-btn {
        opacity: 1;
        visibility: visible;
        transform: translateX(-50%) scale(1);
        pointer-events: auto;
      }

      .im-marker-delete-btn:hover {
        background: #fee2e2;
      }

      .im-marker-label {
        position: absolute;
        left: 12px;
        font-size: 12px;
        line-height: 1.2;
        color: #0f172a;
        padding: 4px 10px;
        border: 3px solid;
        border-radius: 16px;
        background: #ffffff;
        max-width: 280px;
        word-break: break-word;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.18);
      }

      .im-label-top {
        top: -30px;
      }

      .im-label-bottom {
        bottom: -30px;
      }

      .im-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        z-index: 2147483647;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .im-modal {
        width: min(420px, calc(100vw - 20px));
        max-height: calc(100vh - 20px);
        overflow: auto;
        background: #ffffff;
        color: #0f172a;
        border-radius: 14px;
        border: 1px solid #cbd5e1;
        padding: 16px;
        font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.25);
      }

      .im-modal h2 {
        margin: 0 0 10px;
        font-size: 18px;
      }

      .im-modal p {
        margin: 0 0 10px;
        font-size: 13px;
        color: #334155;
      }

      .im-field {
        margin-bottom: 10px;
      }

      .im-field label {
        display: block;
        margin-bottom: 4px;
        font-size: 13px;
      }

      .im-input {
        width: 100%;
        box-sizing: border-box;
        border: 1px solid #94a3b8;
        border-radius: 8px;
        padding: 8px;
        font-size: 14px;
      }

      .im-radio-group {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        font-size: 13px;
      }

      .im-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 14px;
      }

      .im-btn {
        border: 1px solid #cbd5e1;
        border-radius: 8px;
        background: #ffffff;
        color: #0f172a;
        padding: 8px 12px;
        cursor: pointer;
      }

      .im-btn-primary {
        background: #1d4ed8;
        border-color: #1d4ed8;
        color: #ffffff;
      }

      .im-btn-danger {
        border-color: #dc2626;
        color: #dc2626;
      }
    `;

    document.documentElement.appendChild(style);
  }

  function getOverlayRoot() {
    let root = document.getElementById(OVERLAY_ROOT_ID);
    if (!root) {
      root = document.createElement("div");
      root.id = OVERLAY_ROOT_ID;
      document.documentElement.appendChild(root);
    }
    return root;
  }

  function startSelectionMode() {
    stopSelectionMode();
    selectionMode = true;
    document.addEventListener("mouseover", onMouseOver, true);
    document.addEventListener("mouseout", onMouseOut, true);
    document.addEventListener("click", onSelectionClick, true);
    document.addEventListener("keydown", onSelectionKeydown, true);
  }

  function stopSelectionMode() {
    selectionMode = false;
    if (hoveredElement) {
      hoveredElement.classList.remove(HOVER_CLASS);
      hoveredElement = null;
    }

    document.removeEventListener("mouseover", onMouseOver, true);
    document.removeEventListener("mouseout", onMouseOut, true);
    document.removeEventListener("click", onSelectionClick, true);
    document.removeEventListener("keydown", onSelectionKeydown, true);
  }

  function onSelectionKeydown(event) {
    if (event.key === "Escape") {
      stopSelectionMode();
    }
  }

  function findAllowedElement(target) {
    if (!(target instanceof Element)) {
      return null;
    }
    return target.closest(ALLOWED_SELECTOR);
  }

  function onMouseOver(event) {
    if (!selectionMode) {
      return;
    }

    const element = findAllowedElement(event.target);
    if (!element || isExtensionElement(element)) {
      return;
    }

    if (hoveredElement && hoveredElement !== element) {
      hoveredElement.classList.remove(HOVER_CLASS);
    }

    hoveredElement = element;
    hoveredElement.classList.add(HOVER_CLASS);
  }

  function onMouseOut(event) {
    if (!selectionMode) {
      return;
    }

    const from = findAllowedElement(event.target);
    const to = findAllowedElement(event.relatedTarget);

    if (from && from !== to) {
      from.classList.remove(HOVER_CLASS);
      if (hoveredElement === from) {
        hoveredElement = null;
      }
    }
  }

  function onSelectionClick(event) {
    if (!selectionMode) {
      return;
    }

    const element = findAllowedElement(event.target);
    if (!element || isExtensionElement(element)) {
      return;
    }

    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    selectedElement = element;
    stopSelectionMode();
    openCreateMarkerModal(element);
  }

  function isExtensionElement(element) {
    return Boolean(element.closest("#im-overlay-root, .im-modal-backdrop"));
  }

  function openCreateMarkerModal(element) {
    const backdrop = document.createElement("div");
    backdrop.className = "im-modal-backdrop";

    const modal = document.createElement("section");
    modal.className = "im-modal";
    modal.innerHTML = `
      <h2>Crear marcador</h2>
      <p>Configura texto, color y tipo de selector para guardar el marcador.</p>

      <div class="im-field">
        <label for="im-text">Texto del marcador</label>
        <input id="im-text" class="im-input" type="text" maxlength="120" placeholder="Ejemplo: Campo obligatorio" />
      </div>

      <div class="im-field">
        <label>Color</label>
        <div class="im-radio-group">
          <label><input type="radio" name="im-color" value="verde" checked /> Verde</label>
          <label><input type="radio" name="im-color" value="rojo" /> Rojo</label>
          <label><input type="radio" name="im-color" value="amarillo" /> Amarillo</label>
        </div>
      </div>

      <div class="im-field">
        <label>Tipo de selector</label>
        <div class="im-radio-group">
          <label><input type="radio" name="im-strategy" value="querySelector" checked /> querySelector</label>
          <label><input type="radio" name="im-strategy" value="idClass" /> id + clase</label>
        </div>
      </div>

      <div class="im-actions">
        <button class="im-btn" data-action="cancel" type="button">Cancelar</button>
        <button class="im-btn im-btn-primary" data-action="confirm" type="button">Confirmar</button>
      </div>
    `;

    backdrop.appendChild(modal);
    document.documentElement.appendChild(backdrop);

    const textInput = modal.querySelector("#im-text");
    const cancelBtn = modal.querySelector('[data-action="cancel"]');
    const confirmBtn = modal.querySelector('[data-action="confirm"]');

    textInput.focus();

    cancelBtn.addEventListener("click", () => {
      backdrop.remove();
    });

    confirmBtn.addEventListener("click", async () => {
      const text = textInput.value.trim();
      const color = modal.querySelector('input[name="im-color"]:checked')?.value;
      const selectorStrategy = modal.querySelector('input[name="im-strategy"]:checked')?.value;

      if (!color || !selectorStrategy) {
        return;
      }

      const marker = buildMarker(element, { text, color, selectorStrategy });
      await saveMarker(marker);
      renderMarker(marker);
      backdrop.remove();
    });
  }

  async function setMarkersVisibility(visible) {
    markersVisible = Boolean(visible);
    await chrome.storage.local.set({ [VISIBLE_KEY]: markersVisible });
    updateOverlaysVisibility();
    return markersVisible;
  }

  function buildMarker(element, config) {
    const marker = {
      id: crypto.randomUUID(),
      pageUrl: PAGE_URL,
      text: config.text,
      color: config.color,
      selectorStrategy: config.selectorStrategy,
      selectorData: null,
      createdAt: Date.now()
    };

    if (config.selectorStrategy === "querySelector") {
      marker.selectorData = { value: getUniqueSelector(element) };
    } else {
      marker.selectorData = getIdClassData(element);
    }

    return marker;
  }

  function getIdClassData(element) {
    const classList = Array.from(element.classList || []);
    const data = {
      id: element.id || null,
      classes: classList,
      tagName: element.tagName.toLowerCase(),
      index: 0
    };

    const selector = buildIdClassSelector(data);
    const matches = selector ? Array.from(document.querySelectorAll(selector)) : [];
    data.index = Math.max(0, matches.indexOf(element));

    return data;
  }

  function buildIdClassSelector(data) {
    const tag = data.tagName || "";
    const id = data.id ? `#${cssEscape(data.id)}` : "";
    const classes = Array.isArray(data.classes)
      ? data.classes.map((cls) => `.${cssEscape(cls)}`).join("")
      : "";

    if (id) {
      return `${tag}${id}${classes}`;
    }

    if (classes) {
      return `${tag}${classes}`;
    }

    return tag || null;
  }

  function resolveElement(marker) {
    if (marker.selectorStrategy === "querySelector") {
      const selector = marker.selectorData?.value;
      if (!selector) {
        return null;
      }
      try {
        return document.querySelector(selector);
      } catch {
        return null;
      }
    }

    const selector = buildIdClassSelector(marker.selectorData || {});
    if (!selector) {
      return null;
    }

    try {
      const matches = Array.from(document.querySelectorAll(selector));
      const index = marker.selectorData?.index || 0;
      return matches[index] || matches[0] || null;
    } catch {
      return null;
    }
  }

  function getUniqueSelector(element) {
    if (!(element instanceof Element)) {
      return "";
    }

    if (element.id) {
      return `#${cssEscape(element.id)}`;
    }

    const segments = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.documentElement) {
      let segment = current.nodeName.toLowerCase();

      if (current.classList.length) {
        const cls = Array.from(current.classList)
          .slice(0, 2)
          .map((name) => `.${cssEscape(name)}`)
          .join("");
        segment += cls;
      }

      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          (child) => child.nodeName.toLowerCase() === current.nodeName.toLowerCase()
        );

        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          segment += `:nth-of-type(${index})`;
        }
      }

      segments.unshift(segment);
      const selector = segments.join(" > ");

      try {
        if (document.querySelectorAll(selector).length === 1) {
          return selector;
        }
      } catch {
        // Si el selector temporal es inválido, continúa con un selector más alto en el árbol.
      }

      current = current.parentElement;
    }

    return segments.join(" > ");
  }

  async function saveMarker(marker) {
    pageMarkers.push(marker);
    const storage = await chrome.storage.local.get(STORAGE_KEY);
    const markersByPage = storage[STORAGE_KEY] || {};
    markersByPage[PAGE_URL] = pageMarkers;
    await chrome.storage.local.set({ [STORAGE_KEY]: markersByPage });
  }

  async function deleteMarker(markerId) {
    const existing = pageMarkers.length;
    pageMarkers = pageMarkers.filter((marker) => marker.id !== markerId);
    if (pageMarkers.length === existing) {
      return false;
    }

    const storage = await chrome.storage.local.get(STORAGE_KEY);
    const markersByPage = storage[STORAGE_KEY] || {};
    markersByPage[PAGE_URL] = pageMarkers;
    await chrome.storage.local.set({ [STORAGE_KEY]: markersByPage });

    const overlay = overlays.get(markerId);
    if (overlay) {
      overlay.remove();
      overlays.delete(markerId);
    }

    unbindOverlayHover(markerId);

    return true;
  }

  function renderAllMarkers() {
    reconcileMarkers({ forceRebuild: true });
    updateOverlaysVisibility();
  }

  function clearAllOverlays() {
    overlays.forEach((node) => node.remove());
    overlays.clear();
    overlayHoverBindings.forEach((_, markerId) => {
      unbindOverlayHover(markerId);
    });
  }

  function renderMarker(marker, resolvedElement = null) {
    const element = resolvedElement || resolveElement(marker);
    if (!element) {
      return;
    }

    const root = getOverlayRoot();
    const wrap = document.createElement("div");
    wrap.className = "im-marker-wrap";
    wrap.dataset.markerId = marker.id;

    const border = document.createElement("div");
    border.className = "im-marker-border";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "im-marker-delete-btn";
    deleteBtn.setAttribute("aria-label", "Eliminar marcador");
    deleteBtn.title = "Eliminar marcador";
    deleteBtn.textContent = "X";

    deleteBtn.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      await deleteMarker(marker.id);
    });

    const label = document.createElement("div");
    label.className = "im-marker-label";
    label.textContent = marker.text || "";

    const color = MARKER_COLORS[marker.color] || "#16a34a";
    border.style.borderColor = color;
    label.style.borderColor = color;

    border.appendChild(deleteBtn);
    wrap.appendChild(border);
    wrap.appendChild(label);
    root.appendChild(wrap);

    overlays.set(marker.id, wrap);
    bindOverlayHover(marker.id, element, wrap);
    refreshOverlayPosition(marker, wrap, element);
  }

  function bindOverlayHover(markerId, element, wrap) {
    unbindOverlayHover(markerId);

    const onEnter = () => {
      wrap.classList.add("im-show-delete");
    };

    const onLeave = (event) => {
      const relatedTarget = event.relatedTarget;
      if (relatedTarget instanceof Element && wrap.contains(relatedTarget)) {
        return;
      }
      wrap.classList.remove("im-show-delete");
    };

    element.addEventListener("mouseenter", onEnter);
    element.addEventListener("mouseleave", onLeave);
    overlayHoverBindings.set(markerId, { element, onEnter, onLeave });
  }

  function unbindOverlayHover(markerId) {
    const binding = overlayHoverBindings.get(markerId);
    if (!binding) {
      return;
    }

    binding.element.removeEventListener("mouseenter", binding.onEnter);
    binding.element.removeEventListener("mouseleave", binding.onLeave);
    overlayHoverBindings.delete(markerId);
  }

  function refreshAllOverlays() {
    reconcileMarkers();
  }

  function reconcileMarkers(options = {}) {
    const { forceRebuild = false } = options;

    if (forceRebuild) {
      clearAllOverlays();
    }

    const markerIds = new Set(pageMarkers.map((marker) => marker.id));
    overlays.forEach((wrap, markerId) => {
      if (!markerIds.has(markerId)) {
        wrap.remove();
        overlays.delete(markerId);
        unbindOverlayHover(markerId);
      }
    });

    pageMarkers.forEach((marker) => {
      const element = resolveElement(marker);
      const existingOverlay = overlays.get(marker.id);

      if (!element) {
        if (existingOverlay) {
          existingOverlay.remove();
          overlays.delete(marker.id);
          unbindOverlayHover(marker.id);
        }
        return;
      }

      if (!existingOverlay) {
        renderMarker(marker, element);
        return;
      }

      const hoverBinding = overlayHoverBindings.get(marker.id);
      if (!hoverBinding || hoverBinding.element !== element) {
        bindOverlayHover(marker.id, element, existingOverlay);
      }

      existingOverlay.style.display = "block";
      refreshOverlayPosition(marker, existingOverlay, element);
    });
  }

  function refreshOverlayPosition(marker, wrap, element) {
    const rect = element.getBoundingClientRect();
    const scrollLeft = window.scrollX;
    const scrollTop = window.scrollY;

    wrap.style.left = `${Math.max(0, rect.left + scrollLeft - 4)}px`;
    wrap.style.top = `${Math.max(0, rect.top + scrollTop - 4)}px`;
    wrap.style.width = `${Math.max(8, rect.width + 8)}px`;
    wrap.style.height = `${Math.max(8, rect.height + 8)}px`;

    const label = wrap.querySelector(".im-marker-label");
    label.classList.remove("im-label-top", "im-label-bottom");

    const elementCenterY = rect.top + rect.height / 2;
    if (elementCenterY > window.innerHeight / 2) {
      label.classList.add("im-label-top");
    } else {
      label.classList.add("im-label-bottom");
    }
  }

  function updateOverlaysVisibility() {
    const root = getOverlayRoot();
    root.style.display = markersVisible ? "block" : "none";
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(value);
    }

    return String(value).replace(/([^a-zA-Z0-9_-])/g, "\\$1");
  }
})();
