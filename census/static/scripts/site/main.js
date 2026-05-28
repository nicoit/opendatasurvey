require('../../scss/styles.scss');

var $ = require('jquery');
window.jQuery = $;
window.$ = $;

require('bootstrap-sass');
require('tablesorter');
require('jquery.dotdotdot');

var table = require('./table');
var place = require('./place');
var ui = require('./ui');
require('../form');
require('../applist');

$(function() {
  place.init();
  table.init();
  ui.init();
});
