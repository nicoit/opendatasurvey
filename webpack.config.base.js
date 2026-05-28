'use strict';

const path = require('path');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const webpack = require('webpack');

const BUILD_DIR = path.resolve(__dirname, 'census/static/scripts/compiled');
const APP_DIR = path.resolve(__dirname, 'census/ui_app');

module.exports = {
  entry: {
    entry: path.join(APP_DIR, 'entry.jsx'),
    site: path.resolve(__dirname, 'census/static/scripts/site/main.js'),
    map: path.resolve(__dirname, 'census/static/scripts/map/main.js')
  },
  devtool: 'source-map',
  output: {
    path: BUILD_DIR,
    filename: '[name].js'
  },
  resolve: {
    extensions: ['.js', '.jsx'],
    alias: {
      'sticky-kit': path.resolve(__dirname, 'node_modules/sticky-kit/dist/sticky-kit.js')
    }
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        include: APP_DIR,
        use: {
          loader: 'babel-loader'
        }
      },
      {
        test: /\.scss$/,
        use: [
          MiniCssExtractPlugin.loader,
          {loader: 'css-loader', options: {url: false}},
          {loader: 'sass-loader', options: {
            sassOptions: {
              quietDeps: true,
              silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'slash-div']
            }
          }}
        ]
      },
      {
        test: /\.css$/,
        use: [
          MiniCssExtractPlugin.loader,
          {loader: 'css-loader', options: {url: false}}
        ]
      },
      {
        test: /\.(woff|woff2|eot|ttf|svg)$/,
        type: 'asset/resource'
      }
    ]
  },
  performance: {
    hints: false
  },
  plugins: [
    new MiniCssExtractPlugin({
      filename: '../../css/[name].css'
    }),
    new webpack.ProvidePlugin({
      $: 'jquery',
      jQuery: 'jquery',
      'window.jQuery': 'jquery'
    })
  ]
};
