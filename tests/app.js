'use strict';

var _ = require('lodash');
var assert = require('chai').assert;
var request = require('supertest');
var testUtils = require('./utils');
var {marked} = require('marked');
var tk = require('timekeeper');

var entryFixtures = require('../fixtures/entry');
var datasetFixtures = require('../fixtures/dataset');
var userFixtures = require('../fixtures/user');
var questionSetFixtures = require('../fixtures/questionset');

describe('Basics', function() {
  before(function() {
    tk.freeze(new Date(2016, 11, 30));
  });

  after(function() {
    tk.reset();
  });

  before(testUtils.startApplication);
  after(testUtils.shutdownApplication);

  this.timeout(20000);

  describe('Pages', function() {
    it('Front', function() {
      return testUtils.app.get('models').Site.findByPk('site1').then(site => {
        return request(testUtils.app)
          .get('/')
          .set('Host', 'site1.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            var textToCheck = site.settings.overview_page;
            assert.include(html, textToCheck);
            assert.include(html, 'Place 11');
            assert.include(html, 'Place 12');
          });
      });
    });

    it('About', function() {
      return testUtils.app.get('models').Site.findByPk('site1').then(site => {
        return request(testUtils.app)
          .get('/about')
          .set('Host', 'site1.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            var textToCheck = site.settings.about_page;
            assert.include(html, marked(textToCheck));
          });
      });
    });

    it('FAQ', function() {
      return testUtils.app.get('models').Site.findByPk('site1').then(site => {
        return request(testUtils.app)
          .get('/faq')
          .set('Host', 'site1.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            var textToCheck = site.settings.faq_page;
            assert.include(html, marked(textToCheck));
          });
      });
    });

    it('Contribute', function() {
      return testUtils.app.get('models').Site.findByPk('site2').then(site => {
        return request(testUtils.app)
          .get('/contribute')
          .set('Host', 'site2.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            var textToCheck = site.settings.contribute_page;
            assert.include(html, marked(textToCheck));
          });
      });
    });

    it('Custom content', function() {
      return testUtils.app.get('models').Site.findByPk('site1').then(site => {
        return request(testUtils.app)
          .get('/')
          .set('Host', 'site1.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            _.forEach(
              ['custom_css', 'navbar_logo', 'custom_footer'],
              settingName => {
                var textToCheck = site.settings[settingName];
                assert.include(html, textToCheck);
              });
          });
      });
    });

    it('Place', function() {
      return request(testUtils.app)
        .get('/place/place12')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          var html = res.text;
          assert.include(html, 'Place 12');
          assert.include(html, 'Dataset 12');
        });
    });

    it('Dataset', function() {
      return request(testUtils.app)
        .get('/dataset/dataset12')
        .set('Host', 'site1.dev.census.org')
        .expect(200)
        .then(res => {
          var html = res.text;
          assert.include(html, 'Description of Dataset 12');
        });
    });

    it('Login', function() {
      var site = testUtils.app.get('config').get('auth_subdomain');
      return request(testUtils.app)
        .get('/login')
        .set('Host', site + '.dev.census.org')
        .expect(200)
        .then(res => {
          var html = res.text;
          assert.include(html, 'Login with Facebook');
        });
    });
  });

  describe('Check redirects', function() {
    var map = {
      '/country/': '/',
      '/country/results.json': '/api/entries.json',
      '/country/overview/gb': '/place/gb',
      '/country/gb/timetables': '/entry/gb/timetables',
      '/country/submit': '/login'
    };
    _.forEach(map, (target, source) => {
      it(source + ' -> ' + target, function() {
        return request(testUtils.app)
          .get(source)
          .set('Host', 'site1.dev.census.org')
          .then(res => {
            assert.equal(res.status, 302);
            assert.include(res.headers.location, target);
          });
      });
    });
    it('/country/review/uuid -> /submission/uuid', function() {
      return testUtils.app.get('models').Entry.findOne().then(entry => {
        return request(testUtils.app)
          .get('/country/review/' + entry.id)
          .set('Host', 'site1.dev.census.org')
          .then(res => {
            assert.equal(res.status, 302);
            assert.include(res.headers.location, '/submission/' + entry.id);
          });
      });
    });
  });

  describe('Census pages', function() {
    beforeEach(function() {
      var config = testUtils.app.get('config');
      config.set('test:testing', true);
      config.set('test:user', {
        userid: userFixtures[1].data.id,
        emails: userFixtures[1].data.emails
      });
    });

    it('View submit page', function() {
      return testUtils.app.get('models').Site.findByPk('site2').then(site => {
        return request(testUtils.app)
          .get('/submit')
          .set('Host', 'site2.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            var textToCheck = site.settings.submit_page;
            assert.include(html, 'Submit');
            assert.include(html, marked(textToCheck));
          });
      });
    });

    it('View submit-react page contains qsSchema', function() {
      return request(testUtils.app)
        .get('/submit?place=placeOfNoEntry&dataset=datasetOfNoEntry')
        .set('Host', 'site2.dev.census.org')
        .expect(200)
        .then(res => {
          var expectedQSetSchema = _.find(questionSetFixtures, qSet => {
            return (qSet.data.site === 'site2');
          }).data.qsSchema;
          var html = res.text;
          assert.include(html, JSON.stringify(expectedQSetSchema));
        });
    });

    it('View entry page', function() {
      var entry = entryFixtures[0].data;
      var url = ['', 'entry', entry.place, entry.dataset, entry.year].join('/');
      return request(testUtils.app)
        .get(url)
        .set('Host', 'site1.dev.census.org')
        .expect(200);
    });

    it('View recent changes page', function() {
      return request(testUtils.app)
        .get('/changes')
        .set('Host', 'site2.dev.census.org')
        .expect(200)
        .then(res => {
          assert.include(res.text, 'change-list');
        });
    });

    it('View pre-populated submit page / no entry', function() {
      var entry = _.find(entryFixtures, entry => {
        return (entry.data.dataset === 'datasetOfNoEntry') &&
        (entry.data.place === 'placeOfNoEntry');
      }).data;

      return testUtils.app.get('models').Entry.findAll({where: {
        site: entry.site,
        place: entry.place,
        dataset: entry.dataset
      }, order: [['updatedAt', 'DESC']]}).then(results => {
        var candidate = _.head(results);
        var prefill = {
          place: candidate.place,
          dataset: candidate.dataset,
          exists: candidate.answers.exists,
          digital: candidate.answers.digital,
          online: candidate.answers.online,
          url: 'http://xyz.com',
          licenseurl: 'http://example.com',
          qualityinfo: 5,
          details: candidate.details
        };
        var qs = _.map(prefill, (value, key) => {
          return encodeURIComponent(key) + '=' + encodeURIComponent(value);
        }).join('&');

        return request(testUtils.app)
          .get('/submit?' + qs)
          .set('Host', 'site2.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            assert.include(html, 'Place 22 of no entry');
            assert.include(html, 'Dataset 22 of no entry');
          });
      });
    });

    it('View pre-populated submit page / with entry', function() {
      var entry = entryFixtures[0].data;

      return testUtils.app.get('models').Entry.findAll({where: {
        site: entry.site,
        place: entry.place,
        dataset: entry.dataset
      }, order: [['updatedAt', 'DESC']]}).then(results => {
        var candidate = _.find(results, {isCurrent: true});
        var prefill = {
          place: candidate.place,
          dataset: candidate.dataset,
          exists: candidate.answers.exists
        };
        var qs = _.map(prefill, (value, key) => {
          return encodeURIComponent(key) + '=' + encodeURIComponent(value);
        }).join('&');

        return request(testUtils.app)
          .get('/submit?' + qs)
          .set('Host', 'site1.dev.census.org')
          .expect(200)
          .then(res => {
            var html = res.text;
            assert.include(html, 'Place 12');
            assert.include(html, 'Dataset 11');
          });
      });
    });

    it('View review page', function() {
      var entry = _.find(entryFixtures, item => {
        return (item.data.isCurrent === false) && (item.data.site === 'site2');
      }).data;
      var dataset = _.find(datasetFixtures, item => {
        return item.data.id === entry.dataset;
      }).data;

      return request(testUtils.app)
        .get('/submission/' + entry.id)
        .set('Host', 'site2.dev.census.org')
        .expect(200)
        .then(res => {
          var html = res.text;
          var textToCheck = testUtils.app.get('config').get('review_page');
          textToCheck = textToCheck.replace(/&#39;/g, '\'');
          assert.include(html, textToCheck);
          assert.include(html, dataset.description);
        });
    });
  });
});
