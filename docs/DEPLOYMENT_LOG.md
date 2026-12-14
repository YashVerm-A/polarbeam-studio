# Deployment log

All timestamps are UTC. No credentials, tokens, private keys, or personal
addresses are recorded here.

## 2026-12-14

| Time     | Resource          | Action                                                                                  | Result  |
| -------- | ----------------- | --------------------------------------------------------------------------------------- | ------- |
| 05:15:00 | Local workstation | Checked git, Node, npm, gh, jq, curl, npx, and wrangler versions.                       | Pass    |
| 05:15:00 | Environment       | Checked required variables are set without printing values.                             | Pass    |
| 05:15:00 | GitHub            | Checked account and token scopes.                                                       | Pass    |
| 05:15:00 | Cloudflare        | Verified API token and looked up `polarbeam.dev`.                                       | Pass    |
| 05:15:00 | GitHub            | Confirmed the old `northbeam-studio` repository is absent.                              | Pass    |
| 05:15:00 | Cloudflare DNS    | Listed MX records for `polarbeam.dev`.                                                  | None    |
| 05:15:00 | Brevo             | Account API check blocked by the authorized-IP control.                                 | Blocked |
| 05:22:00 | Brevo             | Re-checked account after the account owner allowed the IP.                              | Pass    |
| 05:22:00 | Local repository  | Ran `npm ci` and `npm run check`.                                                       | Pass    |
| 05:22:00 | Local repository  | Scanned tracked files and all commits for secret patterns.                              | Pass    |
| 05:22:00 | Local repository  | Confirmed branch `main`, no remote, and no real env/key files.                          | Pass    |
| 05:22:00 | Local repository  | Moved the archived rebuild plan under `docs/`.                                          | Done    |
| 05:23:00 | GitHub repository | Created public `YashVerm-A/polarbeam-studio` with no initial files.                     | Created |
| 05:23:00 | GitHub repository | Added `origin` and pushed `main` without force.                                         | Pushed  |
| 05:23:00 | GitHub branch     | Verified remote HEAD equals local HEAD.                                                 | Match   |
| 05:24:00 | GitHub repository | Enabled automatic deletion of merged branches.                                          | Enabled |
| 05:24:00 | GitHub security   | Enabled Dependabot alerts and security updates.                                         | Enabled |
| 05:24:00 | GitHub security   | Confirmed secret scanning and push protection are enabled.                              | Enabled |
| 05:24:00 | GitHub Actions    | CI run completed successfully.                                                          | Pass    |
| 05:24:00 | GitHub Actions    | Secret scanning failed on the repository's initial commit range.                        | Failed  |
| 05:25:00 | GitHub Actions    | Replaced the secret scan with pinned, checksum-verified Gitleaks CLI over full history. | Updated |
