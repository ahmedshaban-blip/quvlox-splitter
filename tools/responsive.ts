import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = '/tmp/responsive';
const SIZES = [
  { name: '360', width: 360, height: 740 },
  { name: '390', width: 390, height: 844 },
  { name: '834', width: 834, height: 1112 },
  { name: '1440', width: 1440, height: 900 },
];

async function audit(page: import('puppeteer-core').Page) {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const overflowing: string[] = [];
    for (const element of Array.from(document.querySelectorAll('body *'))) {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;
      if (rect.right > width + 1 || rect.left < -1) {
        overflowing.push(`${element.tagName.toLowerCase()}.${element.className || '-'} right=${Math.round(rect.right)}`);
      }
    }
    const smallTargets = Array.from(document.querySelectorAll('button, a, input')).map((element) => {
      const rect = element.getBoundingClientRect();
      return { label: (element.textContent || (element as HTMLInputElement).getAttribute('aria-label') || element.tagName).trim().slice(0, 24), w: Math.round(rect.width), h: Math.round(rect.height) };
    }).filter((item) => item.w > 0 && item.h > 0 && item.h < 40);
    const clipped = Array.from(document.querySelectorAll('*')).filter((element) => {
      const style = getComputedStyle(element);
      return style.overflow === 'hidden' && element.scrollHeight > element.clientHeight + 2 && element.clientHeight > 0;
    }).map((element) => `${element.tagName.toLowerCase()}.${element.className || '-'}`);
    return {
      horizontalScroll: document.documentElement.scrollWidth > width + 1,
      scrollWidth: document.documentElement.scrollWidth,
      width,
      overflowing: overflowing.slice(0, 6),
      overflowCount: overflowing.length,
      smallTargets: smallTargets.slice(0, 8),
      clipped: [...new Set(clipped)].slice(0, 6),
    };
  });
}

async function main(): Promise<void> {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox'],
  });
  const report: Record<string, unknown> = {};

  for (const size of SIZES) {
    const page = await browser.newPage();
    await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: 2, isMobile: size.width < 780, hasTouch: size.width < 780 });
    await page.goto(BASE, { waitUntil: 'networkidle2' });
    await page.screenshot({ path: `${OUT}/input-${size.name}.png` });
    const inputAudit = await audit(page);

    await page.type('input[aria-label="Repository URL"]', 'https://github.com/ahmedshaban-blip/todo-tasks');
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Split repository'));
      (button as HTMLButtonElement | undefined)?.click();
    });
    await page.waitForFunction(() => document.body.innerText.includes('Download all'), { timeout: 120_000 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await page.screenshot({ path: `${OUT}/results-${size.name}.png`, fullPage: true });
    const resultsAudit = await audit(page);
    report[size.name] = { input: inputAudit, results: resultsAudit };
    await page.close();
  }

  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
