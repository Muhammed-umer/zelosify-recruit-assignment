import { describe, it, expect } from "vitest";
import { calculateMatchScores } from "../../src/services/agent/tools/matchingEngineTool.js";
import { calculateFinalScore } from "../../src/services/agent/tools/scoringEngineTool.js";

describe("Deterministic Matching Engine Tests", () => {
  it("Experience Logic: candidateExp < min -> 0", () => {
    const result = calculateMatchScores({
      candidate: { experienceYears: 2, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, experienceMax: 5, location: "Chennai", requiredSkills: [] }
    });
    expect(result.experienceMatchScore).toBe(0);
  });

  it("Experience Logic: within range -> 1", () => {
    const result = calculateMatchScores({
      candidate: { experienceYears: 4, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, experienceMax: 5, location: "Chennai", requiredSkills: [] }
    });
    expect(result.experienceMatchScore).toBe(1);
  });

  it("Experience Logic: above max -> 0.8", () => {
    const result = calculateMatchScores({
      candidate: { experienceYears: 6, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, experienceMax: 5, location: "Chennai", requiredSkills: [] }
    });
    expect(result.experienceMatchScore).toBe(0.8);
  });

  it("Skill Match: overlap / requiredSkills accuracy", () => {
    const result = calculateMatchScores({
      candidate: { experienceYears: 4, skills: ["Java", "Spring Boot", "React"], location: "Chennai" },
      opening: { experienceMin: 3, experienceMax: 5, location: "Chennai", requiredSkills: ["Java", "Spring Boot", "SQL", "Docker"] }
    });
    expect(result.skillMatchScore).toBe(0.5); // 2 of 4 matches
  });

  it("Location Match: Remote -> 1, Onsite mismatch -> 0.5, Exact match -> 1", () => {
    // Remote job
    const res1 = calculateMatchScores({
      candidate: { experienceYears: 4, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, location: "Remote", requiredSkills: [] }
    });
    expect(res1.locationMatchScore).toBe(1);

    // Exact match
    const res2 = calculateMatchScores({
      candidate: { experienceYears: 4, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, location: "Chennai", requiredSkills: [] }
    });
    expect(res2.locationMatchScore).toBe(1);

    // Mismatch
    const res3 = calculateMatchScores({
      candidate: { experienceYears: 4, skills: [], location: "Chennai" },
      opening: { experienceMin: 3, location: "Bengaluru", requiredSkills: [] }
    });
    expect(res3.locationMatchScore).toBe(0.5);
  });
});

describe("Deterministic Scoring Engine Tests", () => {
  it("Score Formula Correctness: 0.5 * SkillMatch + 0.3 * ExperienceMatch + 0.2 * LocationMatch", () => {
    const result = calculateFinalScore({
      skillMatchScore: 0.8,
      experienceMatchScore: 1.0,
      locationMatchScore: 1.0
    });
    expect(result.finalScore).toBe(0.9); // 0.5*0.8 + 0.3*1.0 + 0.2*1.0 = 0.4 + 0.3 + 0.2 = 0.9
  });
});
