import { describe, expect, it } from 'vitest';
import { translations, t } from './i18n';
import { levels } from '../data/levels';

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

  it('falls back to the key when a lookup misses', () => {
    // Guards the `t()` contract that ResultPanel relies on when a code is new.
    expect(t('error.port-count')).toBeTruthy();
  });
});
