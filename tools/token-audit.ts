import { mkdir } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const TOKEN = 'ghp_DUMMYfixture000000000000000000000000';
const OUT = '/tmp/audit';

interface Hit { readonly url: string; readonly method: string; readonly authorization: string | null; readonly body: string }

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox'],
    defaultViewport: { width: 1440, height: 900 },
  });
  const page = await browser.newPage();
  const client = await page.createCDPSession();
  await client.send('Network.enable');
  const hits: Hit[] = [];
  client.on('Network.requestWillBeSent', (event) => {
    const headers = event.request.headers ?? {};
    const authorization = Object.entries(headers).find(([key]) => key.toLowerCase() === 'authorization')?.[1] ?? null;
    hits.push({ url: event.request.url, method: event.request.method, authorization, body: event.request.postData ?? '' });
  });

  await page.goto(BASE, { waitUntil: 'networkidle2' });

  const hasTokenRow = await page.evaluate(() => document.body.innerText.includes('Private repo'));
  if (hasTokenRow) {
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Add token'));
      (button as HTMLButtonElement | undefined)?.click();
    });
    await page.waitForSelector('#repo-token', { timeout: 5000 });
    await page.type('#repo-token', TOKEN);
  }

  await page.type('input[aria-label="Repository URL"]', 'https://github.com/ahmedshaban-blip/todo-tasks');
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.includes('Split repository'));
    (button as HTMLButtonElement | undefined)?.click();
  });
  await new Promise((resolve) => setTimeout(resolve, 4000));

  const storage = await page.evaluate(async () => {
    const databases = (await (indexedDB.databases?.() ?? Promise.resolve([]))).map((entry) => entry.name ?? '');
    return {
      local: Object.entries(localStorage).map(([key, value]) => `${key}=${value.slice(0, 40)}`),
      session: Object.entries(sessionStorage).map(([key, value]) => `${key}=${value.slice(0, 40)}`),
      databases,
    };
  });

  const tokenHits = hits.filter((hit) => hit.authorization?.includes(TOKEN) || hit.body.includes(TOKEN) || hit.url.includes(TOKEN));
  const byOrigin = new Map<string, number>();
  for (const hit of tokenHits) byOrigin.set(new URL(hit.url).origin, (byOrigin.get(new URL(hit.url).origin) ?? 0) + 1);

  const corsProbe = await page.evaluate(async () => {
    const probe = async (url: string) => {
      try {
        const response = await fetch(url, { method: 'GET' });
        return `${url.split('/')[2]}: reachable (${response.status})`;
      } catch (error) {
        return `${url.split('/')[2]}: blocked (${(error as Error).message})`;
      }
    };
    return [
      await probe('https://codeload.github.com/ahmedshaban-blip/todo-tasks/tar.gz/main'),
      await probe('https://api.github.com/repos/ahmedshaban-blip/todo-tasks'),
    ];
  });

  const report = {
    tokenRowVisible: hasTokenRow,
    totalRequests: hits.length,
    tokenBearingRequests: tokenHits.length,
    tokenSentToOrigins: [...byOrigin.entries()],
    tokenInStorage: JSON.stringify(storage).includes(TOKEN),
    storage,
    corsProbe,
    sampleUrls: hits.slice(0, 8).map((hit) => hit.url),
  };
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
