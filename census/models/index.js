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
  const dbName = config.get('env').toLowerCase() === 'test' ?
    dbConfig.database + '_test' : dbConfig.database;
  sequelize = new Sequelize(
    dbName,
    dbConfig.username,
    dbConfig.password,
    dbConfig);
}

const umzug = new Umzug({
  migrations: {
    glob: path.join(migrationsDir, '*.js').replace(/\\/g, '/'),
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
