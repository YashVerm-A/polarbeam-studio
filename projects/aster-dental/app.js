(() => {
  "use strict";

  /* Demo bookings open an email draft to the studio inbox. Replace with the clinic inbox in production. */
  const CLINIC_EMAIL = "{{EMAIL}}";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const els = {
    header: $(".site-header"),
    menuBtn: $("#menu-btn"),
    nav: $("#site-nav"),
    form: $("#booking-form"),
    success: $("#booking-success"),
    preview: $("#booking-preview"),
    emailLink: $("#email-link"),
    copyBtn: $("#copy-booking"),
    editBtn: $("#edit-booking"),
    status: $("#form-status"),
    bookingCard: $("#book"),
    year: $("#year"),
    name: $("#bk-name"),
    phone: $("#bk-phone"),
    treatment: $("#bk-treatment"),
    day: $("#bk-day"),
  };

  const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lastBooking = null;
  let highlightTimer = null;

  /* ---------- utilities ---------- */

  function localIso(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function scrollTo(element) {
    element.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    if (!element.hasAttribute("tabindex")) element.setAttribute("tabindex", "-1");
    element.focus({ preventScroll: true });
  }

  function prettyDate(value) {
    if (!value) return "";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  /* ---------- header ---------- */

  function setMenu(open) {
    if (!els.header || !els.menuBtn) return;
    els.header.classList.toggle("nav-open", open);
    els.menuBtn.setAttribute("aria-expanded", String(open));
  }

  if (els.menuBtn) {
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
    const onDesktop = (event) => {
      if (event.matches) setMenu(false);
    };
    if (desktop.addEventListener) desktop.addEventListener("change", onDesktop);
    else desktop.addListener(onDesktop);
  }

  function updateScrolled() {
    if (els.header) els.header.classList.toggle("scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", updateScrolled, { passive: true });
  updateScrolled();

  /* ---------- smooth anchors ---------- */

  document.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute("href");
    if (!hash || hash === "#") return;

    const target = document.getElementById(hash.slice(1));
    if (!target) return;

    event.preventDefault();
    setMenu(false);

    if (window.location.hash !== hash) {
      window.history.pushState(null, "", hash);
    }
    scrollTo(target);
  });

  /* ---------- FAQ ---------- */

  const faqItems = $$(".faq-item");
  faqItems.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item && other.open) other.open = false;
      });
    });
  });

  /* ---------- treatment shortcuts ---------- */

  function highlightBooking() {
    if (!els.bookingCard) return;
    els.bookingCard.classList.remove("highlight");
    /* Restart the animation. */
    void els.bookingCard.offsetWidth;
    els.bookingCard.classList.add("highlight");
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => els.bookingCard.classList.remove("highlight"), 900);
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-treatment]");
    if (!button) return;

    const treatment = button.dataset.treatment;
    if (!els.treatment) return;

    const optionExists = [...els.treatment.options].some((option) => option.value === treatment);
    if (optionExists) els.treatment.value = treatment;
    clearFieldError("treatment");

    if (els.success && !els.success.hidden) {
      els.success.hidden = true;
      els.form.hidden = false;
    }

    scrollTo(els.bookingCard);
    highlightBooking();
  });

  /* ---------- booking form ---------- */

  function clearErrors() {
    $$(".field", els.form).forEach((field) => field.classList.remove("invalid"));
    $$(".field input, .field select", els.form).forEach((input) =>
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
      if (!error.id) error.id = `booking-error-${name}`;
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

  function normalizePhone(raw) {
    let digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    return digits;
  }

  function validate() {
    clearErrors();
    let valid = true;
    let firstInvalid = null;

    const name = els.name.value.trim();
    const phone = normalizePhone(els.phone.value);
    const treatment = els.treatment.value;
    const day = els.day.value;

    if (name.length < 2) {
      setError("name", "Tell us who the appointment is for.");
      valid = false;
      firstInvalid = firstInvalid || els.name;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError("phone", "Enter a 10-digit Indian mobile number.");
      valid = false;
      firstInvalid = firstInvalid || els.phone;
    }

    if (!treatment) {
      setError("treatment", "Choose a treatment, or pick “Not sure yet”.");
      valid = false;
      firstInvalid = firstInvalid || els.treatment;
    }

    if (day && day < localIso()) {
      setError("day", "Pick today or a later date.");
      valid = false;
      firstInvalid = firstInvalid || els.day;
    }

    if (!valid) {
      if (firstInvalid) firstInvalid.focus();
      return null;
    }

    return {
      name,
      phone,
      phoneDisplay: `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`,
      treatment,
      day,
    };
  }

  function bookingMessage(data) {
    const dayText = data.day ? prettyDate(data.day) : "Any day that works";
    return [
      "Hi Aster Dental Studio, I would like to request an appointment.",
      "",
      `Name: ${data.name}`,
      `Phone: ${data.phoneDisplay}`,
      `Treatment: ${data.treatment}`,
      `Preferred day: ${dayText}`,
      "",
      "Please confirm a slot. Thank you.",
    ].join("\n");
  }

  function showSuccess(data) {
    lastBooking = data;
    const message = bookingMessage(data);
    els.preview.textContent = message;
    els.emailLink.href = `mailto:${CLINIC_EMAIL}?subject=${encodeURIComponent(`Appointment request — ${data.name}`)}&body=${encodeURIComponent(message)}`;
    els.status.textContent = "";
    els.form.hidden = true;
    els.success.hidden = false;
    $("#success-title").focus({ preventScroll: true });
  }

  if (els.form) {
    els.day.min = localIso();

    els.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = validate();
      if (!data) return;
      showSuccess(data);
    });

    els.form.addEventListener("input", (event) => {
      if (event.target.name) clearFieldError(event.target.name);
    });

    els.form.addEventListener("change", (event) => {
      if (event.target.name) clearFieldError(event.target.name);
    });
  }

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

  if (els.copyBtn) {
    els.copyBtn.addEventListener("click", async () => {
      if (!lastBooking) return;
      const copied = await copyText(els.preview.textContent);
      els.status.textContent = copied
        ? "Message copied. Paste it into your email app."
        : "Could not copy automatically. Select the message above and copy it.";
    });
  }

  if (els.editBtn) {
    els.editBtn.addEventListener("click", () => {
      els.success.hidden = true;
      els.form.hidden = false;
      els.status.textContent = "";
      els.name.focus();
    });
  }

  /* ---------- footer year ---------- */

  if (els.year) els.year.textContent = String(new Date().getFullYear());
})();
