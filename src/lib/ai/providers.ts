import {
  getAiTimeoutMs,
  getFreeAiBaseUrl,
  getFreeAiModel,
  getOpenAiModel,
  isAiTestDoubleEnabled,
  isFreeAiEnabled,
  type AiProviderId,
} from "@/lib/config";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ProviderResult = {
  text: string;
  provider: AiProviderId | "test-double";
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export class AiProviderError extends Error {
  code: string;
  retryable: boolean;
  constructor(message: string, code: string, retryable = false) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.retryable = retryable;
  }
}

function timeoutSignal(ms: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms).unref?.();
  return controller.signal;
}

async function postChatCompletions(input: {
  url: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature: number;
  jsonMode?: boolean;
}): Promise<ProviderResult> {
  let response: Response;
  try {
    response = await fetch(input.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify({
        model: input.model,
        messages: input.messages,
        temperature: input.temperature,
        ...(input.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: timeoutSignal(getAiTimeoutMs()),
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    throw new AiProviderError(aborted ? "The AI request timed out." : "The AI provider could not be reached.", aborted ? "timeout" : "network", true);
  }

  if (response.status === 401 || response.status === 403) {
    throw new AiProviderError("The AI provider rejected the server credentials.", "auth", false);
  }
  if (response.status === 429 || response.status >= 500) {
    throw new AiProviderError("The AI provider is busy. Please try again.", "unavailable", true);
  }
  if (!response.ok) {
    throw new AiProviderError("The AI provider could not complete this request.", "provider_error", false);
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    model?: string;
  };
  const text = json.choices?.[0]?.message?.content || "";
  if (!text.trim()) {
    throw new AiProviderError("The AI provider returned an empty response.", "empty", true);
  }
  return {
    text,
    provider: input.url.includes("freeai.com") ? "freeai" : "openai",
    model: json.model || input.model,
    promptTokens: json.usage?.prompt_tokens || 0,
    completionTokens: json.usage?.completion_tokens || 0,
    totalTokens: json.usage?.total_tokens || 0,
  };
}

export async function callOpenAi(messages: ChatMessage[], options: { temperature?: number; jsonMode?: boolean } = {}): Promise<ProviderResult> {
  const apiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!apiKey) {
    throw new AiProviderError("OPENAI_API_KEY is not configured.", "missing_key", false);
  }
  const result = await postChatCompletions({
    url: "https://api.openai.com/v1/chat/completions",
    apiKey,
    model: getOpenAiModel(),
    messages,
    temperature: options.temperature ?? 0.4,
    jsonMode: options.jsonMode,
  });
  return { ...result, provider: "openai" };
}

export async function callFreeAi(messages: ChatMessage[], options: { temperature?: number; jsonMode?: boolean; allowRealUserData?: boolean } = {}): Promise<ProviderResult> {
  if (!isFreeAiEnabled()) {
    throw new AiProviderError("FreeAI is disabled.", "freeai_disabled", false);
  }
  if (!options.allowRealUserData) {
    throw new AiProviderError("FreeAI cannot receive real user CVs or personal data.", "freeai_privacy", false);
  }
  const apiKey = (process.env.FREEAI_API_KEY || "").trim();
  if (!apiKey) {
    throw new AiProviderError("FREEAI_API_KEY is not configured.", "missing_key", false);
  }
  const result = await postChatCompletions({
    url: `${getFreeAiBaseUrl()}/chat/completions`,
    apiKey,
    model: getFreeAiModel(),
    messages,
    temperature: options.temperature ?? 0.4,
    jsonMode: options.jsonMode,
  });
  return { ...result, provider: "freeai" };
}

export function testDoubleResult(kind: "text" | "interview" | "ats", userContent: string): ProviderResult {
  if (!isAiTestDoubleEnabled()) {
    throw new AiProviderError("AI test double is disabled.", "test_double_disabled", false);
  }
  if (kind === "interview") {
    const titleMatch = userContent.match(/Job title:\s*(.+)/i);
    const jobTitle = titleMatch?.[1]?.trim() || "Professional";
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 10,
      completionTokens: 20,
      totalTokens: 30,
      text: JSON.stringify({
        jobTitle,
        commonQuestions: [
          { question: `Tell me about yourself and why you want the ${jobTitle} role.`, suggestedAnswer: "Give a short professional summary using only experience you actually have, then explain why this role is the next step." },
          { question: "What are your strengths?", suggestedAnswer: "Name two strengths and support each with a real example from your work, study, or NYSC experience." },
          { question: "What is a weakness you are working on?", suggestedAnswer: "Choose a genuine development area and describe the steps you are taking to improve." },
          { question: "Why should we hire you?", suggestedAnswer: "Match the employer's needs to evidence from your real experience. Do not invent achievements." },
        ],
        technicalQuestions: [
          { question: `Which skills matter most for a ${jobTitle}?`, suggestedAnswer: "List the skills you actually have and give a brief example of how you used each one." },
        ],
        behaviouralQuestions: [
          {
            question: "Tell me about a time you solved a problem.",
            suggestedAnswer: "Use the STAR method and stick to a real situation.",
            starExample: { situation: "Describe a real situation.", task: "Explain your responsibility.", action: "Describe the actions you took.", result: "Share the actual outcome, including numbers only if they are true." },
          },
          {
            question: "Tell me about a time you worked with a team.",
            suggestedAnswer: "Use STAR and focus on your real contribution.",
            starExample: { situation: "Name the team setting.", task: "State the shared goal.", action: "Explain how you collaborated.", result: "Describe what the team achieved." },
          },
          {
            question: "Tell me about a time you handled pressure.",
            suggestedAnswer: "Use STAR with a real deadline or challenge.",
            starExample: { situation: "Describe the pressure.", task: "Explain what needed to be delivered.", action: "Show how you organised the work.", result: "Share the real result." },
          },
        ],
        interviewTips: [
          "Research the employer using public information before the interview.",
          "Prepare two or three real examples you can adapt to different questions.",
          "Ask thoughtful questions at the end.",
        ],
        questionsToAsk: [
          "What does success look like in the first 90 days?",
          "How is the team structured?",
          "What are the next steps in the process?",
        ],
      }),
    };
  }
  if (kind === "ats") {
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 8,
      completionTokens: 12,
      totalTokens: 20,
      text: JSON.stringify({
        recommendations: ["Add a clear skills section using keywords from the roles you are targeting.", "Use standard headings such as Profile, Experience, Education, and Skills."],
        keywordNotes: ["Include role-specific skills that already appear in your real experience."],
      }),
    };
  }
  return {
    provider: "test-double",
    model: "test-double",
    promptTokens: 5,
    completionTokens: 10,
    totalTokens: 15,
    text: "## Profile\nGenerated test document.\n\n## Core Skills\n- Example skill",
  };
}
