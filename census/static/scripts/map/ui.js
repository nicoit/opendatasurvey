/* eslint-disable */
var L = require('leaflet');
window.L = L;
var proj4 = require('proj4');
window.proj4 = proj4;
require('proj4leaflet');
require('../vendor/L.Control.ZoomMin');
require('./leaflet-label');
var $ = require('jquery');
var pubsub = require('pubsub-js');
var _ = require('lodash');
var chroma = require('chroma-js');
var marked = require('marked');
var data = require('./data');

proj4.defs("EPSG:3410", "+proj=cea +lon_0=0 +lat_ts=30 +x_0=0 +y_0=0 +a=6371228 +b=6371228 +units=m +no_defs");

var $container = $('.odi-vis.odi-vis-choropleth'),
  $tools = $('.odi-vis-tools'),
  $miniLegend = $('.odi-vis-legend ul'),
  $fullLegend = $('.odi-vis-legend-full ul'),
  $fullLegendTrigger = $('.odi-vis-show-legend-full'),
  $fullLegendBox = $('.odi-vis-legend-full'),
  $display = $('.odi-vis-display'),
  $infoTrigger = $('.odi-vis-show-info'),
  $infoBox = $('.odi-vis-info'),
  $placeBox = $('.odi-vis-place'),
  $titleBox = $('.odi-vis-title'),
  $datasetFilter = $tools.find('.odi-filter-dataset').first(),
  $yearFilter = $tools.find('.odi-filter-year').first(),
  $helpPanel = $('.odi-vis-help'),
  $toolsPanel = $('.odi-vis-tools'),
  topics = {
      init: 'init',
      tool_change: 'tool.change',
      state_change: 'state.change',
      geolayer_ready: 'geolayer.ready'
  },
  trueStrings = ['true', 'yes'],
  falseStrings = ['false', 'no'],
  colorDark = '#2d2d2d',
  colorSteps = ['#ff0000', '#edcf3b', '#7ab800'],
  colorScale = chroma.scale(colorSteps).domain([0, 100]),
  mapLatLongBase = [30, 5],
  mapZoomBase = 1,
  res = [90000, 30000, 20000, 10000, 5000, 2500, 1250, 600, 300, 100, 80, 40],
  RD2 = new L.Proj.CRS.TMS(
             'EPSG:3410',
             "+proj=cea +lon_0=0 +lat_ts=30 +x_0=0 +y_0=0 +a=6371228 +b=6371228 +units=m +no_defs", [-28, 225, 595, 903],
             {
                 resolutions: res
              }
  ),
  mapInitObj = {
      zoomControl: false,
      zoomAnimation: false,
      attributionControl: false,
      minZoom: 1,
      maxZoom: 9,
      crs: RD2
  },
  map = L.map('map', mapInitObj),
  geoLayer = setGeoLayer(),
  geoLayerLookup = {},
  placeStyleBase = {
      weight: 1,
      opacity: 1,
      color: colorDark,
      dashArray: '2',
      fillOpacity: 1
  },
  placeStyleFocus = {
      weight: 1.5,
      color: colorDark,
      dashArray: '',
  },
  fullLegendCloseClass = 'odi-vis-legend-full-close',
  placeControl = L.control(),
  placeBoxClass = 'odi-vis-place',
  placeBoxCloseClass = 'odi-vis-place-close',
  placeBoxTmpl = _.template($('script.place-box').html()),
  placeToolTipTmpl = _.template($('script.place-tooltip').html()),
  infoBoxCloseClass = 'odi-vis-info-close',
  infoBoxTmpl = _.template($('script.info-box').html()),
  yearOptionsTmpl = _.template($('script.year-options').html()),
  datasetOptionsTmpl = _.template($('script.dataset-options').html()),
  titleBoxTmpl = _.template($('script.title-box').html()),
  dataStore = {
      meta: undefined,
      summary: undefined,
      places: undefined,
      datasets: undefined,
      entries: undefined,
      geo: undefined
  },
  queryString = window.location.search,
  uiStateDefaults = {
      embed: {
          width: '100%',
          height: '100%',
          title: window.sitename,
          sponsor: window.sponsor,
          sitename: window.sitename
      },
      filter: {
          year: window.currentYear,
          dataset: 'all'
      },
      panel: {
          name: true,
          tools: true,
          help: true,
          legend: true
      },
      map: {
          place: undefined
      },
      asQueryString: undefined
  },
  uiState = setUIState(topics.init, getUIStateArgs());

