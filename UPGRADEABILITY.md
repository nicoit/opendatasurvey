# Upgradeability Assessment

**Date:** 2026-03-18
**Project:** opendatasurvey (opendatacensus) v3.0.0-beta
**Current Node.js requirement:** `^7.7.0` (EOL since 2017)
**Runtime available:** v22.22.0

## Summary

The project has not been actively maintained since ~2019. All dependencies are
missing (not installed) and severely outdated. A full upgrade involves multiple
**breaking changes** across the entire stack.

**Security posture:** 185 vulnerabilities (14 low, 35 moderate, 81 high, 55 critical)

---

## Node.js

| Spec | Value |
|------|-------|
| Required (`engines`) | `^7.7.0` |
| Latest LTS | v22.x |
| **Action** | Update `engines` field; Node 7 APIs are compatible with v22 for this codebase |

---

## Critical Upgrades (breaking changes requiring code rewrites)

### React 15 → 19

**Current:** `react@^15.3.0`, `react-dom@^15.3.0`
**Latest:** `19.x`

**Breaking changes in use:**
- `React.createClass()` — removed in React 16. All components in
  `census/ui_app/` use this pattern (`EntryForm.jsx`, `HelperFields.jsx`,
  `QuestionFields.jsx`, `QuestionForm.jsx`). Must be rewritten as ES6
  classes or function components.
- `React.PropTypes` — removed in React 16. Extensive use throughout
  `census/ui_app/QuestionFields.jsx`. Must import from separate `prop-types`
  package.
- `react-addons-test-utils` (devDep) — removed; replace with
  `react-dom/test-utils` or `@testing-library/react`.

**Effort:** High — all 4 JSX component files need rewriting.

---

### Webpack 1 → 5

**Current:** `webpack@^1.13.2`
**Latest:** `5.x`

**Breaking changes in use:**
- `module.loaders` — renamed to `module.rules` in v2+.
- `loaders: ['babel']` shorthand — removed; must use `loader: 'babel-loader'`
  with full package name.
- `babel-loader@^6` is incompatible with webpack 5; requires `babel-loader@10`.
- All `babel-*` v6 packages must be replaced with `@babel/*` scoped packages
  (e.g., `@babel/core`, `@babel/preset-env`, `@babel/preset-react`).

**Effort:** High — webpack configs and Babel config need full rewrite.

---

### Sequelize 3 → 6

**Current:** `sequelize@^3.1.1`
**Latest:** `6.x`

**Breaking changes:**
- v4: `Model.find()` renamed to `Model.findOne()` (already not used directly
  in models, but check all controllers).
- v5: All methods return native Promises (no more Bluebird by default);
  operators must use `Op` symbols instead of string operators (e.g.,
  `{ $gt: 5 }` → `{ [Op.gt]: 5 }`).
- v6: `Model.upsert()` return type changed; `include` association API changes.
- `umzug@^1.6.0` must be upgraded to `3.x` (different migration runner API)
  alongside Sequelize.

**Effort:** High — all model files and controllers must be audited for operator
syntax and deprecated method usage.

---

### Express Validator 2 → 7

**Current:** `express-validator@^2.13.0`
**Latest:** `7.x`

**Breaking changes:** Complete API rewrite between v2 and v7. The v2 API used
`req.assert()` / `req.validationErrors()`; v7 uses a chain-based API
(`body('field').isEmail()`). All validation code must be rewritten.

**Effort:** Medium — locate all `req.assert` / `req.validationErrors` calls and
rewrite.

---

### Babel v6 → v7

**Current:** `babel-cli@^6`, `babel-core@^6`, `babel-preset-es2015@^6`,
`babel-preset-react@^6`
**Latest:** `@babel/cli`, `@babel/core`, `@babel/preset-env`, `@babel/preset-react`

All `babel-*` packages are unmaintained. The scoped `@babel/*` replacements
are required for webpack 5 / Node 22 compatibility.

**Effort:** Low-Medium — rename packages, update `.babelrc` / `babel.config.js`.

---

## Major Upgrades (breaking API changes)

### pg 6 → 8

**Current:** `pg@^6.1.0` | **Latest:** `8.x`

- v7: `pg.connect` callback API removed; use `Pool` directly.
- v8: Minor changes; largely compatible if using Pool API.
- Sequelize handles pg internally, so direct pg usage is minimal.

**Effort:** Low (mostly handled through Sequelize upgrade).

---

### passport 0.3 → 0.7

**Current:** `passport@^0.3.2` | **Latest:** `0.7.x`

- v0.6+: Session storage changes; `req.user` population differs when using
  `passport.authenticate()` as middleware vs callback.
- OAuth strategy packages also need upgrading:
  - `passport-google-oauth@1` → `passport-google-oauth20@2` (separate package)
  - `passport-facebook@2` → `3.x`

