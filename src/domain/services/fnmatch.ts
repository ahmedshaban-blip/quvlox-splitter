/** fnmatch.fnmatchcase from python: '*' crosses '/', '?' is one character. */
const CACHE = new Map<string, RegExp>();

function translate(pattern: string): string {
  let out = '';
  let index = 0;
  while (index < pattern.length) {
    const char = pattern[index] as string;
    index += 1;
    if (char === '*') {
      out += '.*';
    } else if (char === '?') {
      out += '.';
    } else if (char === '[') {
      let j = index;
      if (j < pattern.length && (pattern[j] === '!' || pattern[j] === '^')) j += 1;
      if (j < pattern.length && pattern[j] === ']') j += 1;
      while (j < pattern.length && pattern[j] !== ']') j += 1;
      if (j >= pattern.length) {
        out += '\\[';
      } else {
        let stuff = pattern.slice(index, j).replace(/\\/g, '\\\\');
        index = j + 1;
        if (stuff.startsWith('!')) stuff = `^${stuff.slice(1)}`;
        else if (stuff.startsWith('^')) stuff = `\\${stuff}`;
        out += `[${stuff}]`;
      }
    } else {
      out += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return out;
}

export function fnmatchCase(name: string, pattern: string): boolean {
  let regex = CACHE.get(pattern);
  if (!regex) {
    regex = new RegExp(`^${translate(pattern)}$`, 's');
    CACHE.set(pattern, regex);
  }
  return regex.test(name);
}

export function matchesAny(rel: string, patterns: readonly string[]): boolean {
  const base = rel.slice(rel.lastIndexOf('/') + 1);
  return patterns.some((raw) => {
    const pattern = raw.replace(/\\/g, '/');
    if (fnmatchCase(rel, pattern)) return true;
    return !pattern.includes('/') && fnmatchCase(base, pattern);
  });
}
