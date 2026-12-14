(() => {
  const form = document.querySelector("[data-enquiry-form]");
  if (!form) return;

  const result = form.querySelector("[data-enquiry-result]");
  const resultKicker = form.querySelector("[data-result-kicker]");
  const resultText = form.querySelector("[data-result-text]");
  const waLink = form.querySelector("[data-wa]");
  const mailLink = form.querySelector("[data-mail]");
  const copyButton = form.querySelector("[data-copy]");
  const messageBox = form.querySelector("[data-message]");
  const copyStatus = form.querySelector("[data-copy-status]");
  const status = form.querySelector("[data-enquiry-status]");
  const submitButton = form.querySelector('button[type="submit"]');

  const endpoint = form.dataset.endpoint || "/api/contact";
  const email = form.dataset.email || "{{EMAIL}}";
  const phone = form.dataset.phone || "{{WHATSAPP_DIGITS}}";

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
      `Phone / WhatsApp: ${orDash(senderPhone)}`,
      `Project: ${orDash(project)}`,
      `Budget: ${orDash(budget)}`,
      "",
      "What is manual or slow today:",
      message,
      "",
      "Sent from the {{STUDIO_SHORT}} Studio services page.",
    ].join("\n");

    waLink.href = `https://wa.me/${phone}?text=${encodeURIComponent(body)}`;
    mailLink.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    messageBox.textContent = body;
    copyStatus.textContent = "";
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
        "Thanks — your enquiry is in. I’ll reply by email or WhatsApp within one business day.";
      messageBox.hidden = true;
      copyButton.hidden = true;
      revealResult();
    } catch {
      resultKicker.textContent = "Could not send";
      resultText.textContent =
        "The form could not reach the server. Use WhatsApp or email below — your message is already written.";
      messageBox.hidden = false;
      copyButton.hidden = false;
      status.textContent = "Sending failed. Please use WhatsApp or email instead.";
      revealResult();
    } finally {
      setBusy(false);
    }
  });

  form.addEventListener("input", () => {
    if (!result.hidden) {
      result.hidden = true;
      copyStatus.textContent = "";
      status.textContent = "";
    }
  });

  copyButton.addEventListener("click", async () => {
    const text = messageBox.textContent || "";
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        helper.remove();
      }
      copyStatus.textContent = "Copied. Paste it into WhatsApp, email or a message.";
    } catch {
      copyStatus.textContent = "Copy failed. Select the message above and copy it manually.";
    }
  });
})();
