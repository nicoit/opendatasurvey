---
name: feedback-dev-tld-chrome
description: "Never use .dev TLD for local development — Chrome HSTS-preloads it, forcing HTTPS. Use .test instead."
metadata:
  node_type: memory
  type: feedback
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

Never use `.dev` TLD for local HTTP development servers. Chrome (and other browsers) have HSTS preloaded for the entire `.dev` TLD, which forces all requests to HTTPS. Since local dev servers typically serve HTTP only, the browser silently upgrades the connection and the page fails to load.

**Why:** User spent time debugging "homepage not working on Chrome" when the actual issue was Chrome upgrading `http://argentina.dev.census.org:5555` to HTTPS automatically.

**How to apply:** Use `.test` (RFC 2606 reserved TLD, no HSTS) or `.localhost` for local development. The opendatasurvey live instance uses `census.test:5555` with subdomains like `argentina.census.test`.

Related: [[project-opendatasurvey-modernization]], [[reference-opendatasurvey-test-commands]]