map.on('zoomend', function(e){
    map.dragging.enable();
});

$('body').on('click', '.odi-vis-nav-zoom-in', function () {
    map.zoomIn();
    return false;
});

$('body').on('click', '.odi-vis-nav-zoom-out', function () {
    map.zoomOut();
    return false;
});

$('body').on('click', '.odi-vis-nav-zoom-min', function () {
    map.setZoom(1);
    return false;
});

$(".leaflet-control-container").css("visibility", "hidden");

pubsub.subscribe(data.topics.meta, metaHandler);
pubsub.subscribe(data.topics.summary, summaryHandler);
pubsub.subscribe(data.topics.places, placesHandler);
pubsub.subscribe(data.topics.datasets, datasetsHandler);
pubsub.subscribe(data.topics.entries, entriesHandler);
pubsub.subscribe(topics.tool_change, updateUIState);
pubsub.subscribe(topics.state_change, redrawDisplay);
pubsub.subscribe(topics.state_change, pushStateToURL);
pubsub.subscribe(topics.init, setDimensions);
pubsub.subscribe(topics.init, setPanels);
pubsub.subscribe(topics.state_change, setPanels);
pubsub.subscribe(topics.geolayer_ready, setMapView);

function rankLookup(year) {
    return 'rank';
}

function rankPrevious(year) {
    return  'rank_YEAR'.replace('YEAR', dataStore.meta.previousYear);
}

function scoreLookup(year) {
    return 'score';
}

function scorePrevious(year) {
    return  'score_YEAR'.replace('YEAR', dataStore.meta.previousYear);
}

function metaHandler(topic, data) {
    var context = {};
    dataStore.meta = data;
    _.each(data.years, function(value) {
        context.year = value;
        if (uiState.filter.year === value) {
            context.selected = 'selected';
        } else {
            context.selected = '';
        }
        $yearFilter.append(yearOptionsTmpl(context));
    });
}

function summaryHandler(topic, data) {
}

function placesHandler(topic, data) {
    dataStore.places = data.places;
    dataStore.geo = data.geo;
    dataStore.entries = data.entries;
    geoHandler(data.geo);
}

function geoHandler(data) {
    addGeoDataToLayer(data);
}

function datasetsHandler(topic, data) {
    var context = {},
        ext_context = {};

    dataStore.datasets = data;
    _.each(data, function(value) {
        context.dataset_id = value.id;
        context.dataset = value.title;
        if (uiState.filter.dataset === value.id) {
            context.selected = 'selected';
        } else {
            context.selected = '';
        }
        $datasetFilter.append(datasetOptionsTmpl(context));
    });
}

function entriesHandler(topic, data) {
    dataStore.entries = data;
}

function setGeoLayer() {
    var geoLayerOptions = {
        style: setPlaceColors,
        onEachFeature: onEachPlace
    };

    return L.geoJson(undefined, geoLayerOptions).addTo(map);
}

function addGeoDataToLayer(geoData) {
    geoLayer.addData(geoData);
    geoLayer.eachLayer(function(layer){
        geoLayerLookup[layer.feature.properties.iso_a2.toLowerCase()] = layer;
    });
    pubsub.publish(topics.geolayer_ready, geoLayer);
}

function setMapView(topic, data) {
    if (uiState.map.place !== 'undefined' &&
        geoLayerLookup.hasOwnProperty(uiState.map.place)) {
        map.fitBounds(geoLayerLookup[uiState.map.place].getBounds());
    } else {
        map.setView(mapLatLongBase, mapZoomBase);
    }
}

