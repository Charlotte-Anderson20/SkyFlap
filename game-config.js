
export const GAME_CONFIG = {
  physics: {
    gravity: 1080,
    flapVelocity: -390,
    maxDeltaTime: 0.033,
    rotationDivisor: 560,
  },

  player: {
    radius: 13,
    startX: 0.29,
    startY: 0.47,
  },

  obstacles: {
    width: 66,
    baseGap: 166,
    minGap: 141,
    spacing: 245,
    baseSpeed: 190,
    maxSpeed: 255,
    minSpawnInterval: 1.18,
    baseSpawnInterval: 1.43,
    spawnIntervalReduction: 0.16,
    spawnMargin: 68,
    maxGapShift: 95,
  },

  difficulty: {
    maxScore: 32,
    maxGapReduction: 25,
    maxSpeedIncrease: 65,
  },

  particles: {
    gravity: 300,
    lifetime: 0.5,
  },

  storage: {
    bestScoreKey: "skyflap-best",
  },
};
