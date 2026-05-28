'use strict';

const debug = require('debug')('metalsmith-request');

module.exports = function(urls, _options) {
  return function(files, metalsmith, done) {
    let metadata = metalsmith.metadata();
    let keys = Object.keys(urls);

    Promise.all(keys.map(key => {
      debug('Fetching ' + urls[key]);
      return fetch(urls[key])
        .then(res => {
          if (!res.ok) throw new Error(`HTTP ${res.status} for ${urls[key]}`);
          return res.json();
        })
        .then(data => {
          metadata[key] = data;
        });
    }))
    .then(() => done())
    .catch(err => done(err));
  };
};
