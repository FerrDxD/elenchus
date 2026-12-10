import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

/**
 * Guards the design-token layer: every custom property referenced by a
 * component, engine module or stylesheet must be defined in `src/app.css`, and
 * the text-on-surface pairs that carry meaning must keep their measured
 * contrast ratio.
 *
 * Both checks exist because a token can go missing without a single compile
 * error: an undefined custom property makes the declaration invalid at
 * computed-value time, so the property quietly falls back to inherited
 * (colour) or `transparent` (background). That is exactly how
 * `--color-destructive`, `--color-muted-foreground`, `--color-on-accent` and
 * `--text-color` shipped undefined and the whole failure/locked visual
 * language became invisible.
 */

const SRC_ROOT = fileURLToPath(new URL('.', import.meta.url));
const APP_CSS = readFileSync(join(SRC_ROOT, 'app.css'), 'utf8');

/** token name -> raw value, from the `:root` block only. Comments are stripped
 * first so a comment that happens to contain a `--name: value` shape cannot be
 * mistaken for a definition (or overwrite a real one). */
function tokenValues(): Map<string, string> {
  const css = APP_CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const rootBlock = css.match(/:root\s*\{([\s\S]*?)\}/)?.[1] ?? '';
  const tokens = new Map<string, string>();
  for (const match of rootBlock.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    tokens.set(match[1], match[2].trim());
  }
  return tokens;
}

/** Every token referenced by a component, engine module or stylesheet. */
function referencedTokens(): Set<string> {
  const referenced = new Set<string>();
  for (const file of sourceFiles(SRC_ROOT)) {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/var\(--([a-z0-9-]+)\)/g)) {
      referenced.add(match[1]);
    }
  }
  return referenced;
}

/** Shipped sources only: test files are excluded so this file's own comments
 * cannot reference a token that the app does not use. */
function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (entry.name.endsWith('.test.ts')) return [];
    return /\.(svelte|ts|css)$/.test(entry.name) ? [path] : [];
  });
}

type Rgb = { r: number; g: number; b: number };

function parseHex(value: string): Rgb {
  const hex = value.replace('#', '');
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((char) => char + char)
          .join('')
      : hex;
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

/** WCAG 2.x relative luminance with sRGB linearisation. */
function luminance(rgb: Rgb): number {
  const channel = (value: number) =>
    value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  return (
    0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b)
  );
}

function contrast(foreground: string, background: string): number {
  const a = luminance(parseHex(foreground));
  const b = luminance(parseHex(background));
  const [lighter, darker] = a > b ? [a, b] : [b, a];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Flattens an `rgba(...)` foreground onto an opaque background. */
function composite(value: string, over: string): string {
  const rgba = value.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/,
  );
  if (!rgba) return value;
  const alpha = rgba[4] === undefined ? 1 : Number(rgba[4]);
  const base = parseHex(over);
  const flat = [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])].map(
    (channel, index) => {
      const channels = [base.r, base.g, base.b];
      return Math.round((channel / 255 * alpha + channels[index] * (1 - alpha)) * 255);
    },
  );
  return `#${flat.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

const tokens = tokenValues();
const BACKGROUND = tokens.get('color-background')!;
const CARD = tokens.get('color-card')!;
const ACCENT = tokens.get('color-accent')!;

/**
 * Pairs that carry meaning, with the 4.5:1 floor for normal-size text.
 *
 * Two pairs used to be unwritten failures here and are now fixed:
 * - `--color-secondary` was #8B5CF6 at 4.22:1 on --color-background while
 *   carrying the truth-table output column, status labels and button text.
 * - the idle wire stroke was a hard-coded rgba(14,165,233,0.2), about 1.4:1,
 *   so a freshly drawn wire was nearly invisible until selected.
 */
const TEXT_ON_SURFACE: { label: string; token: string; over: string }[] = [
  { label: 'foreground on background', token: 'color-foreground', over: BACKGROUND },
  { label: 'foreground on card', token: 'color-foreground', over: CARD },
  { label: 'muted-foreground on background', token: 'color-muted-foreground', over: BACKGROUND },
  { label: 'muted-foreground on card', token: 'color-muted-foreground', over: CARD },
  { label: 'destructive on background', token: 'color-destructive', over: BACKGROUND },
  { label: 'destructive on card', token: 'color-destructive', over: CARD },
  { label: 'primary on background', token: 'color-primary', over: BACKGROUND },
  { label: 'primary on card', token: 'color-primary', over: CARD },
  { label: 'secondary on background', token: 'color-secondary', over: BACKGROUND },
  { label: 'secondary on card', token: 'color-secondary', over: CARD },
  { label: 'accent on background', token: 'color-accent', over: BACKGROUND },
  { label: 'on-accent on accent (par badge)', token: 'color-on-accent', over: ACCENT },
  {
    label: 'text-color on node surface',
    token: 'text-color',
    over: composite(tokens.get('node-bg')!, CARD),
  },
];

/**
 * Graphical objects a player has to see to understand the circuit, at the 3:1
 * floor of WCAG 1.4.11. The idle wire is the one that matters: without it the
 * player cannot trace what they built.
 */
const BOARD_BACKDROP = composite(tokens.get('board-surface')!, CARD);
const NON_TEXT_SURFACE: { label: string; token: string; over: string }[] = [
  { label: 'idle wire on board', token: 'wire-idle', over: BOARD_BACKDROP },
  { label: 'active wire on board', token: 'signal-on', over: BOARD_BACKDROP },
  { label: 'selected wire on board', token: 'color-accent', over: BOARD_BACKDROP },
];

describe('design tokens', () => {
  it('defines every token that the source references', () => {
    const missing = [...referencedTokens()].filter((name) => !tokens.has(name));

    expect(missing).toEqual([]);
  });

  it('defines the tokens the failure states depend on', () => {
    for (const name of ['color-destructive', 'color-on-accent', 'color-muted-foreground', 'text-color']) {
      expect(tokens.get(name), `${name} is missing from :root`).toBeTruthy();
    }
  });

  it.each(TEXT_ON_SURFACE)('$label meets the 4.5:1 text floor', ({ token, over }) => {
    const value = tokens.get(token)!;
    expect(value, `${token} is not a hex colour`).toMatch(/^#[0-9a-f]{3,6}$/i);

    const ratio = contrast(value, over);
    expect(Number(ratio.toFixed(2))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NON_TEXT_SURFACE)('$label meets the 3:1 non-text floor', ({ token, over }) => {
    const value = tokens.get(token)!;
    const ratio = contrast(composite(value, over), over);

    expect(Number(ratio.toFixed(2))).toBeGreaterThanOrEqual(3);
  });
});