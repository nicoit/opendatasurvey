'use strict';

const _ = require('lodash');
const passport = require('passport');
const {v4: uuidv4} = require('uuid');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const {Op} = require('sequelize');
const models = require('../models');
const config = require('../config');

var makeRedirect = function(dest) {
  return function(req, res) {
    res.redirect(dest);
  };
};

var scopedPath = function(relativePath) {
  return '/subdomain/:domain{PATH}'.replace('{PATH}', relativePath);
};

var resolveProfile = async function(profile, provider, done) {
  try {
    const obj = {
      id: uuidv4(),
      anonymous: false,
      emails: _.map(profile.emails, e => e.value),
      firstName: profile.name.givenName,
      lastName: profile.name.familyName,
      homePage: profile.profileUrl,
      providers: {provider: profile.id}
    };

    let result = await models.User.findOne({
      where: {emails: {[Op.overlap]: obj.emails}}
    });

    if (result) {
      result.providers = _.assign(result.providers, obj.providers);
      result = await result.save();
    } else {
      result = await models.User.create(obj);
    }

    done(null, result);
  } catch (err) {
    done(err);
  }
};

var setupAuth = function() {
  passport.use(new GoogleStrategy({
    clientID: config.get('google:app_id'),
    clientSecret: config.get('google:app_secret'),
    callbackURL: config.get('urlTmpl')
      .replace('SCHEME', config.get('connection_scheme'))
      .replace('SUB', config.get('auth_subdomain'))
      .replace('DOMAIN', config.get('base_domain'))
      .replace('PATH', 'google/callback'),
    userProfileURL: 'https://www.googleapis.com/oauth2/v3/userinfo',
    profileFields: ['id', 'displayName', 'name', 'username', 'emails', 'photos']
  }, function(accessToken, refreshToken, profile, done) {
    resolveProfile(profile, 'google', done);
  }));

  passport.use(new FacebookStrategy({
    clientID: config.get('facebook:app_id'),
    clientSecret: config.get('facebook:app_secret'),
    callbackURL: config.get('urlTmpl')
      .replace('SCHEME', config.get('connection_scheme'))
      .replace('SUB', config.get('auth_subdomain'))
      .replace('DOMAIN', config.get('base_domain'))
      .replace('PATH', 'facebook/callback'),
    profileFields: ['id', 'name', 'email', 'photos']
  }, function(accessToken, refreshToken, profile, done) {
    resolveProfile(profile, 'facebook', done);
  }));

  passport.serializeUser(function(user, done) {
    done(null, user);
  });

  passport.deserializeUser(function(profile, done) {
    var err = null;
    done(err, profile);
  });
};

var setLocals = function(req, res, next) {
  /*
    Set local response variables for every request.
  */

  var config = req.app.get('config');

  if ((config.get('test:testing') === true) &&
    !req.user && config.get('test:user')
  ) {
    req.user = config.get('test:user');
  }

  var locales = config.get('locales');
  if (req.session.lang && (locales.indexOf(req.session.lang) >= 0)) {
    req.setLocale(req.session.lang);
  } else {
    req.setLocale(_.head(locales));
  }

  res.locals.currentUser = req.user ? req.user : null;

  res.locals.baseDomain = config.get('base_domain');
  res.locals.authDomain = config.get('auth_subdomain');
  res.locals.systemDomain = config.get('system_subdomain');
  res.locals.loginUrl = config.get('urlTmpl')
    .replace('SCHEME', req.protocol)
    .replace('SUB', config.get('auth_subdomain'))
    .replace('DOMAIN', config.get('base_domain'))
    .replace('PATH', 'login');
  res.locals.logoutUrl = config.get('urlTmpl')
    .replace('SCHEME', req.protocol)
    .replace('SUB', config.get('auth_subdomain'))
    .replace('DOMAIN', config.get('base_domain'))
    .replace('PATH', 'logout');
  res.locals.profileUrl = config.get('urlTmpl')
    .replace('SCHEME', req.protocol)
    .replace('SUB', config.get('auth_subdomain'))
    .replace('DOMAIN', config.get('base_domain'))
    .replace('PATH', 'profile');
  res.locals.systemUrl = config.get('urlTmpl')
    .replace('SCHEME', req.protocol)
    .replace('SUB', config.get('system_subdomain'))
    .replace('DOMAIN', config.get('base_domain'))
    .replace('PATH', '');
  res.locals.sysAdmin = req.app.get('sysAdmin');
  res.locals.locales = config.get('locales');
  res.locals.currentLocale = req.locale;
  // surveyYear may be overwritten by middleware
  res.locals.surveyYear = req.app.get('year');

  /* eslint-disable dot-notation */
  res.locals['current_url'] = 'SCHEME://DOMAIN_PATH'
    .replace('SCHEME', req.protocol)
    .replace('DOMAIN_', req.get('host'))
    .replace('PATH', req.path);

  res.locals['current_domain'] = 'SCHEME://DOMAIN_'
    .replace('SCHEME', req.protocol)
    .replace('DOMAIN_', req.get('host'));

  res.locals['url_query'] = req.query;

  res.locals['error_messages'] = req.flash('error');

  res.locals['info_messages'] = req.flash('info');
  res.locals.discussionForum = config.get('discussion_forum');
  /* eslint-enable dot-notation */

  res.locals.urlFor = function(name) {
    if (name === 'overview') {
      return '/';
    }
    return null;
  };

  next();
};

module.exports = {
  makeRedirect: makeRedirect,
  setupAuth: setupAuth,
  scoped: scopedPath,
  setLocals: setLocals
};
