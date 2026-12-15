# Data processing terms (template)

> Template only, not legal advice. Have a lawyer review before signing with a client. Replace bracketed fields. This covers customer data processed by SlotWise on behalf of the client business.

---

**Data Processing Terms**

between

**[Client legal name], [registered address], [city], India** (the “Client”, acting as data controller / data fiduciary for its customers)

and

**Polarbeam Studio, a freelance practice of Yash Verma, [address if required], India** (“Processor”, “Polarbeam”)

**Effective date:** [DD Month YYYY]

## 1. Background

The Client uses the SlotWise booking and customer-support service deployed at [domain] (the “Service”) to manage appointments, payments, and customer communications for its business. The Client controls the customer and booking data submitted to the Service. Polarbeam processes that data only to provide, secure, and support the Service.

## 2. Subject matter and duration

- **Subject:** Processing of personal data of the Client’s customers and prospects as necessary to operate the Service.
- **Duration:** For the term of the Client’s subscription and the wind-down/retention period in section 8.
- **Categories of data subjects:** The Client’s customers and potential customers; staff members whose names/schedules are entered into the Service.
- **Categories of personal data:** Name, phone number, optional email, booking details, service/staff preference, notes, message content, opt-out status, payment reference/status (card data is handled by Razorpay, not Polarbeam), IP/request metadata used for security/rate limiting.
- **Nature of processing:** Hosting, storage, retrieval, transmission (email/WhatsApp/AI assistant where enabled), backup, and support.

## 3. Purpose

Polarbeam processes personal data only on documented instructions of the Client, which are these terms and the Client’s configuration of the Service, to:

1. Provide the booking page, dashboard, reminders, and related features.
2. Process deposits/payments through the Client’s own Razorpay account and record payment status.
3. Send messages from the Client’s own WhatsApp Business account when enabled.
4. Generate AI assistant replies when enabled by the Client.
5. Secure, troubleshoot, backup, restore, and maintain the Service.
6. Comply with applicable law.

Polarbeam does not sell personal data, use it for advertising, or use it to train general AI models. Polarbeam does not use the Client’s data for any purpose other than providing and supporting the Service without the Client’s written instruction or as required by law.

## 4. Roles and obligations

The Client is responsible for:

1. Providing clear notices to its customers and obtaining valid consent or other lawful basis for data collection and for receiving messages.
2. Configuring the Service accurately (services, policies, FAQs, recipient lists) and maintaining its own integrations/accounts.
3. Responding to its customers’ requests and providing them with its privacy notice and contact details.
4. Complying with applicable Indian laws, including the Digital Personal Data Protection Act, 2023, and consumer-protection rules.

Polarbeam is responsible for:

1. Processing only on the Client’s instructions and as described in these terms.
2. Implementing reasonable technical and organisational safeguards: encrypted transport (HTTPS), bcrypt password hashing, tenant-scoped access, restricted administrative access, and periodic updates.
3. Assisting the Client with reasonable requests relating to access, correction, deletion, or export of their customers’ data.
4. Promptly notifying the Client of any personal-data breach affecting the Client’s data that becomes known to Polarbeam, with available details and mitigation steps.
5. Engaging subprocessors only under written terms imposing equivalent obligations.

## 5. Subprocessors

As of the effective date, Polarbeam uses:

| Subprocessor | Purpose | Location |
| --- | --- | --- |
| Render Services, Inc. | Application and database hosting (client stack) | [region, e.g. Singapore] |
| Neon, Inc. | Managed Postgres (demo stack) | [region] |
| Cloudflare, Inc. | DNS | Global |
| Brevo (Sendinblue) | Transactional email notifications | EU/Global |
| Razorpay Software Private Limited | Payments and refunds, in the Client’s account | India |
| Meta Platforms, Inc. | WhatsApp Cloud API messages, in the Client’s WhatsApp Business account | Global |
| OpenAI, L.L.C. or Anthropic, PBC | AI assistant replies, only if enabled by the Client | Global |

Polarbeam will give the Client reasonable advance notice of any material change to subprocessors used for the Client’s data, and the Client may object on reasonable data-protection grounds. The Client authorises the use of the subprocessors listed for the term.

## 6. Security and confidentiality

Polarbeam restricts access to authorized personnel and contractors who need it to operate and support the Service and who are bound by confidentiality obligations. Security measures include HTTPS/TLS, hashed passwords, session-version invalidation on password change, rate limiting, role separation per deployment, and database backups. No method of transmission or storage is completely secure; Polarbeam cannot guarantee absolute security.

## 7. Data location and cross-border transfer

The Client chooses the hosting region during onboarding (default Singapore). Subprocessors may process data in other jurisdictions as described in their terms. Where required, the Client is responsible for ensuring its own cross-border transfer compliance; Polarbeam will provide information reasonably needed for that assessment.

## 8. Retention, deletion, and return

1. During the term, data is retained in the Client’s deployment to operate the Service.
2. On termination, Polarbeam will provide an export of the Client’s data in a common format (database dump and/or CSV/JSON) within [15] business days of a written request, subject to settlement of outstanding invoices.
3. Polarbeam will retain the Client’s active database for [30] days after termination for export purposes, then delete it, unless a longer period is required by law or agreed in writing.
4. Polarbeam will delete its active copy and instruct subprocessors to delete, except for backups that are securely retained until their normal expiry (for example, encrypted 7-day backup artifacts or hosting provider backup windows) and any records required by law.
5. The Client should export any data it needs before deletion; Polarbeam is not responsible for lost data after the retention window.

## 9. AI assistant data (if enabled)

When the AI assistant is enabled, customer messages and relevant business facts may be sent to the selected AI provider to generate a reply. The Client chooses whether to enable this feature and which provider/key to use. Polarbeam does not use those messages for model training; the provider’s own terms govern its handling. If the Client does not want AI processing, set `AI_PROVIDER=mock` or leave the AI provider disabled.

## 10. Audit and cooperation

Polarbeam will provide information reasonably necessary to demonstrate compliance with these terms and will cooperate with a reasonable written request from the Client in response to a regulator or a data subject, insofar as the Client cannot satisfy it directly. Audits requiring access to Polarbeam systems are remote, during business hours, on reasonable prior notice, no more than once per 12 months, and at the Client’s cost.

## 11. Liability

Each party’s liability arising out of these terms is subject to the limitations in the Client’s agreement for the Service. Where the Client requires a separate negotiated limitation for data-protection breaches, it must be explicitly agreed in writing.

## 12. Governing law

These terms are governed by the laws of India. Courts at the place where Polarbeam operates have exclusive jurisdiction, unless applicable law requires otherwise.

## 13. Order of precedence

If these terms conflict with the main services agreement, these terms prevail on data protection; otherwise the main agreement prevails.

---

**Agreed by:**

For and on behalf of **[Client legal name]**

Name: ______________________  Title: ______________________

Signature: ______________________  Date: ______________

For and on behalf of **Polarbeam Studio**

Name: Yash Verma  Title: Proprietor, Polarbeam Studio

Signature: ______________________  Date: ______________
