import type { RunMeta } from '../entities/run-meta.ts';
import type { SplitItem } from '../entities/source-file.ts';
import { approxTokens } from '../values/token-estimate.ts';
import { cpLength } from './python-compat.ts';

function names(items: readonly SplitItem[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const item of items) {
    const name = item.split ? `${item.path} (split ${item.split})` : item.path;
    if (!seen.has(name)) {
      seen.add(name);
      list.push(name);
    }
  }
  return list;
}

export function partChars(items: readonly SplitItem[]): number {
  return items.reduce((sum, item) => sum + cpLength(item.text), 0);
}

/** The header block that opens every part file, word for word from the script. */
export function partHeader(index: number, total: number, meta: RunMeta, items: readonly SplitItem[]): string {
  const contents = names(items);
  const lines = [
    `# PART ${index} of ${total}`,
    `# repo: ${meta.repo}${meta.commit ? ` @ ${meta.commit.slice(0, 12)}` : ''}`,
    `# branch: ${meta.branch ?? '(default)'}`,
    `# files in this part: ${contents.length}`,
    `# approx tokens: ${approxTokens(partChars(items))}`,
    '# contents:',
    ...contents.map((name) => `#   ${name}`),
  ];
  if (items.some((item) => item.split !== null)) {
    lines.push('# WARNING: at least one file in this part is split across parts.');
    lines.push('#          Rejoin it in the order given by the split labels.');
  }
  lines.push(`#${'-'.repeat(60)}`);
  return `${lines.join('\n')}\n`;
}
