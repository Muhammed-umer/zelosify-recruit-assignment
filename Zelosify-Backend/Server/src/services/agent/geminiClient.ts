import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

export interface GeminiUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface GeminiCompletionResponse {
  choices: Array<{
    message: {
      role: string;
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: string;
        function: {
          name: string;
          arguments: string;
        };
      }>;
    };
    finish_reason: string;
  }>;
  usage?: GeminiUsage;
}

/**
 * Invokes the Gemini API using its OpenAI-compatible endpoint
 */
export async function callGemini(payload: {
  model?: string;
  messages: any[];
  temperature?: number;
  response_format?: { type: "json_object" };
  tools?: any[];
  tool_choice?: string | any;
}): Promise<GeminiCompletionResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined in environment variables. Please add it to your .env file.");
  }

  // Use gemini-2.5-flash as recommended
  const model = payload.model || "gemini-2.5-flash";
  const url = "https://generativelanguage.googleapis.com/v1beta/chat/completions";

  let retries = 2;
  let delay = 1000;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await axios.post(
        url,
        {
          model,
          messages: payload.messages,
          temperature: payload.temperature ?? 0.0,
          response_format: payload.response_format,
          tools: payload.tools,
          tool_choice: payload.tool_choice,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = response.data;
      return {
        choices: data.choices || [],
        usage: data.usage ? {
          prompt_tokens: data.usage.prompt_tokens || 0,
          completion_tokens: data.usage.completion_tokens || 0,
          total_tokens: data.usage.total_tokens || 0,
        } : undefined,
      };
    } catch (error: any) {
      const status = error.response?.status;
      const isTransient = status === 429 || status === 503 || (status >= 500 && status <= 599);
      if (isTransient && attempt < retries) {
        let sleepMs = delay;
        if (status === 429) {
          const errMsg = error.response?.data?.[0]?.error?.message || error.response?.data?.error?.message || "";
          const match = errMsg.match(/Please retry in (\d+\.?\d*)s/);
          if (match) {
            const seconds = parseFloat(match[1]);
            sleepMs = Math.min(Math.ceil(seconds * 1000), 3000); // cap sleep duration at max 3s
            console.warn(`[GeminiClient] Rate limit hit. API requests waiting for ${seconds}s. Sleeping for ${sleepMs}ms...`);
          }
        }
        console.log(`⚠️ [GeminiClient] Transient error ${status} encountered. Retrying in ${sleepMs}ms... (Attempt ${attempt}/${retries})`);
        await new Promise((resolve) => setTimeout(resolve, sleepMs));
        delay = Math.min(delay * 2, 3000);
        continue;
      }
      console.error("Gemini API call error:", error.response?.data || error.message);
      throw new Error(`Gemini API error: ${error.response?.data?.[0]?.error?.message || error.response?.data?.error?.message || error.message}`);
    }
  }
  throw new Error("Gemini API call failed after maximum retries");
}
