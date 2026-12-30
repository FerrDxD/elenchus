import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

/**
 * Regression guard for the stuck-skeleton incident: a cached HTML shell
 * pointed at vanished JS chunks on Vercel and the skeleton stayed forever.
 * These checks pin the two protections: Vercel cache headers (hashed
 * assets immutable, HTML always revalidated) and the inline failsafe
 * that replaces the skeleton with a reload prompt if the app never mounts.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');

describe('vercel.json cache headers', () => {
  const cacheFor = (source: string) =>
    vercel.headers.find((h) => h.source === source)?.headers.find((h) => h.key === 'Cache-Control')?.value;

  it('serves hashed assets and fonts as immutable', () => {
    expect(cacheFor('/assets/(.*)')).toContain('immutable');
    expect(cacheFor('/fonts/(.*)')).toContain('immutable');
  });

  it('always revalidates the HTML shell so chunk hashes cannot go stale', () => {
    expect(cacheFor('/(.*)')).toBe('public, max-age=0, must-revalidate');
  });
});

describe('index.html skeleton failsafe', () => {
  it('replaces a never-mounted skeleton with a reload prompt', () => {
    expect(indexHtml).toContain('!window.__elenchusMounted');
    expect(indexHtml).toContain('Aplikasi gagal dimuat');
    expect(indexHtml).toContain('Date.now()');
  });

  it('clears the inline skeleton and marks mounted before the failsafe can fire', () => {
    const mainTs = readFileSync(join(ROOT, 'src', 'main.ts'), 'utf8');
    expect(mainTs).toContain("target.innerHTML = ''");
    expect(mainTs).toContain('__elenchusMounted = true');
  });

  it('captures boot errors before the module script runs', () => {
    expect(indexHtml).toContain('__elenchusErrors');
    expect(indexHtml.indexOf('__elenchusErrors')).toBeLessThan(indexHtml.indexOf('type="module"'));
  });
});
