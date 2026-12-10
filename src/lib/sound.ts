/**
 * Tiny synthesized sound cues for board interactions (M4). No audio assets:
 * a short oscillator blip per event. Everything is guarded so a browser
 * without WebAudio (or one that refuses to start a context before a gesture)
 * simply stays silent.
 */

export type SoundCue = 'place' | 'connect' | 'remove' | 'pass' | 'fail';

let enabled = false;
let context: AudioContext | null = null;

export function setSoundEnabled(value: boolean): void {
  enabled = value;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

const FREQUENCIES: Record<SoundCue, number[]> = {
  place: [520],
  connect: [660, 880],
  remove: [300],
  pass: [523, 659, 784],
  fail: [220, 185],
};

export function playCue(cue: SoundCue): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    context ??= new Ctor();
    if (context.state === 'suspended') void context.resume();

    const notes = FREQUENCIES[cue];
    const step = 0.09;
    notes.forEach((frequency, index) => {
      const osc = context!.createOscillator();
      const gain = context!.createGain();
      const start = context!.currentTime + index * step;
      osc.type = cue === 'remove' || cue === 'fail' ? 'triangle' : 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + step);
      osc.connect(gain).connect(context!.destination);
      osc.start(start);
      osc.stop(start + step + 0.02);
    });
  } catch {
    // Audio is decoration; a failure here must never break gameplay.
  }
}
