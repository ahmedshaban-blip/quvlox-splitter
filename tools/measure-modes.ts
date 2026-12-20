import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
const out: Record<string, unknown> = {};

for (const mode of ['full', 'text-only'] as const) {
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await page.click('input[aria-label="Repository URL"]').catch(async () => {
    await page.click('input[placeholder*="github.com"]');
  });
  await page.evaluate(() => {
    const input = document.querySelector('input[placeholder*="github.com"]') as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, 'https://github.com/ahmedshaban-blip/flutter_sharez');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const branch = document.querySelector('input[aria-label="Branch"]') as HTMLInputElement | null;
    if (branch) {
      setter?.call(branch, 'instinct/feat/quvlox-identity');
      branch.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await page.evaluate((value) => {
    const radio = document.querySelector(`input[name="fetch-mode"][value="${value}"]`) as HTMLInputElement;
    radio.click();
  }, mode);
  await new Promise((r) => setTimeout(r, 200));
  const t0 = Date.now();
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Fetch repository')) as HTMLButtonElement;
    button.click();
  });
  await page.waitForFunction(() => document.body.textContent?.includes('Choose what goes into the parts'), { timeout: 180_000 });
  const ms = Date.now() - t0;
  await new Promise((r) => setTimeout(r, 600));
  const info = await page.evaluate(() => ({
    note: document.querySelector('[data-testid="fetch-mode-note"]')?.textContent?.trim() ?? '',
    sub: document.querySelector('.res-head .sub')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    rows: document.querySelectorAll('.tree .tr').length,
    log: [...document.querySelectorAll('.log-line')].map((n) => n.textContent?.replace(/\s+/g, ' ').trim()).slice(0, 6),
  }));
  out[mode] = { ms, ...info };
  await page.screenshot({ path: `/downloads/mode-${mode}.png`, fullPage: false });
}

await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.screenshot({ path: '/downloads/fetch-mode-field.png', clip: await page.evaluate(() => {
  const field = document.querySelector('.fetchmodes')?.closest('.field') as HTMLElement;
  const box = field.getBoundingClientRect();
  return { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 };
}) as { x: number; y: number; width: number; height: number } });
await browser.close();
console.log(JSON.stringify(out, null, 2));
