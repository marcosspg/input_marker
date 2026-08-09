// Array para almacenar los contenedores
let containers = [];
let markersVisible = true;

// Cargar contenedores desde el almacenamiento
function loadContainers() {
  chrome.storage.local.get(['inputMarkers', 'markersVisible'], function(result) {
    if (result.inputMarkers) {
      containers = result.inputMarkers;
    }
    if (result.markersVisible !== undefined) {
      markersVisible = result.markersVisible;
    }
    applyContainers();
  });
}

// Guardar contenedores en el almacenamiento
function saveContainers() {
  chrome.storage.local.set({inputMarkers: containers, markersVisible: markersVisible}, function() {
    console.log('Contenedores guardados');
  });
}

// Aplicar contenedores a los inputs
function applyContainers() {
  // Limpiar contenedores existentes
  document.querySelectorAll('.input-marker-container').forEach(el => el.remove());
  
  if (!markersVisible) {
    return;
  }
  
  containers.forEach(container => {
    const input = document.querySelector(`input[id="${container.inputId}"], input[class*="${container.inputId}"], button[id="${container.inputId}"], button[class*="${container.inputId}"], a[id="${container.inputId}"], a[class*="${container.inputId}"]`);
    if (input) {
      createContainer(input, container);
    }
  });
}

// Crear contenedor para un input
function createContainer(input, containerData) {
  // Crear contenedor
  const container = document.createElement('div');
  container.className = 'input-marker-container';
  container.style.position = 'fixed';
  container.style.display = 'contents';
  container.style.width = '100%';
  container.style.zIndex = '9999';
  
  // Crear borde tipo bocadillo de cómic
  const borderElement = document.createElement('div');
  borderElement.style.position = 'absolute';
  borderElement.style.top = '-5px';
  borderElement.style.left = '-5px';
  borderElement.style.right = '-5px';
  borderElement.style.bottom = '-5px';
  borderElement.style.border = `3px solid ${containerData.color}`;
  borderElement.style.borderRadius = '15px';
  borderElement.style.pointerEvents = 'none';
  borderElement.style.zIndex = '10';
  borderElement.style.width = 'calc(100% + 10px)';
  borderElement.style.marginLeft = '-5px';
  
  // Crear texto en el borde
  const textElement = document.createElement('div');
  textElement.textContent = containerData.text;
  textElement.style.position = 'absolute';
  textElement.style.left = '50%';
  textElement.style.transform = 'translateX(-50%)';
  textElement.style.backgroundColor = containerData.color;
  textElement.style.color = 'white';
  textElement.style.fontWeight = 'bold';
  textElement.style.padding = '2px 8px';
  textElement.style.borderRadius = '10px';
  textElement.style.fontSize = '12px';
  textElement.style.whiteSpace = 'nowrap';
  textElement.style.zIndex = '11';
  textElement.style.cursor = 'default';
  
  // Determinar posición del texto (arriba o abajo según la posición del input)
  const rect = input.getBoundingClientRect();
  const windowHeight = window.innerHeight;
  
  if (rect.top < windowHeight / 2) {
    // Input por encima de la mitad: texto abajo
    textElement.style.top = 'calc(100% + 5px)';
  } else {
    // Input por debajo de la mitad: texto arriba
    textElement.style.bottom = 'calc(100% + 5px)';
  }
  
  // Crear botón de cierre
  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '×';
  closeBtn.style.position = 'absolute';
  closeBtn.style.top = '-10px';
  closeBtn.style.right = '-10px';
  closeBtn.style.width = '20px';
  closeBtn.style.height = '20px';
  closeBtn.style.background = 'white';
  closeBtn.style.border = '1px solid #ccc';
  closeBtn.style.borderRadius = '50%';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.zIndex = '12';
  closeBtn.style.display = 'flex';
  closeBtn.style.fontSize = '14px';
  closeBtn.style.fontWeight = 'bold';
  closeBtn.style.padding = '0';
  closeBtn.style.justifyContent = 'center';
  closeBtn.style.alignItems = 'center';
  
  // Añadir evento de cierre
  closeBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    removeContainer(containerData.inputId, containerData.text);
  });
  
  // Añadir elementos al contenedor
  container.appendChild(borderElement);
  container.appendChild(textElement);
  container.appendChild(closeBtn);
  
  // Insertar el contenedor antes del input
  input.parentNode.insertBefore(container, input);
  
  // Añadir el contenedor al input
  if (input.tagName === 'INPUT' || input.tagName === 'TEXTAREA') {
    input.style.paddingLeft = '30px';
    input.style.paddingRight = '30px';
  }
}

