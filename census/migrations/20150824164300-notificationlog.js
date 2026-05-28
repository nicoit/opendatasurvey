'use strict';

var uuid = require('uuid');

module.exports = {
  up: function(queryInterface, Sequelize) {
    return queryInterface.createTable('notification_log', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false
      },
      type: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'Notification type name'
      },
      lastAt: {
        type: Sequelize.DATE,
        allowNull: true,
        comment: 'Datetime notification last sent'
      }
    }).then(function() {
      return queryInterface.bulkInsert('notification_log', [
        {
          id: uuid.v4(),
          type: 'comments',
          lastAt: new Date()
        }
      ]);
    });
  },
  down: function(queryInterface, Sequelize) {
    return queryInterface.dropTable('notification_log');
  }
};
