---
name: reference-opendatasurvey-test-commands
description: "Commands to start/test the opendatasurvey app locally — Docker DB, mocha tests, webpack build, live instance"
metadata: 
  node_type: memory
  type: reference
  originSessionId: 14a9aaee-5ef4-45cb-80c0-001e520fd00b
---

## Test Environment Commands for opendatasurvey

**Start test database:**
```bash
cd /Users/ntellez/indices/opendatasurvey
docker compose -f docker-compose.test.yml up -d
```

**Run core tests (67 pass, no network deps):**
```bash
BASE_DOMAIN=dev.census.org PORT=5555 npx mocha --ignore tests/question_form.js tests/api.js tests/models.js tests/scripts.js tests/localization.js --timeout 10000
```

**Run all tests (126 attempted, 14 fail due to network/auth-mode):**
```bash
BASE_DOMAIN=dev.census.org PORT=5555 npx mocha --ignore tests/question_form.js tests/ --timeout 10000
```

**Run single test file (use --bail to stop at first failure):**
```bash
BASE_DOMAIN=dev.census.org PORT=5555 npx mocha tests/<file>.js --timeout 10000 --bail
```

**Start the app (live instance):**
```bash
WEB_CONCURRENCY=1 PORT=5555 BASE_DOMAIN=census.test:5555 node server.js
```

**Hosts file entry (requires sudo):**
```
127.0.0.1 system.census.test id.census.test argentina.census.test
```

**Access URL:** http://argentina.census.test:5555/

**Seed database with Argentina data:**
```bash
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

**Build frontend:**
```bash
npx webpack --config webpack.config.production.js
```

**DB connection:** localhost:5433, user: opendatacensus, pass: testpass, db: opendatacensus / opendatacensus_test

**Critical env vars:**
- `PORT=5555` — macOS AirPlay uses 5000
- `BASE_DOMAIN=dev.census.org` — for tests (subdomain middleware, no port)
- `BASE_DOMAIN=census.test:5555` — for live instance (with port, .test TLD avoids Chrome HSTS)
- `WEB_CONCURRENCY=1` — prevents throng from spawning workers that crash on Node 22

**Known test failures:**
- `tests/question_form.js` — requires enzyme (old React test lib), always skip
- 10 loaders tests — network-dependent (fetch Google Sheets), fail without network or if test sheets unavailable
- 4 app.js tests (Login, /country/submit→/login, qsSchema, review page) — conflict with test-mode auto-login in settings.json
