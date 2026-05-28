'use strict';

const {S3Client, PutObjectCommand} = require('@aws-sdk/client-s3');
const mime = require('mime-types');
const path = require('path');
const debug = require('debug')('metalsmith-s3');

module.exports = function(options) {
  return function(files, metalsmith, done) {
    if (!options.bucket) {
      return done(new Error('metalsmith-s3: bucket option is required'));
    }

    const client = new S3Client({});
    const keys = Object.keys(files);

    debug('Uploading ' + keys.length + ' files to ' + options.bucket);

    let i = 0;
    function uploadNext() {
      if (i >= keys.length) return done();

      const filepath = keys[i++];
      const file = files[filepath];
      const contentType = mime.lookup(filepath) || 'application/octet-stream';

      const command = new PutObjectCommand({
        Bucket: options.bucket,
        Key: filepath,
        Body: file.contents,
        ContentType: contentType,
        ACL: 'public-read'
      });

      client.send(command)
        .then(() => {
          debug('Uploaded: ' + filepath);
          uploadNext();
        })
        .catch(err => done(err));
    }

    uploadNext();
  };
};
