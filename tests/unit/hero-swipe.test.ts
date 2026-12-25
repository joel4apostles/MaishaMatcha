import { expect, it } from "vitest";
import { dragView, isFlick, settleView, stepView } from "@/lib/heroSwipe";

it("swipes left towards the film and right towards the salon, one view at a time", () => {
  expect(settleView(1, 1.1, -0.9)).toBe(2);
  expect(settleView(1, 0.9, 0.9)).toBe(0);
  expect(settleView(2, 2, -3)).toBe(2);
  expect(settleView(0, 0, 3)).toBe(0);
  expect(stepView(0, 1)).toBe(1);
});
it("follows the finger, then rests on the nearest view", () => {
  expect(dragView(1, -100, 200)).toBe(1.5);
  expect(dragView(1, 900, 200)).toBe(0);
  expect(settleView(1, 1.4, 0)).toBe(1);
  expect(settleView(1, 0.3, 0.1)).toBe(0);
});
it("on the cup, only a short quick movement is a swipe; the rest pours", () => {
  expect(isFlick(-120, 180)).toBe(true);
  expect(isFlick(200, 900)).toBe(false);
  expect(isFlick(20, 30)).toBe(false);
});
