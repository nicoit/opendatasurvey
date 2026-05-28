'use strict';

const _ = require('lodash');
const assert = require('chai').assert;
const request = require('supertest');
const testUtils = require('./utils');

let checkJsonResponse = function(res, expectedLength) {
  assert.equal(res.status, 200);
  assert.include(res.headers['content-type'], '/json');
  assert.notEqual(res.text, '');
  let jsonBody = JSON.parse(res.text);
  assert.ok(_.has(jsonBody, 'results'));
  if (expectedLength) {
    assert.equal(jsonBody.count, expectedLength);
    assert.equal(jsonBody.results.length, expectedLength);
  }
};

let checkCsvResponse = function(res, expectedLength) {
  assert.equal(res.status, 200);
  assert.include(res.headers['content-type'], '/csv');
  assert.notEqual(res.text, '');
  if (expectedLength) {
    assert.equal(_.trimEnd(res.text, '\n').split('\n').length - 1,
                 expectedLength);
  }
};

let responseFormats = {
  json: checkJsonResponse,
  csv: checkCsvResponse
};

describe('API', function() {
  before(testUtils.startApplication);
  after(testUtils.shutdownApplication);

  this.timeout(20000);

  describe('Entries', function() {
    const year = 2015;
    _.forEach(_.keys(responseFormats), format => {
      const checkResponse = responseFormats[format];

      describe('Format: ' + format, function() {
        it('All', function() {
          return request(testUtils.app)
            .get('/api/entries.all.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 8); });
        });

        it('All current', function() {
          return request(testUtils.app)
            .get('/api/entries.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 4); });
        });

        it('Current cascaded', function() {
          return request(testUtils.app)
            .get('/api/entries.cascade.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 4); });
        });

        it('Current cascaded flat', function() {
          return request(testUtils.app)
            .get('/api/entries.cascade.flat.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 4); });
        });

        it('All current, year: ' + year, function() {
          return request(testUtils.app)
            .get('/api/entries/' + year + '.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 3); });
        });

        it('Current cascaded, year: ' + year, function() {
          return request(testUtils.app)
            .get('/api/entries/' + year + '.cascade.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 4); });
        });

        it('Should fail on invalid strategy', function() {
          return request(testUtils.app)
            .get('/api/entries.invalid.' + format)
            .set('Host', 'site1.dev.census.org')
            .expect(404);
        });
      });
    });
  });

  describe('Entries (data)', function() {
    it('All current', function() {
      return request(testUtils.app)
        .get('/api/entries.json')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          const data = JSON.parse(res.text);
          const item = data.results[0];
          assert.equal(item.reviewComments, '');
          assert.include(['Yes', 'No'], item.reviewed);
          assert.include(['Yes', 'No'], item.reviewResult);
          assert.include(['Yes', 'No'], item.isCurrent);
          assert.include(['Yes', 'No'], item.isOpen);
          assert.isArray(item.answers);
          assert.equal(item.answers.length, 18);
          assert.deepEqual(_.keys(item.answers[0]),
                           ['id', 'value', 'pass', 'commentValue']);
          assert.deepEqual(_.find(item.answers, {id: 'format'}).value,
                           ['AsciiDoc', 'CSV', 'HTML']);
        });
    });
  });

  describe('Flat entries (data)', function() {
    it('Cascade current', function() {
      return request(testUtils.app)
        .get('/api/entries.cascade.flat.json')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          const data = JSON.parse(res.text);
          const item = data.results[0];
          assert.deepEqual(item['Format 1'], 'AsciiDoc');
          assert.deepEqual(item['Format 2'], 'CSV');
          assert.deepEqual(item['Format 3'], 'HTML');
        });
    });
  });

  describe('Places', function() {
    _.forEach(_.keys(responseFormats), format => {
      let checkResponse = responseFormats[format];
      describe('Format: ' + format, function() {
        it('All', function() {
          return request(testUtils.app)
            .get('/api/places.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 3); });
        });
      });
    });
  });

  describe('Datasets', function() {
    _.forEach(_.keys(responseFormats), format => {
      let checkResponse = responseFormats[format];
      describe('Format: ' + format, function() {
        it('All', function() {
          return request(testUtils.app)
            .get('/api/datasets.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 3); });
        });
      });
    });
  });

  describe('Questions', function() {
    _.forEach(_.keys(responseFormats), format => {
      let checkResponse = responseFormats[format];
      describe('Format: ' + format, function() {
        it('All', function() {
          return request(testUtils.app)
            .get('/api/questions.' + format)
            .set('Host', 'site1.dev.census.org')
            .then(res => { checkResponse(res, 18); });
        });
      });
    });
  });
});
