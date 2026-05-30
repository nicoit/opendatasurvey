'use strict';

// Sequential promise helper (replaces Bluebird's Promise.each)
var promiseEach = function(arr, fn) {
  return arr.reduce((chain, item) => chain.then(() => fn(item)), Promise.resolve());
};

var loaders = require('../loaders');
var utils = require('./utils');
const git = require('git-rev-sync');

var admin = function(req, res) {
  req.app.get('models').Registry.findAll()
  .then(result => {
    const data = {
      registry: result
    };
    try {
      data.gitRev = git.short();
      data.gitBranch = git.branch();
    } catch (err) {
      console.log(err.stack);
    }
    return data;
  })
  .then(data => {
    res.render('system.html', data);
  });
};

var loadRegistry = function(req, res) {
  return loaders.loadRegistry(req.app.get('models'))
  .then(() => {
    res.send({status: 'ok', message: 'ok'});
  }).catch(err => {
    console.log(err.stack);
    res.send({status: 'error', message: err.message});
  });
};

var loadAllConfigs = function(req, res) {
  return req.app.get('models').Registry.findAll()
  .then(results => {
    return promiseEach(results, result => {
      return loaders.loadConfig(result.id, req.app.get('models'))
      .then(() => {
        console.log('config loaded for ' + result.id);
      })
      .catch(console.trace.bind(console));
    });
  })
  .then(() => {
    res.send({status: 'ok', message: 'ok'});
  })
  .catch(console.trace.bind(console));
};

var loadAllPlaces = function(req, res) {
  return req.app.get('models').Site.findAll()
  .then(results => {
    return promiseEach(results, result => {
      var options = {
        mapper: utils.placeMapper,
        Model: req.app.get('models').Place,
        setting: 'places',
        site: result.id
      };
      return loaders.loadTranslatedData(options, req.app.get('models'))
      .then(() => {
        // console.log('places loaded for ' + result.id);
      })
      .catch(console.trace.bind(console));
    });
  })
  .then(() => {
    res.send({status: 'ok', message: 'ok'});
  })
  .catch(err => {
    res.send({status: 'error', message: err});
  });
};

var loadAllDatasets = function(req, res) {
  return req.app.get('models').Site.findAll()
  .then(results => {
    return promiseEach(results, result => {
      var options = {
        mapper: utils.datasetMapper,
        Model: req.app.get('models').Dataset,
        setting: 'datasets',
        site: result.id
      };
      return loaders.loadTranslatedData(options, req.app.get('models'))
      .then(() => {
        // console.log('datasets loaded for ' + result.id);
      })
      .catch(console.trace.bind(console));
    });
  })
  .then(() => {
    res.send({status: 'ok', message: 'ok'});
  })
  .catch(err => {
    res.send({status: 'error', message: err});
  });
};

var loadAllQuestionSets = function(req, res) {
  return req.app.get('models').Site.findAll()
  .then(results => {
    return promiseEach(results, result => {
      return loaders.loadQuestionSets(result.id, req.app.get('models'))
        .then(() => {
          // console.log('questionsets loaded for site: ' + result.id);
        }).catch(console.trace.bind(console));
    });
  })
  .then(() => {
    res.send({status: 'ok', message: 'ok'});
  })
  .catch(err => {
    res.send({status: 'error', message: err});
  });
};

var registryEditor = function(req, res) {
  req.app.get('models').Registry.findAll()
    .then(results => {
      const registryJson = results.map(r => ({id: r.id, settings: r.settings}));
      res.render('system_registry.html', {
        registry: registryJson,
        site: res.locals.site,
        currentUser: req.user
      });
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).send({status: 'error', message: err.message});
    });
};

var registrySave = function(req, res) {
  const models = req.app.get('models');
  const {entry, isNew, originalId} = req.body;

  if (!entry || !entry.id) {
    return res.status(400).json({status: 'error', message: 'Datos inválidos'});
  }

  if (isNew) {
    models.Registry.create({id: entry.id, settings: entry.settings})
      .then(r => res.json({status: 'ok', entry: {id: r.id, settings: r.settings}}))
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  } else {
    models.Registry.findByPk(originalId || entry.id)
      .then(r => {
        if (!r) return res.status(404).json({status: 'error', message: 'Registro no encontrado'});
        return r.update({settings: entry.settings}).then(updated => {
          res.json({status: 'ok', entry: {id: updated.id, settings: updated.settings}});
        });
      })
      .catch(err => {
        console.log(err.stack);
        res.status(500).json({status: 'error', message: err.message});
      });
  }
};

var registryDelete = function(req, res) {
  const models = req.app.get('models');
  const {id} = req.body;

  if (!id) return res.status(400).json({status: 'error', message: 'ID requerido'});

  models.Registry.destroy({where: {id: id}})
    .then(count => {
      if (count === 0) return res.status(404).json({status: 'error', message: 'Registro no encontrado'});
      res.json({status: 'ok'});
    })
    .catch(err => {
      console.log(err.stack);
      res.status(500).json({status: 'error', message: err.message});
    });
};

module.exports = {
  admin: admin,
  loadRegistry: loadRegistry,
  loadAllConfigs: loadAllConfigs,
  loadAllPlaces: loadAllPlaces,
  loadAllDatasets: loadAllDatasets,
  loadAllQuestionSets: loadAllQuestionSets,
  registryEditor: registryEditor,
  registrySave: registrySave,
  registryDelete: registryDelete
};
