export type ReelStep = { ms: number; cursor: [number, number]; click?: boolean };

export function reelFrame(steps: ReelStep[], elapsed: number) {
  const duration = steps.reduce((total, step) => total + step.ms, 0);
  let remaining = duration > 0 ? elapsed % duration : 0;
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    if (!step) continue;
    if (remaining < step.ms) return { index, elapsed: remaining };
    remaining -= step.ms;
  }
  return { index: 0, elapsed: 0 };
}

export function typedQuestion(text: string, elapsed: number) {
  return text.slice(0, Math.max(0, Math.floor((elapsed - 350) / 55)));
}