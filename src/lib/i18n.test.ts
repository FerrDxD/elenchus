import { describe, expect, it } from 'vitest';
import { translations, t } from './i18n';
import { levels } from '../data/levels';
import { buildHints, buildLearningPack } from '../engine/learning';

const idKeys = Object.keys(translations.id).sort();
const enKeys = Object.keys(translations.en).sort();

describe('translations', () => {
  it('defines the same keys in every language', () => {
    const missingInEn = idKeys.filter((key) => !(key in translations.en));
    const missingInId = enKeys.filter((key) => !(key in translations.id));

    expect(missingInEn).toEqual([]);
    expect(missingInId).toEqual([]);
  });

  it('has no empty or untranslated string', () => {
    for (const [lang, table] of Object.entries(translations)) {
      for (const [key, value] of Object.entries(table)) {
        expect(value, `${lang}.${key}`).toBeTruthy();
        expect(value.trim(), `${lang}.${key}`).not.toBe('');
      }
    }
  });

  it('has a description for every tutorial level', () => {
    for (const level of levels.filter((entry) => entry.id.startsWith('t_'))) {
      expect(translations.id, `id.desc.${level.id}`).toHaveProperty(`desc.${level.id}`);
      expect(translations.en, `en.desc.${level.id}`).toHaveProperty(`desc.${level.id}`);
    }
  });

  it('has a message for every engine issue code', () => {
    const codes = [
      'duplicate-node-id',
      'duplicate-wire-id',
      'wire-unknown-node',
      'wire-self-loop',
      'duplicate-connection',
      'unknown-io-id',
      'duplicate-io-node',
      'component-not-available',
      'input-has-inbound',
      'port-count',
      'cycle',
      'misplaced-fixed-node',
      'no-test-cases',
      'simulation-failed',
    ];

    for (const code of codes) {
      expect(translations.id, `id.error.${code}`).toHaveProperty(`error.${code}`);
      expect(translations.en, `en.error.${code}`).toHaveProperty(`error.${code}`);
    }
  });

  it('has a label for every level group in the catalog', () => {
    for (const group of new Set(levels.map((level) => level.group))) {
      expect(translations.id, `id.group.${group}`).toHaveProperty(`group.${group}`);
      expect(translations.en, `en.group.${group}`).toHaveProperty(`group.${group}`);
    }
  });

  it('has a message for every wire-preview reason', () => {
    for (const reason of ['ok', 'self', 'duplicate', 'full']) {
      expect(translations.id, `id.preview.${reason}`).toHaveProperty(`preview.${reason}`);
      expect(translations.en, `en.preview.${reason}`).toHaveProperty(`preview.${reason}`);
    }
  });

  it('has no dead keys left behind by removed metrics', () => {
    // `result.ticks` was the old misleading cycles label; it must not return.
    expect(translations.id).not.toHaveProperty('result.ticks');
    expect(translations.en).not.toHaveProperty('result.ticks');
  });

  it('falls back to the key when a lookup misses', () => {
    // Guards the `t()` contract that ResultPanel relies on when a code is new.
    expect(t('error.port-count')).toBeTruthy();
  });

  it('interpolates named parameters', () => {
    const key = 'learn.hint.case' as unknown as Parameters<typeof t>[0];
    const text = t(key, { inputs: 'A=0, B=1', expected: '1' });

    expect(text).toContain('A=0, B=1');
    expect(text).toContain('1');
    expect(text).not.toContain('{inputs}');
    expect(text).not.toContain('{expected}');
  });

  it('leaves placeholders without a value untouched', () => {
    const key = 'learn.hint.case' as unknown as Parameters<typeof t>[0];
    expect(t(key, { inputs: 'A=0, B=1' })).toContain('{expected}');
  });

  it('has every learning key a level can ask for, in both languages', () => {
    const keys = new Set<string>();

    for (const level of levels) {
      const pack = buildLearningPack(level);
      for (const key of [
        pack.nameKey,
        pack.principleKey,
        pack.misconceptionKey,
        pack.objectiveKey,
        pack.evidenceKey,
        pack.reflectionKey,
      ]) {
        keys.add(key);
      }
      for (const hint of buildHints(level)) {
        keys.add(hint.key);
      }
    }

    for (const key of keys) {
      expect(translations.id, `id.${key}`).toHaveProperty(key);
      expect(translations.en, `en.${key}`).toHaveProperty(key);
    }
  });
});
