export type SafetyLevel =
  | "Very Safe"
  | "Safe"
  | "Moderate"
  | "Caution"
  | "High Risk";

export type SafetyLevelDefinition = {
  level: SafetyLevel;
  color: string;
  minScore: number;
  maxScore: number;
};

export const safetyLevels: SafetyLevelDefinition[] = [
  {
    level: "Very Safe",
    color: "#166534",
    minScore: 80,
    maxScore: 100
  },
  {
    level: "Safe",
    color: "#7BC96F",
    minScore: 65,
    maxScore: 79
  },
  {
    level: "Moderate",
    color: "#F4D35E",
    minScore: 45,
    maxScore: 64
  },
  {
    level: "Caution",
    color: "#F28C8C",
    minScore: 25,
    maxScore: 44
  },
  {
    level: "High Risk",
    color: "#B91C1C",
    minScore: 0,
    maxScore: 24
  }
];

export function getSafetyLevel(score: number): SafetyLevelDefinition {
  const boundedScore = Math.max(0, Math.min(100, score));

  return (
    safetyLevels.find(
      (definition) =>
        boundedScore >= definition.minScore &&
        boundedScore <= definition.maxScore
    ) ?? safetyLevels[safetyLevels.length - 1]
  );
}
