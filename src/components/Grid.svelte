<script lang="ts">
  import type { Level, GridPosition, ComponentType, CircuitNode, CircuitWire } from '../engine/types';
  import { t, type TranslationKey } from '../lib/i18n';
  import { cellAtPoint, clampCursor, isFixedNode, moveCursor, nodeAt } from '../lib/board-cursor';
  import { previewWire } from '../lib/wire-preview';
  import { GATE_ARITY } from '../engine/graph';
  import Node from './Node.svelte';
  import Wire from './Wire.svelte';

  let { 
    level, 
    nodes, 
    wires, 
    onNodeAdd, 
    onNodeRemove, 
    onWireAdd,
    onWireRemove,
    onWireSelect,
    selectedComponent,
    selectedWireId,
    disabled = false,
    highlight = null,
    completed = false
  } = $props<{
    level: Level;
    nodes: CircuitNode[];
    wires: CircuitWire[];
    onNodeAdd: (type: ComponentType, pos: GridPosition) => void;
    onNodeRemove: (id: string) => void;
    onWireAdd: (from: string, to: string, path: GridPosition[]) => void;
    onWireRemove: (id: string) => void;
    onWireSelect: (id: string | null) => void;
    selectedComponent: ComponentType | null;
    selectedWireId: string | null;
    disabled?: boolean;
    /** Nodes/wires on the last run's signal path, or null before any run. */
    highlight?: { nodeIds: string[]; wireIds: string[] } | null;
    /** True after a passing run: plays the one-shot completion glow. */
    completed?: boolean;
  }>();

  const CELL_SIZE = 60;
  
  let gridWidth = $derived(level.gridSize.width * CELL_SIZE);
  let gridHeight = $derived(level.gridSize.height * CELL_SIZE);

  let drawingWireFrom = $state<string | null>(null);
  let mousePos = $state<{x: number, y: number} | null>(null);

  // Keyboard cursor (M5): the board is fully operable without a pointer.
  // Arrow keys move it, Enter/Space activate its cell, Delete removes there.
  // Starts at the origin; the effect below centres it for the first level.
  let cursor = $state<GridPosition>({ x: 0, y: 0 });
  let notice = $state<string | null>(null);
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;

  const cursorNode = $derived(nodeAt(nodes, cursor));
  const cursorText = $derived.by(() => {
    const cell = cursorNode
      ? isFixedNode(cursorNode)
        ? t('a11y.cursor_fixed', { name: nodeDisplayName(cursorNode) })
        : nodeDisplayName(cursorNode)
      : t('a11y.cursor_empty');
    return t('a11y.cursor', { col: cursor.x + 1, row: cursor.y + 1, cell });
  });

  let lastLevelId: string | null = null;
  $effect(() => {
    if (level.id !== lastLevelId) {
      lastLevelId = level.id;
      cursor = clampCursor(
        { x: Math.floor(level.gridSize.width / 2), y: Math.floor(level.gridSize.height / 2) },
        level.gridSize,
      );
      drawingWireFrom = null;
      notice = null;
    }
  });

  function showNotice(key: TranslationKey) {
    notice = t(key);
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => {
      notice = null;
      noticeTimer = null;
    }, 4000);
  }

  function ioLabel(node: CircuitNode): string | null {
    if (!node.ioId) return null;
    const entry = [...level.inputs, ...level.outputs].find((io) => io.id === node.ioId);
    return entry?.label ?? null;
  }

  function nodeDisplayName(node: CircuitNode | null | undefined): string {
    if (!node) return '';
    const label = ioLabel(node);
    return label ? `${node.type} ${label} (${node.ioId})` : node.type;
  }

  function nodeNameById(id: string): string {
    return nodeDisplayName(nodes.find((node: CircuitNode) => node.id === id)) || id;
  }

  const highlightNodeSet = $derived(new Set(highlight?.nodeIds ?? []));
  const highlightWireSet = $derived(new Set(highlight?.wireIds ?? []));

  // Live wire preview (M4): while a wire is being drawn, tell the player
  // immediately whether the hovered/cursor cell can accept it.
  const previewTarget = $derived.by(() => {
    if (!drawingWireFrom || !mousePos) return null;
    return nodeAt(nodes, {
      x: Math.floor(mousePos.x / CELL_SIZE),
      y: Math.floor(mousePos.y / CELL_SIZE),
    });
  });
  const preview = $derived(
    previewTarget && drawingWireFrom
      ? previewWire({ nodes, wires }, drawingWireFrom, previewTarget.id)
      : null,
  );
  const previewText = $derived.by(() => {
    if (!previewTarget || !preview || !drawingWireFrom) return null;
    switch (preview.reason) {
      case 'ok':
        return t('preview.ok', {
          from: nodeNameById(drawingWireFrom),
          to: nodeDisplayName(previewTarget),
        });
      case 'self':
        return t('preview.self');
      case 'duplicate':
        return t('preview.duplicate');
      case 'target-full':
        return t('preview.full', {
          name: nodeDisplayName(previewTarget),
          max: GATE_ARITY[previewTarget.type].max,
        });
      default:
        return null;
    }
  });

  function handleGridPointerDown(e: PointerEvent) {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return; // only left click

    // Clicking empty board space clears the wire selection.
    if (!selectedComponent) {
      onWireSelect(null);
      return;
    }

    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const { x, y } = cellAtPoint(e.clientX, e.clientY, rect.left, rect.top, CELL_SIZE);

    if (x >= 0 && x < level.gridSize.width && y >= 0 && y < level.gridSize.height) {
      cursor = { x, y };
      if (selectedComponent !== 'WIRE') {
        if (nodeAt(nodes, cursor)) {
          showNotice('a11y.cell_occupied');
          return;
        }
        onNodeAdd(selectedComponent, { x, y });
        notice = null;
      }
    }
  }

  function tryRemoveNode(node: CircuitNode) {
    if (isFixedNode(node)) {
      showNotice('a11y.fixed_node');
      return;
    }
    notice = null;
    onNodeRemove(node.id);
  }

  function activateAtCursor() {
    if (disabled) return;
    const node = cursorNode;
    if (selectedComponent && selectedComponent !== 'WIRE') {
      if (node) {
        showNotice('a11y.cell_occupied');
        return;
      }
      notice = null;
      onNodeAdd(selectedComponent, { ...cursor });
      return;
    }
    if (!node) return;
    // Keep the wire preview anchored to the cursor cell for keyboard wiring.
    mousePos = {
      x: cursor.x * CELL_SIZE + CELL_SIZE / 2,
      y: cursor.y * CELL_SIZE + CELL_SIZE / 2,
    };
    activateNode(node.id);
  }

  function handleBoardKeyDown(e: KeyboardEvent) {
    if (disabled) return;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const delta = deltas[e.key];
    if (delta) {
      e.preventDefault();
      cursor = moveCursor(cursor, delta[0], delta[1], level.gridSize);
      notice = null;
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activateAtCursor();
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && cursorNode) {
      e.preventDefault();
      e.stopPropagation();
      tryRemoveNode(cursorNode);
    }
  }

  function activateNode(id: string) {
    if (disabled) return;
    if (selectedComponent === 'WIRE') {
      if (!drawingWireFrom) {
        drawingWireFrom = id;
      } else {
        if (drawingWireFrom !== id) {
          // Dummy path for now, straight line logic can be refined
          onWireAdd(drawingWireFrom, id, []);
        }
        drawingWireFrom = null;
      }
    } else if (selectedComponent === null) {
      // Remove or interact (seeded INPUT/OUTPUT nodes refuse, with a notice)
      const node = nodes.find((entry: CircuitNode) => entry.id === id);
      if (node) tryRemoveNode(node);
    }
  }

  function handleNodePointerDown(id: string, e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const node = nodes.find((entry: CircuitNode) => entry.id === id);
    if (node) cursor = { ...node.position };
    activateNode(id);
    // Starting a wire: capture the pointer to the board so move/up keep
    // arriving even when the finger (implicit capture targets the node <g>)
    // or the mouse leaves the node — and so the browser cannot quietly
    // retarget the gesture to a scroll instead.
    if (drawingWireFrom === id) {
      try {
        (e.currentTarget as SVGGElement).ownerSVGElement?.setPointerCapture(e.pointerId);
      } catch {
        // Capture is a robustness aid, never a requirement.
      }
    }
  }

  function handleNodeKeyDown(id: string, e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    e.stopPropagation();
    const node = nodes.find((entry: CircuitNode) => entry.id === id);
    if (node) cursor = { ...node.position };
    activateNode(id);
  }

  function handlePointerMove(e: PointerEvent) {
    if (drawingWireFrom) {
      const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
      mousePos = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  }

  /**
   * Drag-release completion: lifting the finger/mouse over a target node
   * finishes the wire started by touch-drag or mouse-drag. Click-click is
   * unaffected — the second pointerdown completes and clears the pending
   * wire first, so this handler then sees nothing to do. Lifting over the
   * source node itself is ignored (that is just a tap, wire stays pending).
   */
  function handleGridPointerUp(e: PointerEvent) {
    if (disabled || !drawingWireFrom) return;
    const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const cell = cellAtPoint(e.clientX, e.clientY, rect.left, rect.top, CELL_SIZE);
    const target = nodeAt(nodes, cell);
    if (target && target.id !== drawingWireFrom) {
      const from = drawingWireFrom;
      drawingWireFrom = null;
      mousePos = null;
      onWireAdd(from, target.id, []);
    }
  }

  function handleGridPointerCancel() {
    // The browser took the gesture over (scroll/zoom): drop the pending
    // preview instead of leaving a wire frozen mid-air.
    drawingWireFrom = null;
    mousePos = null;
  }

  function getPortCoords(nodeId: string) {
    const node = nodes.find((n: CircuitNode) => n.id === nodeId);
    if (!node) return { x: 0, y: 0 };
    return {
      x: node.position.x * CELL_SIZE + CELL_SIZE / 2,
      y: node.position.y * CELL_SIZE + CELL_SIZE / 2
    };
  }

  function wirePath(wire: CircuitWire): string {
    const start = getPortCoords(wire.fromNodeId);
    const end = getPortCoords(wire.toNodeId);
    return `M ${start.x} ${start.y} L ${(start.x + end.x)/2} ${start.y} L ${(start.x + end.x)/2} ${end.y} L ${end.x} ${end.y}`;
  }

  function handleWirePointerDown(id: string, e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    onWireSelect(id);
  }

  /**
   * Bounding box for a wire's hit target. A zero-height/width box makes the
   * wire impossible to focus-ring or to target in the browser, so straight
   * wires get a rect clamped to the 24px tap band.
   */
  function wireHitBox(wire: CircuitWire): { x: number; y: number; width: number; height: number } | null {
    const start = getPortCoords(wire.fromNodeId);
    const end = getPortCoords(wire.toNodeId);
    if (start.y === end.y) {
      return {
        x: Math.min(start.x, end.x),
        y: start.y - 12,
        width: Math.abs(end.x - start.x),
        height: 24,
      };
    }
    if (start.x === end.x) {
      return {
        x: start.x - 12,
        y: Math.min(start.y, end.y),
        width: 24,
        height: Math.abs(end.y - start.y),
      };
    }
    return null;
  }

  function handleWireKeyDown(id: string, e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      onWireSelect(id);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      onWireRemove(id);
    }
  }
