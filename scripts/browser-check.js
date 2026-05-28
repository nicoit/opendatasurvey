'use strict';

const puppeteer = require('puppeteer-core');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://127.0.0.1:5555';
const HOST = 'argentina.census.test:5555';

const pages = [
  '/',
  '/about',
  '/faq',
  '/tutorial',
  '/submit',
  '/place/caba',
  '/dataset/budget',
  '/changes',
  '/admin'
];

async function run() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--no-sandbox',
      '--host-resolver-rules=MAP argentina.census.test 127.0.0.1, MAP *.census.test 127.0.0.1'
    ]
  });

  const allErrors = [];

  for (const path of pages) {
    const url = `http://argentina.census.test:5555${path}`;
    const page = await browser.newPage();
    const pageErrors = [];
    const consoleMessages = [];
    const failedRequests = [];

    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleMessages.push({type: msg.type(), text: msg.text()});
      }
    });

    page.on('pageerror', err => {
      pageErrors.push(err.message);
    });

    page.on('requestfailed', req => {
      failedRequests.push({url: req.url(), reason: req.failure().errorText});
    });

    try {
      const response = await page.goto(url, {waitUntil: 'networkidle0', timeout: 15000});
      const status = response.status();

      if (pageErrors.length || failedRequests.length || consoleMessages.length || status !== 200) {
        allErrors.push({
          path,
          status,
          jsErrors: pageErrors,
          failedRequests,
          console: consoleMessages
        });
      } else {
        console.log(`✓ ${path} — OK`);
      }
    } catch (err) {
      allErrors.push({path, navigationError: err.message});
    }

    await page.close();
  }

  if (allErrors.length > 0) {
    console.log('\n=== ERRORS FOUND ===\n');
    for (const e of allErrors) {
      console.log(`✗ ${e.path}`);
      if (e.navigationError) {
        console.log(`  Navigation error: ${e.navigationError}`);
      }
      if (e.status && e.status !== 200) {
        console.log(`  HTTP status: ${e.status}`);
      }
      if (e.jsErrors && e.jsErrors.length) {
        for (const err of e.jsErrors) {
          console.log(`  JS Error: ${err}`);
        }
      }
      if (e.failedRequests && e.failedRequests.length) {
        for (const req of e.failedRequests) {
          console.log(`  Failed request: ${req.url} (${req.reason})`);
        }
      }
      if (e.console && e.console.length) {
        for (const msg of e.console) {
          console.log(`  Console ${msg.type}: ${msg.text}`);
        }
      }
      console.log('');
    }
  } else {
    console.log('\nAll pages loaded without errors.');
  }

  await browser.close();
}

run().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
