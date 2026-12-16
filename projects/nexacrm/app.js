(() => {
  "use strict";

  const STORAGE_KEY = "nexacrm.v1";
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const STAGES = [
    { id: "new", label: "New", color: "#315a7a" },
    { id: "contacted", label: "Contacted", color: "#c9a227" },
    { id: "qualified", label: "Qualified", color: "#2f8f6b" },
    { id: "proposal", label: "Proposal", color: "#e8552f" },
    { id: "won", label: "Won", color: "#1c6146" },
    { id: "lost", label: "Lost", color: "#8a8578" },
  ];
  const STAGE_MAP = Object.fromEntries(STAGES.map((stage) => [stage.id, stage]));
  const OPEN_STAGES = ["new", "contacted", "qualified", "proposal"];
  const SOURCES = [
    "Referral",
    "Website",
    "Instagram",
    "LinkedIn",
    "IndiaMART",
    "Outbound",
    "Other",
  ];
  const AVATARS = [
    ["#e3ece7", "#1f5b45"],
    ["#f3e6d8", "#8a4a21"],
    ["#e7e4f4", "#4b3f86"],
    ["#f4edcf", "#7a641a"],
    ["#e0eaf6", "#2e4f79"],
    ["#f5e1e0", "#8c3b35"],
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const els = {
    navItems: $$(".nav-item"),
    views: $$(".view"),
    kpis: $("#kpis"),
    stageBars: $("#stage-bars"),
    stageFoot: $("#stage-foot"),
    activityList: $("#activity-list"),
    recentBody: $("#recent-table tbody"),
    kanban: $("#kanban"),
    pipelineTotal: $("#pipeline-total"),
    leadsBody: $("#leads-table tbody"),
    leadsCount: $("#leads-count"),
    leadsEmpty: $("#leads-empty"),
    globalSearch: $("#global-search"),
    leadSearch: $("#lead-search"),
    stageFilter: $("#stage-filter"),
    sortSelect: $("#sort-select"),
    clearFilters: $("#clear-filters"),
    emptyClear: $("#empty-clear"),
    exportBtn: $("#export-btn"),
    importBtn: $("#import-btn"),
    csvFile: $("#csv-file"),
    drawer: $("#drawer"),
    overlay: $("#overlay"),
    leadModal: $("#lead-modal"),
    modalTitle: $("#modal-title"),
    modalSave: $("#modal-save"),
    form: $("#lead-form"),
    modalClose: $("#modal-close"),
    modalCancel: $("#modal-cancel"),
    confirmModal: $("#confirm-modal"),
    confirmTitle: $("#confirm-title"),
    confirmMessage: $("#confirm-message"),
    confirmOk: $("#confirm-ok"),
    confirmCancel: $("#confirm-cancel"),
    toast: $("#toast"),
    today: $("#today-label"),
    resetBtn: $("#reset-data"),
    navOpenCount: $("#nav-open-count"),
    navTotalCount: $("#nav-total-count"),
  };

  const fields = {
    name: $("#f-name"),
    company: $("#f-company"),
    email: $("#f-email"),
    phone: $("#f-phone"),
    value: $("#f-value"),
    stage: $("#f-stage"),
    source: $("#f-source"),
  };

  let leads = [];
  let currentView = "dashboard";
  let searchTerm = "";
  let stageFilter = "all";
  let sortBy = "newest";
  let activeLeadId = null;
  let editingId = null;
  let dragId = null;
  let confirmCallback = null;
  let lastDrawerFocus = null;
  let lastModalFocus = null;
  let lastConfirmFocus = null;
  let toastTimer = null;

  /* ---------- utilities ---------- */

  const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ESC_MAP[char]);
  const uid = () =>
    crypto.randomUUID
      ? crypto.randomUUID()
      : `lead-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const ts = (value) => {
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  };
  const sum = (items) => items.reduce((total, item) => total + (Number(item.value) || 0), 0);
  const nowIso = () => new Date().toISOString();

  function money(value) {
    return `₹${Number(value || 0).toLocaleString("en-IN")}`;
  }

  function compactMoney(value) {
    const number = Number(value) || 0;
    if (number >= 1e7) return `₹${trimDecimal(number / 1e7)}Cr`;
    if (number >= 1e5) return `₹${trimDecimal(number / 1e5)}L`;
    if (number >= 1e3) return `₹${Math.round(number / 1e3)}k`;
    return `₹${number}`;
  }

  function trimDecimal(number) {
    return (Math.round(number * 10) / 10).toString();
  }

  function relTime(value) {
    const time = ts(value);
    if (!time) return "—";
    const diff = Date.now() - time;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  function fullDate(value) {
    const time = ts(value);
    if (!time) return "—";
    return new Date(value).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function initials(name) {
    const parts = String(name || "?")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
  }

  function avatarStyle(name) {
    let hash = 0;
    for (const char of String(name || "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    const pair = AVATARS[hash % AVATARS.length];
    return `background:${pair[0]};color:${pair[1]}`;
  }

  function stageLabel(stage) {
    return STAGE_MAP[stage] ? STAGE_MAP[stage].label : "New";
  }

  function stageBadge(stage) {
    return `<span class="badge stage-${esc(stage)}">${esc(stageLabel(stage))}</span>`;
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2600);
  }

  /* ---------- storage ---------- */

  function normalizeLead(raw) {
    const stage = STAGE_MAP[raw.stage] ? raw.stage : "new";
    const value = Number(raw.value);
    return {
      id: String(raw.id || uid()),
      name: String(raw.name || "Unnamed lead"),
      company: String(raw.company || ""),
      email: String(raw.email || ""),
      phone: String(raw.phone || ""),
      value: Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0,
      stage,
      source: SOURCES.includes(raw.source) ? raw.source : "Other",
      createdAt: raw.createdAt || nowIso(),
      updatedAt: raw.updatedAt || raw.createdAt || nowIso(),
      notes: Array.isArray(raw.notes)
        ? raw.notes
            .filter((note) => note && note.text)
            .map((note) => ({
              id: String(note.id || uid()),
              text: String(note.text),
              at: note.at || nowIso(),
            }))
        : [],
    };
  }

  function loadLeads() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.leads)) return null;
      return data.leads
        .filter((lead) => lead && typeof lead === "object" && lead.name)
        .map(normalizeLead);
    } catch {
      return null;
    }
  }

  function saveLeads() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ leads, savedAt: nowIso() }));
    } catch {
      /* Private mode or quota: keep working in memory. */
    }
  }

  /* ---------- seed data ---------- */

  function seedLeads() {
    const now = Date.now();
    const daysAgo = (days) => new Date(now - days * 86400000).toISOString();
    const note = (text, days) => ({ id: uid(), text, at: daysAgo(days) });

    return [
      {
        id: uid(),
        name: "Aarav Mehta",
        company: "Meridian Interiors",
        email: "aarav@meridianinteriors.example",
        phone: "+91 98200 11223",
        value: 240000,
        stage: "proposal",
        source: "Referral",
        createdAt: daysAgo(18),
        updatedAt: daysAgo(1),
        notes: [
          note("Sent the proposal for lead routing and email alerts. Follow up Thursday.", 1),
          note("Walked through the current IndiaMART enquiry flow.", 4),
        ],
      },
      {
        id: uid(),
        name: "Priya Nair",
        company: "Nair Diagnostics",
        email: "priya@nairdiagnostics.example",
        phone: "+91 98450 33445",
        value: 180000,
        stage: "qualified",
        source: "Website",
        createdAt: daysAgo(12),
        updatedAt: daysAgo(2),
        notes: [note("Needs appointment booking and report delivery for two labs.", 2)],
      },
      {
        id: uid(),
        name: "Rohan Gupta",
        company: "Gupta Motors",
        email: "rohan@guptamotors.example",
        phone: "+91 98930 55667",
        value: 95000,
        stage: "contacted",
        source: "Instagram",
        createdAt: daysAgo(9),
        updatedAt: daysAgo(3),
        notes: [note("Wants a simple site and service booking. Budget confirmed on call.", 3)],
      },
      {
        id: uid(),
        name: "Sneha Kulkarni",
        company: "Kulkarni Coaching",
        email: "sneha@kcoaching.example",
        phone: "+91 99220 77889",
        value: 60000,
        stage: "new",
        source: "Referral",
        createdAt: daysAgo(2),
        updatedAt: daysAgo(2),
        notes: [],
      },
      {
        id: uid(),
        name: "Vikram Singh",
        company: "Singh Logistics",
        email: "vikram@singhlogistics.example",
        phone: "+91 98110 22334",
        value: 320000,
        stage: "won",
        source: "Outbound",
        createdAt: daysAgo(40),
        updatedAt: daysAgo(6),
        notes: [note("Ops dashboard shipped. Retainer conversation booked for January.", 6)],
      },
      {
        id: uid(),
        name: "Ananya Rao",
        company: "Rao Architects",
        email: "ananya@raoarchitects.example",
        phone: "+91 98860 44556",
        value: 150000,
        stage: "proposal",
        source: "LinkedIn",
        createdAt: daysAgo(15),
        updatedAt: daysAgo(5),
        notes: [note("Proposal sent for a portfolio site plus project enquiry CRM.", 5)],
      },
      {
        id: uid(),
        name: "Kabir Shah",
        company: "Shah Textiles",
        email: "kabir@shahtextiles.example",
        phone: "+91 98250 66778",
        value: 210000,
        stage: "contacted",
        source: "IndiaMART",
        createdAt: daysAgo(11),
        updatedAt: daysAgo(4),
        notes: [note("Wants a catalogue site and lead sync to Google Sheets.", 4)],
      },
      {
        id: uid(),
        name: "Meera Iyer",
        company: "Iyer Foods",
        email: "meera@iyerfoods.example",
        phone: "+91 98400 88990",
        value: 85000,
        stage: "qualified",
        source: "Instagram",
        createdAt: daysAgo(8),
        updatedAt: daysAgo(2),
        notes: [note("Interested in a simple ordering page and a repeat-customer list.", 2)],
      },
      {
        id: uid(),
        name: "Arjun Patel",
        company: "Patel Realty",
        email: "arjun@patelrealty.example",
        phone: "+91 98790 11224",
        value: 450000,
        stage: "won",
        source: "Referral",
        createdAt: daysAgo(55),
        updatedAt: daysAgo(9),
        notes: [note("Site and lead manager delivered. Asked for a referral intro.", 9)],
      },
      {
        id: uid(),
        name: "Divya Menon",
        company: "Menon Clinics",
        email: "divya@menonclinics.example",
        phone: "+91 99460 33447",
        value: 120000,
        stage: "lost",
        source: "Website",
        createdAt: daysAgo(30),
        updatedAt: daysAgo(20),
        notes: [note("Postponed to next quarter. Revisit in March.", 20)],
      },
      {
        id: uid(),
        name: "Nikhil Verma",
        company: "Verma Exports",
        email: "nikhil@vermaexports.example",
        phone: "+91 98180 55669",
        value: 275000,
        stage: "new",
        source: "Outbound",
        createdAt: daysAgo(1),
        updatedAt: daysAgo(1),
        notes: [],
      },
      {
        id: uid(),
        name: "Ishita Bose",
        company: "Bose Studio",
        email: "ishita@bosestudio.example",
        phone: "+91 98310 77881",
        value: 70000,
        stage: "contacted",
        source: "LinkedIn",
        createdAt: daysAgo(6),
        updatedAt: daysAgo(3),
        notes: [note("Sent two portfolio references. Waiting on her partner.", 3)],
      },
    ];
  }

  /* ---------- rendering ---------- */

  function renderAll() {
    renderCounts();
    renderDashboard();
    renderKanban();
    renderLeadsTable();
  }

  function renderCounts() {
    const open = leads.filter((lead) => OPEN_STAGES.includes(lead.stage));
    els.navOpenCount.textContent = String(open.length);
    els.navTotalCount.textContent = String(leads.length);
  }

  function renderDashboard() {
    renderKpis();
    renderStageBars();
    renderActivity();
    renderRecentLeads();
  }

  function renderKpis() {
    const open = leads.filter((lead) => OPEN_STAGES.includes(lead.stage));
    const won = leads.filter((lead) => lead.stage === "won");
    const lost = leads.filter((lead) => lead.stage === "lost");
    const decided = won.length + lost.length;
    const conversion = decided ? Math.round((won.length / decided) * 100) : 0;
    const weekAgo = Date.now() - 7 * 86400000;
    const addedThisWeek = leads.filter((lead) => ts(lead.createdAt) >= weekAgo).length;

    const cards = [
      {
        label: "Pipeline value",
        value: compactMoney(sum(open)),
        foot: `<b>${open.length}</b> open leads`,
      },
      {
        label: "Open leads",
        value: String(open.length),
        foot: `<span class="up">+${addedThisWeek}</span> added this week`,
      },
      {
        label: "Won value",
        value: compactMoney(sum(won)),
        foot: `<b>${won.length}</b> deals closed`,
      },
      {
        label: "Win rate",
        value: `${conversion}%`,
        foot: `Based on <b>${decided}</b> decided leads`,
      },
    ];

    els.kpis.innerHTML = cards
      .map(
        (card) => `
      <article class="kpi">
        <p class="kpi-label">${card.label}</p>
        <p class="kpi-value">${card.value}</p>
        <p class="kpi-foot">${card.foot}</p>
      </article>
    `,
      )
      .join("");
  }

  function renderStageBars() {
    const openStages = STAGES.filter((stage) => OPEN_STAGES.includes(stage.id));
    const values = openStages.map((stage) => sum(leads.filter((lead) => lead.stage === stage.id)));
    const max = Math.max(1, ...values);

    els.stageBars.innerHTML = openStages
      .map((stage, index) => {
        const items = leads.filter((lead) => lead.stage === stage.id);
        const value = values[index];
        const width = value ? Math.max(4, Math.round((value / max) * 100)) : 0;
        return `
        <div class="stage-row">
          <span class="stage-row-label"><i class="stage-dot" style="background:${stage.color}"></i>${stage.label}</span>
          <span class="stage-track"><span class="stage-fill" style="width:${width}%;background:${stage.color}"></span></span>
          <span class="stage-row-count">${items.length}</span>
          <span class="stage-row-value">${compactMoney(value)}</span>
        </div>
      `;
      })
      .join("");

    const open = leads.filter((lead) => OPEN_STAGES.includes(lead.stage));
    els.stageFoot.innerHTML = `<span>Open pipeline</span><strong>${compactMoney(sum(open))} across ${open.length} leads</strong>`;
  }

  function renderActivity() {
    const events = leads
      .flatMap((lead) => lead.notes.map((note) => ({ ...note, lead })))
      .sort((a, b) => ts(b.at) - ts(a.at))
      .slice(0, 5);

    if (!events.length) {
      els.activityList.innerHTML =
        '<li class="timeline-empty">No activity yet. Open a lead and add a note.</li>';
      return;
    }

    els.activityList.innerHTML = events
      .map(
        (event) => `
      <li>
        <span class="avatar" style="${avatarStyle(event.lead.name)}">${esc(initials(event.lead.name))}</span>
        <div class="activity-body">
          <p><strong>${esc(event.lead.name)}</strong> — ${esc(event.text)}</p>
          <span class="activity-meta">${esc(event.lead.company || "No company")} · ${relTime(event.at)}</span>
        </div>
      </li>
    `,
      )
      .join("");
  }

  function renderRecentLeads() {
    const recent = [...leads].sort((a, b) => ts(b.createdAt) - ts(a.createdAt)).slice(0, 5);
    els.recentBody.innerHTML = recent
      .map(
        (lead) => `
      <tr data-lead="${esc(lead.id)}" tabindex="0">
        <td>
          <div class="cell-lead">
            <span class="avatar" style="${avatarStyle(lead.name)}">${esc(initials(lead.name))}</span>
            <span class="cell-lead-text"><strong>${esc(lead.name)}</strong><span>${esc(lead.company || "No company")}</span></span>
          </div>
        </td>
        <td>${stageBadge(lead.stage)}</td>
        <td>${money(lead.value)}</td>
        <td>${relTime(lead.updatedAt)}</td>
        <td><span class="row-open" aria-hidden="true">→</span></td>
      </tr>
    `,
      )
      .join("");
  }

  function filteredLeads() {
    const term = searchTerm.trim().toLowerCase();
    let result = leads.filter((lead) => {
      if (stageFilter !== "all" && lead.stage !== stageFilter) return false;
      if (!term) return true;
      return [lead.name, lead.company, lead.email, lead.phone, lead.source, lead.stage]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    result = [...result].sort((a, b) => {
      if (sortBy === "value") return b.value - a.value;
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "updated") return ts(b.updatedAt) - ts(a.updatedAt);
      return ts(b.createdAt) - ts(a.createdAt);
    });

    return result;
  }

  function renderLeadsTable() {
    const result = filteredLeads();
    els.leadsCount.textContent =
      result.length === leads.length
        ? `${leads.length} lead${leads.length === 1 ? "" : "s"}`
        : `${result.length} of ${leads.length} leads`;

    const hasFilters = Boolean(searchTerm.trim()) || stageFilter !== "all" || sortBy !== "newest";
    els.clearFilters.hidden = !hasFilters;
    els.leadsEmpty.hidden = result.length > 0;

    els.leadsBody.innerHTML = result
      .map(
        (lead) => `
      <tr data-lead="${esc(lead.id)}" tabindex="0">
        <td>
          <div class="cell-lead">
            <span class="avatar" style="${avatarStyle(lead.name)}">${esc(initials(lead.name))}</span>
            <span class="cell-lead-text"><strong>${esc(lead.name)}</strong><span>${esc(lead.company || "No company")}</span></span>
          </div>
        </td>
        <td>${stageBadge(lead.stage)}</td>
        <td>${money(lead.value)}</td>
        <td>${esc(lead.source)}</td>
        <td>${relTime(lead.updatedAt)}</td>
        <td><span class="row-open" aria-hidden="true">→</span></td>
      </tr>
    `,
      )
      .join("");
  }

  function renderKanban() {
    els.kanban.innerHTML = STAGES.map((stage) => {
      const items = leads.filter((lead) => lead.stage === stage.id);
      const total = sum(items);
      const cards = items
        .map(
          (lead) => `
        <article class="kanban-card" draggable="true" data-id="${esc(lead.id)}" tabindex="0"
          aria-label="${esc(lead.name)} at ${esc(lead.company || "no company")}, ${stageLabel(lead.stage)}. Press Enter to open.">
          <div class="kanban-card-top">
            <span class="avatar" style="${avatarStyle(lead.name)}">${esc(initials(lead.name))}</span>
            <span class="kc-value">${compactMoney(lead.value)}</span>
          </div>
          <h3>${esc(lead.company || lead.name)}</h3>
          <p class="kc-person">${esc(lead.company ? lead.name : "No company")}</p>
          <div class="kanban-card-foot">
            <span class="kc-source">${esc(lead.source)}</span>
            <select class="stage-select" data-stage-for="${esc(lead.id)}" aria-label="Move ${esc(lead.name)} to another stage">
              ${STAGES.map((option) => `<option value="${option.id}"${option.id === lead.stage ? " selected" : ""}>${option.label}</option>`).join("")}
            </select>
          </div>
        </article>
      `,
        )
        .join("");

      return `
        <div class="kanban-col" data-stage="${stage.id}">
          <header class="kanban-col-head">
            <span class="stage-dot" style="background:${stage.color}"></span>
            <h2>${stage.label}</h2>
            <span class="count">${items.length}</span>
            <span class="sum">${compactMoney(total)}</span>
          </header>
          <div class="kanban-cards">${cards || '<div class="kanban-empty">Drop a lead here</div>'}</div>
        </div>
      `;
    }).join("");

    const open = leads.filter((lead) => OPEN_STAGES.includes(lead.stage));
    els.pipelineTotal.textContent = compactMoney(sum(open));
  }

  /* ---------- views ---------- */

  function showView(name, shouldScroll = true) {
    if (!["dashboard", "pipeline", "leads"].includes(name)) return;
    currentView = name;
    els.views.forEach((view) => {
      view.hidden = view.id !== `view-${name}`;
    });
    els.navItems.forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });

    if (shouldScroll) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    }
  }

  /* ---------- drawer ---------- */

  function noteTemplate(note) {
    return `<li><p>${esc(note.text)}</p><time datetime="${esc(note.at)}">${relTime(note.at)}</time></li>`;
  }

  function drawerTemplate(lead) {
    const notes = [...lead.notes].sort((a, b) => ts(b.at) - ts(a.at));
    const phoneHref = lead.phone ? `tel:${esc(lead.phone.replace(/[^\d+]/g, ""))}` : "";

    return `
      <div class="drawer-head">
        <span class="avatar avatar-lg" style="${avatarStyle(lead.name)}">${esc(initials(lead.name))}</span>
        <div class="drawer-head-text">
          <h2 id="drawer-name">${esc(lead.name)}</h2>
          <p>${esc(lead.company || "No company")}</p>
        </div>
        <button class="icon-btn" id="drawer-close" type="button" aria-label="Close lead details">×</button>
      </div>
      <div class="drawer-body">
        <div class="drawer-stage">
          <label>
            <span>Stage</span>
            <select id="drawer-stage" data-id="${esc(lead.id)}">
              ${STAGES.map((stage) => `<option value="${stage.id}"${stage.id === lead.stage ? " selected" : ""}>${stage.label}</option>`).join("")}
            </select>
          </label>
          <label>
            <span>Deal value (₹)</span>
            <input id="drawer-value" data-id="${esc(lead.id)}" type="number" min="0" step="1000" value="${lead.value}">
          </label>
        </div>
        <dl class="drawer-contact">
          <div><dt>Email</dt><dd><a href="mailto:${esc(lead.email)}">${esc(lead.email || "—")}</a></dd></div>
          <div><dt>Phone</dt><dd>${lead.phone ? `<a href="${phoneHref}">${esc(lead.phone)}</a>` : "—"}</dd></div>
          <div><dt>Source</dt><dd>${esc(lead.source)}</dd></div>
          <div><dt>Created</dt><dd>${fullDate(lead.createdAt)}</dd></div>
          <div><dt>Updated</dt><dd>${relTime(lead.updatedAt)}</dd></div>
        </dl>
        <section class="notes" aria-labelledby="notes-title">
          <h3 id="notes-title">Activity</h3>
          <form class="note-form" id="note-form">
            <textarea id="note-text" placeholder="Add a note about this lead…" required></textarea>
            <button class="btn btn-ghost" type="submit">Add note</button>
          </form>
          <ol class="timeline" id="timeline">
            ${notes.length ? notes.map(noteTemplate).join("") : '<li class="timeline-empty">No notes yet. Add the first one.</li>'}
          </ol>
        </section>
      </div>
      <div class="drawer-foot">
        <button class="btn btn-ghost" id="drawer-edit" type="button">Edit lead</button>
        <button class="btn btn-danger" id="drawer-delete" type="button">Delete</button>
      </div>
    `;
  }

  function activeLead() {
    return leads.find((lead) => lead.id === activeLeadId) || null;
  }

  function focusMain() {
    const main = $("#main");
    if (main) main.focus({ preventScroll: true });
  }

  function openDrawer(id) {
    const lead = leads.find((item) => item.id === id);
    if (!lead) return;
    if (!els.drawer.classList.contains("open")) lastDrawerFocus = document.activeElement;
    activeLeadId = id;
    els.drawer.innerHTML = drawerTemplate(lead);
    els.drawer.classList.add("open");
    els.drawer.setAttribute("aria-hidden", "false");
    els.drawer.inert = false;
    els.overlay.hidden = false;
    syncBodyLock();
    const closeButton = $("#drawer-close", els.drawer);
    if (closeButton) closeButton.focus();
  }

  function closeDrawer(skipFocus = false) {
    if (!els.drawer.classList.contains("open")) return;
    els.drawer.classList.remove("open");
    els.drawer.setAttribute("aria-hidden", "true");
    els.drawer.inert = true;
    els.overlay.hidden = true;
    activeLeadId = null;
    syncBodyLock();
    if (!skipFocus) {
      if (lastDrawerFocus && document.contains(lastDrawerFocus)) lastDrawerFocus.focus();
      else focusMain();
    }
  }

  function syncBodyLock() {
    document.body.classList.toggle("drawer-open", els.drawer.classList.contains("open"));
    document.body.classList.toggle("modal-open", !els.leadModal.hidden || !els.confirmModal.hidden);
  }

  /* ---------- lead mutations ---------- */

  function moveLead(id, stage) {
    const lead = leads.find((item) => item.id === id);
    if (!lead || !STAGE_MAP[stage] || lead.stage === stage) return;
    lead.stage = stage;
    lead.updatedAt = nowIso();
    saveLeads();
    renderAll();
    toast(`${lead.name} moved to ${stageLabel(stage)}.`);
  }

  function updateLeadValue(id, rawValue) {
    const lead = leads.find((item) => item.id === id);
    const value = Number(rawValue);
    if (!lead || !Number.isFinite(value) || value < 0) {
      toast("Enter a valid deal value.");
      return;
    }
    lead.value = Math.round(value);
    lead.updatedAt = nowIso();
    saveLeads();
    renderAll();
    toast("Deal value updated.");
  }

  /* ---------- lead modal ---------- */

  function clearErrors() {
    $$(".field", els.form).forEach((field) => field.classList.remove("invalid"));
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
    }
    if (error) error.textContent = message;
  }

  function openLeadModal(lead = null) {
    editingId = lead ? lead.id : null;
    lastModalFocus = document.activeElement;
    els.modalTitle.textContent = lead ? "Edit lead" : "New lead";
    els.modalSave.textContent = lead ? "Save changes" : "Save lead";
    els.form.reset();
    clearErrors();

    if (lead) {
      fields.name.value = lead.name;
      fields.company.value = lead.company;
      fields.email.value = lead.email;
      fields.phone.value = lead.phone;
      fields.value.value = String(lead.value);
      fields.stage.value = lead.stage;
      fields.source.value = SOURCES.includes(lead.source) ? lead.source : "Other";
    } else {
      fields.stage.value = "new";
      fields.source.value = "Referral";
    }

    els.leadModal.hidden = false;
    syncBodyLock();
    setTimeout(() => fields.name.focus(), 30);
  }

  function closeLeadModal() {
    if (els.leadModal.hidden) return;
    els.leadModal.hidden = true;
    editingId = null;
    syncBodyLock();
    if (lastModalFocus && document.contains(lastModalFocus)) lastModalFocus.focus();
    else focusMain();
  }

  function readForm() {
    const rawValue = fields.value.value.trim();
    return {
      name: fields.name.value.trim(),
      company: fields.company.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.trim(),
      value: rawValue === "" ? 0 : Number(rawValue),
      stage: fields.stage.value,
      source: fields.source.value,
    };
  }

  function validateForm() {
    clearErrors();
    const values = readForm();
    let valid = true;

    if (!values.name) {
      setError("name", "Enter a name.");
      valid = false;
    }
    if (!values.email) {
      setError("email", "Enter an email address.");
      valid = false;
    } else if (!EMAIL_RE.test(values.email)) {
      setError("email", "That email address looks incomplete.");
      valid = false;
    }
    if (!Number.isFinite(values.value) || values.value < 0) {
      setError("value", "Use a number of zero or more.");
      valid = false;
    }

    return valid ? values : null;
  }

  function submitLead(event) {
    event.preventDefault();
    const values = validateForm();
    if (!values) return;

    const timestamp = nowIso();
    const wasEditing = Boolean(editingId);
    let saved;

    if (editingId) {
      saved = leads.find((lead) => lead.id === editingId);
      if (!saved) return;
      Object.assign(saved, values, { updatedAt: timestamp });
    } else {
      saved = {
        id: uid(),
        ...values,
        createdAt: timestamp,
        updatedAt: timestamp,
        notes: [],
      };
      leads.unshift(saved);
    }

    saveLeads();
    renderAll();
    closeLeadModal();

    if (els.drawer.classList.contains("open") && activeLeadId === saved.id) {
      els.drawer.innerHTML = drawerTemplate(saved);
    }

    toast(wasEditing ? "Lead updated." : "Lead added.");
  }

  /* ---------- confirm ---------- */

  function openConfirm({ title, message, confirmLabel, onConfirm }) {
    lastConfirmFocus = document.activeElement;
    confirmCallback = onConfirm;
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOk.textContent = confirmLabel || "Delete";
    els.confirmModal.hidden = false;
    syncBodyLock();
    els.confirmCancel.focus();
  }

  function closeConfirm() {
    if (els.confirmModal.hidden) return;
    els.confirmModal.hidden = true;
    confirmCallback = null;
    syncBodyLock();
    if (lastConfirmFocus && document.contains(lastConfirmFocus)) lastConfirmFocus.focus();
  }

  function requestDelete(id) {
    const lead = leads.find((item) => item.id === id);
    if (!lead) return;
    openConfirm({
      title: "Delete lead?",
      message: `This removes ${lead.name} and their notes from this browser.`,
      confirmLabel: "Delete lead",
      onConfirm: () => {
        leads = leads.filter((item) => item.id !== id);
        if (activeLeadId === id) closeDrawer(true);
        saveLeads();
        renderAll();
        focusMain();
        toast("Lead deleted.");
      },
    });
  }

  /* ---------- CSV ---------- */

  function csvCell(value) {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function exportCsv() {
    const headers = ["Name", "Company", "Email", "Phone", "Value", "Stage", "Source", "Created"];
    const rows = leads.map((lead) => [
      lead.name,
      lead.company,
      lead.email,
      lead.phone,
      lead.value,
      lead.stage,
      lead.source,
      lead.createdAt,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nexacrm-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${leads.length} lead${leads.length === 1 ? "" : "s"}.`);
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (quoted) {
        if (char === '"') {
          if (text[index + 1] === '"') {
            field += '"';
            index += 1;
          } else {
            quoted = false;
          }
        } else {
          field += char;
        }
      } else if (char === '"') {
        quoted = true;
      } else if (char === ",") {
        row.push(field);
        field = "";
      } else if (char === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (char !== "\r") {
        field += char;
      }
    }

    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter((line) => line.some((cell) => String(cell).trim() !== ""));
  }

  function importCsv(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) {
      toast("That file has no data rows.");
      return;
    }

    const headers = rows[0].map((header) => String(header).trim().toLowerCase());
    const has = (name) => headers.includes(name);
    if (!has("name")) {
      toast('The CSV needs a "Name" column.');
      return;
    }

    const column = (row, ...names) => {
      for (const name of names) {
        const index = headers.indexOf(name);
        if (index !== -1) return String(row[index] ?? "").trim();
      }
      return "";
    };

    let added = 0;
    let skipped = 0;

    rows.slice(1).forEach((row) => {
      const name = column(row, "name");
      const email = column(row, "email");
      if (!name || (email && !EMAIL_RE.test(email))) {
        skipped += 1;
        return;
      }

      const rawStage = column(row, "stage").toLowerCase();
      const stage = STAGE_MAP[rawStage] ? rawStage : "new";
      const rawValue = column(row, "value", "deal value", "deal_value").replace(/[^\d.-]/g, "");
      const value = Number(rawValue);
      const source = column(row, "source");
      const timestamp = nowIso();

      leads.unshift({
        id: uid(),
        name,
        company: column(row, "company"),
        email,
        phone: column(row, "phone"),
        value: Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0,
        stage,
        source: SOURCES.includes(source) ? source : "Other",
        createdAt: timestamp,
        updatedAt: timestamp,
        notes: [],
      });
      added += 1;
    });

    if (added) {
      saveLeads();
      renderAll();
    }

    const skippedText = skipped ? `, skipped ${skipped}` : "";
    toast(`Imported ${added} lead${added === 1 ? "" : "s"}${skippedText}.`);
  }

  /* ---------- events ---------- */

  function bindEvents() {
    els.navItems.forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.view));
    });

    $$("[data-view-link]").forEach((button) => {
      button.addEventListener("click", () => showView(button.dataset.viewLink));
    });

    [$("#new-lead-btn"), $("#new-lead-btn-2")].forEach((button) => {
      if (button) button.addEventListener("click", () => openLeadModal());
    });

    els.modalClose.addEventListener("click", closeLeadModal);
    els.modalCancel.addEventListener("click", closeLeadModal);
    els.form.addEventListener("submit", submitLead);
    els.leadModal.addEventListener("click", (event) => {
      if (event.target === els.leadModal) closeLeadModal();
    });

    els.confirmCancel.addEventListener("click", closeConfirm);
    els.confirmOk.addEventListener("click", () => {
      const callback = confirmCallback;
      closeConfirm();
      if (callback) callback();
    });

    els.overlay.addEventListener("click", () => closeDrawer());

    els.globalSearch.addEventListener("input", (event) => {
      const value = event.target.value;
      els.leadSearch.value = value;
      searchTerm = value;
      if (value && currentView !== "leads") showView("leads", false);
      renderLeadsTable();
    });

    els.leadSearch.addEventListener("input", (event) => {
      searchTerm = event.target.value;
      renderLeadsTable();
    });

    els.stageFilter.addEventListener("change", (event) => {
      stageFilter = event.target.value;
      renderLeadsTable();
    });

    els.sortSelect.addEventListener("change", (event) => {
      sortBy = event.target.value;
      renderLeadsTable();
    });

    const clearFilters = () => {
      searchTerm = "";
      stageFilter = "all";
      sortBy = "newest";
      els.globalSearch.value = "";
      els.leadSearch.value = "";
      els.stageFilter.value = "all";
      els.sortSelect.value = "newest";
      renderLeadsTable();
    };

    els.clearFilters.addEventListener("click", clearFilters);
    els.emptyClear.addEventListener("click", clearFilters);

    els.exportBtn.addEventListener("click", exportCsv);
    els.importBtn.addEventListener("click", () => els.csvFile.click());
    els.csvFile.addEventListener("change", async () => {
      const file = els.csvFile.files && els.csvFile.files[0];
      if (!file) return;
      try {
        importCsv(await file.text());
      } catch {
        toast("Could not read that file.");
      }
      els.csvFile.value = "";
    });

    els.resetBtn.addEventListener("click", () => {
      openConfirm({
        title: "Reset demo data?",
        message: "This replaces your changes with the original 12 demo leads.",
        confirmLabel: "Reset data",
        onConfirm: () => {
          leads = seedLeads();
          closeDrawer(true);
          saveLeads();
          renderAll();
          toast("Demo data restored.");
        },
      });
    });

    /* kanban drag and drop */
    els.kanban.addEventListener("dragstart", (event) => {
      const card = event.target.closest(".kanban-card");
      if (!card) return;
      dragId = card.dataset.id;
      card.classList.add("dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragId);
    });

    els.kanban.addEventListener("dragend", (event) => {
      const card = event.target.closest(".kanban-card");
      if (card) card.classList.remove("dragging");
      $$(".kanban-col", els.kanban).forEach((column) => column.classList.remove("is-over"));
      dragId = null;
    });

    els.kanban.addEventListener("dragover", (event) => {
      const column = event.target.closest(".kanban-col");
      if (!column) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      $$(".kanban-col", els.kanban).forEach((item) =>
        item.classList.toggle("is-over", item === column),
      );
    });

    els.kanban.addEventListener("dragleave", (event) => {
      const column = event.target.closest(".kanban-col");
      if (column && !column.contains(event.relatedTarget)) column.classList.remove("is-over");
    });

    els.kanban.addEventListener("drop", (event) => {
      const column = event.target.closest(".kanban-col");
      if (!column) return;
      event.preventDefault();
      const id = dragId || event.dataTransfer.getData("text/plain");
      moveLead(id, column.dataset.stage);
    });

    els.kanban.addEventListener("click", (event) => {
      if (event.target.closest("select")) return;
      const card = event.target.closest(".kanban-card");
      if (card) openDrawer(card.dataset.id);
    });

    els.kanban.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.target.closest("select")) return;
      const card = event.target.closest(".kanban-card");
      if (!card) return;
      event.preventDefault();
      openDrawer(card.dataset.id);
    });

    els.kanban.addEventListener("change", (event) => {
      const select = event.target.closest(".stage-select");
      if (select) moveLead(select.dataset.stageFor, select.value);
    });

    /* table row opening */
    document.addEventListener("click", (event) => {
      const row = event.target.closest("tr[data-lead]");
      if (row && !event.target.closest("a, button")) openDrawer(row.dataset.lead);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const row = event.target.closest("tr[data-lead]");
      if (!row || event.target.closest("button, a, input, select, textarea")) return;
      event.preventDefault();
      openDrawer(row.dataset.lead);
    });

    /* drawer actions */
    els.drawer.addEventListener("click", (event) => {
      if (event.target.closest("#drawer-close")) {
        closeDrawer();
        return;
      }
      if (event.target.closest("#drawer-edit")) {
        const lead = activeLead();
        if (lead) openLeadModal(lead);
        return;
      }
      if (event.target.closest("#drawer-delete")) {
        if (activeLeadId) requestDelete(activeLeadId);
      }
    });

    els.drawer.addEventListener("change", (event) => {
      if (event.target.id === "drawer-stage") {
        moveLead(event.target.dataset.id, event.target.value);
      }
      if (event.target.id === "drawer-value") {
        updateLeadValue(event.target.dataset.id, event.target.value);
      }
    });

    els.drawer.addEventListener("submit", (event) => {
      if (event.target.id !== "note-form") return;
      event.preventDefault();
      const lead = activeLead();
      const textarea = $("#note-text", els.drawer);
      if (!lead || !textarea) return;
      const text = textarea.value.trim();
      if (!text) return;

      lead.notes.unshift({ id: uid(), text, at: nowIso() });
      lead.updatedAt = nowIso();
      saveLeads();
      renderAll();

      const timeline = $("#timeline", els.drawer);
      if (timeline) {
        const notes = [...lead.notes].sort((a, b) => ts(b.at) - ts(a.at));
        timeline.innerHTML = notes.map(noteTemplate).join("");
      }
      textarea.value = "";
      toast("Note added.");
    });

    /* keyboard and focus management */
    document.addEventListener("keydown", (event) => {
      if (!els.confirmModal.hidden) {
        if (event.key === "Escape") closeConfirm();
        else trapFocus(event, els.confirmModal);
        return;
      }
      if (!els.leadModal.hidden) {
        if (event.key === "Escape") closeLeadModal();
        else trapFocus(event, els.leadModal);
        return;
      }
      if (els.drawer.classList.contains("open")) {
        if (event.key === "Escape") closeDrawer();
        else trapFocus(event, els.drawer);
      }
    });
  }

  function trapFocus(event, container) {
    if (event.key !== "Tab") return;
    const focusable = $$(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      container,
    ).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- init ---------- */

  function init() {
    const stored = loadLeads();
    leads = stored === null ? seedLeads() : stored;
    if (stored === null) saveLeads();

    els.today.textContent = new Date().toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

    bindEvents();
    renderAll();

    const hash = window.location.hash.replace("#", "");
    if (["dashboard", "pipeline", "leads"].includes(hash)) showView(hash, false);
  }

  init();
})();
