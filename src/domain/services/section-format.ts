import { cpLength } from './python-compat.ts';

/** pathlib.Path(rel).suffix without the dot, lowercased. */
export function extensionOf(rel: string): string {
  const base = rel.slice(rel.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return '';
  return base.slice(dot + 1).toLowerCase();
}

export function longestBacktickRun(text: string): number {
  let best = 0;
  let run = 0;
  for (const char of text) {
    if (char === '`') {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return best;
}

/** LF newlines and one trailing newline, so parts are identical on every OS. */
export function normalise(text: string): string {
  const body = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return body !== '' && !body.endsWith('\n') ? `${body}\n` : body;
}

/** One file as a headed fenced block; the fence outgrows any backticks inside. */
export function buildSection(rel: string, body: string): string {
  const fence = '`'.repeat(Math.max(3, longestBacktickRun(body) + 1));
  return `\n## FILE: ${rel}\n\n${fence}${extensionOf(rel)}\n${body}${fence}\n`;
}

export function sectionChars(section: string): number {
  return cpLength(section);
}
