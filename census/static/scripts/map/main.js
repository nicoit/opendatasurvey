var $ = require('jquery');
window.jQuery = $;
window.$ = $;

var data = require('./data');
var ui = require('./ui');

$(function() {
  data.init();
  ui.init();
});
