'use strict';

var data = require('../fixtures/registry')
  .concat(require('../fixtures/site'))
  .concat(require('../fixtures/user'))
  .concat(require('../fixtures/place'))
  .concat(require('../fixtures/questionset'))
  .concat(require('../fixtures/dataset'))
  .concat(require('../fixtures/question'))
  .concat(require('../fixtures/entry'));
var models = require('../census/models');
var start = require('../census/app').start;

module.exports = exports = {};

exports.app = null;
exports.server = null;

exports.startApplication = async function() {
  this.timeout(20000);
  await exports.setupFixtures();
  if (!module.exports.app) {
    var result = await start();
    exports.app = result.app;
    exports.server = result.server;
  }
};

exports.shutdownApplication = async function() {
  exports.server.close();
  exports.server = null;
  exports.app = null;
  await exports.dropFixtures();
};

exports.setupFixtures = async function() {
  await models.sequelize.getQueryInterface().dropAllTables();
  await models.umzug.up();
  for (const obj of data) {
    await models[obj.model].create(obj.data);
  }
};

exports.dropFixtures = async function() {
  await models.sequelize.getQueryInterface().dropAllTables();
};
