(() => {
  "use strict";

  const STORAGE_KEY = "leadflow.runs.v1";
  const MAX_RUNS = 10;
  const BUDGETS = ["Under ₹50k", "₹50k–1L", "₹1–3L", "₹3L+"];
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const els = {
    header: $(".site-header"),
    menuBtn: $("#menu-btn"),
    nav: $("#site-nav"),
    form: $("#lead-form"),
    name: $("#lf-name"),
    email: $("#lf-email"),
    company: $("#lf-company"),
    budget: $("#lf-budget"),
    message: $("#lf-message"),
    runBtn: $("#run-btn"),
    runBtnLabel: $("#run-btn .btn-label"),
    runTitle: $("#run-title"),
    runState: $("#run-state"),
    runTime: $("#run-time"),
    steps: $$(".step"),
    tabs: $$(".tab"),
    panels: $$(".tab-panel"),
    outputBadge: $("#output-badge"),
    copyOutput: $("#copy-output"),
    runsTable: $(".runs-table"),
    runsBody: $("#runs-body"),
    emptyRuns: $("#empty-runs"),
    resetBtn: $("#reset-runs"),
    copyCode: $("#copy-code"),
    code: $("#apps-script-code"),
    toast: $("#toast"),
    year: $("#year"),
  };

  const state = {
    runs: [],
    previewRun: null,
    outputs: null,
    outputTab: "sheet",
    running: false,
    resetArmed: false,
    resetTimer: null,
    toastTimer: null,
  };

  const TAB_NAMES = {
    sheet: "sheet row",
    email: "email",
    whatsapp: "WhatsApp message",
    webhook: "webhook JSON",
  };

  const ROUTES = {
    "₹3L+": { queue: "Founder", sla: "15 min" },
    "₹1–3L": { queue: "Studio", sla: "1 hour" },
    "₹50k–1L": { queue: "Sales", sla: "4 hours" },
    "Under ₹50k": { queue: "Nurture", sla: "48 hours" },
  };

  /* ---------- utilities ---------- */

  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ESC_MAP[char]);
  const uid = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : `run-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const nowIso = () => new Date().toISOString();
  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion() ? 0 : ms));

  function routeFor(budget) {
    return ROUTES[budget] || ROUTES["Under ₹50k"];
  }

  function relativeTime(value) {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return "—";
    const minutes = Math.floor((Date.now() - time) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  }

  function fullTime(value) {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return "—";
    return new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function clockTime(value) {
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return "—";
    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }

  function sheetTime(value) {
    return fullTime(value).replace(",", " ·");
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => els.toast.classList.remove("show"), 3200);
  }

  /* ---------- data ---------- */

  function seedRuns() {
    const now = Date.now();
    const at = (minutes) => new Date(now - minutes * 60000).toISOString();

    return [
      {
        id: uid(),
        name: "Ananya Rao",
        email: "ananya@raoarchitects.example",
        company: "Rao Architects",
        budget: "₹1–3L",
        message: "Need a portfolio site plus enquiry tracking for Instagram DMs.",
        at: at(8),
        status: "success",
      },
      {
        id: uid(),
        name: "Imran Qureshi",
        email: "hello@qureshimotors.example",
        company: "Qureshi Motors",
        budget: "Under ₹50k",
        message: "Want a simple service booking form that emails the workshop.",
        at: at(194),
        status: "success",
      },
      {
        id: uid(),
        name: "Neha Kulkarni",
        email: "neha@kulkarniclinics.example",
        company: "Kulkarni Clinics",
        budget: "₹50k–1L",
        message: "Two clinics, one phone. Need enquiries routed to the right front desk.",
        at: at(1520),
        status: "success",
      },
    ];
  }

  function normalizeRun(raw) {
    if (!raw || typeof raw !== "object" || !raw.name || !raw.email) return null;
    return {
      id: String(raw.id || uid()),
      name: String(raw.name).trim(),
      email: String(raw.email).trim(),
      company: String(raw.company || "").trim(),
      budget: BUDGETS.includes(raw.budget) ? raw.budget : "Under ₹50k",
      message: String(raw.message || "").trim(),
      at: raw.at || nowIso(),
      status: "success",
    };
  }

  function loadRuns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed && parsed.runs;
      if (!Array.isArray(list)) return null;
      return list.map(normalizeRun).filter(Boolean).slice(0, MAX_RUNS);
    } catch {
      return null;
    }
  }

  function saveRuns() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ runs: state.runs, savedAt: nowIso() }));
    } catch {
      /* Keep working in memory when storage is unavailable. */
    }
  }

  /* ---------- output generation ---------- */

  function buildOutputs(lead) {
    const at = lead.at || nowIso();
    const route = routeFor(lead.budget);
    const company = lead.company || "—";
    const sheetHeaders = [
      "received_at",
      "name",
      "email",
      "company",
      "budget",
      "message",
      "owner",
      "status",
    ];
    const sheetValues = [
      sheetTime(at),
      lead.name,
      lead.email,
      company,
      lead.budget,
      lead.message,
      route.queue,
      "new",
    ];

    const emailSubject = `[${route.queue}] ${lead.name} · ${lead.budget}${lead.company ? ` · ${lead.company}` : ""}`;
    const emailBody = [
      "New enquiry from the website.",
      "",
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      `Company: ${company}`,
      `Budget: ${lead.budget}`,
      "",
      lead.message,
      "",
      `Routing: ${route.queue} queue · ${route.sla} SLA`,
      "Source: LeadFlow demo",
    ].join("\n");

    const whatsappText = [
      `New lead → ${route.queue} queue`,
      `${lead.name}${lead.company ? ` · ${lead.company}` : ""}`,
      `Budget: ${lead.budget}`,
      `Email: ${lead.email}`,
      "",
      `“${lead.message}”`,
      "",
      `Sheet row added. Reply within ${route.sla}.`,
    ].join("\n");

    const payload = {
      ok: true,
      event: "lead.created",
      receivedAt: at,
      lead: {
        name: lead.name,
        email: lead.email,
        company: lead.company || null,
        budget: lead.budget,
        message: lead.message,
      },
      routing: { queue: route.queue, sla: route.sla },
      notifications: ["email", "whatsapp"],
    };

    const tsvCell = (value) => String(value).replace(/\t/g, " ").replace(/\r?\n/g, " ");

    return {
      at,
      route,
      emailSubject,
      emailBody,
      whatsappText,
      payload,
      sheetHeaders,
      sheetValues,
      raw: {
        sheet: [sheetHeaders, sheetValues].map((row) => row.map(tsvCell).join("\t")).join("\n"),
        email: `From: LeadFlow <leadflow@polarbeam.example>\nTo: hello@qureshimotors.example\nSubject: ${emailSubject}\n\n${emailBody}`,
        whatsapp: whatsappText,
        webhook: JSON.stringify(payload, null, 2),
      },
    };
  }

  function renderOutputs(lead) {
    const output = buildOutputs(lead);
    state.outputs = output;

    const headerCells = output.sheetHeaders
      .map((header) => `<th scope="col">${esc(header)}</th>`)
      .join("");
    const valueCells = output.sheetValues
      .map((value, index) => {
        const truncate = index === 2 || index === 5 ? " is-truncate" : "";
        return `<td class="${truncate.trim()}" title="${esc(value)}">${esc(value)}</td>`;
      })
      .join("");

    $("#panel-sheet").innerHTML = `
      <div class="sheet-wrap">
        <table class="sheet">
          <thead><tr>${headerCells}</tr></thead>
          <tbody><tr>${valueCells}</tr></tbody>
        </table>
      </div>
    `;

    $("#panel-email").innerHTML = `
      <div class="email-mock">
        <div class="email-row"><span>From</span><strong>LeadFlow &lt;leadflow@polarbeam.example&gt;</strong></div>
        <div class="email-row"><span>To</span><strong>hello@qureshimotors.example</strong></div>
        <div class="email-row"><span>Subject</span><strong>${esc(output.emailSubject)}</strong></div>
        <div class="email-body">${esc(output.emailBody)}</div>
      </div>
    `;

    $("#panel-whatsapp").innerHTML = `
      <div class="wa-mock">
        <p class="wa-to">To: +91 99999 99999 · owner alert</p>
        <div class="wa-bubble">
          ${esc(output.whatsappText)}
          <div class="wa-time"><span>${esc(clockTime(output.at))}</span><b aria-hidden="true">✓✓</b></div>
        </div>
        <p class="wa-label">Simulated message · WhatsApp Cloud API optional</p>
      </div>
    `;

    $("#panel-webhook").innerHTML =
      `<pre class="json">${esc(JSON.stringify(output.payload, null, 2))}</pre>`;
  }

  function setBadge(kind) {
    const live = kind === "live";
    els.outputBadge.className = `chip ${live ? "chip-live" : "chip-preview"}`;
    els.outputBadge.textContent = live ? "Live run" : "Preview";
  }

  /* ---------- tabs ---------- */

  function setTab(name, focus = false) {
    if (!TAB_NAMES[name]) return;
    state.outputTab = name;
    els.tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focus) tab.focus();
    });
    els.panels.forEach((panel) => {
      panel.hidden = panel.id !== `panel-${name}`;
    });
  }

  function bindTabs() {
    els.tabs.forEach((tab) => {
      tab.addEventListener("click", () => setTab(tab.dataset.tab));
      tab.addEventListener("keydown", (event) => {
        const index = els.tabs.indexOf(tab);
        let next = null;
        if (event.key === "ArrowRight") next = (index + 1) % els.tabs.length;
        else if (event.key === "ArrowLeft") next = (index - 1 + els.tabs.length) % els.tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = els.tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        setTab(els.tabs[next].dataset.tab, true);
      });
    });
  }

  /* ---------- form ---------- */

  function fillForm(lead) {
    els.name.value = lead.name || "";
    els.email.value = lead.email || "";
    els.company.value = lead.company || "";
    els.budget.value = BUDGETS.includes(lead.budget) ? lead.budget : "";
    els.message.value = lead.message || "";
    clearErrors();
  }

  function clearErrors() {
    $$(".field", els.form).forEach((field) => field.classList.remove("invalid"));
    $$(".field input, .field select, .field textarea", els.form).forEach((input) =>
      input.removeAttribute("aria-invalid"),
    );
    $$(".field-error", els.form).forEach((error) => {
      error.textContent = "";
    });
  }

  function setError(name, message) {
    const input = els.form.querySelector(`[name="${name}"]`);
    const error = els.form.querySelector(`[data-error-for="${name}"]`);
    if (input) {
      const field = input.closest(".field");
      if (field) field.classList.add("invalid");
      input.setAttribute("aria-invalid", "true");
    }
    if (error) {
      if (!error.id) error.id = `leadflow-error-${name}`;
      error.textContent = message;
      if (input) input.setAttribute("aria-describedby", error.id);
    }
  }

  function clearFieldError(name) {
    const input = els.form.querySelector(`[name="${name}"]`);
    const error = els.form.querySelector(`[data-error-for="${name}"]`);
    if (input) {
      const field = input.closest(".field");
      if (field) field.classList.remove("invalid");
      input.removeAttribute("aria-invalid");
    }
    if (error) error.textContent = "";
  }

  function readForm() {
    return {
      name: els.name.value.trim(),
      email: els.email.value.trim(),
      company: els.company.value.trim(),
      budget: els.budget.value,
      message: els.message.value.trim(),
    };
  }

  function validate() {
    clearErrors();
    const values = readForm();
    let valid = true;
    let firstInvalid = null;

    if (values.name.length < 2) {
      setError("name", "Enter a name.");
      valid = false;
      firstInvalid = firstInvalid || els.name;
    }
    if (!EMAIL_RE.test(values.email)) {
      setError("email", "Enter a valid email address.");
      valid = false;
      firstInvalid = firstInvalid || els.email;
    }
    if (!BUDGETS.includes(values.budget)) {
      setError("budget", "Pick a budget range.");
      valid = false;
      firstInvalid = firstInvalid || els.budget;
    }
    if (values.message.length < 8) {
      setError("message", "Add a sentence so the team has context.");
      valid = false;
      firstInvalid = firstInvalid || els.message;
    }

    if (!valid) {
      if (firstInvalid) firstInvalid.focus();
      return null;
    }
    return values;
  }

  function countFilled(values) {
    return ["name", "email", "company", "budget", "message"].filter((key) =>
      Boolean(String(values[key] || "").trim()),
    ).length;
  }

  /* ---------- pipeline ---------- */

  function setRunState(kind, label) {
    els.runState.className = `chip chip-${kind}`;
    els.runState.textContent = label;
  }

  function resetSteps() {
    els.steps.forEach((step) => {
      step.classList.remove("is-active", "is-done");
      $(".step-state", step).textContent = "Wait";
      const detail = $("p", step);
      detail.textContent = detail.dataset.default;
    });
  }

  function setStep(name, stage, detail) {
    const step = $(`.step[data-step="${name}"]`);
    if (!step) return;
    step.classList.toggle("is-active", stage === "active");
    step.classList.toggle("is-done", stage === "done");
    $(".step-state", step).textContent =
      stage === "active" ? "Run" : stage === "done" ? "Done" : "Wait";
    if (detail) $("p", step).textContent = detail;
  }

  function setBusy(busy) {
    els.runBtn.disabled = busy;
    els.runBtnLabel.textContent = busy ? "Running pipeline…" : "Run this lead";
  }

  async function runPipeline(values) {
    if (state.running) return;
    state.running = true;
    setBusy(true);
    resetSteps();
    setRunState("running", "Running");
    els.runTitle.textContent = "Running pipeline";
    els.runTime.textContent = "—";

    const started = performance.now();
    const route = routeFor(values.budget);
    const graph = [
      {
        name: "capture",
        active: "Reading form fields…",
        done: `${countFilled(values)}/5 fields captured`,
        wait: 260,
      },
      {
        name: "validate",
        active: "Checking email + budget…",
        done: "Email and budget valid",
        wait: 300,
      },
      {
        name: "route",
        active: "Matching budget to a queue…",
        done: `→ ${route.queue} queue · ${route.sla}`,
        wait: 280,
      },
      {
        name: "notify",
        active: "Preparing email + WhatsApp…",
        done: "Email + WhatsApp prepared",
        wait: 320,
      },
    ];

    try {
      for (const item of graph) {
        setStep(item.name, "active", item.active);
        await delay(item.wait);
        setStep(item.name, "done", item.done);
      }

      await delay(180);

      const run = {
        id: uid(),
        name: values.name,
        email: values.email,
        company: values.company,
        budget: values.budget,
        message: values.message,
        at: nowIso(),
        status: "success",
      };

      state.runs.unshift(run);
      if (state.runs.length > MAX_RUNS) state.runs.length = MAX_RUNS;
      state.previewRun = run;
      saveRuns();

      renderOutputs(run);
      setBadge("live");
      setTab(state.outputTab);
      renderRuns(run.id);

      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      els.runTime.textContent = `${seconds}s`;
      els.runTitle.textContent = `Routed to ${route.queue}`;
      setRunState("done", "Complete");
      toast(`Pipeline complete · ${route.queue} queue · ${seconds}s`);
    } catch {
      setRunState("idle", "Idle");
      toast("Something went wrong. Try that run again.");
    } finally {
      state.running = false;
      setBusy(false);
    }
  }

  /* ---------- runs table ---------- */

  function renderRuns(highlightId = null) {
    const hasRuns = state.runs.length > 0;
    els.runsTable.hidden = !hasRuns;
    els.emptyRuns.hidden = hasRuns;

    els.runsBody.innerHTML = state.runs
      .map((run) => {
        const route = routeFor(run.budget);
        return `
        <tr data-run="${esc(run.id)}" class="${run.id === highlightId ? "is-new" : ""}">
          <td class="when-cell" title="${esc(fullTime(run.at))}">${esc(relativeTime(run.at))}</td>
          <td class="lead-cell">
            <strong>${esc(run.name)}</strong>
            <span>${esc(run.company || "Independent")} · ${esc(run.email)}</span>
          </td>
          <td class="budget-cell">${esc(run.budget)}</td>
          <td class="route-cell">${esc(route.queue)}</td>
          <td><span class="status-pill">Delivered</span></td>
        </tr>
      `;
      })
      .join("");

    if (highlightId) {
      setTimeout(() => {
        $$(".is-new", els.runsBody).forEach((row) => row.classList.remove("is-new"));
      }, 1800);
    }
  }

  function disarmReset() {
    state.resetArmed = false;
    clearTimeout(state.resetTimer);
    els.resetBtn.classList.remove("confirming");
    els.resetBtn.textContent = "Reset demo";
  }

  function resetDemo() {
    state.runs = seedRuns();
    saveRuns();
    state.previewRun = state.runs[0];
    fillForm(state.previewRun);
    renderOutputs(state.previewRun);
    setBadge("preview");
    setTab("sheet");
    renderRuns();
    resetSteps();
    setRunState("idle", "Idle");
    els.runTitle.textContent = "Ready for a lead";
    els.runTime.textContent = "—";
    toast("Demo runs restored.");
  }

  /* ---------- header ---------- */

  function setMenu(open) {
    if (!els.header || !els.menuBtn) return;
    els.header.classList.toggle("nav-open", open);
    els.menuBtn.setAttribute("aria-expanded", String(open));
  }

  function bindMenu() {
    if (!els.menuBtn) return;

    els.menuBtn.addEventListener("click", () => {
      setMenu(!els.header.classList.contains("nav-open"));
    });

    els.nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setMenu(false);
    });

    document.addEventListener("click", (event) => {
      if (!els.header.classList.contains("nav-open")) return;
      if (!els.header.contains(event.target)) setMenu(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenu(false);
    });

    const desktop = window.matchMedia("(min-width: 901px)");
    const onChange = (event) => {
      if (event.matches) setMenu(false);
    };
    if (desktop.addEventListener) desktop.addEventListener("change", onChange);
    else desktop.addListener(onChange);
  }

  /* ---------- clipboard ---------- */

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        const copied = document.execCommand("copy");
        helper.remove();
        return copied;
      } catch {
        return false;
      }
    }
  }

  function bindCopy() {
    els.copyOutput.addEventListener("click", async () => {
      if (!state.outputs) return;
      const label = TAB_NAMES[state.outputTab] || "output";
      const ok = await copyText(state.outputs.raw[state.outputTab]);
      toast(ok ? `Copied ${label} output.` : "Copy failed. Select the text and copy it manually.");
    });

    els.copyCode.addEventListener("click", async () => {
      const text = els.code.textContent;
      if (!text || text.startsWith("Loading") || text.startsWith("// Code.gs")) {
        toast("Code is not loaded yet.");
        return;
      }
      const ok = await copyText(text);
      toast(ok ? "Apps Script copied." : "Copy failed. Open the raw file instead.");
    });
  }

  async function loadCode() {
    els.copyCode.disabled = true;
    try {
      const response = await fetch("apps-script/Code.gs");
      if (!response.ok) throw new Error();
      els.code.textContent = await response.text();
      els.copyCode.disabled = false;
    } catch {
      els.code.textContent =
        "// Code.gs could not be loaded from this page.\n// Open apps-script/Code.gs in the project folder instead.";
      els.copyCode.disabled = true;
    }
  }

  /* ---------- events ---------- */

  function bindEvents() {
    bindMenu();
    bindTabs();
    bindCopy();

    els.form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (state.running) return;
      const values = validate();
      if (!values) return;
      runPipeline(values);
    });

    els.form.addEventListener("input", (event) => {
      if (event.target.name) clearFieldError(event.target.name);
    });

    els.form.addEventListener("change", (event) => {
      if (event.target.name) clearFieldError(event.target.name);
    });

    els.resetBtn.addEventListener("click", () => {
      if (state.running) {
        toast("Wait for the current run to finish.");
        return;
      }

      if (!state.resetArmed) {
        state.resetArmed = true;
        els.resetBtn.classList.add("confirming");
        els.resetBtn.textContent = "Click again to reset";
        clearTimeout(state.resetTimer);
        state.resetTimer = setTimeout(disarmReset, 3000);
        return;
      }

      disarmReset();
      resetDemo();
    });

    els.tabs.forEach((tab) => {
      tab.addEventListener("click", disarmReset);
    });
  }

  /* ---------- init ---------- */

  function init() {
    const stored = loadRuns();
    state.runs = stored === null ? seedRuns() : stored;
    if (stored === null) saveRuns();

    state.previewRun = state.runs[0] || seedRuns()[0];
    fillForm(state.previewRun);
    renderOutputs(state.previewRun);
    renderRuns();
    resetSteps();
    setTab("sheet");
    setBadge("preview");

    if (els.year) els.year.textContent = String(new Date().getFullYear());

    bindEvents();
    loadCode();
  }

  init();
})();
