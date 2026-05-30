---
name: project-opendatasurvey-modernization
description: Modernizing opendatasurvey from 2016-era Node 7 stack to Node 22+ with all modern deps — tracking progress and architecture decisions
metadata: 
  node_type: memory
  type: project
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

## Modernization of opendatasurvey at /Users/ntellez/indices/opendatasurvey

**Goal:** Upgrade the entire stack from 2016-era dependencies to modern equivalents while retaining all functionality.

**Why:** The app is stuck on Node 7, React 15, Sequelize 3, Webpack 1 — completely unmaintainable and insecure.

**How to apply:** When working in this repo, all changes must preserve the existing Express MVC + Nunjucks template + small React UI architecture. Don't restructure — just modernize.

### Current State (2026-05-30)

**Completed:**
- Node 22+ target (.nvmrc, engines field)
- Full dependency modernization (Express 4.21, Sequelize 6, Webpack 5, React 18, Babel 7, etc.)
- Bower fully removed, replaced with npm
- Live instance running on `http://argentina.census.test:5555/`
- 105 tests passing
- **Admin panel fully built** with visual editors for all core entities (see [[project-admin-editors]])
- Bug fixes: adminemail/reviewers string→array, React QuestionForm crash on missing provider
- `settings.json` has `base_domain` and `appconfig.port` — no env vars needed for local dev

**Key Configuration:**
- `settings.json`: `base_domain: "census.test:5555"`, `appconfig.port: 5555`, `sysAdmin` includes `nicoit@nicoit.com.ar`
- Server start: `node debug-server.js` (no env vars needed)
- Hosts: `127.0.0.1 system.census.test id.census.test argentina.census.test`

**Remaining Work:**
- Sass deprecation warnings (29) from bootstrap-sass
- ES modules / async-await refactoring (cosmetic)
- Fix 4 app.js tests that conflict with test-mode auto-login
- Mock Google Sheets in loaders tests (10 network-dependent failures)
- Places admin editor (not yet built)

### Architecture (unchanged)

- Express MVC with Nunjucks server-side templates
- Small React 18 UI (6 JSX form components for entry submission, SSR via react-dom/server)
- PostgreSQL + Sequelize 6 ORM + Umzug 3 migrations
- Passport auth (Facebook, Google OAuth2, Local)
- Metalsmith static site generator (for Open Data Index pages)
- Frontend: Webpack 5 bundles (site/map/entry), Bootstrap 3 via bootstrap-sass, jQuery, Leaflet
- Subdomain routing: `subdomain` npm package, domain from Host header using `base_domain` config
- Test mode: `settings.json test.testing=true` auto-logs in as nicoit
