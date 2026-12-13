/* PixelPress — in-browser image optimizer */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const MAX_BYTES = 25 * 1024 * 1024;
  const MAX_PIXELS = 33_000_000;
  const SAMPLE_URL = "assets/sample-studio.svg";
  const LABELS = {
    "image/webp": "WebP",
    "image/avif": "AVIF",
    "image/jpeg": "JPEG",
    "image/png": "PNG",
  };
  const EXTENSIONS = {
    "image/webp": "webp",
    "image/avif": "avif",
    "image/jpeg": "jpg",
    "image/png": "png",
  };
  const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

  const els = {
    menuBtn: $("#menu-btn"),
    siteNav: $("#site-nav"),
    heroSaving: $("#hero-saving"),
    heroSourceSize: $("#hero-source-size"),
    heroOutputSize: $("#hero-output-size"),
    heroSavedSize: $("#hero-saved-size"),
    sampleBtn: $("#sample-btn"),
    resetBtn: $("#reset-btn"),
    dropzone: $("#dropzone"),
    fileInput: $("#file-input"),
    compare: $("#compare"),
    compareRange: $("#compare-range"),
    compareValue: $("#compare-value"),
    compareBusy: $("#compare-busy"),
    imgBefore: $("#img-before"),
    imgAfter: $("#img-after"),
    fileName: $("#file-name"),
    fileDims: $("#file-dims"),
    statusChip: $("#status-chip"),
    statusText: $("#status-text"),
    quality: $("#quality"),
    qualityValue: $("#quality-value"),
    maxWidth: $("#max-width"),
    formatHint: $("#format-hint"),
    statOriginal: $("#stat-original"),
    statOutput: $("#stat-output"),
    statSaving: $("#stat-saving"),
    statTime: $("#stat-time"),
    savingFill: $("#saving-fill"),
    savingCopy: $("#saving-copy"),
    downloadBtn: $("#download-btn"),
    notice: $("#notice"),
    liveStatus: $("#live-status"),
    toast: $("#toast"),
    year: $("#year"),
  };

  if (!els.dropzone) return;

  const state = {
    image: null,
    source: null,
    sourceUrl: null,
    output: null,
    outputUrl: null,
    loadSeq: 0,
    encodeSeq: 0,
    debounce: 0,
    toastTimer: 0,
    webp: true,
    avif: true,
    heroDone: false,
    isSample: false,
    loadingSample: false,
  };

  /* ---------- small helpers ---------- */

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "—";
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
    const mb = kb / 1024;
    return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  }

  function formatLabel(type) {
    return LABELS[type] || "IMAGE";
  }

  function extensionFor(type) {
    return EXTENSIONS[type] || "img";
  }

  function formatName() {
    const checked = $('input[name="format"]:checked');
    return checked ? checked.value : "image/webp";
  }

  function downloadName() {
    if (!state.output || !state.source) return "photo-optimized";
    const base =
      state.source.name
        .replace(/\.[^.]+$/, "")
        .replace(/[^\w.-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "photo";
    return `${base}-${state.output.width}x${state.output.height}.${extensionFor(state.output.format)}`;
  }

  function setStatus(kind, text) {
    els.statusChip.classList.toggle("is-working", kind === "working");
    els.statusChip.classList.toggle("is-error", kind === "error");
    els.statusText.textContent = text;
  }

  function setBusy(busy) {
    els.compareBusy.hidden = !busy;
    if (busy) {
      els.savingCopy.textContent = "Encoding…";
    }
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

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image could not be decoded"));
      img.src = url;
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

  /* ---------- format support ---------- */

  async function probeFormat(type) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 2;
      canvas.height = 2;
      const blob = await canvasToBlob(canvas, type, 0.8);
      return Boolean(blob) && blob.type === type;
    } catch (error) {
      return false;
    }
  }

  function markUnsupported(value, note) {
    const input = $(`input[name="format"][value="${value}"]`);
    if (!input) return;
    input.disabled = true;
    const label = input.closest(".format-option");
    if (label) {
      label.classList.add("is-disabled");
      const small = label.querySelector("small");
      if (small) small.textContent = note;
    }
  }

  async function probeFormats() {
    const [webp, avif, jpeg] = await Promise.all([
      probeFormat("image/webp"),
      probeFormat("image/avif"),
      probeFormat("image/jpeg"),
    ]);
    state.webp = webp;
    state.avif = avif;

    if (!webp) {
      markUnsupported("image/webp", "Not supported");
      const checked = $('input[name="format"]:checked');
      if (checked && checked.value === "image/webp") {
        const fallback = $('input[name="format"][value="image/jpeg"]');
        if (fallback) fallback.checked = true;
      }
    }
    if (!avif) markUnsupported("image/avif", "Not supported");
    if (!jpeg) {
      showNotice(
        "This browser cannot encode images. Try a current version of Chrome, Edge, Firefox, or Safari.",
      );
    }
    updateFormatHint();
  }

  function updateFormatHint() {
    const value = formatName();
    const input = $(`input[name="format"][value="${value}"]`);
    if (input && input.disabled) {
      els.formatHint.textContent = "This format is not available in this browser. Choose another.";
      return;
    }
    const hints = {
      "image/webp": "WebP is supported in every modern browser. The browser encodes it locally.",
      "image/avif":
        "AVIF is the smallest option, but encoding can take a moment. Preview before publishing.",
      "image/jpeg": "JPEG is universal. Any transparency is flattened onto white.",
    };
    els.formatHint.textContent = hints[value] || "";
  }

  /* ---------- sample ---------- */

  async function buildSampleFile() {
    const response = await fetch(SAMPLE_URL, { cache: "force-cache" });
    if (!response.ok) throw new Error("Sample image is unavailable");
    const svgText = await response.text();
    const svgUrl = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
    try {
      const img = await loadImage(svgUrl);
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 1200;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#d8c7b1";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
      if (!blob) throw new Error("Sample could not be rasterized");
      return new File([blob], "sample-studio.jpg", { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }

  async function buildFallbackSample() {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    const wall = ctx.createLinearGradient(0, 0, 1600, 1200);
    wall.addColorStop(0, "#f2e8d8");
    wall.addColorStop(0.55, "#d6c4ad");
    wall.addColorStop(1, "#ab9379");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 1600, 1200);

    ctx.fillStyle = "#b39b7d";
    ctx.fillRect(0, 850, 1600, 350);
    ctx.fillStyle = "#e7cfad";
    ctx.beginPath();
    ctx.ellipse(820, 640, 170, 220, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9b7555";
    ctx.fillRect(780, 820, 80, 30);
    ctx.fillStyle = "#f0c54d";
    ctx.beginPath();
    ctx.arc(1180, 940, 60, 0, Math.PI * 2);
    ctx.fill();

    const blob = await canvasToBlob(canvas, "image/jpeg", 0.9);
    if (!blob) throw new Error("Fallback sample could not be created");
    return new File([blob], "sample-studio.jpg", { type: "image/jpeg" });
  }

  async function loadSample() {
    if (state.loadingSample) return;
    state.loadingSample = true;
    const token = ++state.loadSeq;
    els.sampleBtn.disabled = true;
    els.resetBtn.disabled = true;
    setStatus("working", "Preparing sample");
    setBusy(true);

    try {
      let file;
      try {
        file = await buildSampleFile();
      } catch (error) {
        file = await buildFallbackSample();
      }
      if (token !== state.loadSeq) return;
      await setSource(file, { isSample: true, token });
    } catch (error) {
      if (token !== state.loadSeq) return;
      setStatus("error", "Sample failed");
      setBusy(false);
      showNotice("The sample could not be loaded. Upload a photo instead.");
    } finally {
      state.loadingSample = false;
      els.sampleBtn.disabled = false;
      els.resetBtn.disabled = false;
    }
  }

  /* ---------- source ---------- */

  async function setSource(file, { isSample = false, token = null } = {}) {
    let url;
    try {
      url = URL.createObjectURL(file);
    } catch (error) {
      return false;
    }

    let img;
    try {
      img = await loadImage(url);
    } catch (error) {
      URL.revokeObjectURL(url);
      if (token === null || token === state.loadSeq) {
        setStatus("error", "Unreadable file");
        setBusy(false);
        showNotice("That file could not be opened as an image. Try a JPEG, PNG, or WebP.");
        announce("That file could not be opened as an image.");
      }
      return false;
    }

    if (token !== null && token !== state.loadSeq) {
      URL.revokeObjectURL(url);
      return false;
    }

    const oldSourceUrl = state.sourceUrl;
    const oldOutputUrl = state.outputUrl;

    state.source = {
      file,
      name: file.name || "photo.jpg",
      size: file.size,
      type: file.type,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
    state.image = img;
    state.sourceUrl = url;
    state.output = null;
    state.outputUrl = null;
    state.isSample = isSample;

    els.imgBefore.src = url;
    els.imgAfter.src = url;
    els.fileName.textContent = state.source.name;
    els.fileDims.textContent = `${img.naturalWidth} × ${img.naturalHeight} px · ${formatBytes(file.size)}`;

    els.statOriginal.textContent = formatBytes(file.size);
    els.statOutput.textContent = "—";
    els.statSaving.textContent = "—";
    els.statTime.textContent = "—";
    els.savingFill.style.width = "0%";
    els.downloadBtn.disabled = true;
    showNotice("");

    if (oldSourceUrl) URL.revokeObjectURL(oldSourceUrl);
    if (oldOutputUrl) URL.revokeObjectURL(oldOutputUrl);

    encode();
    return true;
  }

  async function handleFile(file) {
    if (!file) return;

    if (file.size > MAX_BYTES) {
      const message = `That photo is ${formatBytes(file.size)}. The demo limit is 25 MB.`;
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
    setStatus("working", "Reading photo");
    setBusy(true);
    await setSource(file, { token });
  }

  /* ---------- encode ---------- */

  async function encode() {
    if (!state.image || !state.source) return;

    const seq = ++state.encodeSeq;
    const format = formatName();
    const quality = Number(els.quality.value);
    const maxEdge = Number(els.maxWidth.value) || 0;
    const sourceWidth = state.image.naturalWidth;
    const sourceHeight = state.image.naturalHeight;
    const srcBytes = state.source.size;

    setStatus("working", "Encoding");
    setBusy(true);
    els.downloadBtn.disabled = true;
    await new Promise((resolve) => window.setTimeout(resolve, 16));

    let scale = 1;
    if (maxEdge && Math.max(sourceWidth, sourceHeight) > maxEdge) {
      scale = maxEdge / Math.max(sourceWidth, sourceHeight);
    }
    let memoryGuard = false;
    if (sourceWidth * sourceHeight * scale * scale > MAX_PIXELS) {
      scale = Math.sqrt(MAX_PIXELS / (sourceWidth * sourceHeight));
      memoryGuard = true;
    }

    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: format !== "image/jpeg" });
    if (!ctx) {
      setStatus("error", "Encode failed");
      setBusy(false);
      showNotice("This browser could not create a canvas for encoding. Try another photo.");
      return;
    }
    if (format === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(state.image, 0, 0, width, height);

    let blob;
    const started = performance.now();
    try {
      blob = await canvasToBlob(canvas, format, quality / 100);
    } catch (error) {
      blob = null;
    }
    const ms = Math.max(0, Math.round(performance.now() - started));

    if (seq !== state.encodeSeq) return;

    if (!blob || !blob.size) {
      setStatus("error", "Encode failed");
      setBusy(false);
      showNotice("The browser returned an empty file. Try a smaller photo or a different format.");
      announce("Encoding failed.");
      return;
    }

    const actual = blob.type || format;
    const oldOutputUrl = state.outputUrl;
    const outputUrl = URL.createObjectURL(blob);
    state.outputUrl = outputUrl;
    state.output = {
      url: outputUrl,
      blob,
      format: actual,
      requested: format,
      width,
      height,
      bytes: blob.size,
      ms,
    };

    els.imgAfter.src = outputUrl;
    if (oldOutputUrl) URL.revokeObjectURL(oldOutputUrl);
    els.downloadBtn.disabled = false;

    const savedBytes = srcBytes - blob.size;
    const pct = srcBytes > 0 ? Math.round((savedBytes / srcBytes) * 100) : 0;
    const savedLabel = pct > 0 ? `\u2212${pct}%` : pct < 0 ? `+${Math.abs(pct)}%` : "0%";

    els.statOriginal.textContent = formatBytes(srcBytes);
    els.statOutput.textContent = formatBytes(blob.size);
    els.statSaving.textContent = savedLabel;
    els.statTime.textContent = `${ms} ms`;
    els.savingFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;

    if (pct > 0) {
      els.savingCopy.textContent = `Saved ${formatBytes(savedBytes)} — ${pct}% smaller than the original. ${width} × ${height} px ${formatLabel(actual)} at quality ${quality}.`;
      announce(`Optimized image ready. Saved ${pct} percent.`);
    } else if (pct < 0) {
      els.savingCopy.textContent = `The output is ${formatBytes(Math.abs(savedBytes))} larger than the original. Try a lower quality or a different format.`;
      announce(`The output is ${Math.abs(pct)} percent larger than the original.`);
    } else {
      els.savingCopy.textContent = `Same size as the original. Try a lower quality, a smaller edge, or another format.`;
      announce("Optimized image ready. The size is unchanged.");
    }

    if (memoryGuard) {
      showNotice(
        "Huge photo detected. PixelPress capped the working canvas at 33 megapixels to stay inside browser memory limits.",
      );
    } else if (actual !== format) {
      showNotice(
        `This browser saved ${formatLabel(actual)} instead of ${formatLabel(format)}. The sizes above reflect the ${formatLabel(actual)} file.`,
      );
    } else {
      showNotice("");
    }

    setBusy(false);
    setStatus("done", "Done");

    if (state.isSample && !state.heroDone) {
      state.heroDone = true;
      els.heroSourceSize.textContent = formatBytes(srcBytes);
      els.heroOutputSize.textContent = formatBytes(blob.size);
      els.heroSaving.textContent = pct > 0 ? `\u2212${pct}%` : "0%";
      els.heroSavedSize.textContent = pct > 0 ? formatBytes(savedBytes) : "—";
    }
  }

  function scheduleEncode() {
    window.clearTimeout(state.debounce);
    state.debounce = window.setTimeout(encode, 240);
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

  function wireCompare() {
    const sync = () => {
      const value = Number(els.compareRange.value);
      els.compare.style.setProperty("--split", `${value}%`);
      els.compareValue.textContent = `${value} / ${100 - value}`;
    };
    els.compareRange.addEventListener("input", sync);
    sync();
  }

  function wireFormats() {
    $$('input[name="format"]').forEach((input) => {
      input.addEventListener("change", () => {
        updateFormatHint();
        encode();
      });
    });
    els.quality.addEventListener("input", () => {
      els.qualityValue.textContent = els.quality.value;
      scheduleEncode();
    });
    els.maxWidth.addEventListener("change", encode);
  }

  function wireDropzone() {
    ["dragenter", "dragover"].forEach((type) => {
      els.dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        els.dropzone.classList.add("is-drag");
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

  function wireDownloads() {
    els.downloadBtn.addEventListener("click", () => {
      if (!state.output) return;
      const name = downloadName();
      const link = document.createElement("a");
      link.href = state.output.url;
      link.download = name;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast(`Downloading ${name}`);
    });
  }

  function init() {
    if (els.year) els.year.textContent = String(new Date().getFullYear());
    wireMenu();
    wireCompare();
    wireFormats();
    wireDropzone();
    wireDownloads();

    els.sampleBtn.addEventListener("click", loadSample);
    els.resetBtn.addEventListener("click", loadSample);

    updateFormatHint();
    probeFormats()
      .catch(() => {})
      .then(() => loadSample());
  }

  init();
})();
