'use strict';

var fs = require('fs');
var path = require('path');
var models = require('../models');

module.exports = {
  up: function(queryInterface, Sequelize) {
    var initialSchema = fs.readFileSync(
      path.join(__dirname, '/initial.sql'), 'utf-8');
    var sqlStatements = initialSchema.split(';');

    return sqlStatements.reduce(function(promise, statement) {
      return promise.then(function() {
        if (statement.trim()) {
          return models.sequelize.query(statement);
        }
      });
    }, Promise.resolve());
  },
  down: function(queryInterface, Sequelize) {
    return queryInterface.dropAllTables();
  }
};
