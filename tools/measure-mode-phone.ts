import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const MODE = (process.env.MODE ?? 'full') as 'full' | 'text-only';
const MIBPS = Number(process.env.MIBPS ?? '2');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const client = await page.createCDPSession();
await client.send('Network.enable');
await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150,
  downloadThroughput: MIBPS * 1024 * 1024 / 8,
  uploadThroughput: MIBPS * 1024 * 1024 / 8,
  connectionType: 'cellular3g',
});
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate((mode) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  const url = document.querySelector('input[placeholder*="github.com"]') as HTMLInputElement;
  setter?.call(url, 'https://github.com/ahmedshaban-blip/flutter_sharez');
  url.dispatchEvent(new Event('input', { bubbles: true }));
  const branch = document.querySelector('input[aria-label="Branch"]') as HTMLInputElement | null;
  if (branch) {
    setter?.call(branch, 'instinct/feat/quvlox-identity');
    branch.dispatchEvent(new Event('input', { bubbles: true }));
  }
  (document.querySelector(`input[name="fetch-mode"][value="${mode}"]`) as HTMLInputElement).click();
}, MODE);
await new Promise((r) => setTimeout(r, 200));
const t0 = Date.now();
await page.evaluate(() => {
  ([...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Fetch repository')) as HTMLButtonElement).click();
});
await page.waitForFunction(() => document.body.textContent?.includes('Choose what goes into the parts'), { timeout: 240_000 });
const ms = Date.now() - t0;
const sub = await page.evaluate(() => document.querySelector('.res-head .sub')?.textContent?.replace(/\s+/g, ' ').trim() ?? '');
console.log(JSON.stringify({ mode: MODE, mibps: MIBPS, ms, sub }, null, 2));
await browser.close();
