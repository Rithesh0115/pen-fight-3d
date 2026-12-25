import { test, expect } from "vitest";
import { resolve } from "../../src/game/rules";
test("turn passes after miss", () =>
  expect(resolve([0, 0], 0, [false, false]).turn).toBe(1));
test("double exit draw", () =>
  expect(resolve([2, 1], 1, [true, true])).toEqual({
    score: [2, 1],
    result: "Draw",
    turn: 1,
  }));
test("self exit awards opponent", () =>
  expect(resolve([0, 0], 1, [false, true]).score).toEqual([1, 0]));
test("first to three", () =>
  expect(resolve([1, 2], 0, [true, false]).result).toBe("Red wins the match"));
