---
name: project-admin-editors
description: "Web-based admin editors for opendatasurvey — datasets, questions, questionset schema, site settings, registry"
metadata: 
  node_type: memory
  type: project
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

## Admin Editors for opendatasurvey

**Goal:** Full CRUD web UI for all core entities, eliminating the need to edit Google Sheets for configuration changes.

**Why:** The original system required editing Google Sheets + clicking "Reload" buttons. This is fragile (expired URLs, wrong gids), hard to audit, and blocks non-technical admins.

**How to apply:** All editors follow the same pattern — Nunjucks template with inline JS, fetch to JSON endpoints, panel-based edit form. No React, no build step needed for admin pages.

### Editors (per-site, at /admin/*)

| Editor | URL | Controller | Features |
|--------|-----|-----------|----------|
| Datasets | `/admin/datasets` | `admin.datasetsEditor` | CRUD, category filter, CSV export, QuestionSet selector |
| Questions | `/admin/questions` | `admin.questionsEditor` | CRUD, visual config editor (no JSON), missing-from-schema banner with "Crear" buttons |
| QuestionSet Schema | `/admin/questionset` | `admin.questionsetEditor` | Visual schema builder, question ID dropdown, dependency editor, validation warnings, import/export JSON |
| Site Settings | `/admin/settings` | `admin.settingsEditor` | Grouped settings (general, URLs, appearance, content pages with tabs), merge-save |

### System editor (at system.census.test/*)

| Editor | URL | Controller | Features |
|--------|-----|-----------|----------|
| Registry | `/registry` | `system.registryEditor` | CRUD sites, configurl/adminemail/flags, creation flow docs |

### Key decisions

- **Config visual en Questions**: el campo `config` (JSONB) se edita con controles visuales — score (weight/passValue/passAnyOption), opciones (inline o context key), validación (checkboxes). No hay textarea JSON.
- **Validation en QuestionSet editor**: detecta IDs referenciados que no existen en DB, dependencias a providers que no están en el schema, IDs duplicados. Muestra warnings en tiempo real + en el confirm de guardar.
- **Settings merge-save**: `settingsSave` hace `Object.assign({}, site.settings, newSettings)` para no borrar claves no editadas.
- **React fix**: `QuestionForm.jsx` ahora tolera `ifProvider` con `providerId` inexistente (early return si `currentProviderState` es undefined).

### Routes registered

```
// admin.js routes (per-site, require auth+admin)
GET/POST /admin/datasets[/save|/delete]
GET/POST /admin/questions[/save|/delete]
GET/POST /admin/questionset[/save]
GET/POST /admin/settings[/save]

// system.js routes (system domain, require sysAdmin)
GET/POST /registry[/save|/delete]
```
