document.addEventListener("DOMContentLoaded", () => {
    const startBtn = document.getElementById("start-btn");
    const mainScreen = document.getElementById("main-screen");
    const galleryScreen = document.getElementById("gallery-screen");
    const prevBtn = document.getElementById("prev-btn");
    const nextBtn = document.getElementById("next-btn");
    const imageDisplay = document.getElementById("image-display");
    const toolbar = document.getElementById("toolbar");
    const workspace = document.getElementById("workspace");
    const downloadSummaryBtn = document.getElementById("download-summary-btn");
  
    // =========================
    // Images storage
    // =========================
    const defaultImages = ["1.png", "2.png", "3.png", "4.png", "5.png", "6.png"];
    const storedImages = JSON.parse(localStorage.getItem("imageList"));
  
    if (
      !storedImages ||
      storedImages.length !== defaultImages.length ||
      !storedImages.every((img) => defaultImages.includes(img))
    ) {
      localStorage.setItem("imageList", JSON.stringify(defaultImages));
    }
  
    const images = JSON.parse(localStorage.getItem("imageList"));
    let currentIndex = 0;
  
    // =========================
    // Firebase helpers (POST + GET CSV)
    // =========================
    const FIREBASE_MARKERS_URL =
      "https://cazafugas-e08d7-default-rtdb.firebaseio.com/markers.json";
  
    function normalizeEstado(bgColor) {
      const c = (bgColor || "").toLowerCase();
      if (c.includes("red") || c.includes("255, 0, 0")) return "rojo";
      if (c.includes("orange") || c.includes("255, 165, 0")) return "naranja";
      if (c.includes("green") || c.includes("0, 128, 0")) return "verde";
      return "desconocido";
    }
  
    function formatCreatedAtDMYHM(isoString) {
      if (!isoString) return "";
      const d = new Date(isoString);
      if (Number.isNaN(d.getTime())) return "";
  
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, "0");
      const min = String(d.getMinutes()).padStart(2, "0");
  
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    }
  
    async function submitMarkerToFirebase(marker, ubicacion, avisoSAP) {
      const dataToSend = {
        createdAt: marker.dataset.createdAt || new Date().toISOString(),
        ubicacion,
        avisoSAP,
        estado: normalizeEstado(marker.style.backgroundColor),
      };
  
      let result;
      try {
        result = await fetch(FIREBASE_MARKERS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dataToSend),
        });
      } catch (error) {
        console.error("⛔ Error de red al conectar con Firebase:", error);
        alert("Error de conexión. No se pudo guardar el marcador.");
        return false;
      }
  
      if (result.ok) {
        console.log("✅ Marcador guardado en Firebase");
        return true;
      } else {
        const errorMessage = await result.text();
        console.warn("⚠️ Error HTTP:", errorMessage);
        alert(`Hubo un problema al guardar el marcador: ${errorMessage}`);
        return false;
      }
    }
  
    async function downloadAccumulatedMarkersCSV() {
      try {
        const response = await fetch(FIREBASE_MARKERS_URL);
        if (!response.ok) throw new Error("Error al obtener marcadores.");
  
        const data = await response.json();
  
        if (!data || Object.keys(data).length === 0) {
          alert("No hay marcadores acumulados para descargar.");
          return;
        }
  
        // ✅ CSV SOLO con las columnas pedidas
        let csvContent = "createdAt,ubicacion,avisoSAP,estado\n";
  
        Object.values(data).forEach((m) => {
          const createdAtFmt = formatCreatedAtDMYHM(m.createdAt);
          const createdAt = (createdAtFmt || "").replace(/"/g, '""');
          const ubicacion = (m.ubicacion || "").replace(/"/g, '""');
          const avisoSAP = (m.avisoSAP || "").replace(/"/g, '""');
          const estado = (m.estado || "").replace(/"/g, '""');
  
          csvContent += `"${createdAt}","${ubicacion}","${avisoSAP}","${estado}"\n`;
        });
  
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "resumen_marcadores.csv";
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (error) {
        console.error("Error al descargar marcadores:", error);
        alert("Hubo un problema al descargar el resumen. Inténtalo de nuevo.");
      }
    }
  
    // =========================
    // Navigation
    // =========================
    startBtn.addEventListener("click", () => {
      mainScreen.classList.add("hidden");
      galleryScreen.classList.remove("hidden");
      toolbar.style.display = "flex";
      downloadSummaryBtn.style.display = "block"; // ✅ mostrar botón fijo
      loadImage();
    });
  
    prevBtn.addEventListener("click", () => {
      saveMarkers();
      currentIndex = (currentIndex - 1 + images.length) % images.length;
      loadImage();
    });
  
    nextBtn.addEventListener("click", () => {
      saveMarkers();
      currentIndex = (currentIndex + 1) % images.length;
      loadImage();
    });
  
    function loadImage() {
      imageDisplay.src = images[currentIndex];
      imageDisplay.onload = () => {
        imageDisplay.style.width = "100%";
        imageDisplay.style.height = "100%";
        imageDisplay.style.objectFit = "contain";
      };
      loadMarkers();
    }
  
    // =========================
    // Local persistence (uses dataset)
    // =========================
    function saveMarkers() {
      const markers = Array.from(document.querySelectorAll(".marker")).map((marker) => {
        return {
          id: marker.dataset.id,
          createdAt: marker.dataset.createdAt || "",
          color: marker.style.backgroundColor,
          left: marker.style.left,
          top: marker.style.top,
          ubicacion: marker.dataset.ubicacion || "",
          avisoSAP: marker.dataset.avisoSAP || "",
        };
      });
  
      localStorage.setItem(`markers-${images[currentIndex]}`, JSON.stringify(markers));
    }
  
    function loadMarkers() {
      workspace.innerHTML = "";
      workspace.appendChild(imageDisplay);
  
      const savedMarkers =
        JSON.parse(localStorage.getItem(`markers-${images[currentIndex]}`)) || [];
  
      savedMarkers.forEach((data) => {
        const marker = createMarker(data.color, data.left, data.top, data.id, {
          ubicacion: data.ubicacion || "",
          avisoSAP: data.avisoSAP || "",
          createdAt: data.createdAt || "",
        });
        workspace.appendChild(marker);
      });
    }
  
    // =========================
    // Marker creation
    // =========================
    function createMarker(
      color,
      left,
      top,
      id = null,
      textData = { ubicacion: "", avisoSAP: "", createdAt: "" }
    ) {
      const marker = document.createElement("div");
      marker.classList.add("marker");
      marker.style.backgroundColor = color;
      marker.style.left = left;
      marker.style.top = top;
  
      marker.dataset.id = id ? id : Date.now() + Math.random().toString(16).slice(2);
  
      if (!marker.dataset.createdAt) marker.dataset.createdAt = new Date().toISOString();
      if (textData.createdAt) marker.dataset.createdAt = textData.createdAt;
  
      marker.dataset.ubicacion = textData.ubicacion || "";
      marker.dataset.avisoSAP = textData.avisoSAP || "";
  
      const infoBox = document.createElement("div");
      infoBox.classList.add("info-box");
      infoBox.innerHTML = `
        <strong>FUGA DE GRANO</strong><br>
        Ubicación: ${marker.dataset.ubicacion}<br>
        Aviso SAP: ${marker.dataset.avisoSAP}
      `;
      marker.appendChild(infoBox);
  
      marker.addEventListener("mouseenter", () => {
        infoBox.style.display = "block";
      });
  
      marker.addEventListener("mouseleave", () => {
        infoBox.style.display = "none";
      });
  
      marker.addEventListener("mousedown", (e) => {
        const rect = marker.getBoundingClientRect();
        const shiftX = e.clientX - rect.left;
        const shiftY = e.clientY - rect.top;
  
        function moveAt(pageX, pageY) {
          marker.style.left = `${pageX - shiftX}px`;
          marker.style.top = `${pageY - shiftY}px`;
        }
  
        function onMouseMove(event) {
          moveAt(event.pageX, event.pageY);
        }
  
        document.addEventListener("mousemove", onMouseMove);
  
        document.addEventListener(
          "mouseup",
          () => {
            document.removeEventListener("mousemove", onMouseMove);
            saveMarkers();
          },
          { once: true }
        );
  
        marker.ondragstart = () => false;
      });
  
      marker.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        showMarkerMenu(e.clientX, e.clientY, marker);
      });
  
      if (!marker.dataset.ubicacion || !marker.dataset.avisoSAP) {
        setTimeout(() => showMarkerForm(marker, infoBox), 100);
      }
  
      return marker;
    }
  
    // =========================
    // Marker form
    // =========================
    function showMarkerForm(marker, infoBox) {
      const ubicacionActual = marker.dataset.ubicacion || "";
      const avisoSAPActual = marker.dataset.avisoSAP || "";
  
      const form = document.createElement("div");
      form.classList.add("marker-form");
  
      form.innerHTML = `
        <strong style="display:block; margin-bottom:6px;">FUGA DE GRANO</strong>
  
        <label>Ubicación:</label><br>
        <input type="text" class="ubicacion-input" placeholder="Ubicación" value="${ubicacionActual}"><br>
  
        <label>Aviso SAP:</label><br>
        <input type="text" class="avisoSAP-input" placeholder="Aviso SAP" value="${avisoSAPActual}"><br>
  
        <div class="form-error"></div>
  
        <div class="row-buttons">
          <button type="button" class="guardar-form-btn" style="background:#28a745;">Guardar</button>
          <button type="button" class="cancelar-form-btn" style="background:#dc3545;">Cancelar</button>
        </div>
      `;
  
      marker.appendChild(form);
  
      const guardarBtn = form.querySelector(".guardar-form-btn");
      const cancelarBtn = form.querySelector(".cancelar-form-btn");
      const errorDiv = form.querySelector(".form-error");
  
      const outsideClickListener = (e) => {
        if (!form.contains(e.target) && !marker.contains(e.target)) {
          form.remove();
          document.removeEventListener("click", outsideClickListener);
        }
      };
  
      guardarBtn.addEventListener("click", async () => {
        const ubicacionInput = form.querySelector(".ubicacion-input");
        const avisoSAPInput = form.querySelector(".avisoSAP-input");
  
        const ubicacion = (ubicacionInput.value || "").trim();
        const avisoSAP = (avisoSAPInput.value || "").trim();
  
        errorDiv.style.display = "none";
        errorDiv.innerText = "";
  
        if (ubicacion === "") {
          errorDiv.innerText = "Por favor completa el campo de Ubicación.";
          errorDiv.style.display = "block";
          return;
        }
        if (avisoSAP === "") {
          errorDiv.innerText = "Por favor completa el campo de Aviso SAP.";
          errorDiv.style.display = "block";
          return;
        }
        if (!/^[A-Za-z0-9]+$/.test(avisoSAP)) {
          errorDiv.innerText =
            "El Aviso SAP debe contener solo letras y números (sin espacios ni símbolos).";
          errorDiv.style.display = "block";
          return;
        }
  
        marker.dataset.ubicacion = ubicacion;
        marker.dataset.avisoSAP = avisoSAP;
  
        infoBox.innerHTML = `
          <strong>FUGA DE GRANO</strong><br>
          Ubicación: ${ubicacion}<br>
          Aviso SAP: ${avisoSAP}
        `;
  
        await submitMarkerToFirebase(marker, ubicacion, avisoSAP);
        saveMarkers();
  
        form.remove();
        document.removeEventListener("click", outsideClickListener);
      });
  
      cancelarBtn.addEventListener("click", () => {
        form.remove();
        document.removeEventListener("click", outsideClickListener);
      });
  
      setTimeout(() => document.addEventListener("click", outsideClickListener), 100);
    }
  
    // =========================
    // Toolbar (Semáforo)
    // =========================
    toolbar.innerHTML = `
      <div class="icon" draggable="true" data-color="red" title="Marcador Rojo"></div>
      <div class="icon" draggable="true" data-color="orange" title="Marcador Naranja"></div>
    `;
  
    const icons = document.querySelectorAll(".icon");
    icons.forEach((icon) => {
      icon.addEventListener("dragstart", (e) => {
        if (e.target.dataset.color) {
          e.dataTransfer.setData("color", e.target.getAttribute("data-color"));
        }
      });
    });
  
    workspace.addEventListener("dragover", (e) => {
      e.preventDefault();
    });
  
    workspace.addEventListener("drop", (e) => {
      e.preventDefault();
      const color = e.dataTransfer.getData("color");
      if (color) {
        const marker = createMarker(
          color,
          `${e.clientX - workspace.offsetLeft}px`,
          `${e.clientY - workspace.offsetTop}px`
        );
        workspace.appendChild(marker);
        saveMarkers();
      }
    });
  
    // Botón fijo fuera del semáforo
    downloadSummaryBtn.addEventListener("click", downloadAccumulatedMarkersCSV);
  
    // =========================
    // Context menu
    // =========================
    function showMarkerMenu(x, y, marker) {
      const oldMenu = document.getElementById("marker-menu");
      if (oldMenu) oldMenu.remove();
  
      const menu = document.createElement("div");
      menu.id = "marker-menu";
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
  
      const statusChangeOption = document.createElement("div");
      statusChangeOption.innerText = "Cambio de estado";
      statusChangeOption.style.cursor = "pointer";
      statusChangeOption.style.position = "relative";
  
      const subMenu = document.createElement("div");
      subMenu.style.position = "absolute";
      subMenu.style.left = "100%";
      subMenu.style.top = "0";
      subMenu.style.backgroundColor = "white";
      subMenu.style.padding = "5px";
      subMenu.style.borderRadius = "6px";
      subMenu.style.boxShadow = "0px 0px 6px rgba(0,0,0,0.35)";
      subMenu.style.display = "none";
  
      const colors = ["red", "orange", "green"];
      colors.forEach((color) => {
        const colorOption = document.createElement("div");
        colorOption.innerText = color.charAt(0).toUpperCase() + color.slice(1);
        colorOption.style.color = color;
        colorOption.style.cursor = "pointer";
        colorOption.style.marginBottom = "5px";
        colorOption.addEventListener("click", () => {
          marker.style.backgroundColor = color;
          saveMarkers();
          menu.remove();
        });
        subMenu.appendChild(colorOption);
      });
  
      statusChangeOption.addEventListener("mouseenter", () => {
        subMenu.style.display = "block";
      });
  
      statusChangeOption.addEventListener("mouseleave", () => {
        subMenu.style.display = "none";
      });
  
      statusChangeOption.appendChild(subMenu);
      menu.appendChild(statusChangeOption);
  
      const deleteOption = document.createElement("div");
      deleteOption.innerText = "Eliminar";
      deleteOption.style.cursor = "pointer";
      deleteOption.style.marginTop = "5px";
      deleteOption.addEventListener("click", () => {
        marker.remove();
        saveMarkers();
        menu.remove();
      });
  
      menu.appendChild(deleteOption);
      document.body.appendChild(menu);
  
      document.addEventListener(
        "click",
        (e) => {
          if (!menu.contains(e.target)) menu.remove();
        },
        { once: true }
      );
    }
  
    loadImage();
  });
  