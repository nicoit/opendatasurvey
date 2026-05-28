'use strict';

const {src, dest} = require('gulp');
const gulpConcatPo = require('gulp-concat-po');
const gulpXgettext = require('gulp-xgettext');
const gulpReplace = require('gulp-replace');
const gulpRename = require('gulp-rename');
const gulpFilter = require('gulp-filter');
const fancyLog = require('fancy-log');
const {exec} = require('child_process');

function pot() {
  const jsFilter = gulpFilter('**/controllers/*.js', {restore: true});
  const htmlFilter = gulpFilter('**/*.html', {restore: true});
  const excludedDirs = '!(views_old|static|migrations|locale|ui_app|public)';

  return src(['census/' + excludedDirs + '/**/*.{html,js}'])
    .pipe(htmlFilter)
    .pipe(gulpReplace(/or gettext/g, '|| gettext'))
    .pipe(gulpReplace(/or false/g, '|| false'))
    .pipe(gulpReplace(/or \'\'/g, '|| \'\''))
    .pipe(gulpXgettext({
      language: 'jinja',
      bin: 'node_modules/.bin/jsxgettext'
    }))
    .pipe(htmlFilter.restore)
    .pipe(jsFilter)
    .pipe(gulpXgettext({
      bin: 'node_modules/.bin/jsxgettext'
    }))
    .pipe(jsFilter.restore)
    .pipe(gulpConcatPo('messages.pot', {
      headers: {
        'POT-Creation-Date': new Date().toISOString(),
        'Content-Transfer-Encoding': '8bit',
        'Project-Id-Version': 'PACKAGE VERSION',
        'Language-Team': 'LANGUAGE <LL@li.org>',
        'Content-Type': 'text/plain; charset=utf-8'
      }
    }))
    .on('error', fancyLog)
    .pipe(dest('census/locale/templates/LC_MESSAGES'));
}

function updatePo(done) {
  exec('./node_modules/.bin/merge-po locale', done);
}

function compilePo(done) {
  exec('./node_modules/.bin/compile-json ./census/locale ./census/locale', done);
}

exports.pot = pot;
exports['update-po'] = updatePo;
exports['compile-po'] = compilePo;
