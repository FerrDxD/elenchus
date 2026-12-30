// Local-only Real User Monitoring (docs/PERFORMANCE.md points 33–34).
// Measures LCP / CLS / INP with PerformanceObserver and keeps the summary
// in memory (exposed as window.__elenchusPerf for manual inspection).
// Nothing is sent over the network: the app promises "tanpa pelacakan"
// in its privacy notice, so RUM stays on-device unless self-hosted
// analytics is added later behind consent.
export interface PerfSummary {
  lcpMs: number | null;
  cls: number | null;
  inpMs: number | null;
}

const summary: PerfSummary = { lcpMs: null, cls: 0, inpMs: null };
let clsValue = 0;

// Not in TS DOM lib yet (layout-shift / event-timing entries).
interface LayoutShiftEntryLike extends PerformanceEntry { value: number; hadRecentInput: boolean }
interface EventTimingEntryLike extends PerformanceEntry { duration: number }

declare global {
  interface Window {
    __elenchusPerf?: PerfSummary;
  }
}

export function getPerfSummary(): PerfSummary {
  return { ...summary, cls: clsValue };
}

export function initPerfMonitoring(): void {
  if (typeof window === 'undefined' || !('PerformanceObserver' in window)) return;
  window.__elenchusPerf = summary;

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        summary.lcpMs = Math.round(entry.startTime);
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch { /* older engines: LCP unavailable, rest still works */ }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as LayoutShiftEntryLike;
        if (!e.hadRecentInput) clsValue += e.value;
      }
      summary.cls = Math.round(clsValue * 1000) / 1000;
    }).observe({ type: 'layout-shift', buffered: true });
  } catch { /* CLS unavailable */ }

  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as EventTimingEntryLike;
        const dur = e.duration ?? 0;
        if (summary.inpMs === null || dur > summary.inpMs) summary.inpMs = Math.round(dur);
      }
    }).observe({ type: 'event', buffered: true } as PerformanceObserverInit);
  } catch { /* INP unavailable before interaction anyway */ }

  if (import.meta.env.DEV) {
    window.addEventListener('load', () => {
      setTimeout(() => console.debug('[perf]', getPerfSummary()), 1000);
    });
  }
}
