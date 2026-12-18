/** The python script's string semantics, reproduced exactly. */

const SURROGATE = /[\uD800-\uDFFF]/;

/** len(s) in python: code points, not UTF-16 units. */
export function cpLength(value: string): number {
  return SURROGATE.test(value) ? Array.from(value).length : value.length;
}

/** s[start:start+length] in python: sliced by code points. */
export function cpSlice(value: string, start: number, length: number): string {
  if (!SURROGATE.test(value)) return value.slice(start, start + length);
  return Array.from(value).slice(start, start + length).join('');
}

/** sorted() in python compares code points. */
export function compareCodePoints(a: string, b: string): number {
  if (!SURROGATE.test(a) && !SURROGATE.test(b)) return a < b ? -1 : a > b ? 1 : 0;
  const left = Array.from(a);
  const right = Array.from(b);
  const limit = Math.min(left.length, right.length);
  for (let i = 0; i < limit; i += 1) {
    const diff = (left[i] as string).codePointAt(0)! - (right[i] as string).codePointAt(0)!;
    if (diff !== 0) return diff < 0 ? -1 : 1;
  }
  return left.length === right.length ? 0 : left.length < right.length ? -1 : 1;
}

/** round() in python rounds halves to even. */
export function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

const TERMINATORS = new Set([10, 11, 12, 28, 29, 30, 0x85, 0x2028, 0x2029]);

/** str.splitlines(keepends=True) in python. */
export function splitLinesKeepEnds(value: string): string[] {
  const lines: string[] = [];
  let start = 0;
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    let end = -1;
    if (code === 13) {
      end = value.charCodeAt(index + 1) === 10 ? index + 2 : index + 1;
    } else if (TERMINATORS.has(code)) {
      end = index + 1;
    }
    if (end === -1) {
      index += 1;
      continue;
    }
    lines.push(value.slice(start, end));
    start = end;
    index = end;
  }
  if (start < value.length) lines.push(value.slice(start));
  return lines;
}
