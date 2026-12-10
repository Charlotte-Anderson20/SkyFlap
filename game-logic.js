
import { GAME_CONFIG } from "./game-config.js";

export function getDifficulty(score) {
  return Math.min(
    1,
    Math.max(0, score) / GAME_CONFIG.difficulty.maxScore
  );
}

export function getGapSize(score) {
  const difficulty = getDifficulty(score);

  return Math.max(
    GAME_CONFIG.obstacles.minGap,
    GAME_CONFIG.obstacles.baseGap -
      difficulty * GAME_CONFIG.difficulty.maxGapReduction
  );
}

export function getGameSpeed(score) {
  const difficulty = getDifficulty(score);

  return (
    GAME_CONFIG.obstacles.baseSpeed +
    difficulty * GAME_CONFIG.difficulty.maxSpeedIncrease
  );
}

export function getSpawnInterval(score) {
  const difficulty = getDifficulty(score);

  return Math.max(
    GAME_CONFIG.obstacles.minSpawnInterval,
    GAME_CONFIG.obstacles.baseSpawnInterval -
      difficulty * GAME_CONFIG.obstacles.spawnIntervalReduction
  );
}

export function getLevel(score) {
  return 1 + Math.floor(Math.max(0, score) / 8);
}

export function getLevelLabel(score) {
  return `LEVEL ${String(getLevel(score)).padStart(2, "0")}`;
}

export function checkPipeCollision(bird, pipe) {
  const pipeWidth = GAME_CONFIG.obstacles.width;

  const horizontalCollision =
    bird.x + bird.r > pipe.x &&
    bird.x - bird.r < pipe.x + pipeWidth;

  const verticalCollision =
    bird.y - bird.r < pipe.gapY - pipe.gap / 2 ||
    bird.y + bird.r > pipe.gapY + pipe.gap / 2;

  return horizontalCollision && verticalCollision;
}

export function checkBoundaryCollision(bird, height) {
  return (
    bird.y - bird.r < 0 ||
    bird.y + bird.r > height
  );
}

export function checkCollision(bird, pipe, height) {
  return (
    checkBoundaryCollision(bird, height) ||
    checkPipeCollision(bird, pipe)
  );
}

export function shouldPassPipe(bird, pipe) {
  return !pipe.passed &&
    pipe.x + GAME_CONFIG.obstacles.width < bird.x;
}

export function getNextBestScore(score, best) {
  return Math.max(score, best);
}
