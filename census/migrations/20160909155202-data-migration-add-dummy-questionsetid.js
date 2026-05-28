'use strict';

const models = require('../models');

module.exports = {
  up: function (queryInterface, Sequelize) {
    let Site = queryInterface.sequelize.define('Site', {
      id: {
        type: Sequelize.STRING,
        primaryKey: true,
        allowNull: false
      },
      settings: {
        type: Sequelize.JSONB,
        allowNull: false
      }
    }, {
      tableName: 'site'
    });

    return Site.findAll()
    .then(sites => {
      return sites.reduce((promise, site) => {
        return promise.then(() => {
          return models.QuestionSet.create(
            {
              id: 'dummy-qs-' + site.id,
              site: site.id,
              qsSchema: []
            })
          .then(qs => {
            return models.Question.findAll({where: {site: site.id}})
            .then(questions => {
              return questions.reduce((p, q) => {
                return p.then(() => q.update({questionsetid: qs.id}));
              }, Promise.resolve());
            });
          });
        });
      }, Promise.resolve());
    });
  },

  down: function (queryInterface, Sequelize) {
  }
};
