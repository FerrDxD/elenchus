<script lang="ts">
  import type { SimulationResult, Level } from '../engine/types';
  import { t, translations, type TranslationKey } from '../lib/i18n';

  let { result, level, onNext, practice = false } = $props<{
    result: SimulationResult | null;
    level: Level;
    onNext: () => void;
    practice?: boolean;
  }>();

  function reasonText(code: string, fallback: string): string {
    const key = `error.${code}`;
    const translated = (translations.en as Record<string, string>)[key];
    return translated ? t(key as TranslationKey) : fallback;
  }
</script>

{#if result}
  {@const ok = result.status === 'passed'}
  {@const invalid = result.status === 'invalid'}
  <div class="cyber-panel p-5 mt-auto border-t-2 {ok ? 'border-[var(--color-accent)]' : 'border-[var(--color-destructive)]'} relative overflow-hidden order-first md:order-last shrink-0">
    <div class="absolute inset-0 bg-gradient-to-br {ok ? 'from-[rgba(245,158,11,0.1)]' : 'from-[rgba(220,38,38,0.1)]'} to-transparent z-0"></div>
    <div class="relative z-10">
      <div class="flex items-center gap-3 border-b pb-3 mb-3 {ok ? 'border-[var(--color-accent)]' : 'border-[var(--color-destructive)]'}">
        <div class="w-3 h-3 rounded-full {ok ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-destructive)]'} animate-pulse shadow-[0_0_8px_currentColor]"></div>
        <h3 class="font-heading font-black tracking-widest text-lg uppercase {ok ? 'text-[var(--color-accent)] drop-shadow-[0_0_5px_var(--color-accent)]' : 'text-[var(--color-destructive)] drop-shadow-[0_0_5px_var(--color-destructive)]'}">
          {ok ? t('result.success') : invalid ? t('result.invalid') : t('result.fail')}
        </h3>
        {#if practice}
          <span class="ml-auto text-[9px] font-bold uppercase tracking-widest border border-[var(--color-secondary)] text-[var(--color-secondary)] px-1.5 py-0.5">
            {t('learn.practice')}
          </span>
        {/if}
      </div>

      {#if ok}
        <div class="text-sm">
          <div class="flex justify-between items-center py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-muted-foreground)]">{t('result.comps')}</span>
            <span class="text-[var(--color-foreground)] font-bold">{result.componentsUsed} <span class="text-[var(--color-muted-foreground)] text-xs">/ {level.par.maxComponents} MAX</span></span>
          </div>
          <div class="flex justify-between items-center py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-muted-foreground)]">{t('result.depth')}</span>
            <span class="text-[var(--color-foreground)] font-bold">{result.depth} <span class="text-[var(--color-muted-foreground)] text-xs">/ {level.par.maxTicks} MAX</span></span>
          </div>
          <p class="text-[10px] leading-relaxed text-[var(--color-muted-foreground)] mt-2 font-mono">
            {t('learn.metrics_help')}
          </p>
          {#if practice}
            <p class="text-[10px] leading-relaxed text-[var(--color-secondary)] mt-2 font-mono uppercase tracking-wider">
              {t('learn.practice_active')}
            </p>
          {/if}
          {#if result.componentsUsed <= level.par.maxComponents}
            <div class="mt-3 bg-[var(--color-accent)] text-[var(--color-on-accent)] p-2 text-center text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2" style="clip-path: polygon(0 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%);">
              <span class="text-[10px]">★</span> {t('result.par_achieved')} <span class="text-[10px]">★</span>
            </div>
          {/if}
          <button
            class="mt-4 w-full cyber-button-alt text-[var(--color-accent)] border-[var(--color-accent)] py-3 px-4 font-bold text-sm"
            onclick={onNext}
          >
            {t('result.next')}
          </button>
        </div>
      {:else if invalid}
        <div class="bg-[rgba(220,38,38,0.1)] p-3 border-l-4 border-[var(--color-destructive)] text-[var(--color-destructive)] text-xs leading-relaxed mt-2 font-mono">
          <p class="font-bold uppercase tracking-wider mb-2">{t('result.invalid_desc')}</p>
          <ul class="list-disc list-inside space-y-1">
            {#each result.invalidReasons as reason}
              <li>{reasonText(reason.code, reason.message)}</li>
            {/each}
          </ul>
        </div>
      {:else}
        {@const failure = result.failingCase}
        <p class="font-bold uppercase tracking-wider text-xs text-[var(--color-destructive)] mb-2 font-mono">
          {t('result.failed_case')} {failure ? failure.index + 1 : ''} / {result.testResults.length}
        </p>

        <div class="overflow-x-auto border border-[var(--color-border)] bg-[var(--color-background)]">
          <table class="w-full text-center border-collapse text-[11px]">
            <caption class="sr-only">{t('learn.cases')}</caption>
            <thead class="bg-[var(--color-muted)] border-b border-[var(--color-border)]">
              <tr>
                <th class="p-1.5 text-[9px] uppercase">#</th>
                {#each level.inputs as input}
                  <th class="p-1.5 text-[9px] uppercase">{input.label}</th>
                {/each}
                {#each level.outputs as output}
                  <th class="p-1.5 text-[9px] uppercase border-l border-[var(--color-border)] text-[var(--color-secondary)]">
                    {output.label} {t('learn.expected_output')}
                  </th>
                  <th class="p-1.5 text-[9px] uppercase text-[var(--color-accent)]">
                    {output.label} {t('learn.actual_output')}
                  </th>
                {/each}
                <th class="p-1.5 text-[9px] uppercase border-l border-[var(--color-border)]">
                  {t('result.case_status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {#each result.testResults as caseResult (caseResult.index)}
                <tr class={caseResult.passed ? '' : 'bg-[rgba(220,38,38,0.18)] text-[var(--color-destructive)] font-bold'}>
                  <td class="p-1.5 border-t border-[var(--color-border)] text-[var(--color-muted-foreground)]">{caseResult.index + 1}</td>
                  {#each level.inputs as input}
                    <td class="p-1.5 border-t border-[var(--color-border)]">{caseResult.inputValues[input.id] ?? '—'}</td>
                  {/each}
                  {#each level.outputs as output}
                    <td class="p-1.5 border-t border-l border-[var(--color-border)]">{caseResult.expected[output.id] ?? '—'}</td>
                    <td class="p-1.5 border-t border-[var(--color-border)]">{caseResult.actual[output.id] ?? '—'}</td>
                  {/each}
                  <td class="p-1.5 border-t border-l border-[var(--color-border)]">
                    <span aria-hidden="true">{caseResult.passed ? '✓' : '✗'}</span>
                    <span class="sr-only">
                      {caseResult.passed ? t('result.case_passed') : t('result.case_failed')}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </div>
  </div>
{/if}
