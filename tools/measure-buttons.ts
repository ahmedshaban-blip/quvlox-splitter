import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
const measure = async (): Promise<unknown> => page.evaluate(() => {
  const parse = (value: string): [number, number, number] => {
    const match = value.match(/rgba?\(([^)]+)\)/);
    if (!match) return [255, 255, 255];
    const parts = (match[1] as string).split(',').map((n) => parseFloat(n));
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };
  const lum = (rgb: [number, number, number]): number => {
    const channel = (value: number): number => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const [r, g, b] = rgb.map(channel) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: [number, number, number], b: [number, number, number]): number => {
    const [hi, lo] = lum(a) > lum(b) ? [lum(a), lum(b)] : [lum(b), lum(a)];
    return (hi + 0.05) / (lo + 0.05);
  };
  return [...document.querySelectorAll('.tex-btn')].map((element) => {
    const style = getComputedStyle(element);
    const button = element as HTMLButtonElement;
    const fg = parse(style.color);
    const bg = parse(style.backgroundColor);
    return {
      label: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
      tone: element.getAttribute('data-tone'),
      disabled: button.disabled,
      fg: style.color,
      bg: style.backgroundColor,
      opacity: style.opacity,
      ratio: Number(ratio(fg, bg).toFixed(2)),
    };
  });
});
const out: Record<string, unknown> = {};
for (const theme of ['light', 'dark']) {
  await page.goto(`${BASE}?theme=${theme}`, { waitUntil: 'networkidle2' });
  await page.evaluate((value) => { document.documentElement.setAttribute('data-theme', value); }, theme);
  await new Promise((r) => setTimeout(r, 400));
  out[`${theme}-enabled`] = await measure();
  await page.evaluate(() => { for (const b of document.querySelectorAll('.tex-btn')) (b as HTMLButtonElement).disabled = true; });
  await new Promise((r) => setTimeout(r, 200));
  out[`${theme}-disabled`] = await measure();
}
await page.goto(BASE, { waitUntil: 'networkidle2' });
await page.click('input[aria-label="Download link"]');
await page.type('input[aria-label="Download link"]', 'https://github.com/ahmedshaban-blip/flutter_sharez/tree/instinct/feat/quvlox-identity');
await page.keyboard.press('Enter');
await page.waitForFunction(() => document.querySelectorAll('.tree .tr').length > 0, { timeout: 60_000 });
await new Promise((r) => setTimeout(r, 500));
await page.screenshot({ path: '/downloads/download-card-sizes.png', clip: await page.evaluate(() => {
  const card = document.querySelectorAll('.module')[1] as HTMLElement;
  const box = card.getBoundingClientRect();
  return { x: box.x, y: Math.max(box.y, 0), width: box.width, height: Math.min(box.height, 760) };
}) as { x: number; y: number; width: number; height: number } });
await browser.close();
console.log(JSON.stringify(out, null, 2));
