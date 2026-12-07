const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const {chromium} = require(path.join(process.env.TEMP, 'lyftd-ui-audit-runner/node_modules/playwright'));

const base = 'http://localhost:3000';
const authPath = path.join(process.cwd(), 'ui-audit-screenshots', 'auth-state.json');

(async () => {
  const browser = await chromium.launch({headless: false, executablePath: path.join(process.env.LOCALAPPDATA, 'ms-playwright/chromium-1248/chrome-win64/chrome.exe')});
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(base);
  console.log('Sign in as a test learner with Module 1 access. When the app is ready, press Enter here to save local browser state.');
  const prompt = readline.createInterface({input: process.stdin, output: process.stdout});
  await new Promise(resolve => prompt.question('', resolve));
  prompt.close();
  fs.mkdirSync(path.dirname(authPath), {recursive: true});
  await context.storageState({path: authPath, indexedDB: true});
  await browser.close();
  console.log('Saved ignored authenticated state for localhost.');
})().catch(error => {console.error(error.stack || error); process.exit(1);});