function setDimensions(topic, data) {
    $container.css('width', data.embed.width);
    $container.css('height', data.embed.height);
}

function setPanels(topic, data) {
    if (!data.panel.year) {
        $yearFilter.hide();
    }
    if (!data.panel.tools) {
        $toolsPanel.hide();
        $('.leaflet-container').css('background-color', '#8bbee1');
    } else {
        $titleBox.hide();
    }
    if (!data.panel.help) {
        $helpPanel.hide();
    }
}

function pushStateToURL(topic, data) {
    history.pushState({}, '', data.asQueryString);
}

function getStateQueryString(state) {
    var qargs = [];
    _.forOwn(state, function(value, key) {
        if (key !== 'asQueryString') {
            var ns = key + '_';
            _.forOwn(value, function(nv, nk) {
                if (nv !== uiStateDefaults[key][nk]) {
                    var pk = encodeURIComponent(ns + nk);
                    var pv = encodeURIComponent(nv);
                    var param = pk + '=' + pv;
                    qargs.push(param);
                }
            });
        }
    });
    if(qargs.length > 0){
        return '?' + qargs.join('&');
    } else {
       return '';
    }
}

function setUIState(topic, data) {
    var rv = _.cloneDeep(uiStateDefaults);

    _.forOwn(data, function(value, key) {
        _.assign(rv[key], value);
    });
    rv.asQueryString = getStateQueryString(rv);
    return rv;
}

function updateUIState(topic, data) {
    uiState = setUIState(topic, getUIStateArgs(data));
    pubsub.publish(topics.state_change, uiState);
}

