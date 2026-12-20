import puppeteer from 'puppeteer-core';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const DIR = '/tmp/dl2';
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(String(e)));
const client = await page.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DIR, eventsEnabled: true });
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.click('input[aria-label="Download link"]');
await page.type('input[aria-label="Download link"]', 'https://github.com/ahmedshaban-blip/flutter_sharez/tree/instinct/feat/quvlox-identity');
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelectorAll('.tree .tr').length > 0, { timeout: 60_000 });
const sizes = await page.evaluate(() => [...document.querySelectorAll('.tree .tr')].slice(0, 5).map((r) => r.textContent?.replace(/\s+/g, ' ').trim()));
const search = await page.evaluate(() => {
  const input = document.querySelector('input[aria-label="Filter download paths"]') as HTMLInputElement;
  return input !== null;
});
// tick 12 files through the All button after filtering, then download
await page.evaluate(() => {
  const input = document.querySelector('input[aria-label="Filter download paths"]') as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, '.yaml');
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 400));
await page.evaluate(() => {
  const all = [...document.querySelectorAll('.tree-tools button')].find((b) => b.textContent?.trim() === 'All') as HTMLButtonElement;
  all?.click();
});
await new Promise((r) => setTimeout(r, 300));
const footer = await page.evaluate(() => document.querySelector('.form-foot .hint')?.textContent ?? '');
const t0 = Date.now();
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.includes('as zip')) as HTMLButtonElement;
  b?.click();
});
let file = '';
for (let i = 0; i < 240; i += 1) {
  const found = readdirSync(DIR).filter((name) => name.endsWith('.zip'));
  if (found.length > 0) { file = found[0] as string; break; }
  await new Promise((r) => setTimeout(r, 250));
}
const ms = Date.now() - t0;
await browser.close();
const listing = file ? execSync(`unzip -l ${DIR}/${file}`).toString().split('\n').slice(0, 12).join('\n') : 'no zip';
console.log(JSON.stringify({ sizes, search, footer, ms, file, listing, errors: errors.slice(0, 2) }, null, 2));
