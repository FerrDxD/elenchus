<script lang="ts">
  import LevelSelect from './components/LevelSelect.svelte';
  // Editor components and the full level data (~129KB) are code-split:
  // they load in parallel after first paint (idle), not in the initial
  // bundle the menu screen needs. See docs/PERFORMANCE.md points 13/15.
  import { levelIndex } from './data/level-index';
  import { createCircuitStore } from './lib/circuit.svelte';
  import { validateCircuit } from './engine/validator';
  import { signalPath } from './lib/signal-path';
  import { playCue, setSoundEnabled } from './lib/sound';
  import { buildLearningPack, type LearningPack } from './engine/learning';
  import { progressStore } from './lib/progress.svelte';
  import type { ComponentType, GridPosition, Level, SimulationResult } from './engine/types';
  import type { NodeSeed } from './lib/circuit-state';

  import { initLanguage, t, type TranslationKey } from './lib/i18n';

  let currentLevelId = $state<string | null>(null);
  let selectedComponent = $state<ComponentType | null>(null);
  let simulationResult = $state<SimulationResult | null>(null);
  let progressNotice = $state<string | null>(
    progressStore.loadStatus === 'recovered'
      ? 'progress.recovered'
      : progressStore.loadStatus === 'reset'
        ? 'progress.reset'
        : null,
  );

  const circuitStore = createCircuitStore();

  // Full level definitions, fetched once (deduplicated promise) on first pick.
  let level = $state<Level | null>(null);
  let levelsPromise: Promise<Level[]> | null = null;
  function loadLevels(): Promise<Level[]> {
    levelsPromise ??= import('./data/levels').then((m) => m.levels);
    return levelsPromise;
  }

  // Editor components, loaded lazily in parallel after first paint.
  let ComponentPalette = $state<(typeof import('./components/ComponentPalette.svelte'))['default'] | null>(null);
  let Grid = $state<(typeof import('./components/Grid.svelte'))['default'] | null>(null);
  let ResultPanel = $state<(typeof import('./components/ResultPanel.svelte'))['default'] | null>(null);
  let LearningPanel = $state<(typeof import('./components/LearningPanel.svelte'))['default'] | null>(null);
  let CircuitOutline = $state<(typeof import('./components/CircuitOutline.svelte'))['default'] | null>(null);
  $effect(() => {
    const load = async () => {
      const [palette, grid, result, learning, outline] = await Promise.all([
        import('./components/ComponentPalette.svelte'),
        import('./components/Grid.svelte'),
        import('./components/ResultPanel.svelte'),
        import('./components/LearningPanel.svelte'),
        import('./components/CircuitOutline.svelte'),
      ]);
      ComponentPalette = palette.default;
      Grid = grid.default;
      ResultPanel = result.default;
      LearningPanel = learning.default;
      CircuitOutline = outline.default;
    };
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => void load(), { timeout: 2000 });
    } else {
      void load();
    }
  });
  let mobileTab = $state<'grid' | 'panel'>('grid');
  let practiceMode = $state(false);

  // Player preferences (M4): synthesized sound cues and an in-app
  // reduced-motion switch. Stored as plain flags; absence means off.
  function storedPref(key: string): boolean {
    try {
      return localStorage.getItem(key) === '1';
    } catch {
      return false;
    }
  }
  let soundOn = $state(storedPref('elenchus_sound'));
  let reduceMotion = $state(storedPref('elenchus_reduce_motion'));
  $effect(() => {
    setSoundEnabled(soundOn);
    try {
      localStorage.setItem('elenchus_sound', soundOn ? '1' : '0');
    } catch {}
  });
  $effect(() => {
    try {
      localStorage.setItem('elenchus_reduce_motion', reduceMotion ? '1' : '0');
    } catch {}
  });

  const signalHighlight = $derived.by(() => {
    if (!simulationResult) return null;
    const path = signalPath(circuitStore.getCircuit());
    return { nodeIds: [...path.nodeIds], wireIds: [...path.wireIds] };
  });

  const learningPack = $derived(level ? buildLearningPack(level) : null);
  const failingIndex = $derived(
    simulationResult?.status === 'incorrect' ? (simulationResult.failingCase?.index ?? null) : null,
  );

  function objectiveText(pack: LearningPack): string {
    return t(pack.objectiveKey as TranslationKey, {
      concept: t(pack.nameKey as TranslationKey),
    });
  }

  // Initialize on mount
  $effect(() => {
    initLanguage();
  });

  function seedFor(lvl: Level): NodeSeed[] {
    return [
      ...lvl.inputs.map((input) => ({
        component: 'INPUT' as ComponentType,
        position: input.position,
        ioId: input.id,
      })),
      ...lvl.outputs.map((output) => ({
        component: 'OUTPUT' as ComponentType,
        position: output.position,
        ioId: output.id,
      })),
    ];
  }

  async function startLevel(id: string) {
    currentLevelId = id;
    level = null;
    simulationResult = null;
    selectedComponent = null;

    const all = await loadLevels();
    const lvl = all.find(l => l.id === id);
    level = lvl ?? null;
    circuitStore.load(lvl ? seedFor(lvl) : []);
  }

  function handleNodeAdd(type: ComponentType, position: GridPosition) {
    circuitStore.addNode(type, position);
    simulationResult = null;
    playCue('place');
  }

  function handleNodeRemove(id: string) {
    circuitStore.removeNode(id);
    simulationResult = null;
    playCue('remove');
  }

  function handleWireAdd(from: string, to: string, path: GridPosition[]) {
    circuitStore.addWire(from, to, path);
    simulationResult = null;
    playCue('connect');
  }

  function handleWireRemove(id: string) {
    circuitStore.removeWire(id);
    simulationResult = null;
    playCue('remove');
  }

  function deleteSelectedWire() {
    if (!circuitStore.selectedWireId) return;
    handleWireRemove(circuitStore.selectedWireId);
  }

  function undo() {
    circuitStore.undo();
    simulationResult = null;
  }

  function redo() {
    circuitStore.redo();
    simulationResult = null;
  }

  function resetCircuit() {
    if (!level) return;
    circuitStore.reset(seedFor(level));
    simulationResult = null;
  }

  function handleRun() {
    if (!level) return;
    // Validation is local and fast: run it synchronously (optimistic UI)
    // instead of the previous artificial 600ms "analyzing" delay, which
    // only made the app feel slow.
    simulationResult = validateCircuit(circuitStore.getCircuit(), level);
    playCue(simulationResult.status === 'passed' ? 'pass' : 'fail');
    if (simulationResult.status === 'passed' && !practiceMode) {
      progressStore.completeLevel(level.id, simulationResult.componentsUsed);
    }
  }

  function goBack() {
    currentLevelId = null;
    level = null;
  }

  // PROCEED after a pass goes to the next level in the campaign
  // (same group, then the first level of the next group), not back to the menu.
  function proceed() {
    if (!level) return;
    const sameGroupNext = levelIndex.find(
      (entry) => entry.group === level!.group && entry.order === level!.order + 1,
    );
    if (sameGroupNext) {
      void startLevel(sameGroupNext.id);
      return;
    }
    const groups = [...new Set(levelIndex.map((entry) => entry.group))];
    const nextGroup = groups[groups.indexOf(level.group) + 1];
    const firstOfNext = nextGroup
      ? levelIndex.find((entry) => entry.group === nextGroup && entry.order === 1)
      : undefined;
    if (firstOfNext) void startLevel(firstOfNext.id);
    else goBack();
  }

  $effect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inField =
        target !== null &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (inField || !currentLevelId) return;

      const modifier = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (modifier && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (modifier && key === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && circuitStore.selectedWireId) {
        e.preventDefault();
        deleteSelectedWire();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function dismissNotice() {
    progressNotice = null;
    progressStore.acknowledgeLoadStatus();
  }
</script>

<main class="min-h-dvh text-[var(--color-foreground)] bg-[var(--color-background)] selection:bg-[var(--color-primary)] selection:text-white {reduceMotion ? 'reduce-motion' : ''}">
  {#if progressNotice}
    <div class="fixed top-4 left-1/2 -translate-x-1/2 z-[60] cyber-panel px-4 py-3 border-l-4 border-[var(--color-accent)] bg-[rgba(15,23,42,0.95)] backdrop-blur flex items-center gap-3 max-w-md" role="status">
      <p class="text-xs font-mono text-[var(--color-foreground)]">{t(progressNotice as Parameters<typeof t>[0])}</p>
      <button onclick={dismissNotice} class="cyber-button-alt px-2 py-1 text-[10px]" aria-label="Dismiss">✕</button>
    </div>
  {/if}

  {#if !currentLevelId}
    <LevelSelect onSelectLevel={startLevel} />
  {:else if !level || !Grid || !ComponentPalette || !ResultPanel || !LearningPanel || !CircuitOutline}
    <!-- Skeleton while level data / editor chunks load (point 1). -->
    <div class="min-h-dvh bg-[var(--color-background)] p-8" role="status" aria-busy="true" aria-label={t('ui.validating')}>
      <div class="max-w-5xl mx-auto cyber-panel p-10">
        <div class="h-8 w-2/5 bg-[var(--color-muted)] animate-pulse mb-6"></div>
        <div class="h-4 w-4/5 bg-[var(--color-muted)] animate-pulse mb-4"></div>
        <div class="h-4 w-3/5 bg-[var(--color-muted)] animate-pulse mb-4"></div>
        <div class="h-64 w-full bg-[var(--color-muted)] animate-pulse"></div>
      </div>
    </div>
  {:else}
    <div class="h-dvh flex flex-col relative overflow-hidden">
      <!-- Background Cyber Grid -->
      <div class="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(var(--color-primary)_1px,transparent_1px),linear-gradient(90deg,var(--color-primary)_1px,transparent_1px)] bg-[size:40px_40px] z-0"></div>

      <header class="h-auto min-h-[4rem] cyber-panel border-b-2 border-[var(--color-primary)] flex flex-wrap items-center px-4 md:px-6 py-2 gap-2 justify-between shadow-[0_5px_20px_rgba(236,72,153,0.15)] relative z-20 rounded-none !clip-none">
        <div class="flex items-center gap-3 md:gap-6 shrink-0">
          <button onclick={goBack} class="cyber-button-alt px-3 py-1.5 md:px-4 text-xs flex items-center gap-1 md:gap-2 group">
            <span class="text-lg leading-none group-hover:-translate-x-1 transition-transform">&larr;</span> <span class="hidden sm:inline">{t('ui.abort')}</span>
          </button>
          <div class="h-6 w-0.5 bg-[var(--color-border)] hidden sm:block"></div>
          <h1 class="text-sm md:text-xl font-bold font-heading tracking-widest drop-shadow-[0_0_8px_var(--color-primary)] flex items-center gap-2">
            <span class="text-[var(--color-primary)]">SYS.{level.order}</span>
            <span class="text-white hidden sm:inline">{t(`group.${level.group}` as TranslationKey)}</span>
          </h1>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            onclick={undo}
            disabled={!circuitStore.canUndo}
            class="cyber-button-alt px-3 py-1.5 text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed"
            title="{t('ui.undo')} (Ctrl+Z)"
            aria-label={t('ui.undo')}
          >↶</button>
          <button
            onclick={redo}
            disabled={!circuitStore.canRedo}
            class="cyber-button-alt px-3 py-1.5 text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed"
            title="{t('ui.redo')} (Ctrl+Shift+Z)"
            aria-label={t('ui.redo')}
          >↷</button>
          <button
            onclick={resetCircuit}
            class="cyber-button-alt px-3 py-1.5 text-xs font-bold"
            title="{t('ui.reset_circuit')}"
          >{t('ui.reset_circuit')}</button>
          {#if circuitStore.selectedWireId}
            <button
              onclick={deleteSelectedWire}
              class="cyber-button-alt px-3 py-1.5 text-xs font-bold text-[var(--color-destructive)] border-[var(--color-destructive)]"
            >{t('ui.delete_wire')}</button>
          {/if}
          <button
            onclick={() => (practiceMode = !practiceMode)}
            aria-pressed={practiceMode}
            class="cyber-button-alt px-3 py-1.5 text-xs font-bold {practiceMode ? 'border-[var(--color-secondary)] text-[var(--color-secondary)]' : ''}"
            title={t('learn.practice_active')}
          >{t('learn.practice_toggle')}</button>
          <button 
            onclick={handleRun}
            class="cyber-button px-5 md:px-8 py-2 md:py-2 text-[var(--color-on-primary)] shadow-[0_0_15px_rgba(236,72,153,0.4)] text-xs md:text-sm font-black"
          >
            {t('ui.execute')}
          </button>
        </div>
      </header>
      
      <div class="flex-1 flex flex-col md:flex-row overflow-hidden relative z-10 min-h-0">
        <!-- Sidebar: Tabs on mobile, Left on desktop -->
        <div class="{mobileTab === 'panel' ? 'flex' : 'hidden'} md:flex w-full md:w-80 h-full cyber-panel rounded-none border-t-0 md:border-t-0 border-b-0 border-l-0 md:border-r-2 border-[var(--color-border)] p-4 md:p-5 flex-col gap-4 md:gap-6 overflow-y-auto scrollbar-thin scrollbar-thumb-[var(--color-primary)] scrollbar-track-transparent order-2 md:order-1 shrink-0">
          <ComponentPalette 
            availableComponents={level.availableComponents}
            selectedComponent={selectedComponent}
            onSelect={(c) => { selectedComponent = c; mobileTab = 'grid'; }}
          />

          {#if learningPack}
            {#key level.id}
              <LearningPanel
                level={level}
                pack={learningPack}
                failingIndex={failingIndex}
                passed={simulationResult?.status === 'passed'}
              />
            {/key}
          {/if}

          <div class="cyber-panel p-4 relative">
            <div class="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[var(--color-primary)] to-transparent"></div>
            <h3 class="text-xs font-bold text-[var(--color-primary)] uppercase tracking-widest mb-4 font-heading pl-2">{t('ui.specs')}</h3>
            <div class="text-sm">
              <div class="flex justify-between items-center bg-[var(--color-background)] p-3 border border-[var(--color-border)] mb-4 shadow-inner">
                <span class="text-[var(--color-muted-foreground)]">{t('ui.par')}</span>
                <span class="font-bold text-[var(--color-accent)] font-heading text-lg">{level.par.maxComponents}</span>
              </div>
              <div class="mt-4 overflow-x-auto">
                <p class="font-bold text-[10px] text-[var(--color-muted-foreground)] mb-2 uppercase tracking-widest">{t('ui.truth_table')}</p>
                <div class="border border-[var(--color-border)] bg-[var(--color-background)] min-w-max">
                  <table class="w-full text-center border-collapse">
                    <thead class="bg-[var(--color-muted)] border-b border-[var(--color-border)]">
                      <tr>
                        {#each level.inputs as inp}
                          <th class="p-2 text-[10px] text-[var(--color-foreground)] uppercase">{inp.label}</th>
                        {/each}
                        <th class="p-2 text-[10px] text-[var(--color-primary)] uppercase border-l border-[var(--color-border)]">OUT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {#each level.testCases as tc, i}
                        <tr class={i % 2 === 0 ? 'bg-[rgba(30,41,59,0.3)]' : ''}>
                          {#each level.inputs as inp}
                            <td class="p-2 text-[var(--color-muted-foreground)] border-t border-[var(--color-border)]">{tc.inputValues[inp.id]}</td>
                          {/each}
                          <td class="p-2 border-l border-[var(--color-border)] border-t font-bold text-[var(--color-secondary)]">
                            {Object.values(tc.expectedOutputs)[0]}
                          </td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
          
          <CircuitOutline
            level={level}
            nodes={circuitStore.nodes}
            wires={circuitStore.wires}
            selectedWireId={circuitStore.selectedWireId}
            onNodeRemove={handleNodeRemove}
            onWireSelect={circuitStore.selectWire}
            onWireRemove={handleWireRemove}
          />

          <div class="cyber-panel p-4 relative">
            <div class="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[var(--color-muted-foreground)] to-transparent"></div>
            <h3 class="text-xs font-bold text-[var(--color-muted-foreground)] uppercase tracking-widest mb-3 font-heading pl-2">{t('ui.settings')}</h3>
            <div class="flex flex-wrap gap-2 pl-2">
              <button
                class="cyber-button-alt px-3 py-2 min-h-9 text-[10px] font-bold uppercase tracking-widest"
                aria-pressed={soundOn}
                onclick={() => (soundOn = !soundOn)}
              >{t('ui.sound')}</button>
              <button
                class="cyber-button-alt px-3 py-2 min-h-9 text-[10px] font-bold uppercase tracking-widest"
                aria-pressed={reduceMotion}
                onclick={() => (reduceMotion = !reduceMotion)}
              >{t('ui.reduce_motion')}</button>
            </div>
          </div>

          <ResultPanel 
            result={simulationResult} 
            level={level}
            onNext={proceed}
            practice={practiceMode}
          />
        </div>

        <!-- Grid Area -->
        <div class="{mobileTab === 'grid' ? 'flex' : 'hidden'} md:flex flex-1 flex-col p-2 md:p-8 relative bg-[var(--color-card)] shadow-[inset_0_0_50px_rgba(0,0,0,0.8)] z-0 order-1 md:order-2 min-h-0">
          <!-- Background scanline effect & Grid -->
          <div class="absolute inset-0 pointer-events-none opacity-[0.05] bg-[linear-gradient(var(--color-secondary)_1px,transparent_1px),linear-gradient(90deg,var(--color-secondary)_1px,transparent_1px)] bg-[size:30px_30px] z-0"></div>
          <div class="absolute inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.5)_50%),linear-gradient(90deg,rgba(236,72,153,0.03),rgba(0,255,0,0.01),rgba(139,92,246,0.03))] bg-[length:100%_4px,3px_100%] z-0"></div>
          
          {#if learningPack}
            <div class="cyber-panel p-4 mb-4 relative z-20 shrink-0 bg-[rgba(15,23,42,0.9)] backdrop-blur-md border-[var(--color-secondary)]">
              <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[var(--color-secondary)] to-transparent"></div>
              <h3 class="text-xs font-bold text-[var(--color-secondary)] uppercase tracking-widest mb-1 font-heading flex items-center gap-2">
                <span class="w-2 h-2 bg-[var(--color-secondary)] animate-pulse rounded-full shadow-[0_0_5px_var(--color-secondary)]"></span>
                {t('learn.objective')}
                <span class="ml-auto text-[9px] text-[var(--color-muted-foreground)] normal-case tracking-normal">{t(learningPack.nameKey as TranslationKey)}</span>
                {#if practiceMode}
                  <span class="text-[9px] border border-[var(--color-secondary)] text-[var(--color-secondary)] px-1.5 py-0.5">{t('learn.practice')}</span>
                {/if}
              </h3>
              <p class="text-sm text-[var(--color-foreground)] whitespace-pre-wrap leading-relaxed opacity-90 font-mono mt-2">{objectiveText(learningPack)}</p>
              {#if level.id.startsWith('t_')}
                <p class="text-xs text-[var(--color-muted-foreground)] whitespace-pre-wrap leading-relaxed mt-2 font-mono">{t(`desc.${level.id}` as TranslationKey)}</p>
              {/if}
            </div>
          {/if}
          
          <div class="flex-1 relative z-10 shadow-[0_0_50px_rgba(8,145,178,0.15)] rounded-lg overflow-auto flex items-center justify-center min-h-0">
            <Grid 
              level={level}
              nodes={circuitStore.nodes}
              wires={circuitStore.wires}
              selectedComponent={selectedComponent}
              selectedWireId={circuitStore.selectedWireId}
              disabled={false}
              highlight={signalHighlight}
              completed={simulationResult?.status === 'passed'}
              onNodeAdd={handleNodeAdd}
              onNodeRemove={handleNodeRemove}
              onWireAdd={handleWireAdd}
              onWireRemove={handleWireRemove}
              onWireSelect={circuitStore.selectWire}
            />
          </div>
        </div>
      </div>

      <!-- Mobile Bottom Nav -->
      <div class="md:hidden flex h-14 border-t-2 border-[var(--color-border)] bg-[var(--color-card)] shrink-0 relative z-20">
        <button 
          class="flex-1 flex items-center justify-center font-heading text-xs font-bold transition-all {mobileTab === 'grid' ? 'text-[var(--color-primary)] border-t-2 border-[var(--color-primary)] bg-[rgba(236,72,153,0.1)]' : 'text-[var(--color-muted-foreground)] border-t-2 border-transparent'}"
          onclick={() => mobileTab = 'grid'}
        >
          {t('ui.grid')}
        </button>
        <button 
          class="flex-1 flex items-center justify-center font-heading text-xs font-bold transition-all {mobileTab === 'panel' ? 'text-[var(--color-primary)] border-t-2 border-[var(--color-primary)] bg-[rgba(236,72,153,0.1)]' : 'text-[var(--color-muted-foreground)] border-t-2 border-transparent'}"
          onclick={() => mobileTab = 'panel'}
        >
          {t('ui.tools')}
        </button>
      </div>

    </div>
  {/if}
</main>