**Effort:** Medium — auth routes and strategy configuration need review.

---

### marked 0.3 → 17

**Current:** `marked@^0.3.3` | **Latest:** `17.x`

The API changed significantly: `marked(str)` is now async and returns a
Promise in v5+. Synchronous use requires `marked.parseInline()` or
configuration options.

**Effort:** Medium — find all `marked(...)` call sites and update.

---

### uuid 3 → 13

**Current:** `uuid@^3.0.1` | **Latest:** `13.x`

- v7+: Named exports only; `require('uuid/v4')` deep imports removed.
  Use `const { v4: uuidv4 } = require('uuid')`.

**Effort:** Low — simple import update.

---

### csv 1 → 6

**Current:** `csv@^1.1.0` | **Latest:** `6.x`

Complete API redesign. The v6 API is stream/callback based with separate
`csv-parse` / `csv-stringify` packages.

**Effort:** Medium — locate all csv usage and rewrite.

---

### nunjucks 2 → 3

**Current:** `nunjucks@^2.5.2` | **Latest:** `3.x`

Mostly compatible; some template rendering changes. Low risk.

**Effort:** Low.

---

### bcrypt 0.8 → 6

**Current:** `bcrypt@^0.8.3` | **Latest:** `6.x`

- v1+: Dropped support for synchronous methods in some versions.
- The async API (`bcrypt.hash`, `bcrypt.compare`) is stable across versions.
- Requires native addons; may need rebuild for Node 22.

**Effort:** Low — verify async usage pattern is correct.

---

## Deprecated Packages (replacements needed)

| Package | Status | Replacement |
|---------|--------|-------------|
| `raven@^0.12.1` | Deprecated (Sentry v1 SDK) | `@sentry/node` |
| `request@^2.56.0` | Deprecated (archived) | `axios`, `node-fetch`, or native `fetch` |
| `react-addons-test-utils` | Removed in React 16 | `@testing-library/react` |
| `babel-jsxgettext` | Unmaintained | Review i18n tooling |
| `metalsmith-s3` | GitHub ref (not npm) | Verify or replace |
| `metalsmith-json-to-files` | GitHub ref (not npm) | Verify or replace |

---

## Minor / Compatible Upgrades

These packages have major version bumps but no breaking changes affecting
current usage:

| Package | Current | Latest | Notes |
|---------|---------|--------|-------|
| `lodash` | `^3.10.0` | `4.x` | `_.find` etc. compatible; some chain API changes |
| `bluebird` | `^3.4.6` | `3.x` | No breaking changes |
| `body-parser` | `^1.12.4` | `2.x` | Now bundled in Express 5 |
| `compression` | `^1.4.4` | `1.x` | Compatible |
| `cors` | `^2.6.1` | `2.x` | Compatible |
| `morgan` | `^1.5.3` | `1.x` | Compatible |
| `moment` | `^2.10.3` | `2.x` | No breaking changes; consider migration to `date-fns` |
| `cookie-parser` | `^1.3.5` | `1.x` | Compatible |
| `express-session` | `^1.11.2` | `1.x` | Compatible |
| `serve-favicon` | `^2.2.1` | `2.x` | Compatible |
| `nconf` | `^0.8.4` | `0.13.x` | Minor API changes |
| `jszip` | `^3.1.3` | `3.x` | Compatible |

---

## Upgrade Strategy (recommended order)

1. **Node.js engine** — update `package.json` `engines` field to `>=18`.
2. **Babel** — migrate from `babel-*` v6 to `@babel/*` v7 packages.
3. **Webpack** — upgrade from v1 to v5, update config syntax (`loaders` → `rules`).
4. **React** — rewrite components from `React.createClass` / `React.PropTypes`
   to modern class or function components with `prop-types` package.
5. **Sequelize + Umzug** — upgrade together (v6 + v3); fix operator syntax and
   any deprecated method calls.
6. **express-validator** — rewrite all validation using chain API.
7. **Authentication stack** — upgrade passport + strategies together.
8. **Remaining packages** — upgrade individually with test coverage at each step.
9. **Replace deprecated packages** — `raven` → `@sentry/node`, `request` → `fetch`.
10. **Run `npm audit fix`** — resolve remaining transitive vulnerabilities.

---

## Risk Assessment

| Area | Risk | Reason |
|------|------|--------|
| React components | High | All components use removed APIs |
| Webpack/Babel pipeline | High | Complete config overhaul needed |
| Sequelize ORM | High | 3 major versions of breaking changes |
| Authentication | Medium | Strategy package API changes |
| Data processing (csv, marked) | Medium | API changes in major versions |
| Express framework | Low-Medium | v5 has some breaking changes |
| Utility packages | Low | Mostly compatible |

Estimated effort for a complete upgrade: **significant** (multiple weeks of
development and testing, assuming good test coverage exists).
