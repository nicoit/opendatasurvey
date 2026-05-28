'use strict';

const _ = require('lodash');
const config = require('../config');
const utils = require('./utils');
const controllerUtils = require('../controllers/utils');
const {marked: markedParser} = require('marked');
const marked = function(str) {
  return markedParser(str || '');
};
const crypto = require('crypto');
const util = require('util');

async function loadConfig(siteId, models) {
  const registry = await models.Registry.findByPk(siteId);
  const configData = await utils.spreadsheetParse(registry.settings.configurl);

  let settings = {};
  const raw = _.zipObject(_.map(configData, 'key'), _.map(configData, 'value'));
  _.each(raw, (v, k) => {
    if (v && _.trim(v.toLowerCase()) === 'true') {
      settings[k] = true;
    } else if (v && _.trim(v.toLowerCase()) === 'false') {
      settings[k] = false;
    } else if (v && _.trim(v.toLowerCase()) === 'null') {
      settings[k] = null;
    } else if (v && ['reviewers', 'locales'].indexOf(k) !== -1) {
      settings[k] = _.map(v.split(controllerUtils.FIELD_SPLITTER), _.trim);
    } else if (v && ['navbar_logo', 'overview_page', 'submit_page',
      'about_page', 'faq_page', 'contribute_page',
      'banner_text', 'tutorial_page', 'methodology_page'].indexOf(k) !== -1) {
      settings[k] = marked(v);
    } else {
      settings[k] = v;
    }
  });

  let indexSettings = {};
  if (settings.index_config) {
    const indexConfig = await utils.spreadsheetParse(settings.index_config);
    const rawIndex = _.zipObject(_.map(indexConfig, 'key'), _.map(indexConfig, 'value'));
    _.each(rawIndex, (v, k) => {
      indexSettings[k] = v;
    });
  }

  return models.Site.upsert({
    id: siteId,
    settings: settings,
    indexSettings: indexSettings
  });
}

function _translationMapper(mapped) {
  mapped = _.extend(mapped, {
    translations: _.chain(mapped)
      .toPairs()
      .reduce(function(reducedValue, pair) {
        let fieldLang;
        if (!(pair[0].indexOf('@') + 1)) {
          return reducedValue;
        }
        fieldLang = pair[0].split('@');
        reducedValue[fieldLang[1]] = reducedValue[fieldLang[1]] || {};
        reducedValue[fieldLang[1]][fieldLang[0]] = pair[1];
        return reducedValue;
      }, {})
      .value()
  });
  const characteristicsPattern = /^characteristics:\d+$/i;
  _.forEach(mapped.translations, (transObj, key) => {
    let characteristics =
      controllerUtils.commonFieldArray(transObj, characteristicsPattern);
    if (characteristics.length) {
      mapped.translations[key] = _.extend(mapped.translations[key], {
        characteristics: characteristics
      });
    }
    mapped.translations[key] = _.omitBy(mapped.translations[key], (v, k) => {
      return characteristicsPattern.test(k);
    });
  });
  return mapped;
}

async function _createQuestionsForQuestionSet(questionsUrl, qsId, openQuestions, models, transaction) {
  const qset = await models.QuestionSet.findByPk(qsId, {transaction});
  await models.Question.destroy({where: {questionsetid: qsId}, transaction});

  const data = await utils.spreadsheetParse(questionsUrl);
  return Promise.all(
    _.map(data, dataObj => {
      let createData = controllerUtils.questionMapper(dataObj, qset.site);
      createData = _translationMapper(createData);
      const isOpen = _.includes(openQuestions, createData.id);
      createData = _.extend(createData, {
        site: qset.site,
        questionsetid: qset.id,
        openquestion: isOpen
      });

      let parsedConfig = '';
      if (dataObj.config !== '') {
        parsedConfig = JSON.parse(dataObj.config);
      }

      createData = _.extend(createData, {
        score: _.get(parsedConfig, 'score.weight', 0)
      });
      createData = _.mapKeys(createData, (v, key) => key.toLowerCase());
      return models.Question.create(createData, {transaction});
    })
  );
}