</script>

<!-- The board container is a roving-cursor entry point: tabindex + arrow-key
     handling are the widget pattern here because the canvas has no native
     interactive element per cell. Every cell operation is also reachable via
     the per-node buttons and the CircuitOutline list, so this suppression
     has equivalents on both paths. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="board overflow-auto border-2 border-[var(--color-primary)] bg-[var(--board-surface)] shadow-[0_0_30px_rgba(236,72,153,0.15)] rounded-lg relative backdrop-blur-sm"
  role="group"
  tabindex="0"
  aria-label={`${t('ui.board_label')}. ${t('a11y.board_hint')}`}
  onkeydown={handleBoardKeyDown}
>
  <p class="sr-only" role="status" aria-live="polite">{cursorText}</p>
  {#if notice}
    <div
      class="absolute top-2 left-1/2 -translate-x-1/2 z-30 cyber-panel px-3 py-2 text-xs font-mono text-[var(--color-destructive)] border-[var(--color-destructive)] bg-[rgba(15,23,42,0.95)]"
      role="status"
    >
      {notice}
    </div>
  {/if}
  <!-- The board is a composite canvas: pointer events only translate
       coordinates into a grid cell for placement. Every interactive child
       (node, wire) is its own focusable `role="button"` with keyboard
       handlers, so this container does not need to pretend to be a widget. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <svg
    width={gridWidth}
    height={gridHeight}
    class="block touch-none {completed ? 'board-complete' : ''}"
    onpointerdown={handleGridPointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handleGridPointerUp}
    onpointercancel={handleGridPointerCancel}
  >
    <defs>
      <pattern id="gridPattern" width={CELL_SIZE} height={CELL_SIZE} patternUnits="userSpaceOnUse">
        <rect width={CELL_SIZE} height={CELL_SIZE} fill="none" stroke="var(--grid-color)" stroke-width="1" />
        <circle cx={CELL_SIZE/2} cy={CELL_SIZE/2} r="1" fill="var(--grid-color)" />
      </pattern>
    </defs>
    
    <rect width="100%" height="100%" fill="url(#gridPattern)" />

    <!-- Keyboard cursor: dashed so it is not colour-only. It strengthens
         while the board container itself has focus. -->
    <rect
      class="board-cursor"
      x={cursor.x * CELL_SIZE + 3}
      y={cursor.y * CELL_SIZE + 3}
      width={CELL_SIZE - 6}
      height={CELL_SIZE - 6}
      rx="6"
      fill="none"
      stroke="var(--color-secondary)"
      stroke-width="2"
      stroke-dasharray="6,4"
      pointer-events="none"
      aria-hidden="true"
    />

    <!-- Wires -->
    {#each wires as wire (wire.id)}
      <g
        role="button"
        tabindex="0"
        aria-label={`${t('ui.wire')} ${nodeNameById(wire.fromNodeId)} → ${nodeNameById(wire.toNodeId)}`}
        aria-pressed={selectedWireId === wire.id}
        class="wire-group cursor-pointer outline-none"
        onpointerdown={(e) => handleWirePointerDown(wire.id, e)}
        onkeydown={(e) => handleWireKeyDown(wire.id, e)}
      >
        <!-- Generous invisible hit band: a 1px line is impossible to tap and
             has no bounding box for focus, so the focus ring is drawn here. -->
        <path
          class="wire-hit"
          d={wirePath(wire)}
          fill="none"
          stroke="transparent"
          stroke-width="24"
          stroke-linecap="round"
        />
        {#if wireHitBox(wire)}
          {@const box = wireHitBox(wire)!}
          <rect
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            fill="transparent"
            pointer-events="none"
            aria-hidden="true"
          />
        {/if}
        <Wire 
          start={getPortCoords(wire.fromNodeId)} 
          end={getPortCoords(wire.toNodeId)} 
          active={highlightWireSet.has(wire.id)}
          selected={selectedWireId === wire.id}
        />
      </g>
    {/each}

    <!-- Drawing wire feedback: colour follows the preview verdict -->
    {#if drawingWireFrom && mousePos}
      <line
        x1={getPortCoords(drawingWireFrom).x}
        y1={getPortCoords(drawingWireFrom).y}
        x2={mousePos.x}
        y2={mousePos.y}
        stroke={preview && !preview.ok ? 'var(--color-destructive)' : 'var(--signal-on)'}
        stroke-width="2"
        stroke-dasharray="6,4"
        class={preview?.ok ? 'glow-effect-strong' : ''}
      />
    {/if}

    <!-- Nodes -->
    {#each nodes as node (node.id)}
      <g 
        role="button"
        tabindex="0"
        aria-label={`${nodeDisplayName(node)}${isFixedNode(node) ? `, ${t('a11y.fixed_suffix')}` : ''}`}
        data-node-id={node.id}
        transform="translate({node.position.x * CELL_SIZE}, {node.position.y * CELL_SIZE})"
        onpointerdown={(e) => handleNodePointerDown(node.id, e)}
        onkeydown={(e) => handleNodeKeyDown(node.id, e)}
        class="node-group cursor-pointer outline-none"
      >
        <!-- Focus ring: keyboard users need to see which node is active before
             pressing Enter/Delete. -->
        <rect
          class="node-focus"
          x="1"
          y="1"
          width={CELL_SIZE - 2}
          height={CELL_SIZE - 2}
          rx="6"
          fill="none"
          stroke="var(--color-accent)"
          stroke-width="2"
          stroke-dasharray="4,3"
          opacity="0"
        />
        {#if previewTarget?.id === node.id && preview}
          <rect
            x="3"
            y="3"
            width={CELL_SIZE - 6}
            height={CELL_SIZE - 6}
            rx="6"
            fill="none"
            stroke={preview.ok ? 'var(--signal-on)' : 'var(--color-destructive)'}
            stroke-width="2"
            stroke-dasharray="6,4"
            pointer-events="none"
            aria-hidden="true"
          />
        {/if}
        {#if highlightNodeSet.has(node.id)}
          <rect
            x="5"
            y="5"
            width={CELL_SIZE - 10}
            height={CELL_SIZE - 10}
            rx="8"
            fill="none"
            stroke="var(--color-accent)"
            stroke-width="2"
            pointer-events="none"
            aria-hidden="true"
          />
        {/if}
        <Node type={node.type} size={CELL_SIZE} label={node.ioId || ''} />
      </g>
    {/each}
  </svg>
  {#if previewText}
    <div
      class="absolute bottom-2 left-2 z-30 cyber-panel px-3 py-1.5 text-xs font-mono bg-[rgba(15,23,42,0.95)] {preview?.ok ? 'text-[var(--color-accent)] border-[var(--color-accent)]' : 'text-[var(--color-destructive)] border-[var(--color-destructive)]'}"
      role="status"
    >
      {previewText}
    </div>
  {/if}
</div>

<style>
  /* touch-action must be on the hit elements themselves, not only the svg:
     the gesture starts on a node/wire <g>, and engines that only honour the
     touched element's value would hand the drag to scrolling (which shows
     up as a frozen wire preview on touch devices). */
  .node-group,
  .wire-group {
    touch-action: none;
  }

  .wire-group:focus-visible .wire-hit {
    stroke: var(--color-accent);
    stroke-opacity: 0.45;
  }

  .node-group:focus-visible .node-focus {
    opacity: 1;
  }

  .board:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .board-cursor {
    stroke-opacity: 0.45;
  }

  .board:focus-visible .board-cursor {
    stroke-opacity: 1;
    stroke-width: 3;
  }

  /* One-shot completion glow (M4). The reduced-motion blocks collapse this
     to a near-instant state change, per WCAG Animation from Interactions. */
  .board-complete {
    animation: board-complete 0.7s ease-out 1;
  }

  @keyframes board-complete {
    0% {
      filter: drop-shadow(0 0 0 rgba(245, 158, 11, 0));
    }
    40% {
      filter: drop-shadow(0 0 18px rgba(245, 158, 11, 0.55));
    }
    100% {
      filter: drop-shadow(0 0 0 rgba(245, 158, 11, 0));
    }
  }
</style>
