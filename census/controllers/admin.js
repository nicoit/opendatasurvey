'use strict';

const execFile = require('child_process').execFile;

const _ = require('lodash');
const git = require('git-rev-sync');

const loaders = require('../loaders');
const modelUtils = require('../models').utils;
const utils = require('./utils');

let promisedLoad = function(req, res, options) {
  return loaders.loadTranslatedData(options, req.app.get('models'))
    .then(function() {
      res.send({status: 'ok', message: 'ok'});
    }).catch(function(err) {
      console.log(err.stack);
      res.send({status: 'error', message: err.message});
    });
};

let dashboard = function(req, res) {
  const dataOptions = _.merge(modelUtils.getDataOptions(req), {
    with: {Entry: false}
  });
  modelUtils.getData(dataOptions)
  .then(data => {
    try {
      data.gitRev = git.short();
      data.gitBranch = git.branch();
    } catch (err) {
      console.log(err.stack);
    }
    return data;
  })
  .then(data => {
    res.render('admin.html', data);
  }).catch(console.trace.bind(console));
};

let loadConfig = function(req, res) {
  return loaders.loadConfig(req.params.domain, req.app.get('models'))
    .then(function() {
      res.send({status: 'ok', message: 'ok'});
    }).catch(function(err) {
      console.log(err.stack);
      res.send({status: 'error', message: err.message});
    });
};

let loadPlaces = function(req, res) {
  return promisedLoad(req, res, {
    mapper: utils.placeMapper,
    Model: req.app.get('models').Place,
    setting: 'places',
    site: req.params.domain
  });
};

let loadDatasets = function(req, res) {
  return promisedLoad(req, res, {
    mapper: utils.datasetMapper,
    Model: req.app.get('models').Dataset,
    setting: 'datasets',
    site: req.params.domain
  });
};

let loadQuestionSets = function(req, res) {
  /*
  For each Dataset in the site, load the associated QuestionSet.
  */
  return loaders.loadQuestionSets(req.params.domain, req.app.get('models'))
    .then(function() {
      res.send({status: 'ok', message: 'ok'});
    }).catch(function(err) {
      console.log(err.stack);
      res.send({status: 'error', message: err.message});
    });
};

let buildIndexSite = function(req, res) {
  /*
  Generate and deploy an Index site for the site specified in the request.
  */

  // Set env for process to include DEBUG option, for more comprehensive
  // logging.
  const env = process.env;
  // env.DEBUG = 'metalsmith-godi-*';

  execFile('node', ['index/generate.js', res.locals.domain, '-dsy', res.locals.surveyYear],
    {env: env}, (error, stdout, stderr) => {
      if (error) {
        console.log(`${stderr}`);
        return res.send({status: 'error', message: `${stderr}`});
      }
      return res.send({status: 'ok', message: 'Index site built for ' + req.params.domain});
    });
};

let questionsetEditor = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;

  Promise.all([
    models.QuestionSet.findAll({where: {site: siteId}}),
    models.Dataset.findAll({where: {site: siteId}}),
    models.Question.findAll({where: {site: siteId}, order: [['order', 'ASC']]})
  ]).then(([questionSets, datasets, questions]) => {
    const qsData = questionSets.map(qs => {
      const dsNames = datasets
        .filter(ds => ds.questionsetid === qs.id)
        .map(ds => ds.name || ds.id)
        .join(', ');
      return {
        id: qs.id,
        qsSchema: qs.qsSchema,
        datasets: dsNames || 'sin datasets'
      };
    });
    const questionIds = questions.map(q => ({
      id: q.id,
      questionsetid: q.questionsetid,
      label: q.questionshort || q.question || q.id
    }));
    res.render('admin_questionset.html', {
      questionSets: qsData,
      questionIds: questionIds,
      site: res.locals.site,
      currentUser: req.user
    });
  }).catch(err => {
    console.log(err.stack);
    res.status(500).send({status: 'error', message: err.message});
  });
};

let questionsetSave = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {questionsetId, schema} = req.body;

  if (!questionsetId || !Array.isArray(schema)) {
    return res.status(400).json({status: 'error', message: 'Datos inválidos'});
  }

  models.QuestionSet.findOne({where: {id: questionsetId, site: siteId}})
    .then(qs => {
      if (!qs) {
        return res.status(404).json({status: 'error', message: 'QuestionSet no encontrado'});
      }
      return qs.update({qsSchema: schema}).then(() => {
        res.json({status: 'ok', message: 'Schema actualizado'});
      });
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).json({status: 'error', message: err.message});
    });
};

module.exports = {
  dashboard: dashboard,
  loadConfig: loadConfig,
  loadPlaces: loadPlaces,
  loadDatasets: loadDatasets,
  loadQuestionSets: loadQuestionSets,
  buildIndexSite: buildIndexSite,
  questionsetEditor: questionsetEditor,
  questionsetSave: questionsetSave
};
