'use strict';

const _ = require('lodash');
const assert = require('chai').assert;
const request = require('supertest');
const censusConfig = require('../census/config');
const siteID = 'site1';
const REGISTRY_URL = 'https://docs.google.com/spreadsheets/d/1z12rUj039pcdeldPy9eXFcw0YF18b4sIRx6EXbLy-9A/edit#gid=0';
const testUtils = require('./utils');
const userFixtures = require('../fixtures/user');

describe('Admin page', function () {
  this.timeout(60000);

  before(testUtils.startApplication);
  after(testUtils.shutdownApplication);

  const configValues = {
    registryUrl: censusConfig.get('registryUrl')
  };

  before(function () {
    let config = testUtils.app.get('config');
    config.set('test:testing', true);
    config.set('test:user', {
      userid: userFixtures[0].data.id,
      emails: userFixtures[0].data.emails
    });
    config.set('registryUrl', REGISTRY_URL);
  });

  after(function () {
    for (var setting in configValues) {
      censusConfig.set(setting, configValues[setting]);
    }
  });

  describe('admin page', function() {
    it('should load successfully', function () {
      return request(testUtils.app)
        .get('/admin')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          assert.include(res.text, 'Dashboard');
        });
    });
  });

  describe('reload config button action', function () {
    it('should load config', function () {
      return request(testUtils.app)
        .post('/admin/load/config')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          let jsonData = res.body;
          assert.equal(jsonData.status, 'ok');
          assert.equal(jsonData.message, 'ok');
          return testUtils.app.get('models').Site.findByPk(siteID);
        })
        .then(data => {
          assert.isNotNull(data);
          assert.equal(typeof data.settings, 'object');
          assert.equal(typeof data.indexSettings, 'object');
          assert.equal(data.settings.title, 'Open Data Census: Test Site 3');
          assert.equal(data.indexSettings.title, 'Open Data Index: Test Site 3');
        });
    });
  });

  describe('reload places button action', function () {
    it('should load places', function () {
      return request(testUtils.app)
        .post('/admin/load/places')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          let jsonData = res.body;
          assert.equal(jsonData.status, 'ok');
          assert.equal(jsonData.message, 'ok');
          return testUtils.app.get('models').Place.findAll({where: {site: siteID}});
        })
        .then(function (data) {
          assert.equal(data.length, 3);
        });
    });
  });

  describe('reload datasets button action', function () {
    it('should load datasets', function () {
      return request(testUtils.app)
        .post('/admin/load/datasets')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          let jsonData = res.body;
          assert.equal(jsonData.status, 'ok');
          assert.equal(jsonData.message, 'ok');
          return testUtils.app.get('models').Dataset.findAll({where: {site: siteID}});
        })
        .then(function (data) {
          assert.equal(data.length, 15);
          let transport = _.find(data, ds => ds.id === 'transport-realtime');
          assert.deepEqual(transport.characteristics, [
            'My first characteristic',
            'Characteristic the second',
            'The third and last of the istics'
          ]);
        });
    });

    it('should create a single QuestionSet instance', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(function(qsets) {
          assert.equal(qsets.length, 1);
        });
    });

    it('should association QuestionSet with appropriate datasets', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(function(qsets) {
          let qsid = qsets[0].id;
          return testUtils.app.get('models').Dataset.findAll(
            {where: {site: siteID, questionsetid: qsid}});
        }).then(datasets => {
          assert.equal(datasets.length, 15);
        });
    });

    it('should load child Question instances into database', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(qsets => {
          let qsid = qsets[0].id;
          return testUtils.app.get('models').Question.findAll(
            {where: {questionsetid: qsid}});
        })
        .then(questions => {
          assert.equal(questions.length, 16);
        });
    });

    it('adds a dataset.qsurl property from the Dataset sheet', function() {
      return testUtils.app.get('models').Dataset.findByPk('budget',
                                                   {where: {site: siteID}})
        .then(function (budgetInstance) {
          assert.isDefined(budgetInstance.qsurl);
          assert.notEqual(budgetInstance.qsurl, '');
          assert.isTrue(budgetInstance.qsurl.startsWith('https://docs.google.com/spreadsheets'));
        });
    });

    it('adds a dataset.qsurl property from the default site config',
    function() {
      return testUtils.app.get('models').Dataset.findByPk('transport-realtime',
                                                   {where: {site: siteID}})
        .then(function (transportInstance) {
          assert.isDefined(transportInstance.qsurl);
          assert.notEqual(transportInstance.qsurl, '');
          assert.isTrue(transportInstance.qsurl.startsWith('https://docs.google.com/spreadsheets'));
        });
    });

    it('populates dataset.translations with fieldname@lc columns', function() {
      return testUtils.app.get('models').Dataset.findByPk('transport-realtime',
                                                   {where: {site: siteID}})
        .then(transportInstance => {
          assert.isTrue(_.has(transportInstance, 'translations.es.name'));
          assert.equal(_.get(transportInstance, 'translations.es.name'),
                       '(Spanish) Real-Time Transit');
          assert.deepEqual(_.get(transportInstance, 'translations.es.characteristics'), [
            '(Spanish) My first characteristic',
            '(Spanish) Characteristic the second',
            '(Spanish) The third and last of the istics']);
        });
    });
  });

  describe('reload questionset button action', function() {
    it('should return with ok status', function() {
      return request(testUtils.app)
        .post('/admin/load/questionsets')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          let jsonData = res.body;
          assert.equal(jsonData.status, 'ok');
          assert.equal(jsonData.message, 'ok');
        });
    });

    it('should create a single QuestionSet instance', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(function(qsets) {
          assert.equal(qsets.length, 1);
        });
    });

    it('should association QuestionSet with appropriate datasets', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(function(qsets) {
          let qsid = qsets[0].id;
          return testUtils.app.get('models').Dataset.findAll(
            {where: {site: siteID, questionsetid: qsid}});
        }).then(datasets => {
          assert.equal(datasets.length, 15);
        });
    });

    it('should load child Question instances into database', function() {
      return testUtils.app.get('models').QuestionSet.findAll({where: {site: siteID}})
        .then(qsets => {
          let qsid = qsets[0].id;
          return testUtils.app.get('models').Question.findAll(
            {where: {questionsetid: qsid}});
        })
        .then(questions => {
          assert.equal(questions.length, 16);
        });
    });
  });
});