// Eliminar contenedor
function removeContainer(inputId, text) {
  containers = containers.filter(container => 
    !(container.inputId === inputId && container.text === text)
  );
  saveContainers();
  applyContainers();
}

// Mostrar modal
function showModal(inputElement) {
  // Verificar si ya existe un modal
  if (document.getElementById('input-marker-modal')) {
    return;
  }
  
  // Crear modal
  const modal = document.createElement('div');
  modal.id = 'input-marker-modal';
  modal.style.position = 'fixed';
  modal.style.top = '0';
  modal.style.left = '0';
  modal.style.width = '100%';
  modal.style.height = '100%';
  modal.style.backgroundColor = 'rgba(0,0,0,0.5)';
  modal.style.display = 'flex';
  modal.style.justifyContent = 'center';
  modal.style.alignItems = 'center';
  modal.style.zIndex = '9999';
  
  // Crear contenido del modal
  const modalContent = document.createElement('div');
  modalContent.style.backgroundColor = 'white';
  modalContent.style.padding = '20px';
  modalContent.style.borderRadius = '5px';
  modalContent.style.width = '400px';
  modalContent.style.maxWidth = '90%';
  
  // Título
  const title = document.createElement('h3');
  title.textContent = 'Input marker';
  title.style.marginTop = '0';
  
  // Input de texto
  const textInput = document.createElement('input');
  textInput.type = 'text';
  textInput.placeholder = 'Texto corto';
  textInput.style.width = '100%';
  textInput.style.padding = '8px';
  textInput.style.margin = '10px 0';
  textInput.style.boxSizing = 'border-box';
  
  // Selección de color
  const colorOptions = document.createElement('div');
  colorOptions.style.display = 'flex';
  colorOptions.style.justifyContent = 'space-around';
  colorOptions.style.margin = '10px 0';
  
  const colors = [
    { name: 'green', label: 'Verde' },
    { name: 'red', label: 'Rojo' },
    { name: 'yellow', label: 'Amarillo' }
  ];
  
  let selectedColor = null;
  
  colors.forEach(color => {
    const colorOption = document.createElement('div');
    colorOption.style.width = '50px';
    colorOption.style.height = '50px';
    colorOption.style.backgroundColor = color.name;
    colorOption.style.borderRadius = '50%';
    colorOption.style.cursor = 'pointer';
    colorOption.style.border = '2px solid #ccc';
    colorOption.style.margin = '5px';
    colorOption.classList.add('color-option');
    colorOption.title = color.label;
    
    colorOption.addEventListener('click', function() {
      // Quitar selección anterior
      document.querySelectorAll('.color-option.selected').forEach(el => {
        el.classList.remove('selected');
      });
      
      // Marcar seleccionado
      this.classList.add('selected');
      selectedColor = color.name;
    });
    
    colorOptions.appendChild(colorOption);
  });
  
  // Botones
  const buttons = document.createElement('div');
  buttons.style.display = 'flex';
  buttons.style.justifyContent = 'space-between';
  buttons.style.marginTop = '10px';
  
  const cancelButton = document.createElement('button');
  cancelButton.textContent = 'Cancelar';
  cancelButton.style.padding = '8px 16px';
  cancelButton.style.cursor = 'pointer';
  
  const saveButton = document.createElement('button');
  saveButton.textContent = 'Guardar';
  saveButton.style.padding = '8px 16px';
  saveButton.style.cursor = 'pointer';
  saveButton.style.backgroundColor = '#007bff';
  saveButton.style.color = 'white';
  saveButton.style.border = 'none';
  saveButton.style.borderRadius = '3px';
  
  // Evento de guardar
  saveButton.addEventListener('click', function() {
    if (textInput.value.trim() && selectedColor) {
      // Usar el ID o clase del input como identificador
      let inputId = inputElement.id || '';
      if (!inputId) {
        const classes = inputElement.className;
        if (classes) {
          inputId = classes.split(' ')[0];
        }
      }
      
      if (!inputId) {
        inputId = Date.now().toString();
      }
      
      const newContainer = {
        inputId: inputId,
        text: textInput.value.trim(),
        color: selectedColor
      };
      
      containers.push(newContainer);
      saveContainers();
      applyContainers();
      
      // Cerrar modal
      modal.remove();
    }
  });
  
  // Evento de cancelar
  cancelButton.addEventListener('click', function() {
    modal.remove();
  });
  
  // Cerrar modal al hacer clic fuera
  modal.addEventListener('click', function(e) {
    if (e.target === modal) {
      modal.remove();
    }
  });
  
  buttons.appendChild(cancelButton);
  buttons.appendChild(saveButton);
  
  modalContent.appendChild(title);
  modalContent.appendChild(textInput);
  modalContent.appendChild(colorOptions);
  modalContent.appendChild(buttons);
  
  modal.appendChild(modalContent);
  
  document.body.appendChild(modal);
  
  // Enfocar el input de texto
  textInput.focus();
}

