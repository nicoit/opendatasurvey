'use strict';

const _ = require('lodash');
const debug = require('debug')('metalsmith-json-to-files');

module.exports = function(options) {
  return function(files, metalsmith, done) {
    let metadata = metalsmith.metadata();

    _.each(files, (file, filename) => {
      if (!file.json_files) return;

      let config = file.json_files;
      let dataKey = config.metadata_key;
      let data = metadata[dataKey];

      if (!data) {
        debug('No metadata found for key: ' + dataKey);
        return;
      }

      debug('Expanding ' + data.length + ' items from ' + dataKey);

      _.each(data, item => {
        let filepath = config.filename_pattern.replace(/:data\.(\w+)/g,
          (match, key) => item[key] || '');

        if (config.as_permalink) {
          filepath = filepath + '/index.html';
        } else {
          filepath = filepath + '.html';
        }

        files[filepath] = {
          contents: Buffer.from(''),
          layout: config.layout,
          data: item,
          metadata_key: dataKey
        };
      });
    });

    done();
  };
};
