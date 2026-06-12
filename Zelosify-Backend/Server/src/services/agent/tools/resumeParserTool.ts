import { createStorageService } from "../../storage/storageFactory.js";
import { Readable } from "stream";
// @ts-ignore
import pdf from "pdf-extraction";
import AdmZip from "adm-zip";
import { PromptInjectionDefense } from "../promptInjectionDefense.js";

// Helper to convert readable stream to Buffer
async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: any[] = [];
  return new Promise((resolve, reject) => {
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("error", (err) => reject(err));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

// Helper to parse PPTX files by extracting text from slide XMLs
function extractTextFromPptx(buffer: Buffer): string {
  try {
    const zip = new AdmZip(buffer);
    const zipEntries = zip.getEntries();
    let text = "";

    // Sort entries to read slide1.xml, slide2.xml... in order
    const slideEntries = zipEntries
      .filter((entry) => entry.entryName.match(/^ppt\/slides\/slide\d+\.xml$/))
      .sort((a, b) => a.entryName.localeCompare(b.entryName));

    for (const entry of slideEntries) {
      const xmlContent = entry.getData().toString("utf8");
      // Find all text inside <a:t>...</a:t>
      const matches = xmlContent.matchAll(/<a:t>(.*?)<\/a:t>/g);
      for (const match of matches) {
        text += match[1] + " ";
      }
    }
    return text.trim();
  } catch (error) {
    console.error("[ResumeParserTool] Error extracting text from PPTX:", error);
    throw new Error("Failed to parse PPTX file");
  }
}

export interface ParsedResume {
  experienceYears: number;
  skills: string[];
  location: string;
  education: string[];
  keywords: string[];
  downloadTimeMs?: number;
}

const SKILL_RULES = [
  { pattern: /\bjava\b/i, name: "Java" },
  { pattern: /\bspring\s*boot\b/i, name: "Spring Boot" },
  { pattern: /\bsql\b|\bmysql\b|\bsqlite\b/i, name: "SQL" },
  { pattern: /\bmicroservices\b|\bmicroservice\b/i, name: "Microservices" },
  { pattern: /\breact(?:\.js)?\b/i, name: "React" },
  { pattern: /\bjavascript\b|\bjs\b/i, name: "JavaScript" },
  { pattern: /\bnext(?:\.js)?\b/i, name: "Next.js" },
  { pattern: /\btailwind(?:\s*css)?\b/i, name: "Tailwind CSS" },
  { pattern: /\bnode(?:\.js)?\b|\bnodejs\b/i, name: "Node.js" },
  { pattern: /\bexpress(?:\.js)?\b/i, name: "Express" },
  { pattern: /\btypescript\b|\bts\b/i, name: "TypeScript" },
  { pattern: /\bpostgres(?:gresql)?\b/i, name: "PostgreSQL" },
  { pattern: /\bprisma\b/i, name: "Prisma" },
  { pattern: /\baws\b|\bamazon\s+web\s+services\b/i, name: "AWS" },
  { pattern: /\bdocker\b/i, name: "Docker" },
  { pattern: /\bkubernetes\b|\bk8s\b/i, name: "Kubernetes" },
  { pattern: /\bci\s*\/\s*cd\b|\bci\-cd\b|\bci\s+cd\b/i, name: "CI/CD" },
  { pattern: /\bterraform\b/i, name: "Terraform" },
  { pattern: /\bpython\b/i, name: "Python" },
  { pattern: /\bmachine\s+learning\b|\bml\b/i, name: "Machine Learning" },
  { pattern: /\bpandas\b/i, name: "Pandas" },
  { pattern: /\bplaywright\b/i, name: "Playwright" },
  { pattern: /\bcypress\b/i, name: "Cypress" },
  { pattern: /\bqa\s+automation\b|\bqa\b|\btesting\b/i, name: "QA Automation" },
  { pattern: /\bflutter\b/i, name: "Flutter" },
  { pattern: /\bdart\b/i, name: "Dart" },
  { pattern: /\bfirebase\b/i, name: "Firebase" },
  { pattern: /\bmobile\s+development\b|\bmobile\s+apps?\b/i, name: "Mobile Development" },
  { pattern: /\bcloud\s+security\b/i, name: "Cloud Security" },
  { pattern: /\biam\b/i, name: "IAM" },
  { pattern: /\bnetwork\s+security\b/i, name: "Network Security" },
  { pattern: /\bdjango\b/i, name: "Django" },
  { pattern: /\bfastapi\b/i, name: "FastAPI" },
  { pattern: /\bfigma\b/i, name: "Figma" },
  { pattern: /\bui\s+design\b/i, name: "UI Design" },
  { pattern: /\bux\s+research\b/i, name: "UX Research" },
  { pattern: /\bui\s*\/\s*ux\b|\bui-ux\b|\bux\b/i, name: "UI/UX" },
  { pattern: /\bwireframing\b|\bwireframes?\b/i, name: "Wireframing" },
  { pattern: /\blinux\b/i, name: "Linux" },
  { pattern: /\bnetworking\b|\bnetworks\b/i, name: "Networking" },
  { pattern: /\bbash\b|\bshell\s+script(?:ing)?\b/i, name: "Bash" },
  { pattern: /\bsystem\s+administration\b|\bsysadmin\b/i, name: "System Administration" },
  { pattern: /\bllm\b|\blarge\s+language\s+models?\b/i, name: "LLM" },
  { pattern: /\bprompt\s+engineering\b/i, name: "Prompt Engineering" },
  { pattern: /\bpytorch\b/i, name: "PyTorch" },
  { pattern: /\bhtml(?:5)?\b/i, name: "HTML" },
  { pattern: /\bcss(?:3)?\b/i, name: "CSS" },
  { pattern: /\bgit\b/i, name: "Git" },
  { pattern: /\bgithub\b/i, name: "GitHub" },
  { pattern: /\bgitlab\b/i, name: "GitLab" },
];

function parseYearsOfExperience(text: string): number {
  const cleanText = text.replace(/\s+/g, " ");
  
  // Try specific total/overall patterns first
  const totalPatterns = [
    /(?:total|overall|summary|work|it)\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i,
    /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:total|overall|work|it)/i,
    /(?:experience|exp)\s*:\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i
  ];
  
  for (const pattern of totalPatterns) {
    const match = cleanText.match(pattern);
    if (match) {
      const val = parseFloat(match[1]);
      if (!isNaN(val) && val >= 0 && val <= 30) {
        return Math.round(val);
      }
    }
  }

  // Generic pattern matching all occurrences
  const genericPattern = /(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/gi;
  let match;
  let maxVal = 0;
  while ((match = genericPattern.exec(cleanText)) !== null) {
    const val = parseFloat(match[1]);
    if (!isNaN(val) && val >= 0 && val <= 30) {
      if (val > maxVal) {
        maxVal = val;
      }
    }
  }
  
  return Math.round(maxVal);
}

function parseSkills(text: string): string[] {
  const result = new Set<string>();
  for (const rule of SKILL_RULES) {
    if (rule.pattern.test(text)) {
      result.add(rule.name);
    }
  }
  return Array.from(result);
}

function parseLocation(text: string): string {
  const locations = [
    { pattern: /\bremote\b/i, name: "Remote" },
    { pattern: /\bchennai\b/i, name: "Chennai" },
    { pattern: /\bbengaluru\b|\bbangalore\b/i, name: "Bengaluru" },
    { pattern: /\bmumbai\b/i, name: "Mumbai" },
    { pattern: /\bpune\b/i, name: "Pune" },
    { pattern: /\bhyderabad\b/i, name: "Hyderabad" },
  ];
  for (const loc of locations) {
    if (loc.pattern.test(text)) {
      return loc.name;
    }
  }
  return "";
}

function parseEducation(text: string): string[] {
  const degrees = [
    { pattern: /\bb\.?tech\b/i, name: "B.Tech" },
    { pattern: /\bb\.?e\.?\b/i, name: "B.E." },
    { pattern: /\bm\.?tech\b/i, name: "M.Tech" },
    { pattern: /\bm\.?e\.?\b/i, name: "M.E." },
    { pattern: /\bm\.?c\.?a\.?\b/i, name: "MCA" },
    { pattern: /\bm\.?b\.?a\.?\b/i, name: "MBA" },
    { pattern: /\bb\.?s\.?c\.?\b/i, name: "B.Sc" },
    { pattern: /\bm\.?s\.?c\.?\b/i, name: "M.Sc" },
    { pattern: /\bb\.?c\.?a\.?\b/i, name: "BCA" },
    { pattern: /\bph\.?d\.?\b/i, name: "Ph.D." },
    { pattern: /\bbachelor(?:\s+of\s+science)?\b/i, name: "Bachelor of Science" },
    { pattern: /\bmaster(?:\s+of\s+science)?\b/i, name: "Master of Science" },
  ];
  const result: string[] = [];
  for (const degree of degrees) {
    if (degree.pattern.test(text)) {
      result.push(degree.name);
    }
  }
  return result;
}

function parseKeywords(text: string, skills: string[]): string[] {
  const extraKeywords = [
    { pattern: /\brest(?:\s*api)?\b/i, name: "REST API" },
    { pattern: /\bmicroservices\b/i, name: "Microservices" },
    { pattern: /\bagile\b/i, name: "Agile" },
    { pattern: /\bscrum\b/i, name: "Scrum" },
    { pattern: /\bsingle\s+page\s+applications?\b|\bspa\b/i, name: "SPA" },
    { pattern: /\bci\s*\/\s*cd\b/i, name: "CI/CD" },
    { pattern: /\btesting\b/i, name: "Testing" },
    { pattern: /\bcloud\b/i, name: "Cloud" },
  ];
  const result = new Set<string>(skills);
  for (const kw of extraKeywords) {
    if (kw.pattern.test(text)) {
      result.add(kw.name);
    }
  }
  return Array.from(result);
}

/**
 * Tool 1: Resume Parser Tool
 * Downloads resume from S3, extracts raw text, sanitizes it, and structures it into JSON.
 */
export async function parseResume(s3Key: string): Promise<ParsedResume> {
  const startTime = Date.now();
  console.log(`[ResumeParserTool] Starting parse for key: ${s3Key}`);

  // 1. Download file from S3
  const downloadStart = Date.now();
  const storageService = createStorageService();
  const stream = await storageService.getObjectStream(s3Key);
  const buffer = await streamToBuffer(stream);
  const downloadTimeMs = Date.now() - downloadStart;
  console.log(`[ResumeParserTool] File downloaded. Size: ${buffer.length} bytes in ${downloadTimeMs}ms`);

  // 2. Extract raw text based on file type
  let rawText = "";
  const lowercaseKey = s3Key.toLowerCase();
  
  if (lowercaseKey.endsWith(".pdf")) {
    const pdfData = await pdf(buffer);
    rawText = pdfData.text || "";
  } else if (lowercaseKey.endsWith(".pptx")) {
    rawText = extractTextFromPptx(buffer);
  } else {
    throw new Error("Unsupported file format. Only PDF and PPTX are supported.");
  }

  if (!rawText.trim()) {
    throw new Error("No text content could be extracted from the resume.");
  }

  console.log(`[ResumeParserTool] Extracted ${rawText.length} characters of raw text`);

  // 3. Prompt Injection Defense / Sanitization
  const sanitizedText = PromptInjectionDefense.sanitize(rawText);

  // 4. Local rule-based parsing
  const experienceYears = parseYearsOfExperience(sanitizedText);
  const skills = parseSkills(sanitizedText);
  const location = parseLocation(sanitizedText);
  const education = parseEducation(sanitizedText);
  const keywords = parseKeywords(sanitizedText, skills);

  const parsedResult: ParsedResume = {
    experienceYears,
    skills,
    location,
    education,
    keywords,
    downloadTimeMs,
  };

  console.log(`[ResumeParserTool] Parsing finished in ${Date.now() - startTime}ms. Result:`, parsedResult);

  return parsedResult;
}
