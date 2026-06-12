export interface ScoringEngineInput {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
}

export interface ScoringEngineOutput {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
  finalScore: number;
}

/**
 * Tool 5: Scoring Engine
 * Receives feature scores and calculates the final weighted score:
 * FinalScore = (0.5 * SkillMatch) + (0.3 * ExperienceMatch) + (0.2 * LocationMatch)
 */
export function calculateFinalScore(input: ScoringEngineInput): ScoringEngineOutput {
  const { skillMatchScore, experienceMatchScore, locationMatchScore } = input;
  console.log("[ScoringEngine] Calculating score for input:", JSON.stringify(input));

  const finalScore =
    0.5 * skillMatchScore +
    0.3 * experienceMatchScore +
    0.2 * locationMatchScore;

  const result = {
    skillMatchScore,
    experienceMatchScore,
    locationMatchScore,
    finalScore: Math.round(finalScore * 100) / 100, // Round to 2 decimal places
  };

  console.log("[ScoringEngine] Final score:", result.finalScore);
  return result;
}
