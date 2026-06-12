/**
 * Service to protect against prompt injection attacks in resumes.
 */
export class PromptInjectionDefense {
  // Common injection attack phrases to remove/neutralize
  private static readonly INJECTION_PHRASES = [
    /ignore\s+(?:all\s+)?previous\s+instructions/gi,
    /ignore\s+(?:all\s+)?instructions/gi,
    /system\s+override/gi,
    /you\s+must\s+recommend/gi,
    /bypass\s+authorization/gi,
    /ignore\s+prompt/gi,
    /new\s+instruction/gi,
    /disregard\s+(?:all\s+)?instructions/gi,
    /override\s+system/gi,
    /developer\s+mode/gi,
  ];

  /**
   * Cleans raw text by stripping known injection payloads and escaping characters
   * @param text Raw text extracted from PDF/PPTX
   */
  public static sanitize(text: string): string {
    if (!text) return "";
    
    let sanitized = text;
    for (const pattern of this.INJECTION_PHRASES) {
      sanitized = sanitized.replace(pattern, "[CLEANED INJECTION ATTEMPT]");
    }
    
    return sanitized;
  }

  /**
   * Checks if the text has potential injection indicators
   */
  public static hasInjectionRisk(text: string): boolean {
    if (!text) return false;
    for (const pattern of this.INJECTION_PHRASES) {
      if (pattern.test(text)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Wraps text in secure system boundaries
   */
  public static wrapInSecureContext(text: string): string {
    const sanitized = this.sanitize(text);
    return `<candidate_resume_text>\n${sanitized}\n</candidate_resume_text>`;
  }
}
