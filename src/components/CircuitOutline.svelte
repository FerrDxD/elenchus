<script lang="ts">
  import type { CircuitNode, CircuitWire, Level } from '../engine/types';
  import { isFixedNode } from '../lib/board-cursor';
  import { t } from '../lib/i18n';

  let { level, nodes, wires, selectedWireId, onNodeRemove, onWireSelect, onWireRemove } = $props<{
    level: Level;
    nodes: CircuitNode[];
    wires: CircuitWire[];
    selectedWireId: string | null;
    onNodeRemove: (id: string) => void;
    onWireSelect: (id: string | null) => void;
    onWireRemove: (id: string) => void;
  }>();

  // The outline is the board as a navigable text structure (M5): every node
  // and wire is a list entry with buttons, so selection, deletion and the
  // circuit's shape are all available without tracing the SVG canvas.
  function nodeName(node: CircuitNode | undefined): string {
    if (!node) return '?';
    const io = [...level.inputs, ...level.outputs].find((entry) => entry.id === node.ioId);
    return io ? `${node.type} ${io.label} (${io.id})` : node.type;
  }

  function nodeById(id: string): CircuitNode | undefined {
    return nodes.find((node: CircuitNode) => node.id === id);
  }

  function positionText(node: CircuitNode): string {
    return t('a11y.position', { col: node.position.x + 1, row: node.position.y + 1 });
  }
</script>

<section class="cyber-panel p-4 relative" aria-labelledby="circuit-outline-title">
  <div class="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-[var(--color-primary)] to-transparent"></div>
  <h3 id="circuit-outline-title" class="text-xs font-bold text-[var(--color-primary)] uppercase tracking-widest mb-3 font-heading pl-2">
    {t('a11y.outline')}
  </h3>

  <h4 class="text-[10px] font-bold text-[var(--color-muted-foreground)] uppercase tracking-widest pl-2 mb-1">
    {t('a11y.nodes')}
  </h4>
  <ul class="space-y-1 pl-2 mb-4">
    {#each nodes as node (node.id)}
      {@const name = nodeName(node)}
      {@const fixed = isFixedNode(node)}
      <li class="flex items-center gap-2 text-xs bg-[var(--color-background)] border border-[var(--color-border)] px-2 py-1.5">
        <span class="font-mono text-[var(--color-foreground)]">{name}</span>
        <span class="text-[var(--color-muted-foreground)] font-mono text-[10px]">{positionText(node)}</span>
        {#if fixed}
          <span class="ml-auto text-[9px] uppercase tracking-widest text-[var(--color-muted-foreground)] border border-[var(--color-border)] px-1 py-0.5">
            {t('a11y.fixed_suffix')}
          </span>
        {:else}
          <button
            class="ml-auto cyber-button-alt px-2 py-0.5 min-h-9 min-w-9 text-[10px]"
            aria-label={t('a11y.remove_node', { name })}
            onclick={() => onNodeRemove(node.id)}
          >
            ✕
          </button>
        {/if}
      </li>
    {/each}
  </ul>

  <h4 class="text-[10px] font-bold text-[var(--color-muted-foreground)] uppercase tracking-widest pl-2 mb-1">
    {t('a11y.wires')}
  </h4>
  {#if wires.length === 0}
    <p class="text-xs text-[var(--color-muted-foreground)] font-mono pl-2">{t('a11y.no_wires')}</p>
  {:else}
    <ul class="space-y-1 pl-2">
      {#each wires as wire (wire.id)}
        {@const from = nodeName(nodeById(wire.fromNodeId))}
        {@const to = nodeName(nodeById(wire.toNodeId))}
        {@const selected = selectedWireId === wire.id}
        <li class="flex items-center gap-2 text-xs border px-2 py-1.5 {selected ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] border-[var(--color-accent)]' : 'bg-[var(--color-background)] border-[var(--color-border)]'}">
          <button
            class="flex-1 text-left font-mono"
            aria-pressed={selected}
            aria-label={`${t('ui.wire')} ${from} → ${to}`}
            onclick={() => onWireSelect(selected ? null : wire.id)}
          >
            {from} → {to}
          </button>
          <button
            class="cyber-button-alt px-2 py-0.5 min-h-9 min-w-9 text-[10px] {selected ? 'border-[var(--color-on-accent)] text-[var(--color-on-accent)]' : ''}"
            aria-label={`${t('ui.delete_wire')}: ${from} → ${to}`}
            onclick={() => onWireRemove(wire.id)}
          >
            ✕
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>
