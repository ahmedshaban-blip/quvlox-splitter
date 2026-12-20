import puppeteer from 'puppeteer-core';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const DIR = '/tmp/dl3';
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const client = await page.createCDPSession();
// Phone-class link: ~2 Mbit/s down, 150 ms RTT. His 30 s for 8 MB matches this.
await client.send('Network.enable');
await client.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 150,
  downloadThroughput: 2 * 1024 * 1024 / 8,
  uploadThroughput: 2 * 1024 * 1024 / 8,
  connectionType: 'cellular3g',
});
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DIR, eventsEnabled: true });

await page.goto(BASE, { waitUntil: 'networkidle2' });

// 1. What the old path paid: the whole tarball through the Worker, throttled.
const tarball = await page.evaluate(async () => {
  const t0 = performance.now();
  const response = await fetch('/api/fetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ owner: 'ahmedshaban-blip', name: 'flutter_sharez', branch: 'instinct/feat/quvlox-identity' }),
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { ms: Math.round(performance.now() - t0), mb: Number((bytes.length / 1_048_576).toFixed(2)), status: response.status };
});

// 2. Zip packing cost: deflate everything versus storing the big ones.
const packing = await page.evaluate(async () => {
  const spec = '/src/data/zip/zip-writer.ts';
  const { createZip } = (await import(/* @vite-ignore */ spec)) as any;
  const entries = Array.from({ length: 13 }, (_, index) => ({
    name: `file-${index}.bin`,
    bytes: new Uint8Array(80_000).map((_, i) => (i * (index + 7)) % 251),
  }));
  const time = async (options?: { storeAbove?: number; method?: 'auto' | 'store' }) => {
    const t0 = performance.now();
    const bytes = await createZip(entries, options);
    return { ms: Math.round(performance.now() - t0), kb: Math.round(bytes.length / 1024) };
  };
  return { deflateAll: await time({ storeAbove: Number.MAX_SAFE_INTEGER }), storeLarge: await time({ storeAbove: 256 * 1024 }) };
});

// 3. His exact case end to end: 13 files ticked in the download-as-is card.
await page.evaluate(() => {
  const input = document.querySelector('input[aria-label="Download link"]') as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, 'https://github.com/ahmedshaban-blip/flutter_sharez/tree/instinct/feat/quvlox-identity');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
});
await page.waitForFunction(() => document.querySelectorAll('.tree .tr').length > 0, { timeout: 120_000 });
const counters: string[] = [];
await page.evaluate(() => {
  const boxes = [...document.querySelectorAll('.tree .tr input[type="checkbox"]')].slice(0, 13) as HTMLInputElement[];
  for (const box of boxes) box.click();
});
await new Promise((r) => setTimeout(r, 300));
const t0 = Date.now();
await page.evaluate(() => {
  const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('as zip')) as HTMLButtonElement;
  button.click();
});
let file = '';
for (let i = 0; i < 400; i += 1) {
  const found = readdirSync(DIR).filter((name) => name.endsWith('.zip'));
  if (found.length > 0) { file = found[0] as string; break; }
  const label = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent?.trim()).find((t) => t?.startsWith('Zipping')) ?? '');
  if (label !== '' && counters[counters.length - 1] !== label) counters.push(label);
  await new Promise((r) => setTimeout(r, 200));
}
const endToEnd = Date.now() - t0;
const listing = file ? execSync(`unzip -l ${DIR}/${file}`).toString().split('\n').slice(0, 18).join('\n') : 'no zip';
await page.screenshot({ path: '/downloads/zip-phone.png' });
await browser.close();
console.log(JSON.stringify({ tarball, packing, endToEnd, counters: counters.slice(0, 20), file, listing }, null, 2));
