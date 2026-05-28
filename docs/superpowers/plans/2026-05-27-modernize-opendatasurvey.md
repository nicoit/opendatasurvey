# OpenDataSurvey Modernization Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade all dependencies from 2016-era versions to modern equivalents while retaining full functionality of this Express/Sequelize/React census application.

**Architecture:** Express 4 MVC with Nunjucks server-side templates, a small React form UI (6 JSX files), PostgreSQL via Sequelize ORM with Umzug migrations, Passport OAuth (Google/Facebook/Local), Metalsmith static site generator for index pages, Bower+Gulp frontend build pipeline. The modernization keeps the same architecture but replaces deprecated tooling (Bower→npm, Webpack 1→5, Babel 6→7, Gulp 3→4) and upgrades all runtime dependencies to current major versions.

**Tech Stack:** Node 22, Express 4.21, Sequelize 6, React 18, Webpack 5, Babel 7, PostgreSQL (pg 8), Passport 0.7, @sentry/node

---

## File Structure

**Modified files (by phase):**

### Phase 1 — Foundation
- `package.json` — all dependency versions, scripts, engines field
- `webpack.config.base.js` — Webpack 5 config format
- `webpack.config.development.js` — Webpack 5 dev config
- `webpack.config.production.js` — Webpack 5 prod config
- `census/app.js` — remove `babel-core/register`, update middleware usage
- `.babelrc` (create) — Babel 7 presets config
- `gulpfile.js` — Gulp 4 API (series/parallel, no more gulp.task with deps)
- `bower.json` (delete) — replaced by npm packages

### Phase 2 — Database
- `census/models/index.js` — Sequelize 6 initialization (no `sequelize.import`)
- `census/models/user.js` — class-based model definition (no `instanceMethods` option)
- `census/models/entry.js` — class-based model definition
- `census/models/dataset.js` — class-based model definition
- `census/models/place.js` — class-based model definition
- `census/models/question.js` — class-based model definition
- `census/models/questionset.js` — class-based model definition
- `census/models/registry.js` — class-based model definition
- `census/models/site.js` — class-based model definition
- `census/models/notification-log.js` — class-based model definition
- `census/routes/utils.js` — replace deprecated `$overlap` operator with `[Op.overlap]`

### Phase 3 — Security & Auth
- `census/models/user.js` — bcrypt 5 API (async by default)
- `census/routes/utils.js` — Passport 0.7 strategy setup
- `census/app.js` — replace Raven with @sentry/node

### Phase 4 — Frontend
- `census/ui_app/EntryForm.jsx` — React 18 (no `React.createClass`, functional component)
- `census/ui_app/QuestionForm.jsx` — React 18 class component or functional
- `census/ui_app/QuestionFields.jsx` — React 18
- `census/ui_app/HelperFields.jsx` — React 18
- `census/ui_app/entry.jsx` — React 18 `createRoot` API
- `tests/utils.js` — remove Bluebird, use native Promise
- `census/app.js` — remove Bluebird require

### Phase 5 — Cleanup
- `Dockerfile` — node:22-alpine, multi-stage build
- `server.js` — modern syntax
- `.nvmrc` (create) — pin Node 22
- `census/config/index.js` — remove lodash dependency where trivial

---

## Phase 1: Foundation (Node 22, Webpack 5, Babel 7, Remove Bower)

### Task 1: Update package.json engines and core tooling

**Files:**
- Modify: `package.json`
- Create: `.babelrc`
- Create: `.nvmrc`
- Delete: `bower.json`

- [ ] **Step 1: Create .nvmrc**

```
22
```

- [ ] **Step 2: Create .babelrc with Babel 7 presets**

```json
{
  "presets": [
    ["@babel/preset-env", { "targets": { "node": "22" } }],
    "@babel/preset-react"
  ]
}
```

- [ ] **Step 3: Update package.json engines field**

Change:
```json
"engines": {
  "node": "^7.7.0"
}
```

To:
```json
"engines": {
  "node": ">=22.0.0"
}
```

- [ ] **Step 4: Replace Babel 6 deps with Babel 7 in package.json**

Remove these dependencies:
- `babel-cli`
- `babel-core`
- `babel-loader`
- `babel-preset-es2015`
- `babel-preset-react`

Add these dependencies:
- `@babel/core`: `^7.24.0`
- `@babel/preset-env`: `^7.24.0`
- `@babel/preset-react`: `^7.24.0`
- `@babel/register`: `^7.24.0`
- `babel-loader`: `^9.1.3`

Remove from devDependencies:
- `babel-jsxgettext`

- [ ] **Step 5: Replace Webpack 1 with Webpack 5 in package.json**

Remove:
- `webpack`: `^1.13.2`

Add:
- `webpack`: `^5.91.0`
- `webpack-cli`: `^5.1.4`

- [ ] **Step 6: Move Bower frontend deps into package.json dependencies**

Add these to `dependencies`:
- `bootstrap-sass`: `^3.4.3`
- `font-awesome`: `^4.7.0`
- `tablesorter`: `^2.31.3`
- `leaflet`: `^1.9.4`
- `chroma-js`: `^2.4.2`
- `pubsub-js`: `^1.9.4`

Note: `jquery` is already in package.json. `requirejs`, `domReady`, `sticky-kit`, `html5shiv`, `Leaflet.label`, `jQuery.dotdotdot`, `jquery.kinetic` are either deprecated or can be replaced later — for now just keep them listed as regular npm deps if available or note them as TODO.

- [ ] **Step 7: Update Gulp from 3 to 4 in devDependencies**

Remove:
- `gulp`: `^3.8.9`
- `gulp-util`: `^3.0.7`

Add:
- `gulp`: `^4.0.2`

- [ ] **Step 8: Update other outdated deps to latest compatible versions**

