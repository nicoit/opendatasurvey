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
