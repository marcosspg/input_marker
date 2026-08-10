const selectElementBtn = document.getElementById("selectElementBtn");
const toggleMarkersBtn = document.getElementById("toggleMarkersBtn");
const listMarkersBtn = document.getElementById("listMarkersBtn");
const statusEl = document.getElementById("status");
const markersDialog = document.getElementById("markersDialog");
const markersList = document.getElementById("markersList");
const markerItemTemplate = document.getElementById("markerItemTemplate");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#b91c1c" : "#334155";
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

function sendMessageToTab(tabId, payload) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(response);
    });
  });
}

function updateToggleButton(isVisible) {
  toggleMarkersBtn.textContent = isVisible
    ? "Ocultar marcadores de la página"
    : "Mostrar marcadores de la página";
}

async function syncToggleState() {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus("No se encontró una pestaña activa.", true);
      return;
    }

    const response = await sendMessageToTab(tab.id, { type: "GET_MARKERS_VISIBILITY" });
    if (!response?.ok) {
      setStatus("No se pudo consultar la visibilidad.", true);
      return;
    }

    updateToggleButton(response.visible !== false);
  } catch (error) {
    setStatus("No se pudo comunicar con la página actual.", true);
  }
}

selectElementBtn.addEventListener("click", async () => {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus("No se encontró una pestaña activa.", true);
      return;
    }

    const response = await sendMessageToTab(tab.id, { type: "START_SELECTION_MODE" });
    if (response?.ok) {
      setStatus("Modo selección activado en la página.");
      window.close();
      return;
    }

    setStatus("No se pudo activar el modo selección.", true);
  } catch (error) {
    setStatus("No se pudo comunicar con la página actual.", true);
  }
});

toggleMarkersBtn.addEventListener("click", async () => {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus("No se encontró una pestaña activa.", true);
      return;
    }

    const response = await sendMessageToTab(tab.id, { type: "TOGGLE_MARKERS_VISIBILITY" });
    if (!response?.ok) {
      setStatus("No se pudo cambiar la visibilidad.", true);
      return;
    }

    updateToggleButton(response.visible !== false);
    setStatus(response.visible ? "Marcadores visibles." : "Marcadores ocultos.");
  } catch (error) {
    setStatus("No se pudo comunicar con la página actual.", true);
  }
});

function getSelectorPreview(marker) {
  if (marker.selectorStrategy === "querySelector") {
    return marker.selectorData?.value || "(vacío)";
  }

  const idPart = marker.selectorData?.id ? `#${marker.selectorData.id}` : "";
  const classes = Array.isArray(marker.selectorData?.classes)
    ? marker.selectorData.classes.map((cls) => `.${cls}`).join("")
    : "";
  const tag = marker.selectorData?.tagName || "";
  return `${tag}${idPart}${classes}` || "(sin id/clases)";
}

function createMarkerItem(marker, tabId) {
  const fragment = markerItemTemplate.content.cloneNode(true);
  const article = fragment.querySelector(".marker-item");

  article.querySelector('[data-field="text"]').textContent = marker.text || "";
  article.querySelector('[data-field="color"]').textContent = marker.color;
  article.querySelector('[data-field="type"]').textContent = marker.selectorStrategy;
  article.querySelector('[data-field="selector"]').textContent = getSelectorPreview(marker);

  const deleteButton = article.querySelector('[data-action="delete"]');
  deleteButton.addEventListener("click", async (event) => {
    event.preventDefault();

    try {
      const response = await sendMessageToTab(tabId, {
        type: "DELETE_MARKER",
        markerId: marker.id
      });

      if (!response?.ok) {
        setStatus("No se pudo eliminar el marcador.", true);
        return;
      }

      article.remove();
      setStatus("Marcador eliminado.");

      if (!markersList.children.length) {
        markersList.innerHTML = "<p>No hay marcadores en esta página.</p>";
      }
    } catch (error) {
      setStatus("Error al eliminar marcador.", true);
    }
  });

  return article;
}

listMarkersBtn.addEventListener("click", async () => {
  markersList.innerHTML = "";

  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      setStatus("No se encontró pestaña activa.", true);
      return;
    }

    const response = await sendMessageToTab(tab.id, { type: "GET_PAGE_MARKERS" });
    if (!response?.ok) {
      setStatus("No se pudieron obtener marcadores.", true);
      return;
    }

    const markers = response.markers || [];
    if (!markers.length) {
      markersList.innerHTML = "<p>No hay marcadores en esta página.</p>";
    } else {
      markers.forEach((marker) => {
        markersList.appendChild(createMarkerItem(marker, tab.id));
      });
    }

    markersDialog.showModal();
  } catch (error) {
    setStatus("No se pudo comunicar con la página actual.", true);
  }
});

syncToggleState();
