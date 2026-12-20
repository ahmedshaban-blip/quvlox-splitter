import puppeteer from 'puppeteer-core';

function parseRgb(value: string): [number, number, number] {
  const nums = value.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0];
}
function luminance([r, g, b]: [number, number, number]): number {
  const f = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a: [number, number, number], b: [number, number, number]): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (l1 + 0.05) / (l2 + 0.05);
}

const urls = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
for (const url of urls) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle2' });
  await new Promise((r) => setTimeout(r, 1200));
  const data = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('Fetch repository')) as HTMLElement | undefined;
    if (!btn) return null;
    const cs = getComputedStyle(btn);
    const label = btn.querySelector('span') as HTMLElement | null;
    const labelCs = label ? getComputedStyle(label) : cs;
    return {
      text: btn.textContent?.trim() ?? '',
      color: labelCs.color,
      background: cs.backgroundColor,
      bgImage: cs.backgroundImage.slice(0, 40),
      fontSize: labelCs.fontSize,
      weight: labelCs.fontWeight,
    };
  });
  if (!data) { console.log(`${url}: button not found`); await page.close(); continue; }
  const fg = parseRgb(data.color);
  const bg = parseRgb(data.background);
  console.log(JSON.stringify({ url, ...data, contrast: Number(ratio(fg, bg).toFixed(2)) }));
  await page.close();
}
await browser.close();
