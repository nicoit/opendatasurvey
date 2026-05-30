'use strict';

var express = require('express');
var admin = require('../controllers/admin');
var mixins = require('../controllers/mixins');
var utils = require('./utils');

var adminRoutes = function(coreMiddlewares) {
  var router = express.Router();
  var coreMixins = [mixins.requireDomainAssets, mixins.requireAuth,
    mixins.requireAdmin];

  router.use(coreMiddlewares);

  router.get(utils.scoped('/'), coreMixins, admin.dashboard);
  router.post(utils.scoped('/load/places'), coreMixins, admin.loadPlaces);
  router.post(utils.scoped('/load/datasets'), coreMixins, admin.loadDatasets);
  router.post(utils.scoped('/load/questionsets'),
              coreMixins, admin.loadQuestionSets);
  router.post(utils.scoped('/load/config'), coreMixins, admin.loadConfig);
  router.post(utils.scoped('/buildindex'), coreMixins, admin.buildIndexSite);

  router.get(utils.scoped('/questionset'), coreMixins, admin.questionsetEditor);
  router.post(utils.scoped('/questionset/save'), coreMixins, admin.questionsetSave);

  router.get(utils.scoped('/questions'), coreMixins, admin.questionsEditor);
  router.post(utils.scoped('/questions/save'), coreMixins, admin.questionsSave);
  router.post(utils.scoped('/questions/delete'), coreMixins, admin.questionsDelete);

  router.get(utils.scoped('/datasets'), coreMixins, admin.datasetsEditor);
  router.post(utils.scoped('/datasets/save'), coreMixins, admin.datasetsSave);
  router.post(utils.scoped('/datasets/delete'), coreMixins, admin.datasetsDelete);

  router.get(utils.scoped('/settings'), coreMixins, admin.settingsEditor);
  router.post(utils.scoped('/settings/save'), coreMixins, admin.settingsSave);

  return router;
};

module.exports = adminRoutes;