// Mostrar lista de marcadores
function showMarkersList() {
  // Verificar si ya existe un modal
  if (document.getElementById('input-marker-list-modal')) {
    return;
  }
  
  // Crear modal
  const modal = document.createElement('div');
  modal.id = 'input-marker-list-modal';
  modal.style.position = 'fixed';
  modal.style.top = '0';
  modal.style.left = '0';
  modal.style.width = '100%';
  modal.style.height = '100%';
  modal.style.backgroundColor = 'rgba(0,0,0,0.5)';
  modal.style.display = 'flex';
  modal.style.justifyContent = 'center';
  modal.style.alignItems = 'center';
  modal.style.zIndex = '9999';
  
  // Crear contenido del modal
  const modalContent = document.createElement('div');
  modalContent.style.backgroundColor = 'white';
  modalContent.style.padding = '20px';
  modalContent.style.borderRadius = '5px';
  modalContent.style.width = '500px';
  modalContent.style.maxWidth = '90%';
  modalContent.style.maxHeight = '80vh';
  modalContent.style.overflowY = 'auto';
  
  // Título
  const title = document.createElement('h3');
  title.textContent = 'Lista de marcadores';
  title.style.marginTop = '0';
  
  // Contenedor de lista
  const listContainer = document.createElement('div');
  
  if (containers.length === 0) {
    const noMarkers = document.createElement('p');
    noMarkers.textContent = 'No hay marcadores guardados.';
    listContainer.appendChild(noMarkers);
  } else {
    containers.forEach(container => {
      const containerDiv = document.createElement('div');
      containerDiv.style.border = '1px solid #eee';
      containerDiv.style.borderRadius = '5px';
      containerDiv.style.padding = '10px';
      containerDiv.style.margin = '5px 0';
      containerDiv.style.display = 'flex';
      containerDiv.style.justifyContent = 'space-between';
      containerDiv.style.alignItems = 'center';
      
      const infoDiv = document.createElement('div');
      
      const textP = document.createElement('p');
      textP.textContent = `Texto: ${container.text}`;
      textP.style.margin = '0 0 5px 0';
      
      const colorP = document.createElement('p');
      colorP.textContent = `Color: ${container.color}`;
      colorP.style.margin = '0 0 5px 0';
      
      const idP = document.createElement('p');
      idP.textContent = `ID/Clase: ${container.inputId}`;
      idP.style.margin = '0';
      
      infoDiv.appendChild(textP);
      infoDiv.appendChild(colorP);
      infoDiv.appendChild(idP);
      
      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = 'Eliminar';
      deleteBtn.style.padding = '5px 10px';
      deleteBtn.style.cursor = 'pointer';
      deleteBtn.style.backgroundColor = '#dc3545';
      deleteBtn.style.color = 'white';
      deleteBtn.style.border = 'none';
      deleteBtn.style.borderRadius = '3px';
      
      deleteBtn.addEventListener('click', function() {
        removeContainer(container.inputId, container.text);
        containerDiv.remove();
      });
      
      containerDiv.appendChild(infoDiv);
      containerDiv.appendChild(deleteBtn);
      
      listContainer.appendChild(containerDiv);
    });
  }
  
  // Botón de cerrar
  const closeButton = document.createElement('button');
  closeButton.textContent = 'Cerrar';
  closeButton.style.marginTop = '15px';
  closeButton.style.padding = '8px 16px';
  closeButton.style.cursor = 'pointer';
  closeButton.style.backgroundColor = '#6c757d';
  closeButton.style.color = 'white';
  closeButton.style.border = 'none';
  closeButton.style.borderRadius = '3px';
  
  closeButton.addEventListener('click', function() {
    modal.remove();
  });
  
  // Cerrar modal al hacer clic fuera
  modal.addEventListener('click', function(e) {
    if (e.target === modal) {
      modal.remove();
    }
  });
  
  modalContent.appendChild(title);
  modalContent.appendChild(listContainer);
  modalContent.appendChild(closeButton);
  
  modal.appendChild(modalContent);
  
  document.body.appendChild(modal);
}

