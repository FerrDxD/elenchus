<script lang="ts">
  let { start, end, active = false, selected = false } = $props<{
    start: { x: number; y: number };
    end: { x: number; y: number };
    active?: boolean;
    selected?: boolean;
  }>();

  // Draw orthogonal paths if possible
  let d = $derived(`M ${start.x} ${start.y} L ${(start.x + end.x)/2} ${start.y} L ${(start.x + end.x)/2} ${end.y} L ${end.x} ${end.y}`);
</script>

<!-- Inactive base line. Selected wires are dashed as well as recoloured and
     widened, so selection never depends on colour alone. -->
<path
  {d}
  fill="none"
  stroke={selected ? 'var(--color-accent)' : 'var(--signal-off)'}
  stroke-width={selected ? 6 : 4}
  stroke-linejoin="round"
  stroke-dasharray={selected ? '12,5' : 'none'}
/>

<!-- Glow and active line -->
<path 
  {d}
  fill="none" 
  stroke={active ? "var(--signal-on)" : selected ? 'var(--color-accent)' : "var(--wire-idle)"} 
  stroke-width="2" 
  stroke-linejoin="round"
  class={active ? "glow-effect-strong" : ""}
/>
