(() => {
  const form = document.querySelector("[data-enquiry-form]");
  if (!form) return;

  const result = form.querySelector("[data-enquiry-result]");
  const resultKicker = form.querySelector("[data-result-kicker]");
  const resultText = form.querySelector("[data-result-text]");
  const mailLink = form.querySelector("[data-mail]");
  const resultActions = form.querySelector(".result-actions");
  const status = form.querySelector("[data-enquiry-status]");
  const submitButton = form.querySelector('button[type="submit"]');

  const endpoint = form.dataset.endpoint || "/api/contact";
  const email = form.dataset.email || "{{EMAIL}}";

  const getValue = (data, key) => String(data.get(key) || "").trim();
  const orDash = (value) => value || "Not specified";

  function revealResult() {
    result.hidden = false;
    result.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "nearest",
    });
  }

  function setBusy(busy) {
    submitButton.disabled = busy;
    submitButton.textContent = busy ? "Sending…" : "Send enquiry";
    form.setAttribute("aria-busy", String(busy));
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const data = new FormData(form);
    const name = getValue(data, "name");
    const business = getValue(data, "business");
    const senderEmail = getValue(data, "email");
    const senderPhone = getValue(data, "phone");
    const project = getValue(data, "project");
    const budget = getValue(data, "budget");
    const message = getValue(data, "message");

    const subject = `Project enquiry — ${name}${business ? ` (${business})` : ""}`;
    const body = [
      "Hi Yash,",
      "",
      "I'd like to talk about a project.",
      "",
      `Name: ${name}`,
      `Business: ${orDash(business)}`,
      `Email: ${senderEmail}`,
      `Phone: ${orDash(senderPhone)}`,
      `Project: ${orDash(project)}`,
      `Budget: ${orDash(budget)}`,
      "",
      "What is manual or slow today:",
      message,
      "",
      "Sent from the {{STUDIO_SHORT}} Studio services page.",
    ].join("\n");

    mailLink.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.textContent = "";

    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name,
          business,
          email: senderEmail,
          phone: senderPhone,
          project,
          budget,
          message,
          company_website: getValue(data, "company_website"),
        }),
      });
      const reply = await response.json().catch(() => ({}));
      if (!response.ok || reply.ok !== true) throw new Error("send failed");

      resultKicker.textContent = "Message sent";
      resultText.textContent =
        "Thanks — your enquiry is in. I’ll reply by email within one business day.";
      mailLink.hidden = true;
      if (resultActions) resultActions.hidden = true;
      revealResult();
    } catch {
      resultKicker.textContent = "Could not send";
      resultText.textContent =
        "The form could not reach the server. Email {{EMAIL}} directly — or use the button below to open your email app with your enquiry filled in.";
      mailLink.hidden = false;
      if (resultActions) resultActions.hidden = false;
      status.textContent = "Sending failed. Please use email instead.";
      revealResult();
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener("input", () => {
    if (!result.hidden) {
      result.hidden = true;
      status.textContent = "";
    }
  });
})();