In dependencies, update:
- `lodash`: `^3.10.0` → `^4.17.21`
- `nunjucks`: `^2.5.2` → `^3.2.4`
- `marked`: `^0.3.3` → `^4.3.0`
- `express-validator`: `^2.13.0` → `^7.0.1`
- `validator`: `^6.1.0` → `^13.12.0`
- `morgan`: `^1.5.3` → `^1.10.0`
- `compression`: `^1.4.4` → `^1.7.4`
- `cors`: `^2.6.1` → `^2.8.5`
- `body-parser`: `^1.12.4` → `^1.20.2`
- `cookie-parser`: `^1.3.5` → `^1.4.6`
- `cookie-session`: `^1.2.0` → `^2.1.0`
- `express-session`: `^1.11.2` → `^1.18.0`
- `csv`: `^1.1.0` → `^6.3.8`
- `debug`: `^2.6.0` → `^4.3.4`
- `uuid`: `^3.0.1` → `^9.0.1`
- `moment`: `^2.10.3` → `^2.30.1`
- `xss`: `^0.2.13` → `^1.0.15`
- `jsonexport`: `^1.5.2` → `^3.2.0`
- `aws-sdk`: remove (replace with `@aws-sdk/client-s3`: `^3.540.0` if S3 is still used)
- `request`: remove (replace with `node-fetch`: `^3.3.2` or use native `fetch`)

In devDependencies, update:
- `mocha`: `^3.0.2` → `^10.4.0`
- `chai`: `^3.5.0` → `^4.4.1`
- `chai-as-promised`: `^5.1.0` → `^7.1.2`
- `eslint`: `^3.0.1` → `^8.57.0`
- `nodemon`: `^1.17.4` → `^3.1.0`
- `supertest`: `^2.0.0` → `^6.3.4`

Remove (deprecated/unnecessary):
- `istanbul` (replace with `c8`: `^9.1.0`)
- `enzyme`, `react-addons-test-utils` (replace with `@testing-library/react`: `^14.2.0`)
- `zombie` (replace with `supertest` for HTTP testing)
- `jsdom`: `^9.4.2` → `^24.0.0`
- `jsdom-global`: remove
- `rewire`: remove
- `coveralls`: remove

- [ ] **Step 9: Update npm scripts in package.json**

```json
"scripts": {
  "entry-admin": "node scripts/entry-admin.js",
  "generate_index": "DEBUG=metalsmith-godi-*,metalsmith-timer node index/generate.js",
  "generate_index_dev": "DEBUG=metalsmith-godi-*,metalsmith-timer INDEX_DOMAIN_SUFFIX=dev node index/generate.js",
  "migrate_users": "node scripts/users.js",
  "anonymize_user": "node scripts/anonymize-user.js",
  "start": "node server.js",
  "start_dev": "INDEX_DOMAIN_SUFFIX=dev nodemon server.js -e js,jsx,html,json --ignore index/",
  "debug": "node --inspect debug-server.js",
  "test": "NODE_ENV=test c8 mocha --require @babel/register --recursive tests/ --timeout 20000",
  "lint": "eslint census/**/*.js census/**/*.jsx --ignore-pattern '**/census/migrations/**' --ignore-pattern '**/census/locale/**' --quiet || exit 0",
  "posttest": "npm run lint",
  "dev": "webpack --mode development --watch --config webpack.config.development.js",
  "build": "webpack --mode production --progress --config webpack.config.production.js",
  "postinstall": "npm run build"
}
```

- [ ] **Step 10: Delete bower.json**

Remove the file entirely. Bower dependencies have been moved to npm.

- [ ] **Step 11: Run `npm install` and verify no critical errors**

Run: `npm install`
Expected: dependencies install without errors (warnings are acceptable)

- [ ] **Step 12: Commit**

```bash
git add package.json .babelrc .nvmrc
git rm bower.json
git commit -m "chore: update package.json to modern deps, remove Bower, add Babel 7 config"
```

---

### Task 2: Migrate Webpack 1 → Webpack 5

**Files:**
- Modify: `webpack.config.base.js`
- Modify: `webpack.config.development.js`
- Modify: `webpack.config.production.js`

- [ ] **Step 1: Rewrite webpack.config.base.js for Webpack 5**

```javascript
'use strict';

const path = require('path');

const BUILD_DIR = path.resolve(__dirname, 'census/static/scripts/compiled');
const APP_DIR = path.resolve(__dirname, 'census/ui_app');

module.exports = {
  entry: path.join(APP_DIR, 'entry.jsx'),
  devtool: 'source-map',
  output: {
    path: BUILD_DIR,
    filename: 'entry.js'
  },
  resolve: {
    extensions: ['.js', '.jsx']
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        include: APP_DIR,
        use: {
          loader: 'babel-loader'
        }
      }
    ]
  }
};
```

- [ ] **Step 2: Rewrite webpack.config.development.js**

```javascript
'use strict';

const {merge} = require('webpack-merge');
const baseConfig = require('./webpack.config.base');

module.exports = merge(baseConfig, {
  mode: 'development',
  devtool: 'eval-source-map'
});
```

Note: Add `webpack-merge` to devDependencies: `"webpack-merge": "^5.10.0"`

- [ ] **Step 3: Rewrite webpack.config.production.js**

```javascript
'use strict';

const {merge} = require('webpack-merge');
const baseConfig = require('./webpack.config.base');

module.exports = merge(baseConfig, {
  mode: 'production',
  devtool: 'source-map'
});
```

- [ ] **Step 4: Run webpack build to verify**

Run: `npx webpack --mode production --config webpack.config.production.js`
Expected: Build completes (may have React warnings that will be fixed in Phase 4)

- [ ] **Step 5: Commit**