async function _createQuestionSetForDatasets(datasets, qsurl, siteId, models, transaction) {
  const qsConfig = await utils.spreadsheetParse(qsurl);
  const raw = _.zipObject(_.map(qsConfig, 'key'), _.map(qsConfig, 'value'));
  const qsHash = crypto.createHash('sha1').update(siteId + qsurl).digest('hex');
  const qsSchema = JSON.parse(raw.question_set_schema);
  let openQuestions = [];
  if (_.has(raw, 'open_questions')) {
    openQuestions = _.map(raw.open_questions.split(controllerUtils.FIELD_SPLITTER), _.trim);
  }

  const qsInstance = await models.QuestionSet.create({
    id: qsHash,
    site: siteId,
    qsSchema: qsSchema
  }, {transaction});

  for (const ds of datasets) {
    await ds.update({questionsetid: qsInstance.id}, {transaction});
  }

  return _createQuestionsForQuestionSet(raw.questions, qsInstance.id, openQuestions, models, transaction);
}

async function loadQuestionSets(siteId, models, transaction) {
  return models.sequelize.transaction(async t => {
    if (transaction !== undefined) {
      t = transaction;
    }

    await models.QuestionSet.destroy({where: {site: siteId}, transaction: t});
    const datasets = await models.Dataset.findAll({where: {site: siteId}, transaction: t});

    const datasetsByQSUrl = _.groupBy(datasets, ds => ds.qsurl);
    const qsLoaders = _.map(datasetsByQSUrl, (datasetArr, qsurl) =>
      _createQuestionSetForDatasets(datasetArr, qsurl, siteId, models, t)
    );

    await Promise.all(qsLoaders);
    console.log(util.format('All QuestionSets loaded for %s. Resolving.', siteId));
  });
}

async function loadRegistry(models) {
  const registryUrl = config.get('registryUrl') || false;
  const registry = await utils.spreadsheetParse(registryUrl);

  if (!registry) {
    throw new Error('could not reload registry');
  }

  await models.Registry.count();

  return Promise.all(
    _.map(registry, reg => {
      if (reg.adminemail) {
        reg.adminemail = _.each(
          reg.adminemail.split(controllerUtils.FIELD_SPLITTER),
          function(r) { r.trim(); }
        );
      }
      return models.Registry.upsert(_.extend(reg, {
        id: reg.censusid,
        settings: _.omit(reg, 'censusid')
      }));
    })
  );
}

async function loadData(options, models) {
  return models.sequelize.transaction(async t => {
    const site = await models.Site.findByPk(options.site, {transaction: t});
    await options.Model.destroy({where: {site: options.site}, transaction: t});

    const data = await utils.spreadsheetParse(site.settings[options.setting]);
    await Promise.all(_.map(data, dataObj => {
      let createData = _.isFunction(options.mapper) ?
        options.mapper(dataObj, site) : dataObj;
      createData = _.extend(createData, {site: options.site});
      createData = _.mapKeys(createData, (v, key) => key.toLowerCase());
      return options.Model.create(createData, {transaction: t});
    }));

    console.log(util.format('All %s loaded for %s.', options.setting, options.site));
    if (options.setting === 'datasets') {
      return loadQuestionSets(options.site, models, t);
    }
  });
}

async function loadTranslatedData(options, models) {
  const mapper = options.mapper;
  const site = await models.Site.findByPk(options.site);

  return loadData(_.extend(options, {
    mapper: function(data) {
      const mapped = _.isFunction(mapper) ? mapper(data, site) : data;
      return _translationMapper(mapped);
    }
  }), models);
}

module.exports = {
  loadData: loadData,
  loadTranslatedData: loadTranslatedData,
  loadRegistry: loadRegistry,
  loadConfig: loadConfig,
  loadQuestionSets: loadQuestionSets
};
