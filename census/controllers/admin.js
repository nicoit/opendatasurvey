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

let questionsEditor = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;

  Promise.all([
    models.Question.findAll({where: {site: siteId}, order: [['order', 'ASC']]}),
    models.QuestionSet.findAll({where: {site: siteId}}),
    models.Dataset.findAll({where: {site: siteId}})
  ]).then(([questions, questionSets, datasets]) => {
    const qsData = questionSets.map(qs => {
      const dsNames = datasets
        .filter(ds => ds.questionsetid === qs.id)
        .map(ds => ds.name || ds.id)
        .join(', ');
      return {id: qs.id, datasets: dsNames || 'sin datasets'};
    });
    const questionsJson = questions.map(q => ({
      id: q.id,
      question: q.question,
      questionshort: q.questionshort,
      description: q.description,
      type: q.type,
      placeholder: q.placeholder,
      config: q.config,
      score: q.score,
      order: q.order,
      icon: q.icon,
      openquestion: q.openquestion,
      questionsetid: q.questionsetid
    }));

    const existingIds = questions.map(q => q.id);
    const missingFromSchema = [];
    questionSets.forEach(qs => {
      const schema = qs.qsSchema || [];
      schema.forEach(entry => {
        if (entry.id && existingIds.indexOf(entry.id) === -1) {
          if (!missingFromSchema.find(m => m.id === entry.id && m.questionsetid === qs.id)) {
            missingFromSchema.push({id: entry.id, questionsetid: qs.id});
          }
        }
      });
    });

    res.render('admin_questions.html', {
      questions: questionsJson,
      questionSets: qsData,
      missingFromSchema: missingFromSchema,
      site: res.locals.site,
      currentUser: req.user
    });
  }).catch(err => {
    console.log(err.stack);
    res.status(500).send({status: 'error', message: err.message});
  });
};

let questionsSave = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {question, isNew, originalId} = req.body;

  if (!question || !question.id) {
    return res.status(400).json({status: 'error', message: 'Datos inválidos'});
  }

  const data = {
    id: question.id,
    site: siteId,
    question: question.question || '',
    questionshort: question.questionshort || '',
    description: question.description || '',
    type: question.type || 'yesno',
    placeholder: question.placeholder || '',
    config: question.config || null,
    score: question.score || 0,
    order: question.order || 100,
    icon: question.icon || 'file-alt',
    openquestion: question.openquestion || false,
    questionsetid: question.questionsetid || null
  };

  if (isNew) {
    models.Question.create(data)
      .then(q => res.json({status: 'ok', question: q.toJSON()}))
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  } else {
    models.Question.findOne({where: {id: originalId || question.id, site: siteId}})
      .then(q => {
        if (!q) return res.status(404).json({status: 'error', message: 'Pregunta no encontrada'});
        return q.update(data).then(updated => res.json({status: 'ok', question: updated.toJSON()}));
      })
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  }
};

let questionsDelete = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {id} = req.body;

  if (!id) return res.status(400).json({status: 'error', message: 'ID requerido'});

  models.Question.destroy({where: {id: id, site: siteId}})
    .then(count => {
      if (count === 0) return res.status(404).json({status: 'error', message: 'Pregunta no encontrada'});
      res.json({status: 'ok'});
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).json({status: 'error', message: err.message});
    });
};

let datasetsEditor = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;

  Promise.all([
    models.Dataset.findAll({where: {site: siteId}, order: [['order', 'ASC']]}),
    models.QuestionSet.findAll({where: {site: siteId}})
  ]).then(([datasets, questionSets]) => {
    const datasetsJson = datasets.map(d => ({
      id: d.id,
      name: d.name,
      description: d.description,
      category: d.category,
      icon: d.icon,
      order: d.order,
      reviewers: d.reviewers,
      disableforyears: d.disableforyears,
      characteristics: d.characteristics,
      updateevery: d.updateevery,
      questionsetid: d.questionsetid
    }));
    const qsData = questionSets.map(qs => ({id: qs.id}));
    res.render('admin_datasets.html', {
      datasets: datasetsJson,
      questionSets: qsData,
      site: res.locals.site,
      currentUser: req.user
    });
  }).catch(err => {
    console.log(err.stack);
    res.status(500).send({status: 'error', message: err.message});
  });
};

let datasetsSave = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {dataset, isNew, originalId} = req.body;

  if (!dataset || !dataset.id) {
    return res.status(400).json({status: 'error', message: 'Datos inválidos'});
  }

  const data = {
    id: dataset.id,
    site: siteId,
    name: dataset.name || '',
    description: dataset.description || '',
    category: dataset.category || null,
    icon: dataset.icon || null,
    order: dataset.order != null ? dataset.order : 100,
    reviewers: dataset.reviewers || [],
    disableforyears: dataset.disableforyears || [],
    characteristics: dataset.characteristics || [],
    updateevery: dataset.updateevery || null,
    questionsetid: dataset.questionsetid || null
  };

  if (isNew) {
    models.Dataset.create(data)
      .then(d => res.json({status: 'ok', dataset: d.toJSON()}))
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  } else {
    models.Dataset.findOne({where: {id: originalId || dataset.id, site: siteId}})
      .then(d => {
        if (!d) return res.status(404).json({status: 'error', message: 'Dataset no encontrado'});
        return d.update(data).then(updated => res.json({status: 'ok', dataset: updated.toJSON()}));
      })
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  }
};

let datasetsDelete = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {id} = req.body;

  if (!id) return res.status(400).json({status: 'error', message: 'ID requerido'});

  models.Dataset.destroy({where: {id: id, site: siteId}})
    .then(count => {
      if (count === 0) return res.status(404).json({status: 'error', message: 'Dataset no encontrado'});
      res.json({status: 'ok'});
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).json({status: 'error', message: err.message});
    });
};

let settingsEditor = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;

  models.Site.findByPk(siteId)
    .then(site => {
      if (!site) return res.status(404).send({status: 'error', message: 'Sitio no encontrado'});
      res.render('admin_settings.html', {
        settings: site.settings,
        site: site,
        currentUser: req.user
      });
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).send({status: 'error', message: err.message});
    });
};

let settingsSave = function(req, res) {
  const models = req.app.get('models');
  const siteId = req.params.domain;
  const {settings} = req.body;

  if (!settings || typeof settings !== 'object') {
    return res.status(400).json({status: 'error', message: 'Datos inválidos'});
  }

  models.Site.findByPk(siteId)
    .then(site => {
      if (!site) return res.status(404).json({status: 'error', message: 'Sitio no encontrado'});
      const merged = Object.assign({}, site.settings, settings);
      return site.update({settings: merged}).then(updated => {
        res.json({status: 'ok', settings: updated.settings});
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
  questionsetSave: questionsetSave,
  questionsEditor: questionsEditor,
  questionsSave: questionsSave,
  questionsDelete: questionsDelete,
  datasetsEditor: datasetsEditor,
  datasetsSave: datasetsSave,
  datasetsDelete: datasetsDelete,
  settingsEditor: settingsEditor,
  settingsSave: settingsSave
};