```bash
git add webpack.config.base.js webpack.config.development.js webpack.config.production.js package.json
git commit -m "chore: migrate Webpack 1 to Webpack 5"
```

---

### Task 3: Migrate Gulp 3 → Gulp 4

**Files:**
- Modify: `gulpfile.js`

- [ ] **Step 1: Rewrite gulpfile.js for Gulp 4 API**

Gulp 4 removes `gulp.task` with dependency arrays and `gulp-util`. Replace with `exports` and `series`/`parallel`.

```javascript
'use strict';

const {src, dest, series} = require('gulp');
const gulpConcatPo = require('gulp-concat-po');
const gulpXgettext = require('gulp-xgettext');
const gulpReplace = require('gulp-replace');
const gulpRename = require('gulp-rename');
const gulpFilter = require('gulp-filter');
const {exec} = require('child_process');
const fancyLog = require('fancy-log');

function pot() {
  const jsFilter = gulpFilter('**/controllers/*.js', {restore: true});
  const htmlFilter = gulpFilter('**/*.html', {restore: true});
  const excludedDirs = '!(views_old|static|migrations|locale|ui_app|public)';

  return src(['census/' + excludedDirs + '/**/*.{html,js}'])
    .pipe(htmlFilter)
    .pipe(gulpReplace(/or gettext/g, '|| gettext'))
    .pipe(gulpReplace(/or false/g, '|| false'))
    .pipe(gulpReplace(/or \'\'/g, '|| \'\''))
    .pipe(gulpXgettext({
      language: 'jinja',
      bin: 'node_modules/.bin/jsxgettext'
    }))
    .pipe(htmlFilter.restore)
    .pipe(jsFilter)
    .pipe(gulpXgettext({
      bin: 'node_modules/.bin/jsxgettext'
    }))
    .pipe(jsFilter.restore)
    .pipe(gulpConcatPo('messages.pot', {
      headers: {
        'POT-Creation-Date': new Date().toISOString(),
        'Content-Transfer-Encoding': '8bit',
        'Project-Id-Version': 'PACKAGE VERSION',
        'Language-Team': 'LANGUAGE <LL@li.org>',
        'Content-Type': 'text/plain; charset=utf-8'
      }
    }))
    .on('error', fancyLog)
    .pipe(dest('census/locale/templates/LC_MESSAGES'));
}

function updatePo(done) {
  exec('./node_modules/.bin/merge-po locale', done);
}

function compilePo(done) {
  exec('./node_modules/.bin/compile-json ./census/locale ./census/locale', done);
}

exports.pot = pot;
exports['update-po'] = updatePo;
exports['compile-po'] = compilePo;
```

Note: `gulp-ruby-sass` and `compileStyles` are removed — SCSS compilation should be handled by a `sass` npm package in a separate script if needed, since `gulp-ruby-sass` requires Ruby. Add `fancy-log` to devDependencies: `"fancy-log": "^2.0.0"`.

- [ ] **Step 2: Verify gulp tasks list**

Run: `npx gulp --tasks`
Expected: Lists `pot`, `update-po`, `compile-po`

- [ ] **Step 3: Commit**

```bash
git add gulpfile.js package.json
git commit -m "chore: migrate Gulp 3 to Gulp 4, remove ruby-sass dependency"
```

---

### Task 4: Update census/app.js for Babel 7 and middleware changes

**Files:**
- Modify: `census/app.js`

- [ ] **Step 1: Replace babel-core/register with @babel/register**

Change line 3 of `census/app.js` from:
```javascript
require('babel-core/register')({
  presets: ['es2015', 'react']
});
```

To:
```javascript
require('@babel/register')({
  presets: ['@babel/preset-env', '@babel/preset-react']
});
```

- [ ] **Step 2: Update express-validator usage**

The `express-validator` v7 API is completely different. For minimal disruption, pin to the last v6 compatible API or use the `legacy` import. Actually, the simplest approach: since the validator is only used for `isChoice`, keep it on the older API pattern by using `express-validator` v6 (not v7).

Update package.json to use `"express-validator": "^6.15.0"` instead of v7. The v6 API uses `check()` and `validationResult()` but the existing codebase uses v2's `req.check*` pattern.

Actually, the most compatible approach: use `express-validator` `^6.15.0` which still supports a legacy mode. The current code uses `req.checkBody()` style which was removed in v5+. We need to update controller code that uses this.

For now, keep `express-validator` at `^6.15.0` and add a compatibility wrapper. The actual controller migration will happen per-route. Flag this as a known TODO for later in the plan.

- [ ] **Step 3: Update lodash v3 → v4 breaking changes in app.js**

`_.first()` was removed in lodash 4. Replace with `_.head()` or array index.

In `census/app.js`, the lodash usage is:
- `_.each()` — still available in v4
- `_.range()` — still available in v4

In `census/config/index.js`:
- `_.first(module.exports.get('locales'))` → `_.head(module.exports.get('locales'))`

- [ ] **Step 4: Update nunjucks import**

`nunjucks/src/globals` is an internal module that may not exist in nunjucks 3.x. Replace:

```javascript
var nunjucksGlobals = require('nunjucks/src/globals');
// ...
nunjucksGlobals.currentTime = Date.now();
```

With:
```javascript
// Set global after configuring the environment
env.addGlobal('currentTime', Date.now());
```

Move the `nunjucksGlobals.currentTime` line to after `env = nunjucks.configure(...)`.

- [ ] **Step 5: Verify app starts without crash**

