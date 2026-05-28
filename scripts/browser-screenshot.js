'use strict';

const puppeteer = require('puppeteer-core');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv[2] || 'http://argentina.census.test:5555/';

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--no-sandbox',
      '--host-resolver-rules=MAP argentina.census.test 127.0.0.1, MAP *.census.test 127.0.0.1'
    ]
  });

  const page = await browser.newPage();
  await page.setViewport({width: 1280, height: 900});

  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto(url, {waitUntil: 'networkidle0', timeout: 15000});
  await page.screenshot({path: '/tmp/census-page.png', fullPage: true});
  console.log('Screenshot saved to /tmp/census-page.png');
  if (errors.length) {
    console.log('Errors:');
    errors.forEach(e => console.log(' ', e));
  }
  await browser.close();
}

run().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
