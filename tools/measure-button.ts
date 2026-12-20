import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome-stable', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await page.goto(BASE, { waitUntil: 'networkidle2' });
const report = await page.evaluate(() => {
  const parse = (value: string): [number, number, number] => {
    const match = value.match(/rgba?\(([^)]+)\)/);
    if (!match) return [255, 255, 255];
    const parts = (match[1] as string).split(',').map((n) => parseFloat(n));
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };
  const lum = (rgb: [number, number, number]): number => {
    const [r, g, b] = rgb.map((channel) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: [number, number, number], b: [number, number, number]): number => {
    const [hi, lo] = lum(a) > lum(b) ? [lum(a), lum(b)] : [lum(b), lum(a)];
    return (hi + 0.05) / (lo + 0.05);
  };
  const background = (element: Element): [number, number, number] => {
    let node: Element | null = element;
    while (node) {
      const value = getComputedStyle(node).backgroundColor;
      if (value && value !== 'rgba(0, 0, 0, 0)' && value !== 'transparent') return parse(value);
      node = node.parentElement;
    }
    return [255, 255, 255];
  };
  return [...document.querySelectorAll('.tex-btn')].map((element) => {
    const style = getComputedStyle(element);
    const fg = parse(style.color);
    const bg = background(element);
    return {
      label: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
      tone: element.getAttribute('data-tone'),
      disabled: (element as HTMLButtonElement).disabled,
      color: style.color,
      background: `rgb(${bg.join(', ')})`,
      ratio: Number(ratio(fg, bg).toFixed(2)),
    };
  });
});
// force a disabled state on the quiet button to measure that too
const disabled = await page.evaluate(() => {
  const button = [...document.querySelectorAll('.tex-btn')].find((b) => b.getAttribute('data-tone') === 'quiet') as HTMLButtonElement;
  const before = { label: button.textContent?.trim(), disabled: button.disabled };
  button.disabled = true;
  const style = getComputedStyle(button);
  return { before, afterDisabled: button.disabled, opacity: style.opacity, color: style.color };
});
await page.screenshot({ path: '/downloads/download-as-is-fixed.png', clip: await page.evaluate(() => {
  const card = document.querySelector('.module') as HTMLElement;
  const box = card.getBoundingClientRect();
  return { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 700) };
}) as { x: number; y: number; width: number; height: number } });
await browser.close();
console.log(JSON.stringify({ report, disabled }, null, 2));
