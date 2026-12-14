# Deployment log

All timestamps are UTC. No credentials, tokens, private keys, or personal
addresses are recorded here.

## 2026-12-14

| Time     | Resource          | Action                                                            | Result  |
| -------- | ----------------- | ----------------------------------------------------------------- | ------- |
| 05:15:00 | Local workstation | Checked git, Node, npm, gh, jq, curl, npx, and wrangler versions. | Pass    |
| 05:15:00 | Environment       | Checked required variables are set without printing values.       | Pass    |
| 05:15:00 | GitHub            | Checked account and token scopes.                                 | Pass    |
| 05:15:00 | Cloudflare        | Verified API token and looked up `polarbeam.dev`.                 | Pass    |
| 05:15:00 | GitHub            | Confirmed the old `northbeam-studio` repository is absent.        | Pass    |
| 05:15:00 | Cloudflare DNS    | Listed MX records for `polarbeam.dev`.                            | None    |
| 05:15:00 | Brevo             | Account API check blocked by the authorized-IP control.           | Blocked |
| 05:22:00 | Brevo             | Re-checked account after the account owner allowed the IP.        | Pass    |
| 05:22:00 | Local repository  | Ran `npm ci` and `npm run check`.                                 | Pass    |
| 05:22:00 | Local repository  | Scanned tracked files and all commits for secret patterns.        | Pass    |
| 05:22:00 | Local repository  | Confirmed branch `main`, no remote, and no real env/key files.    | Pass    |
| 05:22:00 | Local repository  | Moved the archived rebuild plan under `docs/`.                    | Done    |