Run: `node -e "require('./census/app')"`
Expected: No immediate syntax/require errors (database connection may fail without DB, that's fine)

- [ ] **Step 6: Commit**

```bash
git add census/app.js census/config/index.js
git commit -m "chore: update app.js for Babel 7, lodash 4, nunjucks 3"
```

---

## Phase 2: Database (Sequelize 6, pg 8, Umzug 3)

### Task 5: Migrate Sequelize 3 → 6 model definitions

**Files:**
- Modify: `census/models/index.js`
- Modify: `census/models/user.js`
- Modify: `census/models/entry.js`
- Modify: `census/models/dataset.js`
- Modify: `census/models/place.js`
- Modify: `census/models/question.js`
- Modify: `census/models/questionset.js`
- Modify: `census/models/registry.js`
- Modify: `census/models/site.js`
- Modify: `census/models/notification-log.js`

- [ ] **Step 1: Update package.json for Sequelize 6 and pg 8**

```json
"sequelize": "^6.37.0",
"pg": "^8.11.5",
"pg-hstore": "^2.3.4",
"umzug": "^3.7.0"
```

- [ ] **Step 2: Rewrite census/models/index.js for Sequelize 6**

Key changes:
- `sequelize.import()` is removed in Sequelize 6 — use `require()` directly
- Model files must export a function that takes `(sequelize, DataTypes)` and returns a model (or export the model class directly)

```javascript
'use strict';

const fs = require('fs');
const path = require('path');
const {Sequelize} = require('sequelize');
const {Umzug, SequelizeStorage} = require('umzug');
const basename = path.basename(module.filename);
const mixinsFile = 'mixins.js';
const utilsFile = 'utils.js';
const migrationsDir = path.join(path.dirname(path.dirname(module.filename)),
  'migrations');
const config = require('../config');
const dbConfig = config.get('database');
const utils = require('./utils');
let sequelize;
const db = {};

if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, dbConfig);
} else {
  if (config.get('env').toLowerCase() === 'test') {
    dbConfig.database = dbConfig.database + '_test';
  }
  sequelize = new Sequelize(
    dbConfig.database,
    dbConfig.username,
    dbConfig.password,
    dbConfig);
}

const umzug = new Umzug({
  migrations: {
    glob: path.join(migrationsDir, '*.js'),
    resolve: ({name, path: migrationPath, context}) => {
      const migration = require(migrationPath);
      return {
        name,
        up: async () => migration.up(context.queryInterface, context.Sequelize),
        down: async () => migration.down(context.queryInterface, context.Sequelize)
      };
    }
  },
  context: {queryInterface: sequelize.getQueryInterface(), Sequelize},
  storage: new SequelizeStorage({sequelize, modelName: 'sequelizemeta'}),
  logger: console
});

fs
  .readdirSync(__dirname)
  .filter(function(file) {
    return (file.indexOf('.') !== 0) && (file.slice(-1) !== '~') &&
      (file !== basename) && (file !== mixinsFile) &&
      (file !== utilsFile);
  })
  .forEach(function(file) {
    const model = require(path.join(__dirname, file))(sequelize, Sequelize.DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach(function(modelName) {
  if ('associate' in db[modelName]) {
    db[modelName].associate(db);
  }
});

db.Sequelize = Sequelize;
db.utils = utils;
db.sequelize = sequelize;
db.umzug = umzug;

module.exports = db;
```

- [ ] **Step 3: Rewrite census/models/user.js for Sequelize 6**

Sequelize 6 removed `instanceMethods` from `define()` options. Methods must be added to `Model.prototype` or use class-based syntax.

```javascript
'use strict';

const bcrypt = require('bcrypt');

module.exports = function(sequelize, DataTypes) {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
      comment: 'Unique identifier for this user.'
    },
    emails: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false
    },
    providers: {
      type: DataTypes.JSONB,
      allowNull: false
    },
    firstName: {
      type: DataTypes.STRING
    },
    lastName: {
      type: DataTypes.STRING
    },
    homePage: {
      type: DataTypes.STRING,
      allowNull: true
    },
    photo: {
      type: DataTypes.STRING,
      allowNull: true
    },
    authenticationHash: {
      type: DataTypes.STRING
    },
    authenticationSalt: {
      type: DataTypes.STRING
    }
  }, {
    tableName: 'user'
  });

  User.prototype.setPassword = function(password) {
    const salt = bcrypt.genSaltSync(8);
    this.authenticationHash = bcrypt.hashSync(password, salt);
    this.authenticationSalt = salt;
  };

  User.prototype.fullName = function() {
    if (this.firstName === this.lastName) {
      return (this.firstName || '');
    }
    return ((this.firstName || '') + ' ' + (this.lastName || '')).trim();
  };

  User.prototype.isAnonymous = function() {
    return this.firstName === 'anonymous' && this.lastName === 'anonymous';
  };

  return User;
};
```

- [ ] **Step 4: Update all other model files**

Each model file that uses `instanceMethods` or `classMethods` in the options object must be converted. Check each file:
- `entry.js` — move any instance/class methods to prototype
- `dataset.js` — same pattern
- `place.js` — same
- `question.js` — same
- `questionset.js` — same
- `registry.js` — same
- `site.js` — same
- `notification-log.js` — same

For each file, the pattern is the same: remove `instanceMethods`/`classMethods` from the options object and attach them to `Model.prototype.methodName` or `Model.methodName` (for class methods).

Also remove the `validate: { isEmail: true }` from the `emails` field in User if it causes issues with array types (Sequelize 6 validates each element, which may work differently).

- [ ] **Step 5: Update operator usage throughout the codebase**

Sequelize 6 removes string-based operators. The code in `census/routes/utils.js` uses `$overlap`:

```javascript
where: {
  emails: {
    $overlap: obj.emails
  }
}
```

Replace with:
```javascript
const {Op} = require('sequelize');
// ...
where: {
  emails: {
    [Op.overlap]: obj.emails
  }
}
```

Search for all `$` operator usage across the codebase:
Run: `grep -rn '\$[a-z]' census/ --include="*.js" | grep -v node_modules | grep -v migrations`

Replace all found instances with `[Op.xxx]` syntax.

- [ ] **Step 6: Update Umzug usage in census/app.js**

The old code calls `app.get('models').umzug.up()`. With Umzug 3, `.up()` still works but returns different output. This should still be compatible. Verify.

- [ ] **Step 7: Verify models load correctly**

Run: `node -e "const models = require('./census/models'); console.log(Object.keys(models))"`
Expected: Prints model names without errors

- [ ] **Step 8: Commit**

```bash
git add census/models/ census/routes/utils.js package.json
git commit -m "feat: migrate Sequelize 3 to 6, pg 8, Umzug 3"
```

---

### Task 6: Update test infrastructure for Sequelize 6

**Files:**
- Modify: `tests/utils.js`
- Modify: `tests/index.js`

- [ ] **Step 1: Update tests/utils.js**

Remove Bluebird (Sequelize 6 uses native Promises). Replace `zombie` Browser with `supertest`.

```javascript
'use strict';

const data = require('../fixtures/registry')
  .concat(require('../fixtures/site'))
  .concat(require('../fixtures/user'))
  .concat(require('../fixtures/place'))
  .concat(require('../fixtures/questionset'))
  .concat(require('../fixtures/dataset'))
  .concat(require('../fixtures/question'))
  .concat(require('../fixtures/entry'));
const models = require('../census/models');
const start = require('../census/app').start;

module.exports = {};

module.exports.app = null;
module.exports.server = null;

module.exports.startApplication = async function() {
  await module.exports.setupFixtures();
  if (!module.exports.app) {
    const result = await start();
    module.exports.app = result.app;
    module.exports.server = result.server;
  }
};

module.exports.shutdownApplication = async function() {
  if (module.exports.server) {
    module.exports.server.close();
  }
  module.exports.server = null;
  module.exports.app = null;
  await module.exports.dropFixtures();
};

module.exports.setupFixtures = async function(done) {
  try {
    await models.sequelize.getQueryInterface().dropAllTables();
    await models.umzug.up();
    for (const obj of data) {
      await models[obj.model].create(obj.data);
    }
    if (done) done();
  } catch (err) {
    console.trace(err);
    if (done) done(err);
  }
};

module.exports.dropFixtures = async function(done) {
  try {
    await models.sequelize.getQueryInterface().dropAllTables();
    if (done) done();
  } catch (err) {
    console.trace(err);
    if (done) done(err);
  }
};
```

- [ ] **Step 2: Update test files to remove Bluebird dependency**

In any test file using `require('bluebird')`, remove it and use native Promises.

- [ ] **Step 3: Run tests (expect some failures from unfinished phases — that's OK)**

Run: `npm test`
Expected: Tests attempt to run. Database-related tests need a running Postgres instance.

- [ ] **Step 4: Commit**

```bash
git add tests/
git commit -m "chore: update test utils for Sequelize 6, remove Bluebird"
```

---

## Phase 3: Security & Auth

### Task 7: Update bcrypt and Passport

**Files:**
- Modify: `package.json`
- Modify: `census/models/user.js`
- Modify: `census/routes/utils.js`

- [ ] **Step 1: Update bcrypt in package.json**

Change: `"bcrypt": "^0.8.3"` → `"bcrypt": "^5.1.1"`

The bcrypt 5 API is compatible with the sync methods used in user.js (`genSaltSync`, `hashSync`). No code changes needed for the model.

- [ ] **Step 2: Update Passport deps in package.json**

```json
"passport": "^0.7.0",
"passport-facebook": "^3.0.0",
"passport-google-oauth20": "^2.0.0",
"passport-local": "^1.0.0"
```

Note: `passport-google-oauth` is replaced by `passport-google-oauth20` (the OAuth2-only package).

- [ ] **Step 3: Update census/routes/utils.js for passport-google-oauth20**

Change:
```javascript
const GoogleStrategy = require('passport-google-oauth').OAuth2Strategy;
```

To:
```javascript
const GoogleStrategy = require('passport-google-oauth20').Strategy;
```

- [ ] **Step 4: Update Passport 0.7 session handling**

Passport 0.7 changed `req.logout()` to be async (requires a callback). Update `census/controllers/auth.js`:

```javascript
var logout = function(req, res, next) {
  req.logout(function(err) {
    if (err) return next(err);

    req.session.nextUrl = req.app.get('urlTmpl')
      .replace('SCHEME', req.app.get('config').get('connection_scheme'))
      .replace('SUB', req.session.activeSite)
      .replace('DOMAIN', req.app.get('config').get('base_domain'))
      .replace('PATH', req.query.next || '');

    res.redirect(req.session.nextUrl);
  });
};
```

- [ ] **Step 5: Commit**

```bash
git add package.json census/models/user.js census/routes/utils.js census/controllers/auth.js
git commit -m "fix: update bcrypt 5, Passport 0.7, passport-google-oauth20"
```

---

### Task 8: Replace Raven with @sentry/node

**Files:**
- Modify: `package.json`
- Modify: `census/app.js`

- [ ] **Step 1: Update package.json**

Remove: `"raven": "^0.12.1"`
Add: `"@sentry/node": "^7.109.0"`

- [ ] **Step 2: Update census/app.js Sentry initialization**

Remove:
```javascript
var raven = require('raven');
```

And the middleware lines:
```javascript
raven.middleware.express.requestHandler(config.get('sentry_dsn')),
raven.middleware.express.errorHandler(config.get('sentry_dsn')),
```

Replace with:
```javascript
var Sentry = require('@sentry/node');
```

Initialize Sentry before the app is created:
```javascript
if (config.get('sentry_dsn')) {
  Sentry.init({dsn: config.get('sentry_dsn')});
}
```

For the middleware array, replace the two raven lines with:
```javascript
Sentry.Handlers.requestHandler(),
```

And add error handler AFTER routes (before the `middlewares.internalServerError`):
```javascript
app.use(Sentry.Handlers.errorHandler());
```

Note: If `sentry_dsn` is empty/undefined, `Sentry.init` is a no-op and the handlers pass through.

- [ ] **Step 3: Commit**

```bash
git add package.json census/app.js
git commit -m "fix: replace Raven with @sentry/node"
```

---

## Phase 4: Frontend (React 18)

### Task 9: Migrate React 15 → React 18

**Files:**
- Modify: `census/ui_app/entry.jsx`
- Modify: `census/ui_app/EntryForm.jsx`
- Modify: `census/ui_app/QuestionForm.jsx`
- Modify: `census/ui_app/QuestionFields.jsx`
- Modify: `census/ui_app/HelperFields.jsx`
- Modify: `package.json`

- [ ] **Step 1: Update React deps in package.json**

Remove:
- `react`: `^15.3.0`
- `react-dom`: `^15.3.0`

Add:
- `react`: `^18.2.0`
- `react-dom`: `^18.2.0`

Remove from devDependencies:
- `enzyme`
- `react-addons-test-utils`

- [ ] **Step 2: Update census/ui_app/entry.jsx for React 18 createRoot**

```jsx
import React from 'react';
import {createRoot} from 'react-dom/client';
import EntryForm from './EntryForm.jsx';

let qsSchema = window.qsSchema;
let questions = window.questions;
let datasetContext = window.datasetContext;
let answers = window.formData;
let isReview = window.isReview;
let canReview = window.canReview || false;
let submissionDiscussionURL = window.submissionDiscussionURL;

const container = document.getElementById('entry_form');
const root = createRoot(container);
root.render(<EntryForm questions={questions}
                qsSchema={qsSchema}
                context={datasetContext}
                answers={answers}
                place={answers.place}
                dataset={answers.dataset}
                isReview={isReview}
                canReview={canReview}
                submissionDiscussionURL={submissionDiscussionURL} />);
```

- [ ] **Step 3: Convert EntryForm.jsx from React.createClass to class component**

`React.createClass` was removed in React 16+. Convert to a class component:

```jsx
import React from 'react';
import QuestionForm from './QuestionForm.jsx';
import $ from 'jquery';
import * as helpers from './HelperFields.jsx';

class EntryForm extends React.Component {
  constructor(props) {
    super(props);
    this.onSubmitHandler = this.onSubmitHandler.bind(this);
    this.questionsRef = React.createRef();
    this.yourKnowledgeRef = React.createRef();

    this.yourKnowledgeQuestions = [
      {
        id: 'yourKnowledgeDomain',
        text: 'Califica tu conocimiento de ' + props.context.datasetName + '.',
        description: '',
        type: 'likert',
        placeholder: 'Clickea aca para contarnos mas de tu background. Cual es tu conocimiento de la de la materia, el gobierno de tu pais, y datos abiertos en general?',
        config: {
          options: [
            {description: 'No estoy muy informado de la materia', value: '1'},
            {description: 'Tengo conocimiento de la materia', value: '2'},
            {description: 'Tengo conocimiento avanzado de la materia', value: '3'}
          ]
        }
      },
      {
        id: 'yourKnowledgeOpenData',
        text: 'Califica tu conocimiento de datos abiertos.',
        description: '',
        type: 'likert',
        placeholder: '',
        config: {
          options: [
            {description: 'No estoy muy informado con datos abiertos', value: '1'},
            {description: 'Tengo conocimiento de datos abiertos', value: '2'},
            {description: 'Tengo conocimiento avanzado de datos abiertos', value: '3'}
          ]
        }
      }
    ];

    this.yourKnowledgeQSSchema = [
      {
        id: 'yourKnowledgeDomain',
        position: 1,
        defaultProperties: {required: true, enabled: true, visible: true},
        ifProvider: []
      },
      {
        id: 'yourKnowledgeOpenData',
        position: 2,
        defaultProperties: {required: true, enabled: true, visible: true},
        ifProvider: []
      }
    ];
  }

  _post(targetForm) {
    $('.submit button').attr('disabled', 'disable');

    let reviewAction = $(targetForm).find('button[name=reviewAction]').val();
    let questionsValid = this.questionsRef.current.validate();
    let yourKnowledgeValid = this.yourKnowledgeRef.current.validate();

    if ((questionsValid && yourKnowledgeValid) || reviewAction === 'reject') {
      let form = $('<form>').attr({
        method: 'post',
        'accept-charset': 'utf-8'
      });

      let questionData = this.questionsRef.current.state.questionState;
      $('<input>').attr({
        type: 'hidden',
        name: 'answers',
        value: JSON.stringify(questionData)
      }).appendTo(form);

      let aboutYouQuestionData = this.yourKnowledgeRef.current.state.questionState;
      $('<input>').attr({
        type: 'hidden',
        name: 'aboutYouAnswers',
        value: JSON.stringify(aboutYouQuestionData)
      }).appendTo(form);

      let additionalInputs = $('.uncontrolled-fields :input').serializeArray();
      for (let i in additionalInputs) {
        if (additionalInputs.hasOwnProperty(i)) {
          $('<input>').attr({
            type: 'hidden',
            name: additionalInputs[i].name,
            value: additionalInputs[i].value
          }).appendTo(form);
        }
      }
      if (this.props.isReview) {
        $('<input>').attr({
          type: 'hidden',
          name: 'reviewAction',
          value: reviewAction
        }).appendTo(form);
      }
      form.appendTo(document.body);
      form.submit();
    } else {
      setTimeout(function() {
        let firstErrorQ = $('.field-errors').first().closest('.question');
        $('html, body').animate({scrollTop: $(firstErrorQ).offset().top}, 750);
      }, 100);
      $('.submit button').removeAttr('disabled');
    }
  }

  onSubmitHandler(e) {
    e.preventDefault();
    this._post(e.target);
  }

  render() {
    let readonly = (this.props.isReview && !this.props.canReview);
    let readOnlyOpts = {};
    if (readonly) readOnlyOpts.readOnly = 'readonly';
    return (<div>
      <section>
        <div className="container">
          <div className="intro">
            <h1>Section A - About you</h1>
            <p>Te gustaria dejarnos algun comentario adicional?</p>
          </div>
          <QuestionForm context={this.props.context}
                        qsSchema={this.yourKnowledgeQSSchema}
                        questions={this.yourKnowledgeQuestions}
                        answers={this.props.answers.aboutYouAnswers}
                        readonly={readonly}
                        labelPrefix={'A'}
                        ref={this.yourKnowledgeRef} />
        </div>
      </section>
      <section>
        <div className="container">
          <div className="intro">
            <h1>Section B - Sobre los datos</h1>
          </div>
          <QuestionForm context={this.props.context}
                        qsSchema={this.props.qsSchema}
                        questions={this.props.questions}
                        answers={this.props.answers.answers}
                        readonly={readonly}
                        labelPrefix={'B'}
                        ref={this.questionsRef} />
        </div>
      </section>
      <footer className="form-footer uncontrolled-fields">
        <input type="hidden" name="place" value={this.props.place} />
        <input type="hidden" name="dataset" value={this.props.dataset} />
        <input type="hidden" name="anonymous" id="anonymousNo" value="No"/>
        <div className="container">
          <div className="text question">
            <div className="instructions"></div>
            <div className="main">
              <div>
                <div className="instructions"></div>
                <h2>Algun comentario/aclaracion?</h2>
              </div>
              <div>
                <helpers.CurrentEntry />
                <div className="answer-wrapper">
                  <div className="answer">
                    <textarea name="details" rows="5"
                              defaultValue={this.props.answers.details}
                              {...readOnlyOpts}></textarea>
                  </div>
                </div>
              </div>
            </div>
            <div className="comments"></div>
          </div>
          <helpers.SubmitActions isReview={this.props.isReview}
                                 canReview={this.props.canReview}
                                 onSubmitHandler={this.onSubmitHandler}
                                 reviewComments={this.props.answers.reviewComments} />
          <helpers.DiscussionLink url={this.props.submissionDiscussionURL} isReview={this.props.isReview} />
        </div>
      </footer>
    </div>);
  }
}

module.exports = EntryForm;
```

- [ ] **Step 4: Convert QuestionForm.jsx from React.createClass to class component**

Read the file, identify `React.createClass` usage, and convert using the same pattern:
- `getInitialState()` → `constructor` with `this.state = {...}`
- `componentWillMount()` → `constructor` or `componentDidMount()`
- String refs → `React.createRef()`
- Autobind → explicit `.bind(this)` in constructor
- `mixins` → manual composition (copy mixin methods)

- [ ] **Step 5: Convert QuestionFields.jsx similarly**

Same pattern as above.

- [ ] **Step 6: Convert HelperFields.jsx similarly**

Same pattern. These are likely simpler stateless components — convert to function components if they have no state.

- [ ] **Step 7: Run webpack build to verify**

Run: `npx webpack --mode production --config webpack.config.production.js`
Expected: Build succeeds without errors

- [ ] **Step 8: Commit**

```bash
git add census/ui_app/ package.json
git commit -m "feat: migrate React 15 to React 18, convert createClass to class components"
```

---

### Task 10: Remove Bluebird dependency

**Files:**
- Modify: `census/app.js`
- Modify: `tests/utils.js`
- Modify: `package.json`
- Any other files using `require('bluebird')`

- [ ] **Step 1: Find all Bluebird usages**

Run: `grep -rn "bluebird\|Promise = require" census/ tests/ --include="*.js" | grep -v node_modules`

- [ ] **Step 2: Replace each usage with native Promise**

Common patterns:
- `var Promise = require('bluebird');` → remove (native `Promise` is global)
- `Promise.each(arr, fn)` → `for (const item of arr) { await fn(item); }` or use a `reduce` pattern
- `Promise.map(arr, fn)` → `Promise.all(arr.map(fn))`
- `Promise.resolve(x)` → `Promise.resolve(x)` (same API)
- `Promise.promisifyAll(obj)` → use native async/await or util.promisify

- [ ] **Step 3: Remove bluebird from package.json**

Remove: `"bluebird": "^3.4.6"`

- [ ] **Step 4: Verify tests still run**

Run: `npm test`

- [ ] **Step 5: Commit**

```bash
git add census/ tests/ package.json
git commit -m "chore: remove Bluebird, use native Promises"
```

---

## Phase 5: Cleanup

### Task 11: Modernize Dockerfile

**Files:**
- Modify: `Dockerfile`

- [ ] **Step 1: Rewrite Dockerfile for Node 22 Alpine**

```dockerfile
FROM node:22-alpine AS builder

ENV LANG=en_US.UTF-8 \
    APP_DIR=/srv/app

WORKDIR ${APP_DIR}

RUN apk add --no-cache \
    build-base \
    python3 \
    linux-headers \
    git

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine

ENV LANG=en_US.UTF-8 \
    APP_DIR=/srv/app \
    NODE_ENV=production

WORKDIR ${APP_DIR}

RUN apk add --no-cache \
    bash \
    gettext \
    ca-certificates \
    libpq \
    postgresql-client

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder ${APP_DIR}/census/static/scripts/compiled ./census/static/scripts/compiled
COPY . .

EXPOSE 5000

CMD ["npm", "start"]
```

- [ ] **Step 2: Commit**

```bash
git add Dockerfile
git commit -m "chore: modernize Dockerfile to Node 22 multi-stage build"
```

---

### Task 12: Replace deprecated `request` module

**Files:**
- Search and modify any file using `require('request')`

- [ ] **Step 1: Find all `request` usages**

Run: `grep -rn "require('request')\|require(\"request\")" census/ index/ scripts/ --include="*.js"`

- [ ] **Step 2: Replace with native fetch or node-fetch**

Node 22 has native `fetch`. Replace each usage:

Old pattern:
```javascript
const request = require('request');
request({url: 'http://...', json: true}, function(err, response, body) { ... });
```

New pattern:
```javascript
const response = await fetch('http://...');
const body = await response.json();
```

For streaming/pipe patterns, use Node's built-in `pipeline` from `stream/promises`.

- [ ] **Step 3: Remove `request` from package.json**

Remove: `"request": "^2.56.0"`

- [ ] **Step 4: Commit**

```bash
git add census/ index/ scripts/ package.json
git commit -m "chore: replace deprecated request module with native fetch"
```

---

### Task 13: Final cleanup and verification

**Files:**
- Modify: `package.json` (remove any remaining dead deps)
- Modify: `census/app.js` (final review)

- [ ] **Step 1: Remove remaining dead dependencies from package.json**

Remove if still present:
- `emailjs` (if unused — check for email sending code)
- `disqus-node` (check if still used)
- `git-rev-sync` (check usage)
- `i18n-abide` (keep if locale system is retained)
- `connect-flash` (keep — used in app.js)

- [ ] **Step 2: Run `npm audit` and address critical vulnerabilities**

Run: `npm audit`
Fix any critical/high severity issues with `npm audit fix`

- [ ] **Step 3: Run full test suite**

Run: `npm test`
Expected: All tests pass (or known failures documented)

- [ ] **Step 4: Run the application locally**

Run: `npm start`
Expected: Server starts and listens on port 5000 (database connection may fail without setup)

- [ ] **Step 5: Run webpack build**

Run: `npm run build`
Expected: Build completes successfully

- [ ] **Step 6: Final commit**

```bash
git add .
git commit -m "chore: final cleanup, remove dead dependencies"
```

---

## Dependency Summary

### Final package.json dependencies (target versions):

| Package | Version |
|---------|---------|
| @babel/core | ^7.24.0 |
| @babel/preset-env | ^7.24.0 |
| @babel/preset-react | ^7.24.0 |
| @babel/register | ^7.24.0 |
| @sentry/node | ^7.109.0 |
| babel-loader | ^9.1.3 |
| bcrypt | ^5.1.1 |
| body-parser | ^1.20.2 |
| bootstrap-sass | ^3.4.3 |
| chroma-js | ^2.4.2 |
| commander | ^2.15.1 |
| compression | ^1.7.4 |
| connect-flash | ^0.1.1 |
| cookie-parser | ^1.4.6 |
| cookie-session | ^2.1.0 |
| cors | ^2.8.5 |
| csv | ^6.3.8 |
| debug | ^4.3.4 |
| express | ^4.21.0 |
| express-session | ^1.18.0 |
| express-validator | ^6.15.0 |
| font-awesome | ^4.7.0 |
| i18n-abide | ^0.0.25 |
| jquery | ^3.7.1 |
| jsonexport | ^3.2.0 |
| jszip | ^3.10.1 |
| leaflet | ^1.9.4 |
| linkifyjs | ^4.1.3 |
| lodash | ^4.17.21 |
| marked | ^4.3.0 |
| metalsmith | ^2.6.2 |
| method-override | ^2.3.3 |
| moment | ^2.30.1 |
| morgan | ^1.10.0 |
| nconf | ^0.12.1 |
| nunjucks | ^3.2.4 |
| passport | ^0.7.0 |
| passport-facebook | ^3.0.0 |
| passport-google-oauth20 | ^2.0.0 |
| passport-local | ^1.0.0 |
| pg | ^8.11.5 |
| pg-hstore | ^2.3.4 |
| pubsub-js | ^1.9.4 |
| react | ^18.2.0 |
| react-dom | ^18.2.0 |
| sequelize | ^6.37.0 |
| serve-favicon | ^2.5.0 |
| subdomain | ^1.2.0 |
| tablesorter | ^2.31.3 |
| throng | ^5.0.0 |
| umzug | ^3.7.0 |
| uuid | ^9.0.1 |
| validator | ^13.12.0 |
| webpack | ^5.91.0 |
| webpack-cli | ^5.1.4 |
| xss | ^1.0.15 |

### Removed:
- `aws-sdk` (replace with `@aws-sdk/client-s3` if needed)
- `babel-cli`, `babel-core`, `babel-loader` (old), `babel-preset-es2015`, `babel-preset-react`
- `bluebird`
- `raven`
- `request`
- `bcrypt` ^0.8 (replaced by ^5.1)

---

## Known Risks & Mitigations

1. **express-validator v2 → v6**: The existing code uses `req.checkBody()` pattern which was removed in v5. Controllers using validation will need method-by-method migration. Mitigation: search for all `req.check` and `req.assert` calls and convert to `check()` + `validationResult()` middleware pattern.

2. **Metalsmith plugins**: Several metalsmith plugins use GitHub URLs or `brew/` prefixes. These may not install cleanly. Mitigation: test `npm run generate_index` after dependency updates; replace broken plugins if needed.

3. **Sequelize operators in migrations**: Existing migration files should NOT be modified — they ran in production. Migrations use the Sequelize 3 API but Umzug 3 wraps them. If migration replay fails, the `resolve` function in Umzug config handles the adapter layer.

4. **CSS build**: `gulp-ruby-sass` requires a Ruby runtime. This is removed in the plan. If SCSS compilation is still needed, add `sass` npm package and a build script. The existing compiled CSS should still work.
