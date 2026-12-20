import puppeteer from 'puppeteer-core';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const DIR = '/tmp/dl5';
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const client = await page.createCDPSession();
await client.send('Network.enable');
await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: 2 * 1024 * 1024 / 8, uploadThroughput: 2 * 1024 * 1024 / 8, connectionType: 'cellular3g',
});
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DIR, eventsEnabled: true });
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.evaluate(() => {
  const input = document.querySelector('input[aria-label="Download link"]') as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, 'https://github.com/ahmedshaban-blip/flutter_sharez/tree/instinct/feat/quvlox-identity/lib');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
await page.waitForFunction(() => document.querySelectorAll('.tree .tr').length > 0, { timeout: 120_000 });

async function run(kind: 'files' | 'folder'): Promise<Record<string, unknown>> {
  for (const name of readdirSync(DIR)) rmSync(`${DIR}/${name}`);
  await page.evaluate((which) => {
    const none = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'None') as HTMLButtonElement | undefined;
    if (none) none.click();
    else for (const box of document.querySelectorAll('.tree [role="checkbox"][aria-checked="true"]') as unknown as HTMLElement[]) box.click();
  });
  await new Promise((r) => setTimeout(r, 200));
  const ticked = await page.evaluate((which) => {
    const rows = [...document.querySelectorAll('.tree .tr')] as HTMLElement[];
    const files = rows.filter((row) => !/ of \d/.test(row.textContent ?? ''));
    const targets = which === 'files' ? files.slice(0, 13) : [rows.find((row) => /lib/.test(row.textContent ?? '') && / of \d/.test(row.textContent ?? ''))].filter(Boolean) as HTMLElement[];
    for (const row of targets) (row.querySelector('[role="checkbox"]') as HTMLElement).click();
    return document.querySelector('.form-foot .hint')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }, kind);
  const t0 = Date.now();
  await page.evaluate(() => {
    ([...document.querySelectorAll('button')].find((b) => b.textContent?.includes('as zip')) as HTMLButtonElement).click();
  });
  const counters: string[] = [];
  let file = '';
  for (let i = 0; i < 500; i += 1) {
    const found = readdirSync(DIR).filter((name) => name.endsWith('.zip'));
    if (found.length > 0) { file = found[0] as string; break; }
    const label = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent?.trim()).find((t) => t?.startsWith('Zipping')) ?? '');
    if (label !== '' && counters[counters.length - 1] !== label) counters.push(label);
    await new Promise((r) => setTimeout(r, 100));
  }
  const ms = Date.now() - t0;
  const listing = file ? execSync(`unzip -l ${DIR}/${file}`).toString().split('\n').slice(0, 8).join('\n') : 'no zip';
  const count = file ? execSync(`unzip -l ${DIR}/${file} | tail -2 | head -1`).toString().trim() : '';
  return { kind, ticked, ms, counters: counters.slice(0, 6), counterSteps: counters.length, file, count, listing };
}

const files = await run('files');
const folder = await run('folder');
await page.screenshot({ path: '/downloads/zip-phone-fixed.png' });
await browser.close();
console.log(JSON.stringify({ files, folder }, null, 2));
