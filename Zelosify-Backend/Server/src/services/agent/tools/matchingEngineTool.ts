export interface MatchingEngineInput {
  candidate: {
    experienceYears: number;
    skills: string[];
    location: string;
  };
  opening: {
    experienceMin: number;
    experienceMax?: number | null;
    location: string;
    requiredSkills: string[];
  };
}

export interface MatchingEngineOutput {
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
}

/**
 * Tool 4: Deterministic Matching Engine
 * Computes match scores for skills, experience, and location based on strict formulas.
 */
export function calculateMatchScores(input: MatchingEngineInput): MatchingEngineOutput {
  const { candidate, opening } = input;
  console.log("[MatchingEngine] Running matching calculation for input:", JSON.stringify(input));

  // 1. Experience Match
  // if candidateExp < min -> 0
  // if within range -> 1
  // if above max -> 0.8
  let experienceMatchScore = 0;
  const exp = candidate.experienceYears;
  const min = opening.experienceMin;
  const max = opening.experienceMax;

  if (exp < min) {
    experienceMatchScore = 0;
  } else if (max === undefined || max === null || (exp >= min && exp <= max)) {
    experienceMatchScore = 1;
  } else if (exp > max) {
    experienceMatchScore = 0.8;
  }

  // 2. Skill Match
  // overlap / requiredSkills
  let skillMatchScore = 0;
  const required = opening.requiredSkills || [];
  if (required.length === 0) {
    skillMatchScore = 1.0;
  } else {
    // Normalize lists for comparison: lowercase and trim
    const candidateSkillsNorm = new Set(
      candidate.skills.map((s) => s.toLowerCase().trim())
    );
    const requiredSkillsNorm = required.map((s) => s.toLowerCase().trim());

    let overlapCount = 0;
    for (const reqSkill of requiredSkillsNorm) {
      if (candidateSkillsNorm.has(reqSkill)) {
        overlapCount++;
      }
    }

    skillMatchScore = overlapCount / required.length;
  }

  // 3. Location Match
  // Remote -> 1
  // Onsite mismatch -> 0.5
  // Exact match -> 1
  let locationMatchScore = 0.5;
  const jobLoc = (opening.location || "").toLowerCase().trim();
  const candLoc = (candidate.location || "").toLowerCase().trim();

  if (jobLoc === "remote" || candLoc === "remote") {
    locationMatchScore = 1;
  } else if (jobLoc === candLoc && jobLoc !== "") {
    locationMatchScore = 1;
  } else {
    locationMatchScore = 0.5; // Mismatch
  }

  const result = {
    skillMatchScore: Math.round(skillMatchScore * 100) / 100,
    experienceMatchScore: Math.round(experienceMatchScore * 100) / 100,
    locationMatchScore: Math.round(locationMatchScore * 100) / 100,
  };

  console.log("[MatchingEngine] Result:", JSON.stringify(result));
  return result;
}
