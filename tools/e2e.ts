import { mkdir, readdir, stat } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = '/tmp/e2e';
const DOWNLOADS = `${OUT}/downloads`;

async function waitForFile(dir: string, match: (name: string) => boolean, timeoutMs = 120_000): Promise<string> {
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
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`timed out waiting for a download in ${dir}`);
}

async function main(): Promise<void> {
  await mkdir(DOWNLOADS, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN ?? '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
  });
  const page = await browser.newPage();
  const client = await page.createCDPSession();
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.screenshot({ path: `${OUT}/01-input-light.png` });

  await page.type('input[aria-label="Repository URL"]', 'https://github.com/ahmedshaban-blip/todo-tasks');
  await page.click('input[aria-label="Branch"]');
  await page.type('input[aria-label="Branch"]', 'main');
  const chunk = 'input[aria-label="Chunk size in kilobytes"]';
  await page.click(chunk);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.type(chunk, '150');
  await page.click('input[aria-label="Repository URL"]');

  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find((button) => button.textContent?.includes('Split repository'));
    (target as HTMLButtonElement | undefined)?.click();
  });

  await new Promise((resolve) => setTimeout(resolve, 1200));
  await page.screenshot({ path: `${OUT}/02-progress-light.png` });

  await page.waitForFunction(() => document.body.innerText.includes('Download all'), { timeout: 180_000 });
  await new Promise((resolve) => setTimeout(resolve, 500));
  await page.screenshot({ path: `${OUT}/03-results-light.png`, fullPage: false });

  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const target = buttons.find((button) => button.textContent?.includes('Download all'));
    (target as HTMLButtonElement | undefined)?.click();
  });
  const zip = await waitForFile(DOWNLOADS, (name) => name.endsWith('.zip'));

  const partButton = await page.$('tbody tr:first-child button.dl');
  await partButton?.click();
  const part = await waitForFile(DOWNLOADS, (name) => name.endsWith('.txt'));

  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.toggle button')];
    const target = buttons.find((button) => button.textContent?.trim() === 'Dark');
    (target as HTMLButtonElement | undefined)?.click();
  });
  await new Promise((resolve) => setTimeout(resolve, 400));
  await page.screenshot({ path: `${OUT}/04-results-dark.png` });

  const summary = await page.evaluate(() => {
    const text = document.body.innerText;
    const head = document.querySelector('.res-head h2')?.textContent ?? '';
    const sub = document.querySelector('.res-head .sub')?.textContent ?? '';
    const presence = document.querySelector('.presence .txt')?.textContent ?? '';
    return { head, sub, presence, hasProblems: text.includes('Verification failed') };
  });

  await browser.close();
  console.log(JSON.stringify({ zip, part, summary, errors }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
