'use strict';

var validator = require('validator');

module.exports = function expressValidatorCompat() {
  return function(req, res, next) {
    req._validationErrors = [];

    req.checkBody = function(field, message) {
      var value = (req.body && req.body[field] !== undefined)
        ? String(req.body[field])
        : '';

      return {
        notEmpty: function() {
          if (!value || value.trim() === '') {
            req._validationErrors.push({param: field, msg: message, value: value});
          }
          return this;
        },
        isURL: function() {
          if (!validator.isURL(value)) {
            req._validationErrors.push({param: field, msg: message, value: value});
          }
          return this;
        },
        isChoice: function() {
          if (['true', 'false', 'null'].indexOf(value) === -1) {
            req._validationErrors.push({param: field, msg: message, value: value});
          }
          return this;
        },
        equals: function(expected) {
          if (value !== expected) {
            req._validationErrors.push({param: field, msg: message, value: value});
          }
          return this;
        },
        isIn: function(arr) {
          if (arr.indexOf(value) === -1) {
            req._validationErrors.push({param: field, msg: message, value: value});
          }
          return this;
        }
      };
    };

    req.validationErrors = function(mapped) {
      if (req._validationErrors.length === 0) {
        return false;
      }
      if (mapped) {
        var result = {};
        req._validationErrors.forEach(function(err) {
          if (!result[err.param]) {
            result[err.param] = err;
          }
        });
        return result;
      }
      return req._validationErrors;
    };

    next();
  };
};
