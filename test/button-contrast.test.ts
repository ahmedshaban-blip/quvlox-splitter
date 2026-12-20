import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MIN = 4.5;

function themeVars(css: string, theme: string): Map<string, string> {
  const block = css.split(`[data-theme='${theme}']`)[1] ?? '';
  const body = block.slice(block.indexOf('{') + 1, block.indexOf('}'));
  const vars = new Map<string, string>();
  for (const line of body.split(';')) {
    const match = line.match(/^\s*(--[\w-]+)\s*:\s*(.+?)\s*$/);
    if (match) vars.set(match[1] as string, match[2] as string);
  }
  return vars;
}

function rule(css: string, selector: string): string {
  const index = css.indexOf(`${selector} {`);
  if (index < 0) return '';
  return css.slice(index, css.indexOf('}', index));
}

function resolve(value: string, vars: Map<string, string>): string {
  const trimmed = value.trim();
  const asVar = trimmed.match(/^var\((--[\w-]+)\)$/);
  if (asVar) return resolve(vars.get(asVar[1] as string) ?? '#ffffff', vars);
  return trimmed;
}

function rgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.slice(0, 6);
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number): number => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = luminance(rgb(a)) > luminance(rgb(b)) ? [luminance(rgb(a)), luminance(rgb(b))] : [luminance(rgb(b)), luminance(rgb(a))];
  return (hi + 0.05) / (lo + 0.05);
}

function colourIn(css: string, selector: string, property: string): string {
  const match = rule(css, selector).match(new RegExp(`${property}\\s*:\\s*([^;]+)`));
  return match ? (match[1] as string).trim() : '';
}

const selectCss = readFileSync('src/styles/select.css', 'utf8');
const tokenCss = readFileSync('src/styles/tokens.css', 'utf8');
const tones = ['petrol', 'jade', 'quiet'] as const;
const themes = ['light', 'dark'] as const;

test('no global colour on .tex-btn, so no tone can inherit an invisible label', () => {
  assert.equal(colourIn(selectCss, '.tex-btn', 'color'), '');
});

for (const theme of themes) {
  const vars = themeVars(tokenCss, theme);
  for (const tone of tones) {
    test(`${theme} ${tone} button label measures at least ${MIN}:1`, () => {
      const enabled = `.tex-btn[data-tone='${tone}']`;
      const disabled = `.tex-btn[data-tone='${tone}']:disabled`;
      const cases = [
        { label: 'enabled', fg: colourIn(selectCss, enabled, 'color'), bg: colourIn(selectCss, enabled, 'background') },
        { label: 'disabled', fg: colourIn(selectCss, disabled, 'color'), bg: colourIn(selectCss, disabled, 'background') },
      ];
      for (const state of cases) {
        assert.notEqual(state.fg, '', `${state.label} colour is declared`);
        assert.notEqual(state.bg, '', `${state.label} background is declared`);
        const ratio = contrast(resolve(state.fg, vars), resolve(state.bg, vars));
        assert.ok(ratio >= MIN, `${theme} ${tone} ${state.label} contrast ${ratio.toFixed(2)}:1 is below ${MIN}:1`);
      }
    });
  }
}

test('disabled buttons are not faded with opacity, which would drop the label contrast', () => {
  assert.match(rule(selectCss, '.tex-btn:disabled'), /opacity:\s*1/);
});

test('every TextureButton usage renders a non-empty label', () => {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith('.tsx')) files.push(path);
    }
  };
  walk('src');
  const offenders: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/<TextureButton\b[^>]*>([\s\S]*?)<\/TextureButton>/g)) {
      const inner = (match[1] ?? '').replace(/\{[^}]*\}/g, 'x').trim();
      if (inner === '') offenders.push(file);
    }
  }
  assert.deepEqual(offenders, []);
});