// Manejar clic derecho en inputs
function handleContextMenu(e) {
  // Verificar si el elemento es un input, textarea, button o a
  const isInput = e.target.tagName === 'INPUT' || 
                  e.target.tagName === 'TEXTAREA' || 
                  e.target.tagName === 'BUTTON' || 
                  e.target.tagName === 'A';
  
  if (isInput) {
    e.preventDefault();
    
    // Crear menú contextual
    const menu = document.createElement('div');
    menu.id = 'input-marker-context-menu';
    menu.style.position = 'absolute';
    menu.style.top = e.pageY + 'px';
    menu.style.left = e.pageX + 'px';
    menu.style.backgroundColor = 'white';
    menu.style.border = '1px solid #ccc';
    menu.style.borderRadius = '3px';
    menu.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    menu.style.zIndex = '10000';
    menu.style.padding = '5px 0';
    menu.style.minWidth = '150px';
    
    // Opción "Marcar input"
    const markOption = document.createElement('div');
    markOption.textContent = 'Marcar input';
    markOption.style.padding = '8px 12px';
    markOption.style.cursor = 'pointer';
    markOption.style.userSelect = 'none';
    
    markOption.addEventListener('click', function() {
      menu.remove();
      showModal(e.target);
    });
    
    markOption.addEventListener('mouseover', function() {
      this.style.backgroundColor = '#f0f0f0';
    });
    
    markOption.addEventListener('mouseout', function() {
      this.style.backgroundColor = 'white';
    });
    
    // Opción "Mostrar/ocultar marcadores"
    const toggleOption = document.createElement('div');
    toggleOption.textContent = markersVisible ? 'Ocultar marcadores' : 'Mostrar marcadores';
    toggleOption.style.padding = '8px 12px';
    toggleOption.style.cursor = 'pointer';
    toggleOption.style.userSelect = 'none';
    
    toggleOption.addEventListener('click', function() {
      markersVisible = !markersVisible;
      saveContainers();
      applyContainers();
      menu.remove();
    });
    
    toggleOption.addEventListener('mouseover', function() {
      this.style.backgroundColor = '#f0f0f0';
    });
    
    toggleOption.addEventListener('mouseout', function() {
      this.style.backgroundColor = 'white';
    });
    
    // Opción "Lista de marcadores"
    const listOption = document.createElement('div');
    listOption.textContent = 'Lista de marcadores';
    listOption.style.padding = '8px 12px';
    listOption.style.cursor = 'pointer';
    listOption.style.userSelect = 'none';
    
    listOption.addEventListener('click', function() {
      menu.remove();
      showMarkersList();
    });
    
    listOption.addEventListener('mouseover', function() {
      this.style.backgroundColor = '#f0f0f0';
    });
    
    listOption.addEventListener('mouseout', function() {
      this.style.backgroundColor = 'white';
    });
    
    menu.appendChild(markOption);
    menu.appendChild(toggleOption);
    menu.appendChild(listOption);
    
    // Añadir menú al documento
    document.body.appendChild(menu);
    
    // Eliminar menú al hacer clic en cualquier parte
    const closeMenu = function() {
      if (document.getElementById('input-marker-context-menu')) {
        document.getElementById('input-marker-context-menu').remove();
      }
      document.removeEventListener('click', closeMenu);
    };
    
    document.addEventListener('click', closeMenu);
  }
}

// Inicializar extensión
function init() {
  // Cargar contenedores existentes
  loadContainers();
  
  // Añadir listener para menú contextual
  document.addEventListener('contextmenu', handleContextMenu);
  
  // Añadir estilos
  const style = document.createElement('style');
  style.textContent = `
    .input-marker-container {
      position: fixed;
      display: contents;
      width: 100%;
      z-index: 9999;
    }
    
    .color-option.selected {
      border: 3px solid #007bff!important;
      box-shadow: 0 0 5px rgba(0,123,255,0.5);
    }
  `;
  document.head.appendChild(style);
}

// Iniciar cuando se cargue el documento
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
