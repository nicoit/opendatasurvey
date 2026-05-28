var $ = require('jquery');
require('sticky-kit');
require('jquery.kinetic');
require('../vendor/sexytables-1.0.min');

function initializeUI() {
    $('.download-action').on('click', function() {
        $("#tell-us").modal();
    });

    $('body').on('click', 'a.ok-ribbon', function(e) {
        $(this).toggleClass("closed open");
        $('#ok-panel').toggleClass("closed open");
        return false;
    });

    if (typeof window.sexyTables === 'function') {
        window.sexyTables();
    }
}

module.exports = {
    init: initializeUI,
};
