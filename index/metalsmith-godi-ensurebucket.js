'use strict';

const {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  GetBucketWebsiteCommand,
  PutBucketWebsiteCommand,
  PutBucketPolicyCommand
} = require('@aws-sdk/client-s3');

const debug = require('debug')('metalsmith-godi-ensurebucket');

module.exports = plugin;

const client = new S3Client({});

async function ensureBucket(bucketName) {
  try {
    await client.send(new HeadBucketCommand({Bucket: bucketName}));
    debug('Bucket \'' + bucketName + '\' exists.');
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      await client.send(new CreateBucketCommand({
        Bucket: bucketName,
        ACL: 'public-read'
      }));
      debug('Created bucket: ' + bucketName);
    } else {
      throw err;
    }
  }
}

async function ensureWebsite(bucketName) {
  try {
    await client.send(new GetBucketWebsiteCommand({Bucket: bucketName}));
    debug('Bucket has website configuration.');
  } catch (err) {
    if (err.name === 'NoSuchWebsiteConfiguration' ||
        err.Code === 'NoSuchWebsiteConfiguration') {
      debug('No website configured for bucket. Attempting to add one.');
      await client.send(new PutBucketWebsiteCommand({
        Bucket: bucketName,
        WebsiteConfiguration: {
          ErrorDocument: {Key: '404.html'},
          IndexDocument: {Suffix: 'index.html'}
        }
      }));
      debug('Added Website configuration for bucket, ' + bucketName);
    } else {
      throw err;
    }
  }
}

async function ensurePermissions(bucketName) {
  const policy = {
    Statement: {
      Sid: 'AddPublicReadPermissions',
      Effect: 'Allow',
      Principal: '*',
      Action: 's3:GetObject',
      Resource: 'arn:aws:s3:::' + bucketName + '/*'
    }
  };

  await client.send(new PutBucketPolicyCommand({
    Bucket: bucketName,
    Policy: JSON.stringify(policy)
  }));
  debug('Added Public Read Policy to bucket, ' + bucketName);
}

function plugin(options) {
  return (files, metalsmith, done) => {
    ensureBucket(options.bucketName)
      .then(() => ensureWebsite(options.bucketName))
      .then(() => ensurePermissions(options.bucketName))
      .then(() => done())
      .catch(err => done(err));
  };
}
