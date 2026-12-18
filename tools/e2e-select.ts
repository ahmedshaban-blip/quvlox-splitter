import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import type { Page } from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = process.env.OUT ?? '/tmp/e2e-select';
const DOWNLOADS = `${OUT}/downloads`;
const REPO = process.env.REPO ?? 'https://github.com/ahmedshaban-blip/quvlox-splitter';
const BRANCH = process.env.BRANCH ?? 'main';
const STAGE = process.env.STAGE ?? 'all';

async function waitForFile(dir: string, match: (name: string) => boolean, timeoutMs = 180_000): Promise<string> {
  const started = Date.now();
  let last = -1;
  while (Date.now() - started < timeoutMs) {
    const names = (await readdir(dir).catch(() => [] as string[])).filter(match);
    if (names.length > 0) {
      const path = `${dir}/${names[0] as string}`;
      const size = (await stat(path)).size;
      if (size > 0 && size === last) return path;
      last = size;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`timed out waiting for a download in ${dir}`);
}

async function clickText(page: Page, text: string, selector = 'button'): Promise<void> {
  const done = await page.evaluate((label: string, sel: string) => {
    const target = [...document.querySelectorAll(sel)].find((element) => (element.textContent ?? '').includes(label));
    if (!target) return false;
    (target as HTMLElement).click();
    return true;
  }, text, selector);
  if (!done) throw new Error(`no ${selector} with text ${text}`);
}

async function fill(page: Page, label: string, value: string): Promise<void> {
  await page.click(`input[aria-label="${label}"]`);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.type(`input[aria-label="${label}"]`, value);
}

const readSelect = (page: Page) => page.evaluate(() => ({
  live: (document.querySelector('.sel-foot .live')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  big: (document.querySelector('.big')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  rows: document.querySelectorAll('.tree .tr').length,
  on: document.querySelectorAll('.tree .cb.on').length,
  mixed: document.querySelectorAll('.tree .cb.mid').length,
  downloadButtons: document.querySelectorAll('.tree .row-dl').length,
  partSize: Boolean(document.querySelector('.chunk-select')),
  naming: [...document.querySelectorAll('.naming-inline .radio')].map((element) => (element.textContent ?? '').trim()),
  button: (document.querySelector('.sel-foot .btn')?.textContent ?? '').trim(),
  disabled: (document.querySelector('.sel-foot .btn') as HTMLButtonElement | null)?.disabled ?? null,
}));

async function fetchRepo(page: Page): Promise<void> {
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.type('input[aria-label="Repository URL"]', REPO);
  await fill(page, 'Branch', BRANCH);
  await clickText(page, 'Fetch repository');
  await page.waitForSelector('.tree .tr', { timeout: 240_000 });
  await new Promise((resolve) => setTimeout(resolve, 300));
}

async function main(): Promise<void> {
  await mkdir(DOWNLOADS, { recursive: true });
  for (const name of await readdir(DOWNLOADS).catch(() => [] as string[])) await rm(`${DOWNLOADS}/${name}`).catch(() => undefined);
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN ?? '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1440, height: 1000, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('error', (error) => {
    console.error('PAGE CRASH:', error.message);
    errors.push(`crash: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error' || (message.type() as string) === 'warning') console.error('console:', message.type(), message.text());
  });
  const step = (label: string): void => console.error(`[step] ${label}`);
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const report: Record<string, unknown> = {};
  step('fetching');
  await fetchRepo(page);
  step('fetched');
  report.default = await readSelect(page);
  await page.screenshot({ path: `${OUT}/01-select-desktop.png` });

  if (STAGE === 'phone') {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await new Promise((resolve) => setTimeout(resolve, 500));
    await page.screenshot({ path: `${OUT}/02-select-phone.png` });
    await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  if (STAGE === 'all' || STAGE === 'split') {
    await clickText(page, 'No tests', '.fbtn');
    await new Promise((resolve) => setTimeout(resolve, 250));
    report.noTests = await readSelect(page);
    await page.screenshot({ path: `${OUT}/03-select-filtered.png` });
    await clickText(page, 'All', '.tlink');
    await new Promise((resolve) => setTimeout(resolve, 250));

    step('clicking split');
    await clickText(page, 'Split ', '.sel-foot .btn');
    step('split clicked');
    await page.waitForFunction(() => document.body.innerText.includes('Download all'), { timeout: 300_000 });
    await new Promise((resolve) => setTimeout(resolve, 500));
    report.splitHead = await page.evaluate(() => ({
      head: document.querySelector('.res-head h2')?.textContent ?? '',
      sub: (document.querySelector('.res-head .sub')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      presence: document.querySelector('.presence .txt')?.textContent ?? '',
    }));
    await page.screenshot({ path: `${OUT}/04-split-results.png` });
    await clickText(page, 'Download all');
    report.splitZip = await waitForFile(DOWNLOADS, (name) => name.endsWith('-parts.zip'));
    await clickText(page, 'Pick files again');
    await page.waitForSelector('.tree .tr', { timeout: 30_000 });
    report.afterAgain = await readSelect(page);
  }

  if (STAGE === 'all' || STAGE === 'zip') {
    await clickText(page, 'One file each', '.mode-switch button');
    await new Promise((resolve) => setTimeout(resolve, 300));
    report.zipConvert = await readSelect(page);
    await page.screenshot({ path: `${OUT}/05-zip-convert.png` });
    await clickText(page, 'Make ', '.sel-foot .btn');
    await page.waitForFunction(() => document.body.innerText.includes('Download all'), { timeout: 300_000 });
    await new Promise((resolve) => setTimeout(resolve, 500));
    report.zipHead = await page.evaluate(() => ({
      head: document.querySelector('.res-head h2')?.textContent ?? '',
      presence: document.querySelector('.presence .txt')?.textContent ?? '',
    }));
    await page.screenshot({ path: `${OUT}/06-zip-results.png` });
    await clickText(page, 'Download all');
    report.zipFile = await waitForFile(DOWNLOADS, (name) => name.endsWith('-txt-files.zip'));
    await clickText(page, 'Pick files again');
    await page.waitForSelector('.tree .tr', { timeout: 30_000 });
  }

  if (STAGE === 'all' || STAGE === 'merged') {
    await clickText(page, 'One merged txt', '.mode-switch button');
    await new Promise((resolve) => setTimeout(resolve, 300));
    report.merged = await readSelect(page);
    await page.screenshot({ path: `${OUT}/07-merged.png` });

    // Two downloads from the same fetched run, each from a different selection.
    await clickText(page, 'None', '.tlink');
    await new Promise((resolve) => setTimeout(resolve, 300));
    report.mergedEmpty = await readSelect(page);
    await clickText(page, 'No tests', '.fbtn');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await clickText(page, 'Download merged txt', '.sel-foot .btn');
    report.mergedFirst = await waitForFile(DOWNLOADS, (name) => /-\d+-files-\d{8}-\d{4}\.txt$/.test(name));
    const firstCount = Number(/-(\d+)-files-/.exec(String(report.mergedFirst))?.[1] ?? 0);

    await clickText(page, 'None', '.tlink');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await clickText(page, 'Download merged txt', '.sel-foot .btn');
    await new Promise((resolve) => setTimeout(resolve, 800));
    report.mergedEmptyDisabled = await readSelect(page);

    await clickText(page, 'All', '.tlink');
    await new Promise((resolve) => setTimeout(resolve, 400));
    await clickText(page, 'Download merged txt', '.sel-foot .btn');
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const names = (await readdir(DOWNLOADS)).filter((name) => /-\d+-files-\d{8}-\d{4}\.txt$/.test(name)).sort();
    report.mergedFiles = names;
    report.firstCount = firstCount;
  }

  report.errors = errors;
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
