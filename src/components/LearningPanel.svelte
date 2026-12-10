<script lang="ts">
  import type { Level } from '../engine/types';
  import { buildHints, type LearningPack } from '../engine/learning';
  import { t, type TranslationKey } from '../lib/i18n';

  let { level, pack, failingIndex = null, passed = false } = $props<{
    level: Level;
    pack: LearningPack;
    failingIndex?: number | null;
    passed?: boolean;
  }>();

  // Hints are revealed one stage at a time; the panel is re-mounted by the
  // parent when the level changes, so this never leaks across levels.
  let revealed = $state(0);

  const hints = $derived(buildHints(level, failingIndex));
  const total = $derived(hints.length);
  // The objective line itself lives in the board banner (visible without
  // switching tabs on mobile); this panel owns the hint ladder, the
  // misconception note and the post-level reflection.
  const conceptName = $derived(t(pack.nameKey as TranslationKey));

  function hintText(index: number): string {
    const hint = hints[index];
    return t(hint.key as TranslationKey, hint.params);
  }

  function revealNext() {
    if (revealed < total) revealed += 1;
  }
</script>

<div class="cyber-panel p-4 relative">
  <div class="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[var(--color-secondary)] to-transparent"></div>

  <div class="pl-2">
    <div class="flex items-center justify-between gap-2 mb-2">
      <h4 class="text-[10px] font-bold text-[var(--color-muted-foreground)] uppercase tracking-widest">
        {t('learn.hints')}
      </h4>
      <span class="text-[10px] font-mono text-[var(--color-muted-foreground)]">
        {t('learn.hint_stage', { current: revealed, total })}
      </span>
    </div>

    {#if revealed > 0}
      <ol class="space-y-2" aria-live="polite">
        {#each hints.slice(0, revealed) as _hint, index}
          <li class="text-xs leading-relaxed text-[var(--color-foreground)] border-l-2 border-[var(--color-secondary)] pl-2">
            {hintText(index)}
          </li>
        {/each}
      </ol>
    {/if}

    {#if revealed < total}
      <button
        class="mt-3 w-full cyber-button-alt py-2 px-3 text-[10px] font-bold uppercase tracking-widest"
        onclick={revealNext}
      >
        {t('learn.reveal_hint')}
      </button>
    {/if}

    {#if failingIndex !== null && !passed}
      <div class="mt-3 bg-[rgba(220,38,38,0.08)] border-l-2 border-[var(--color-destructive)] p-2">
        <p class="text-[10px] font-bold uppercase tracking-widest text-[var(--color-destructive)] mb-1">
          {t('learn.misconception')}
        </p>
        <p class="text-xs leading-relaxed text-[var(--color-foreground)]">
          {t(pack.misconceptionKey as TranslationKey)}
        </p>
      </div>
    {/if}
  </div>

  {#if passed}
    <div class="mt-4 pt-3 border-t border-[var(--color-accent)] pl-2" aria-live="polite">
      <h4 class="text-[10px] font-bold text-[var(--color-accent)] uppercase tracking-widest mb-1">
        {t('learn.reflection_title')}
      </h4>
      <p class="text-xs leading-relaxed text-[var(--color-foreground)]">
        {t(pack.reflectionKey as TranslationKey, { concept: conceptName })}
      </p>
      <p class="text-[10px] leading-relaxed text-[var(--color-muted-foreground)] mt-2 font-mono">
        {t(pack.evidenceKey as TranslationKey)}
      </p>
    </div>
  {/if}
</div>
