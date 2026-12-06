import { describe, expect, it } from "vitest";
import { reelFrame, typedQuestion } from "@/lib/reel-timeline";

describe("homepage reel timeline", () => {
  it("finishes the question before the documentation transition", () => {
    expect(typedQuestion("how do I rename my room?", 2600)).toBe("how do I rename my room?");
    expect(typedQuestion("how do I rename my room?", 350)).toBe("");
  });
  it("starts each loop at the first scene without skipping a step", () => {
    const steps = [{ ms: 1000, cursor: [0, 0] as [number, number] }, { ms: 3000, cursor: [1, 1] as [number, number] }];
    expect(reelFrame(steps, 1000)).toEqual({ index: 1, elapsed: 0 });
    expect(reelFrame(steps, 4000)).toEqual({ index: 0, elapsed: 0 });
  });
});