
import { describe, it, expect } from "vitest";

import {
  getDifficulty,
  getGapSize,
  getGameSpeed,
  getSpawnInterval,
  getLevel,
  getLevelLabel,
  checkPipeCollision,
  checkBoundaryCollision,
  checkCollision,
  shouldPassPipe,
  getNextBestScore,
} from "../game-logic.js";

describe("Difficulty system", () => {
  it("starts at difficulty zero", () => {
    expect(getDifficulty(0)).toBe(0);
  });

  it("increases with score", () => {
    expect(getDifficulty(16)).toBe(0.5);
  });

  it("never exceeds maximum difficulty", () => {
    expect(getDifficulty(100)).toBe(1);
  });

  it("does not accept negative difficulty", () => {
    expect(getDifficulty(-10)).toBe(0);
  });
});

describe("Obstacle gap", () => {
  it("starts with the base gap", () => {
    expect(getGapSize(0)).toBe(166);
  });

  it("gets smaller as the score increases", () => {
    expect(getGapSize(32)).toBe(141);
  });

  it("never becomes smaller than the minimum gap", () => {
    expect(getGapSize(100)).toBe(141);
  });
});

describe("Game speed", () => {
  it("starts at the base speed", () => {
    expect(getGameSpeed(0)).toBe(190);
  });

  it("increases with difficulty", () => {
    expect(getGameSpeed(16)).toBe(222.5);
  });

  it("does not exceed maximum speed", () => {
    expect(getGameSpeed(100)).toBe(255);
  });
});

describe("Obstacle spawn interval", () => {
  it("starts at the base interval", () => {
    expect(getSpawnInterval(0)).toBeCloseTo(1.43);
  });

  it("decreases as difficulty increases", () => {
    expect(getSpawnInterval(32)).toBeCloseTo(1.27);
  });

  it("never goes below the minimum interval", () => {
    expect(getSpawnInterval(100)).toBeGreaterThanOrEqual(1.18);
  });
});

describe("Level progression", () => {
  it("starts at level one", () => {
    expect(getLevel(0)).toBe(1);
  });

  it("increases every eight points", () => {
    expect(getLevel(8)).toBe(2);
    expect(getLevel(16)).toBe(3);
    expect(getLevel(24)).toBe(4);
  });

  it("generates the correct level label", () => {
    expect(getLevelLabel(0)).toBe("LEVEL 01");
    expect(getLevelLabel(8)).toBe("LEVEL 02");
    expect(getLevelLabel(16)).toBe("LEVEL 03");
  });
});

describe("Pipe collision detection", () => {
  const pipe = {
    x: 200,
    gapY: 250,
    gap: 150,
  };

  it("detects collision with the upper pipe", () => {
    const bird = {
      x: 220,
      y: 100,
      r: 13,
    };

    expect(checkPipeCollision(bird, pipe)).toBe(true);
  });

  it("detects collision with the lower pipe", () => {
    const bird = {
      x: 220,
      y: 400,
      r: 13,
    };

    expect(checkPipeCollision(bird, pipe)).toBe(true);
  });

  it("allows the bird through the gap", () => {
    const bird = {
      x: 220,
      y: 250,
      r: 13,
    };

    expect(checkPipeCollision(bird, pipe)).toBe(false);
  });

  it("does not detect collision when horizontally separated", () => {
    const bird = {
      x: 100,
      y: 100,
      r: 13,
    };

    expect(checkPipeCollision(bird, pipe)).toBe(false);
  });
});

describe("Boundary collision", () => {
  it("detects collision with the top boundary", () => {
    const bird = {
      x: 100,
      y: 5,
      r: 13,
    };

    expect(checkBoundaryCollision(bird, 500)).toBe(true);
  });

  it("detects collision with the bottom boundary", () => {
    const bird = {
      x: 100,
      y: 495,
      r: 13,
    };

    expect(checkBoundaryCollision(bird, 500)).toBe(true);
  });

  it("allows the bird inside the game area", () => {
    const bird = {
      x: 100,
      y: 250,
      r: 13,
    };

    expect(checkBoundaryCollision(bird, 500)).toBe(false);
  });
});

describe("Combined collision detection", () => {
  const pipe = {
    x: 200,
    gapY: 250,
    gap: 150,
  };

  it("detects boundary collisions", () => {
    const bird = {
      x: 100,
      y: 5,
      r: 13,
    };

    expect(checkCollision(bird, pipe, 500)).toBe(true);
  });

  it("detects pipe collisions", () => {
    const bird = {
      x: 220,
      y: 100,
      r: 13,
    };

    expect(checkCollision(bird, pipe, 500)).toBe(true);
  });

  it("returns false when the bird is safe", () => {
    const bird = {
      x: 220,
      y: 250,
      r: 13,
    };

    expect(checkCollision(bird, pipe, 500)).toBe(false);
  });
});

describe("Scoring", () => {
  it("passes a pipe when it moves behind the bird", () => {
    const bird = { x: 300 };

    const pipe = {
      x: 220,
      passed: false,
    };

    expect(shouldPassPipe(bird, pipe)).toBe(true);
  });

  it("does not pass a pipe before reaching it", () => {
    const bird = { x: 300 };

    const pipe = {
      x: 250,
      passed: false,
    };

    expect(shouldPassPipe(bird, pipe)).toBe(false);
  });

  it("does not score the same pipe twice", () => {
    const bird = { x: 300 };

    const pipe = {
      x: 220,
      passed: true,
    };

    expect(shouldPassPipe(bird, pipe)).toBe(false);
  });

  it("keeps the existing best score when the new score is lower", () => {
    expect(getNextBestScore(10, 20)).toBe(20);
  });

  it("updates the best score when the new score is higher", () => {
    expect(getNextBestScore(30, 20)).toBe(30);
  });
});
