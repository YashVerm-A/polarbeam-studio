/* CutOut — U²-Netp background removal in the browser */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const SAMPLE_URL = "assets/sample-portrait.jpg";
  const MODEL_URL = "model/u2netp.onnx";
  const INPUT_SIZE = 320;
  const MAX_BYTES = 15 * 1024 * 1024;
  const MAX_OUTPUT_EDGE = 2600;
  const MEAN = [0.485, 0.456, 0.406];
  const STD = [0.229, 0.224, 0.225];
  const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

  const els = {
    menuBtn: $("#menu-btn"),
    siteNav: $("#site-nav"),
    dropzone: $("#dropzone"),
    fileInput: $("#file-input"),
    fileName: $("#file-name"),
    fileDims: $("#file-dims"),
    removeBtn: $("#remove-btn"),
    progressBox: $("#progress-box"),
    progressLabel: $("#progress-label"),
    progressValue: $("#progress-value"),
    progressFill: $("#progress-fill"),
    resultControls: $("#result-controls"),
    downloadBtn: $("#download-btn"),
    modelNote: $("#model-note"),
    notice: $("#notice"),
    statusChip: $("#status-chip"),
    statusText: $("#status-text"),
    viewToggle: $("#view-toggle"),
    viewCutout: $("#view-cutout"),
    viewOriginal: $("#view-original"),
    stageFrame: $("#stage-frame"),
    stageImg: $("#stage-img"),
    stageBadge: $("#stage-badge"),
    stageCaption: $("#stage-caption"),
    timing: $("#timing"),
    swatches: $$(".swatch"),
    toast: $("#toast"),
    liveStatus: $("#live-status"),
    year: $("#year"),
  };

  if (!els.dropzone) return;

  const state = {
    source: null,
    sourceObjectUrl: null,
    session: null,
    sessionPromise: null,
    result: null,
    resultBlob: null,
    resultUrl: null,
    view: "original",
    background: "transparent",
    busy: false,
    loadSeq: 0,
    runSeq: 0,
    toastTimer: 0,
  };

  /* ---------- helpers ---------- */

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
    const mb = kb / 1024;
    return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  }

  function setStatus(kind, text) {
    els.statusChip.classList.toggle("is-working", kind === "working");
    els.statusChip.classList.toggle("is-error", kind === "error");
    els.statusText.textContent = text;
  }

  function showNotice(message) {
    els.notice.hidden = !message;
    els.notice.textContent = message || "";
  }

  function announce(message) {
    els.liveStatus.textContent = "";
    window.setTimeout(() => {
      els.liveStatus.textContent = message;
    }, 30);
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2800);
  }

  function setProgress(label, value) {
    els.progressBox.hidden = false;
    els.progressLabel.textContent = label;
    els.progressValue.textContent = `${Math.round(value)}%`;
    els.progressFill.style.width = `${Math.min(100, Math.max(0, value))}%`;
  }

  function hideProgress() {
    els.progressBox.hidden = true;
    els.progressBox.classList.remove("is-running");
    els.progressFill.style.width = "0%";
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("The image could not be decoded."));
      image.src = url;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((blob) => resolve(blob), type, quality);
      } catch (error) {
        reject(error);
      }
    });
  }

  function baseName(name) {
    return (
      (name || "photo")
        .replace(/\.[^.]+$/, "")
        .replace(/[^\w.-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "photo"
    );
  }

  /* ---------- model ---------- */

  function configureRuntime() {
    if (!window.ort) return false;
    window.ort.env.wasm.wasmPaths = new URL("vendor/", window.location.href).href;
    window.ort.env.wasm.numThreads = 1;
    window.ort.env.logLevel = "error";
    return true;
  }

  async function fetchModelBytes(onProgress) {
    const response = await fetch(MODEL_URL, { cache: "force-cache" });
    if (!response.ok) throw new Error(`The model request failed (${response.status}).`);
    const total = Number(response.headers.get("content-length")) || 0;

    if (!response.body || !response.body.getReader) {
      const buffer = await response.arrayBuffer();
      onProgress(80);
      return buffer;
    }

    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total) onProgress(Math.min(80, Math.round((received / total) * 80)));
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    onProgress(80);
    return bytes.buffer;
  }

  async function loadModel() {
    if (state.session) return state.session;
    if (state.sessionPromise) return state.sessionPromise;

    state.sessionPromise = (async () => {
      if (!window.ort) {
        throw new Error("The ONNX runtime did not load. Check the vendor files and reload.");
      }
      setProgress("Downloading model", 2);
      const bytes = await fetchModelBytes((pct) => setProgress("Downloading model", pct));
      setProgress("Starting runtime", 84);
      const session = await window.ort.InferenceSession.create(bytes, {
        executionProviders: ["wasm"],
      });
      state.session = session;
      els.modelNote.textContent = "Model loaded · 4.4 MB ONNX · cached in this tab.";
      setProgress("Model ready", 100);
      return session;
    })();

    try {
      return await state.sessionPromise;
    } finally {
      state.sessionPromise = null;
    }
  }

  /* ---------- inference ---------- */

  function buildTensor(image) {
    const canvas = document.createElement("canvas");
    canvas.width = INPUT_SIZE;
    canvas.height = INPUT_SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
    ctx.drawImage(image, 0, 0, INPUT_SIZE, INPUT_SIZE);
    const pixels = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;

    let maxValue = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > maxValue) maxValue = pixels[i];
      if (pixels[i + 1] > maxValue) maxValue = pixels[i + 1];
      if (pixels[i + 2] > maxValue) maxValue = pixels[i + 2];
    }
    const denominator = maxValue || 255;
    const area = INPUT_SIZE * INPUT_SIZE;
    const input = new Float32Array(area * 3);

    for (let i = 0; i < area; i += 1) {
      const r = pixels[i * 4] / denominator;
      const g = pixels[i * 4 + 1] / denominator;
      const b = pixels[i * 4 + 2] / denominator;
      input[i] = (r - MEAN[0]) / STD[0];
      input[area + i] = (g - MEAN[1]) / STD[1];
      input[area * 2 + i] = (b - MEAN[2]) / STD[2];
    }

    return new window.ort.Tensor("float32", input, [1, 3, INPUT_SIZE, INPUT_SIZE]);
  }

  function maskCanvas(mask) {
    const height = mask.dims[mask.dims.length - 2];
    const width = mask.dims[mask.dims.length - 1];
    const data = mask.data;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < data.length; i += 1) {
      const value = data[i];
      if (value < min) min = value;
      if (value > max) max = value;
    }
    const range = max - min || 1;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const imageData = ctx.createImageData(width, height);
    for (let i = 0; i < width * height; i += 1) {
      const alpha = Math.round(Math.min(1, Math.max(0, (data[i] - min) / range)) * 255);
      imageData.data[i * 4] = 255;
      imageData.data[i * 4 + 1] = 255;
      imageData.data[i * 4 + 2] = 255;
      imageData.data[i * 4 + 3] = alpha;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  async function buildCutout(image, mask) {
    const sourceWidth = image.naturalWidth;
    const sourceHeight = image.naturalHeight;
    const scale = Math.min(1, MAX_OUTPUT_EDGE / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const alpha = maskCanvas(mask);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(alpha, 0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";

    const blob = await canvasToBlob(canvas, "image/png");
    if (!blob) throw new Error("The browser could not create the PNG.");

    return { canvas, blob, width, height, scaled: scale < 1 };
  }

  async function removeBackground() {
    if (!state.source || state.busy) return;

    state.busy = true;
    const run = ++state.runSeq;
    els.removeBtn.disabled = true;
    els.downloadBtn.disabled = true;
    els.stageFrame.setAttribute("aria-busy", "true");
    setStatus("working", "Working");
    showNotice("");
    hideProgress();
    const wallStart = performance.now();

    try {
      if (!configureRuntime()) {
        throw new Error(
          "This browser could not start WebAssembly. Try a current Chrome, Edge, Firefox, or Safari.",
        );
      }

      setProgress("Preparing", 1);
      const session = await loadModel();
      if (run !== state.runSeq) return;

      const inputName = session.inputNames[0];
      const outputName = session.outputNames[0];
      if (!inputName || !outputName) throw new Error("The model has no input or output.");

      setStatus("working", "Segmenting");
      setProgress("Running U²-Netp", 100);
      els.progressBox.classList.add("is-running");
      await new Promise((resolve) => window.setTimeout(resolve, 30));

      const inferenceStart = performance.now();
      const tensor = buildTensor(state.source.image);
      const outputs = await session.run({ [inputName]: tensor });
      if (run !== state.runSeq) return;
      const mask = outputs[outputName];
      if (!mask || !mask.dims || !mask.data) throw new Error("The model returned no mask.");

      const cutout = await buildCutout(state.source.image, mask);
      if (run !== state.runSeq) return;
      const inferenceMs = Math.round(performance.now() - inferenceStart);

      if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
      state.result = cutout;
      state.resultBlob = cutout.blob;
      state.resultUrl = URL.createObjectURL(cutout.blob);
      state.view = "cutout";

      els.stageImg.src = state.resultUrl;
      els.stageImg.alt = "The subject isolated on a transparent background";
      els.stageImg.classList.add("is-cutout");
      els.stageBadge.hidden = false;
      els.resultControls.hidden = false;
      els.viewToggle.hidden = false;
      els.viewCutout.classList.add("is-active");
      els.viewOriginal.classList.remove("is-active");
      els.viewCutout.setAttribute("aria-pressed", "true");
      els.viewOriginal.setAttribute("aria-pressed", "false");
      els.downloadBtn.disabled = false;
      els.stageCaption.textContent = `Cutout ready — ${cutout.width} × ${cutout.height} px PNG. Choose a background for download.`;
      els.timing.textContent = `${(inferenceMs / 1000).toFixed(2)} s / U²-Netp`;

      hideProgress();
      setStatus("done", "Done");
      setBackground("transparent");
      announce("Background removed. The transparent PNG is ready to download.");

      if (cutout.scaled) {
        showNotice(
          "This photo was larger than 2600 px. The demo capped the output to keep the tab responsive.",
        );
      } else {
        showNotice("");
      }
    } catch (error) {
      if (run !== state.runSeq) return;
      hideProgress();
      setStatus("error", "Error");
      showNotice(error.message || "The model could not process this image. Try another photo.");
      announce("Background removal failed.");
    } finally {
      if (run === state.runSeq) {
        state.busy = false;
        els.removeBtn.disabled = false;
        els.stageFrame.setAttribute("aria-busy", "false");
        if (state.resultBlob) els.downloadBtn.disabled = false;
      }
    }
  }

  /* ---------- source and view ---------- */

  function setBackground(background) {
    state.background = background;
    els.swatches.forEach((button) => {
      const active = button.dataset.bg === background;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const solid = background !== "transparent";
    els.stageFrame.classList.toggle("bg-solid", solid);
    if (solid) els.stageFrame.style.setProperty("--stage-bg", background);
  }

  function setView(view) {
    if (view === "cutout" && !state.resultUrl) return;
    state.view = view;
    const cutout = view === "cutout";
    els.stageImg.src = cutout ? state.resultUrl : state.source.url;
    els.stageImg.alt = cutout
      ? "The subject isolated on a transparent background"
      : state.source.alt;
    els.stageImg.classList.toggle("is-cutout", cutout);
    els.viewCutout.classList.toggle("is-active", cutout);
    els.viewOriginal.classList.toggle("is-active", !cutout);
    els.viewCutout.setAttribute("aria-pressed", String(cutout));
    els.viewOriginal.setAttribute("aria-pressed", String(!cutout));
    els.stageCaption.textContent = cutout
      ? `Cutout — ${state.result.width} × ${state.result.height} px PNG. Choose a background for download.`
      : "Original photo. Switch back to the cutout to see the transparent version.";
  }

  function commitSource(image, options) {
    const { name, size, url, isObjectUrl, alt } = options;

    if (state.sourceObjectUrl) URL.revokeObjectURL(state.sourceObjectUrl);
    if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);

    state.source = {
      image,
      name,
      size,
      url,
      alt: alt || "Uploaded photo",
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
    state.sourceObjectUrl = isObjectUrl ? url : null;
    state.result = null;
    state.resultBlob = null;
    state.resultUrl = null;
    state.view = "original";
    state.busy = false;

    els.fileName.textContent = name;
    els.fileDims.textContent = `${image.naturalWidth} × ${image.naturalHeight} px · ${formatBytes(size)}`;
    els.stageImg.src = url;
    els.stageImg.alt = state.source.alt;
    els.stageImg.classList.remove("is-cutout");
    els.stageBadge.hidden = true;
    els.resultControls.hidden = true;
    els.viewToggle.hidden = true;
    els.viewCutout.classList.remove("is-active");
    els.viewOriginal.classList.remove("is-active");
    els.downloadBtn.disabled = true;
    els.removeBtn.disabled = false;
    els.stageCaption.textContent = "Press “Remove background” to segment this photo.";
    els.timing.textContent = "U²-Netp / 320 × 320";
    hideProgress();
    showNotice("");
    setBackground("transparent");
    setStatus("ready", "Ready");
  }

  async function loadSample() {
    const token = ++state.loadSeq;
    els.removeBtn.disabled = true;
    setStatus("working", "Loading sample");
    try {
      const image = await loadImage(SAMPLE_URL);
      if (token !== state.loadSeq) return;
      commitSource(image, {
        name: "sample-portrait.jpg",
        size: 88943,
        url: SAMPLE_URL,
        isObjectUrl: false,
        alt: "Sample portrait against a yellow background",
      });
      setStatus("ready", "Ready");
    } catch (error) {
      if (token !== state.loadSeq) return;
      setStatus("error", "Sample failed");
      showNotice("The sample could not be loaded. Upload a photo instead.");
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (state.busy) {
      toast("Wait for the current cutout to finish.");
      return;
    }
    if (file.size > MAX_BYTES) {
      const message = `That photo is ${formatBytes(file.size)}. The demo limit is 15 MB.`;
      showNotice(message);
      toast(message);
      announce(message);
      return;
    }
    const type = (file.type || "").toLowerCase();
    if (type && !ACCEPTED.includes(type)) {
      const message = "Use a JPEG, PNG, or WebP image. HEIC and RAW files are not supported here.";
      showNotice(message);
      toast(message);
      announce(message);
      return;
    }

    const token = ++state.loadSeq;
    els.removeBtn.disabled = true;
    setStatus("working", "Reading photo");
    const url = URL.createObjectURL(file);
    let image;
    try {
      image = await loadImage(url);
    } catch (error) {
      URL.revokeObjectURL(url);
      if (token !== state.loadSeq) return;
      setStatus("error", "Unreadable file");
      showNotice("That file could not be opened as an image. Try a JPEG, PNG, or WebP.");
      if (state.source) els.removeBtn.disabled = false;
      return;
    }
    if (token !== state.loadSeq) {
      URL.revokeObjectURL(url);
      return;
    }
    commitSource(image, {
      name: file.name || "photo",
      size: file.size,
      url,
      isObjectUrl: true,
      alt: "Uploaded photo",
    });
  }

  async function downloadResult() {
    if (!state.result || !state.resultBlob) return;
    let blob = state.resultBlob;

    if (state.background !== "transparent") {
      const canvas = document.createElement("canvas");
      canvas.width = state.result.width;
      canvas.height = state.result.height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = state.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(state.result.canvas, 0, 0);
      const composed = await canvasToBlob(canvas, "image/png");
      if (composed) blob = composed;
    }

    const name = `${baseName(state.source.name)}-cutout.png`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`Downloading ${name}`);
  }

  /* ---------- UI wiring ---------- */

  function closeMenu() {
    if (!document.body.classList.contains("nav-open")) return;
    document.body.classList.remove("nav-open");
    els.menuBtn.setAttribute("aria-expanded", "false");
  }

  function wireMenu() {
    if (!els.menuBtn || !els.siteNav) return;
    els.menuBtn.addEventListener("click", () => {
      const open = document.body.classList.toggle("nav-open");
      els.menuBtn.setAttribute("aria-expanded", String(open));
    });
    els.siteNav.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  function wireDropzone() {
    ["dragenter", "dragover"].forEach((type) => {
      els.dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        if (!state.busy) els.dropzone.classList.add("is-drag");
      });
    });
    ["dragleave", "dragend", "drop"].forEach((type) => {
      els.dropzone.addEventListener(type, () => {
        els.dropzone.classList.remove("is-drag");
      });
    });
    els.dropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) handleFile(file);
    });
    els.fileInput.addEventListener("change", () => {
      const file = els.fileInput.files && els.fileInput.files[0];
      els.fileInput.value = "";
      if (file) handleFile(file);
    });
    ["dragover", "drop"].forEach((type) => {
      window.addEventListener(type, (event) => {
        if (!els.dropzone.contains(event.target)) event.preventDefault();
      });
    });
  }

  function init() {
    if (els.year) els.year.textContent = String(new Date().getFullYear());
    wireMenu();
    wireDropzone();

    els.removeBtn.addEventListener("click", removeBackground);
    els.downloadBtn.addEventListener("click", downloadResult);
    els.swatches.forEach((button) => {
      button.addEventListener("click", () => setBackground(button.dataset.bg));
    });
    els.viewCutout.addEventListener("click", () => setView("cutout"));
    els.viewOriginal.addEventListener("click", () => setView("original"));

    els.removeBtn.disabled = true;
    loadSample();
  }

  init();
})();
