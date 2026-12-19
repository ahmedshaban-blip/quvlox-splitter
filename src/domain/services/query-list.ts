import { normaliseQuery } from './path-search.ts';

/** Wrapping pairs people paste around a file name, stripped from both ends. */
const WRAPPERS: readonly (readonly [string, string])[] = [
  ['"', '"'], ["'", "'"], ['`', '`'], ['[', ']'], ['(', ')'], ['{', '}'], ['<', '>'],
];

const ITEM = /"([^"]*)"|'([^']*)'|`([^`]*)`|([^\s,;،|]+)/g;

function stripWrapping(value: string): string {
  let text = value.trim();
  let changed = true;
  while (changed) {
    changed = false;
    for (const [open, close] of WRAPPERS) {
      if (text.length >= 2 && text.startsWith(open) && text.endsWith(close)) {
        text = text.slice(1, -1).trim();
        changed = true;
      }
    }
  }
  while (/[.,;،|]$/.test(text)) text = text.slice(0, -1);
  return text.trim();
}

/**
 * One search box, many names. Splits on newlines, tabs, spaces, commas, the
 * Arabic comma, semicolons and pipes; a quoted name keeps its spaces; each item
 * goes through normaliseQuery so it matches exactly like a single search does.
 * First-seen order, no duplicates, empty items dropped.
 */
export function parseQueryList(raw: string): readonly string[] {
  const items: string[] = [];
  ITEM.lastIndex = 0;
  let match: RegExpExecArray | null = ITEM.exec(raw);
  while (match !== null) {
    const value = match[1] ?? match[2] ?? match[3] ?? match[4] ?? '';
    const query = normaliseQuery(stripWrapping(value));
    if (query !== '' && !items.includes(query)) items.push(query);
    match = ITEM.exec(raw);
  }
  return items;
}
