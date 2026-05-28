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

### Current State (2026-05-27)

**Completed:**
- Node 22+ target (.nvmrc, engines field)
- package.json fully rewritten with modern deps (v4.0.0)
- Babel 6 → 7 (@babel/core, @babel/register, @babel/preset-env, @babel/preset-react)
- Webpack 1 → 5 — now produces 3 bundles: entry.js (React), site.js (main site + Bootstrap), map.js (Leaflet choropleth)
- SCSS compiled via webpack (sass-loader + mini-css-extract-plugin), outputs to census/static/css/site.css
- Sequelize 3 → 6 (require() instead of import(), prototype methods, Op symbols, findByPk, array order syntax)
- Umzug 1 → 3 (SequelizeStorage, glob-based migration resolution)
- React 15 → 18 (class components already compatible, createRoot, React.createRef)
- Lodash 3 → 4 (full migration: _.head, _.every, _.some, _.includes, _.filter, _.orderBy, _.zipObject, _.fromPairs, _.toPairs, _.omitBy, _.take, _.drop, _.tail, _.trimStart, _.trimEnd)
- marked 0.3 → 4.3 ({marked} destructured export, null-safe wrappers in all server files)
- bcrypt 0.8 → 5.1 (native rebuild)
- Passport 0.3 → 0.7 (req.logout callback form, serialize/deserialize compatible)
- passport-google-oauth → passport-google-oauth20
- Raven → @sentry/node
- uuid 3 → 9 (destructured {v4: uuidv4})
- Bluebird fully removed — from app code, migrations, scripts/, metalsmith plugins. Removed from package.json.
- request module → native fetch in loaders/utils.js
- express-validator v2→v6: custom compatibility shim at census/middlewares/validator.js
- Gulp 3 → 4 (exports-based, fancy-log) — only used for i18n/po file processing
- Dockerfile → multi-stage node:22-alpine (copies compiled JS + CSS from builder)
- Docker Compose test environment (PostgreSQL 16, port 5433)
- zombie.js tests → supertest + cheerio
- All 21 migrations pass
- App starts on port 5555
- **67 core tests passing** (api:22, models:39, scripts:7, localization — no external deps)
- **126 total tests attempted** (14 fail: 10 Google Sheets network-dependent loaders tests + 4 app.js auth-mode tests)
- **Bower fully removed** — bower.json, .bowerrc, census/static/bower_components deleted
- **RequireJS removed** — all AMD modules converted to CommonJS, templates load webpack bundles
- Frontend packages now from npm: jquery, bootstrap-sass, chroma-js, tablesorter, sticky-kit, jquery.kinetic, jquery.dotdotdot, leaflet, pubsub-js, marked, font-awesome, proj4, proj4leaflet
- Dead code removed: census/public/ (old Webpack 1 output), old RequireJS config files
- Production webpack build: site ~525KB, map ~546KB, entry ~439KB (minified)
- **Live instance tested** — all pages render correctly via browser (subdomain routing, SSR React, data loaded from Google Sheets)
- Google Sheets CSV URL format updated: `spreadsheets/d/KEY/export?format=csv&gid=INDEX`
- `marked()` null-safety wrappers applied in: pages.js, census.js, controllers/utils.js, loaders/index.js
- `filters.js` marked import renamed to `markedParser` to fix infinite recursion
- Null-check in `requireDomainAssets` for site with no settings
- `_.sortByOrder` → `_.orderBy` (lodash 4)
- emailjs downgraded from v4 (ESM-only) to v3.8.1 (CJS compatible)
- `disqus-node` lazy-required to avoid missing module error
- Empty `share_submission_buttons.html` created (referenced but missing)

**Key Gotchas Discovered:**
- `_.merge` doesn't copy Symbol keys — can't use it for Sequelize Op operators. Use direct assignment.
- `_.has(sequelizeInstance, 'dotted.path')` doesn't work in lodash 4 + Sequelize 6 — use direct property access.
- Sequelize 6 `update()` with same object reference doesn't detect JSONB changes — use `Object.assign({}, ...)`.
- Subdomain middleware requires `BASE_DOMAIN=dev.census.org` (without port) for supertest tests.
- sticky-kit npm main field is wrong — webpack alias points to dist/sticky-kit.js
- Leaflet.label (old bower plugin) has no npm package — copied to census/static/scripts/map/leaflet-label.js
- L.Control.ZoomMin and sexytables are vendor scripts that require globals (window.L, window.$) — set before requiring them
- css-loader needs `url: false` because SCSS references static images served directly by Express
- **`.dev` TLD is HSTS-preloaded in Chrome** — forces HTTPS. Use `.test` TLD for local development.
- **marked v4+ throws on null/undefined input** — must wrap with `|| ''` fallback
- **throng cluster manager** spawns workers that crash with EADDRINUSE on Node 22. Use `WEB_CONCURRENCY=1` env var.
- **emailjs v4 is ESM-only** — can't `require()` it in CJS codebase. Stick with v3.8.1.
- **Test mode auto-login** (`settings.json test.testing=true`) means auth-dependent tests (login page content, submit→login redirect) fail because the user is always logged in.

