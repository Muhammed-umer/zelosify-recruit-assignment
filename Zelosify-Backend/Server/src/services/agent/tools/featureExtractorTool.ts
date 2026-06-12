import { calculateMatchScores } from "./matchingEngineTool.js";

export interface FeatureExtractorInput {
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

export interface FeatureVector {
  experienceYears: number;
  skills: string[];
  location: string;
  skillMatchScore: number;
  experienceMatchScore: number;
  locationMatchScore: number;
}

/**
 * Tool 3: Feature Extraction Tool
 * Converts parsed resume and opening requirements into a structured feature vector.
 */
export function extractFeatures(input: FeatureExtractorInput): FeatureVector {
  console.log("[FeatureExtractor] Starting feature extraction...");
  
  const matchResult = calculateMatchScores(input);

  const featureVector: FeatureVector = {
    experienceYears: input.candidate.experienceYears,
    skills: input.candidate.skills,
    location: input.candidate.location,
    skillMatchScore: matchResult.skillMatchScore,
    experienceMatchScore: matchResult.experienceMatchScore,
    locationMatchScore: matchResult.locationMatchScore,
  };

  console.log("[FeatureExtractor] Created feature vector:", JSON.stringify(featureVector));
  return featureVector;
}
