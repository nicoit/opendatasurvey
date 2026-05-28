var $ = require('jquery');
var _ = require('lodash');
var pubsub = require('pubsub-js');

var topics = {
  meta: 'data.meta',
  summary: 'data.summary',
  places: 'data.places',
  datasets: 'data.datasets',
  entries: 'data.entries',
  geo: 'data.geo',
  init_entries: 'init_entries',
  init_places: 'init_places'
};
var api = {
  summary: window.siteUrl + '/api/summary.json',
  places: window.siteUrl + '/api/places.json',
  datasets: window.siteUrl + '/api/datasets.json',
  entries: window.siteUrl + '/api/entries.json',
  geo: window.siteUrl + '/scripts/map/data/geo.json'
};

pubsub.subscribe(topics.init_entries, getPlaceData);
pubsub.subscribe(topics.init_places, getGeoData);

function getMetaData() {
  var data = {
    currentYear: window.currentYear,
    previousYear: window.previousYear,
    years: window.years
  };
  pubsub.publish(topics.meta, data);
}

function getSummaryData() {
  $.get(api.summary)
  .done(function(data) {
    pubsub.publish(topics.summary, data);
  });
}

function getPlaceData(topic, entry_data) {
  var prev_score_lookup = 'score_' + window.previousYear;

  function setPlaceImprovement(place) {
    var previous, current;
    if (place.score === null && place[prev_score_lookup] === null) {
      return null;
    } else if (place[prev_score_lookup] === null && place.score) {
      return '100';
    } else {
      previous = parseInt(place[prev_score_lookup], 10);
      current = parseInt(place.score, 10);
      return ((current - previous)/previous)*100;
    }
  }

  function setPlaceImprovementScaled(place) {
    var previous, current;
    if (place.score === null && place[prev_score_lookup] === null) {
      return null;
    } else if (place[prev_score_lookup] === null && place.score) {
      return '100';
    } else {
      previous = parseInt(place[prev_score_lookup], 10);
      current = parseInt(place.score, 10);
      return ((((current - previous)/previous)*100) + 100)/2;
    }
  }

  $.get(api.places)
  .done(function(data) {
    var d = {};
    _.each(data, function(value) {
      value.improvement = setPlaceImprovement(value);
      value.improvement_scaled = setPlaceImprovementScaled(value);
    });
    d.entries = entry_data;
    d.places = data;
    pubsub.publish(topics.init_places, d);
  });
}

function getGeoData(topic, _data) {
  var d = {};
  $.get(api.geo)
  .done(function(data) {
    d.places = _data.places;
    d.entries = _data.entries;
    d.geo = data;
    pubsub.publish(topics.places, d);
  });
}

function getDatasetData() {
  $.get(api.datasets)
  .done(function(data) {
    pubsub.publish(topics.datasets, data);
  });
}

function getEntryData() {
  $.get(api.entries)
  .done(function(data) {
    pubsub.publish(topics.init_entries, data);
  });
}

function initData() {
  getMetaData();
  getDatasetData();
  getEntryData();
}

module.exports = {
  init: initData,
  topics: topics
};
