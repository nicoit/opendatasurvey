var _ = require('lodash');
var config = require('../census/config');
var models = require('../census/models');
var email = require('./email');

var disqus;
function getDisqus() {
  if (!disqus) {
    disqus = new (require('disqus-node'))({
      'api_secret': config.get('disqus:api_secret'),
      'access_token': config.get('disqus:api_key'),
      logLevel: 'info',
      https: true
    });
  }
  return disqus;
}

var URL_REGEXP = RegExp('https?://[^/]+/submission/([0-9a-fA-F-]+)');

var getSubmissionID = function(url) {
  var match = url.match(URL_REGEXP);
  return match ? match[1] : null;
};

var groupPosts = function(posts) {
  var submissions = _.groupBy(posts , function(post) {
    var url = post.thread.link;
    var id = getSubmissionID(url);
    if (id === null) {
      console.log('Link ' + url + ' doesn\'t match submission URL.');
    }
    return id;
  });
  delete submissions[null];
  return submissions;
};

var fetchPosts = function(sinceDate) {
  return getDisqus().posts.list({
    forum: config.get('disqus_shortname'),
    related: 'thread',
    since: sinceDate.toISOString(),
    order: 'asc'
  }).then(function(resp) {
    return resp.response;
  });
};

var maybeSendNewCommentNotification = function(entry, comment) {
  if (!_.eq(entry.Submitter.providers, {'okfn': 'anonymous'})) {
    return models.Site.findOne({where: {id: entry.site}}).then(function(site) {
      var message = email.prepareMessage(
        'newcomment.md',
        {
          submitter: entry.Submitter,
          comment: comment,
          site: site
        },
        entry.Submitter.emails[0],
        config.get('email_new_comment_subject'));

      email.send(message);
      return true;
    });
  } else {
    return Promise.resolve(false);
  }
};

var checkComments = function() {
  var {Op} = require('sequelize');
  models.NotificationLog.findOne({
    where: {type: 'comments'},
    order: [['lastAt', 'DESC']]
  }).then(function(notification) {
    if (!notification) {
      console.log('No notification comment entry.');
      return;
    }

    var newLastAt = new Date();

    fetchPosts(notification.lastAt).then(function(posts) {
      var groupedPosts = groupPosts(posts);
      var submissionIDs = _.keys(groupedPosts);

      console.log((submissionIDs.length || 'No') +
        ' submissions with new comments');

      models.Entry.findAll({
        where: {id: {[Op.in]: submissionIDs}},
        include: [{model: models.User, as: 'Submitter'}]
      }).then(function(entries) {
        return entries.reduce(function(promise, entry) {
          return promise.then(function() {
            return maybeSendNewCommentNotification(entry,
              groupedPosts[entry.id][0]);
          });
        }, Promise.resolve());
      }).then(function() {
        if (submissionIDs.length > 0) {
          models.NotificationLog.create({
            type: 'comments', lastAt: newLastAt
          }).then(function(newNotification) {
            console.log('Added a new notification log comment entry: ' +
              newLastAt.toISOString());
            models.sequelize.close();
          });
        } else {
          models.sequelize.close();
        }
      });
    });
  });
};

if (require.main === module) {
  checkComments();
} else {
  module.exports = {
    getSubmissionID: getSubmissionID,
    groupPosts: groupPosts
  };
}
