/**
 * Tool 2: Skill Normalization Tool
 * Standardizes technical skill names (e.g., JS -> JavaScript, ReactJS -> React, Node -> Node.js)
 */
const SKILL_MAP: { [key: string]: string } = {
  "js": "JavaScript",
  "javascript": "JavaScript",
  "reactjs": "React",
  "react.js": "React",
  "react": "React",
  "node": "Node.js",
  "nodejs": "Node.js",
  "node.js": "Node.js",
  "springboot": "Spring Boot",
  "spring boot": "Spring Boot",
  "py": "Python",
  "python": "Python",
  "postgres": "PostgreSQL",
  "postgresql": "PostgreSQL",
  "aws cloud": "AWS",
  "aws": "AWS",
  "html5": "HTML",
  "html": "HTML",
  "css3": "CSS",
  "css": "CSS",
  "docker.io": "Docker",
  "docker": "Docker",
  "k8s": "Kubernetes",
  "kubernetes": "Kubernetes",
  "ci-cd": "CI/CD",
  "ci/cd": "CI/CD",
  "terraform": "Terraform",
  "typescript": "TypeScript",
  "ts": "TypeScript",
  "express": "Express",
  "prisma": "Prisma",
  "sql": "SQL",
  "microservices": "Microservices",
  "microservice": "Microservices",
  "playwright": "Playwright",
  "cypress": "Cypress",
  "qa automation": "QA Automation",
  "qa": "QA Automation",
  "testing": "QA Automation",
  "flutter": "Flutter",
  "dart": "Dart",
  "firebase": "Firebase",
  "mobile development": "Mobile Development",
  "mobile dev": "Mobile Development",
  "cloud security": "Cloud Security",
  "iam": "IAM",
  "network security": "Network Security",
  "django": "Django",
  "fastapi": "FastAPI",
  "figma": "Figma",
  "ui design": "UI Design",
  "ux research": "UX Research",
  "ui/ux": "UI/UX",
  "ui-ux": "UI/UX",
  "wireframing": "Wireframing",
  "linux": "Linux",
  "networking": "Networking",
  "bash": "Bash",
  "system administration": "System Administration",
  "sysadmin": "System Administration",
  "llm": "LLM",
  "prompt engineering": "Prompt Engineering",
  "pytorch": "PyTorch",
  "git": "Git",
  "github": "GitHub",
  "gitlab": "GitLab",
};

export async function normalizeSkills(skills: string[]): Promise<string[]> {
  if (!skills || skills.length === 0) {
    return [];
  }

  const result = new Set<string>();
  for (const skill of skills) {
    const cleanSkill = skill.trim().toLowerCase();
    if (SKILL_MAP[cleanSkill]) {
      result.add(SKILL_MAP[cleanSkill]);
    } else if (cleanSkill) {
      // Fallback: title case the skill nicely
      const titleCased = skill
        .trim()
        .split(/\s+/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      result.add(titleCased);
    }
  }

  return Array.from(result);
}