**Remaining Work:**
- Sass deprecation warnings (29) from bootstrap-sass — would require Bootstrap 5 upgrade (visual redesign)
- ES modules / async-await refactoring — cosmetic, no functional impact
- Fix 4 app.js tests that conflict with test-mode auto-login
- Mock Google Sheets in loaders tests (or provide stable test fixtures) to fix 10 network-dependent test failures
- throng/cluster compatibility with Node 22 (workers crash on port bind)

### Live Instance Configuration

**Server start:**
```bash
WEB_CONCURRENCY=1 PORT=5555 BASE_DOMAIN=census.test:5555 node server.js
```

**Hosts file entry needed:**
```
127.0.0.1 system.census.test id.census.test argentina.census.test
```

**Access URL:** http://argentina.census.test:5555/

**Seed database (after test runs wipe it):**
```javascript
node -e "
const models = require('./census/models');
const loaders = require('./census/loaders');
const controllerUtils = require('./census/controllers/utils');
models.umzug.up().then(async () => {
  await models.Registry.upsert({ id: 'argentina', settings: { configurl: 'https://docs.google.com/spreadsheets/d/1UC0ov3PAuJJDcfjzvP4eMKvxxKrCyK3q-HRz6EA0VMY/edit#gid=0', adminemail: 'test@test.com,nicoit@nicoit.com.ar' }});
  await loaders.loadConfig('argentina', models);
  await loaders.loadData({ site: 'argentina', Model: models.Place, setting: 'places', mapper: controllerUtils.placeMapper }, models);
  await loaders.loadTranslatedData({ site: 'argentina', Model: models.Dataset, setting: 'datasets', mapper: controllerUtils.datasetMapper }, models);
  await models.sequelize.close();
});
"
```

**Argentina site data:**
- Google Sheet: `1UC0ov3PAuJJDcfjzvP4eMKvxxKrCyK3q-HRz6EA0VMY`
- Tabs: gid=0 (config), gid=1 (places, gid from `1056537985` but loaded via config URL), gid=2 (datasets)
- 50 places, 17 datasets loaded
- Custom questions include `locacion_visualizacion` (triggers harmless console.warn in SSR)

### Index Generator (index/generate.js)

Offline static site builder for the "Open Data Index" (GODI):
- Metalsmith pipeline that fetches survey data from DB + JSON APIs
- Renders HTML pages for each place/dataset using Nunjucks templates
- Deploys to S3 as a static website or builds locally
- Run via: `npm run generate_index` or `node index/generate.js <site> --year=2016 --local|--deploy`
- Custom plugins: metalsmith-godi-getdata, metalsmith-godi-ensurebucket, metalsmith-godi-indexsettings, metalsmith-godi-apidatatofiles, metalsmith-godi-updatedatafiles, metalsmith-godi-stripbuild
- Uses: AWS SDK v3 (@aws-sdk/client-s3, @aws-sdk/lib-storage), metalsmith, metalsmith-layouts, nunjucks, i18n-abide
- findById already fixed to findByPk, Bluebird already removed, AWS SDK v2→v3 migrated, custom plugins replace metalsmith-s3/metalsmith-request/metalsmith-json-to-files

### Test Environment

- Docker PostgreSQL 16 on port 5433 via `docker-compose.test.yml`
- Databases: opendatacensus, opendatacensus_test
- settings.json configured for local dev (port 5433, user opendatacensus, pass testpass)
- Run core tests: `BASE_DOMAIN=dev.census.org PORT=5555 npx mocha --ignore tests/question_form.js tests/api.js tests/models.js tests/scripts.js tests/localization.js --timeout 10000`
- Run all tests (includes network-dependent): `BASE_DOMAIN=dev.census.org PORT=5555 npx mocha --ignore tests/question_form.js tests/ --timeout 10000`
- Start app: `WEB_CONCURRENCY=1 PORT=5555 BASE_DOMAIN=census.test:5555 node server.js`
- Webpack dev: `npx webpack --mode development --config webpack.config.development.js`
- Webpack prod: `npx webpack --mode production --config webpack.config.production.js`

### Architecture (unchanged)

- Express MVC with Nunjucks server-side templates
- Small React 18 UI (6 JSX form components for entry submission, SSR via react-dom/server)
- PostgreSQL + Sequelize 6 ORM + Umzug 3 migrations
- Passport auth (Facebook, Google OAuth2, Local)
- Metalsmith static site generator (for Open Data Index pages)
- Frontend: Webpack 5 bundles (site/map/entry), Bootstrap 3 via bootstrap-sass, jQuery, Leaflet
- CSS: SCSS → webpack sass-loader → census/static/css/site.css
- Subdomain routing: `subdomain` npm package, domain extracted from Host header using `base_domain` config
- Session: `cookie-session` with domain set to `.{base_domain}` (without port)
- Cluster: `throng` package manages worker processes (use WEB_CONCURRENCY=1 for dev)