function getUIStateArgs(data) {
    var cleanedQuery = queryString
                    .replace(/\?/g, '')
                    .replace(/\//g, '')
                    .split("&"),
        allowedArgs = [
            'embed_width',
            'embed_height',
            'embed_title',
            'filter_year',
            'filter_dataset',
            'panel_name',
            'panel_tools',
            'panel_year',
            'panel_help',
            'panel_legend',
            'map_place'
        ],
        passedState = {
            embed: {},
            filter: {},
            panel: {},
            map: {}
        };

    if (typeof(data) !== 'undefined') {
        return data;
    } else {
        _.each(cleanedQuery, function(value) {
            var kv = value.split('=');
            if (_.includes(allowedArgs, kv[0])) {
                var ns = kv[0].split('_');
                if (_.includes(trueStrings, kv[1].toLowerCase())) {
                    kv[1] = true;
                } else if (_.includes(falseStrings, kv[1].toLowerCase())) {
                    kv[1] = false;
                }
                passedState[ns[0]][ns[1]] = kv[1];
            }
        });
        return passedState;
    }
}

function setPlaceColors(feature) {
    var fillColor = colorScale(NaN).hex(),
    score = 0,
    match;

    if (uiState.filter.dataset === 'all' ||
        typeof(uiState.filter.dataset) === 'undefined') {
        match = _.find(dataStore.places, {'id': feature.properties.iso_a2.toLowerCase()});
        if (match) {
            score = parseInt(match[scoreLookup(uiState.filter.year)], 10);
            if (score) {
                fillColor = colorScale(score).hex();
            }
        }
    } else if (uiState.filter.dataset === 'improvement') {
        match = _.find(dataStore.places, {'id': feature.properties.iso_a2.toLowerCase()});
        if (match) {
            score = parseInt(match.improvement_scaled, 10);
            if (score) {
                fillColor = colorScale(score).hex();
            }
        }
    } else {
        match = _.find(dataStore.entries, {
            'place': feature.properties.iso_a2.toLowerCase(),
            'year': parseInt(uiState.filter.year, 10),
            'dataset': uiState.filter.dataset
        });
        if (match) {
            score = parseInt(match.score, 10);
            if (score) {
                fillColor = colorScale(score).hex();
            }
        }
    }
    var rv = _.clone(placeStyleBase);
    rv.fillColor = fillColor;
    return rv;
}

function placeHoverHandler(event) {
    var layer = event.target;
    layer.setStyle(placeStyleFocus);
    if (!L.Browser.ie && !L.Browser.opera) {
        layer.bringToFront();
    }
}

function placeExitHandler(event) {
    geoLayer.resetStyle(event.target);
}

function placeClickHandler(event) {
    map.fitBounds(event.target.getBounds());
    setPlaceBox(event.target.feature.properties);
}

function onEachPlace(feature, layer) {
    var place;
    if (feature && feature.properties && feature.properties.iso_a2) {
        place = _.find(dataStore.places, {'id': feature.properties.iso_a2.toLowerCase()});
        if (place) {
            var tooltip = getPlaceToolTip(place);
            if (tooltip) {
                layer.bindLabel(tooltip).addTo(map);
            }
        }
    }

    layer.on({
        mouseover: placeHoverHandler,
        mouseout: placeExitHandler,
        click: placeClickHandler
    });
}

function redrawDisplay(topic, data) {
    addGeoDataToLayer(dataStore.geo);
    $placeBox.empty();
    $placeBox.hide();
    $infoBox.empty();
    $infoBox.hide();
}

function initMetaInfo() {
    var $this,
        context = {},
        activeInfo = '_activeinfo';

    $('body').on('click', '.'+infoBoxCloseClass, function () {
        $infoBox.empty();
        $infoBox.hide();
    });

    $('body').on('click', '.'+placeBoxCloseClass, function () {
        $placeBox.empty();
        $placeBox.hide();
    });

    $('body').on('click', '.'+fullLegendCloseClass, function () {
        $fullLegendBox.hide();
    });

    $fullLegendTrigger.on('click', function() {
        $fullLegendBox.toggle();
    });

    $infoTrigger.on('click', function() {
        $this = $(this);
        if ($this.hasClass(activeInfo)) {
            $this.removeClass(activeInfo);
            $infoBox.empty();
            $infoBox.hide();
        } else {
            var embedState = _.cloneDeep(uiState);
            embedState.panel.tools = false;
            context.state_params = getStateQueryString(embedState);

            $this.siblings().removeClass(activeInfo);
            $this.addClass(activeInfo);
            $infoBox.html(infoBoxTmpl(context));
            $infoBox.show();
        }
    });
    $titleBox.html(titleBoxTmpl({'title': decodeURIComponent(uiState.embed.title.replace(/;/g, '/')), 'sitename': uiState.embed.sitename}));
}

function initMetaTools() {
    var $this;

    $datasetFilter.on('change', function() {
        $this = $(this);
        uiState.filter.dataset = $this.val();
        uiState.filter.year = parseInt($yearFilter.val(), 10);

        if ($this.val() === 'improvement') {
            $yearFilter.val(window.currentYear);
            $yearFilter.attr('disabled', true);
        } else {
            $yearFilter.removeAttr('disabled');
        }

        pubsub.publish(topics.tool_change, uiState);
    });

    $yearFilter.on('change', function() {
        $this = $(this);
        uiState.filter.year = parseInt($this.val(), 10);
        uiState.filter.dataset = $datasetFilter.val();
        pubsub.publish(topics.tool_change, uiState);
    });
}

function initMetaLegend() {
    var $this,
        score;

    _.each($miniLegend.find('li'), function(value) {
        $this = $(value);
        score = parseInt($this.data('score'), 10);
        $this.css('background-color', colorScale(score).hex());
    });

    _.each($fullLegendBox.find('.odi-vis-info-text i'), function(value) {
        $this = $(value);
        score = parseInt($this.data('score'), 10);
        $this.css('background-color', colorScale(score).hex());
    });
}

function initMeta() {
    initMetaTools();
    initMetaLegend();
    initMetaInfo();
}


function getPlaceToolTip(place) {
    var context = {},
        match,
        score,
        rank;

    function makeTitle() {
        var title = place.name;

        if (uiState.filter.dataset !== 'all' ||
            typeof(uiState.filter.dataset) !== 'undefined') {
            title = title + ' ' + uiState.filter.dataset;
        }

        if (typeof(uiState.filter.year) !== 'undefined') {
            title = title + ' ' + uiState.filter.year;
        }
        return title;
    }

    if (typeof(place) !== 'undefined') {

        if (uiState.filter.dataset === 'all' ||
            typeof(uiState.filter.dataset) === 'undefined') {
            if (place) {
                score = place[scoreLookup(uiState.filter.year)];
                rank = place[rankLookup(uiState.filter.year)];
                if (uiState.filter.year === dataStore.meta.currentYear) {
                    var previousScore = parseInt(place[scorePrevious(uiState.filter.year)], 10);
                }
            }
        } else if (uiState.filter.dataset === 'improvement') {
            if (place) {
                score = place.improvement;
            }
        } else {
            match = _.find(dataStore.entries, {
                'place': place.id,
                'year': parseInt(uiState.filter.year, 10),
                'dataset': uiState.filter.dataset
            });
            if (match) {
                score = match.score;
                rank = match.rank;
            }
        }

        score = (score)? parseInt(score, 10) : 0;
        rank = (rank)? parseInt(rank, 10) : 0;

            context.title = makeTitle();
            context.place = place.name;
            context.score = score;
            context.rank = rank;
    }
    if (score && score != -100) {
        return placeToolTipTmpl(context);
    }
}

function setPlaceBox(properties) {
        var context = {},
            place,
            match,
            score,
            rank,
            previousScore;

    function makeTitle() {
        var title = place.name;

        if (uiState.filter.dataset !== 'all' ||
            typeof(uiState.filter.dataset) !== 'undefined') {
            title = title + ' ' + uiState.filter.dataset;
        }

        if (typeof(uiState.filter.year) !== 'undefined') {
            title = title + ' ' + uiState.filter.year;
        }
        return title;
    }

    if (properties) {

        if (uiState.filter.dataset === 'all' ||
            typeof(uiState.filter.dataset) === 'undefined') {
            place = _.find(dataStore.places, {'id': properties.iso_a2.toLowerCase()});
            if (place) {
                score = place[scoreLookup(uiState.filter.year)];
                rank = place[rankLookup(uiState.filter.year)];
                if (uiState.filter.year === dataStore.meta.currentYear) {
                    previousScore = place[scorePrevious(uiState.filter.year)];
                }
            }
        } else if (uiState.filter.dataset === 'improvement') {
        place = _.find(dataStore.places, {'id': properties.iso_a2.toLowerCase()});
            if (place) {
                score = place.improvement;
            }
        } else {
            match = _.find(dataStore.entries, {
                'place': properties.iso_a2.toLowerCase(),
                'year': parseInt(uiState.filter.year, 10),
                'dataset': uiState.filter.dataset
            });
            var previousMatch = _.find(dataStore.entries, {
                'place': properties.iso_a2.toLowerCase(),
                'year': (parseInt(uiState.filter.year, 10) - 1).toString(),
                'dataset': uiState.filter.dataset
            });
            if (match) {
                place = _.find(dataStore.places, {'id': match.place});
                score = match.score;
                rank = match.rank;
                if (previousMatch) {
                    previousScore = previousMatch.score;
                }
            }
        }

        score = (score)? parseInt(score, 10) : 0;
        previousScore = (previousScore)? parseInt(previousScore, 10) : 0;
        rank = (rank)? parseInt(rank, 10) : 0;


        context.year = uiState.filter.year;
        context.title = makeTitle();
        context.name = place.name;
        context.slug = place.id;
        context.score = score;
        context.rank = rank;
        context.previous_score = previousScore;
        if (score) {
            $placeBox.html(placeBoxTmpl(context));
            $placeBox.show();
        }
    }
}

function initViewMap() {
    new L.Control.ZoomMin({ position: 'bottomright' }).addTo(map);
}

function initView() {
    initViewMap();
}

function initUI() {
    pubsub.publish(topics.init, uiState);
    initMeta();
    initView();
}

module.exports = {
    init: initUI
};
