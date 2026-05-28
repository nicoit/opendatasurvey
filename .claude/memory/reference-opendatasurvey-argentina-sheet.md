---
name: reference-opendatasurvey-argentina-sheet
description: "Google Sheet ID and tab structure for the Argentina census site configuration"
metadata:
  node_type: memory
  type: reference
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

## Argentina Census Site — Google Sheet Config

**Sheet ID:** `1UC0ov3PAuJJDcfjzvP4eMKvxxKrCyK3q-HRz6EA0VMY`
**Full URL:** https://docs.google.com/spreadsheets/d/1UC0ov3PAuJJDcfjzvP4eMKvxxKrCyK3q-HRz6EA0VMY/edit

**Tabs:**
- gid=0 — Site config (key/value pairs: title, place settings URL, dataset settings URL, custom CSS, etc.)
- gid=1056537985 — Places (50 rows: id, name, slug for each city/province)
- gid=2 (from config URL) — Datasets (17 rows: budget, spending, elections, maps, law, etc.)

**Config sheet structure:** Two columns — `key` and `value`. The `places` key contains a URL pointing to the places tab, `datasets` key to datasets tab, etc.

**Known data quirks:**
- Custom question `locacion_visualizacion` not in standard schema (triggers console.warn during SSR)
- An empty-id question row also triggers the same warning
- These are harmless — the submit form still renders, it just skips unknown question types

Related: [[project-opendatasurvey-modernization]]
