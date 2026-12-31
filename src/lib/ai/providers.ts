import {
  getAiTimeoutMs,
  getFreeAiBaseUrl,
  getFreeAiModel,
  getOpenAiBaseUrl,
  getOpenAiModel,
  isAiTestDoubleEnabled,
  isFreeAiEnabled,
  isReasoningModel,
  type AiProviderId,
} from "@/lib/config";
import { findRoleBank } from "@/lib/suggest-banks";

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
  status?: number;
  providerType?: string;
  providerCode?: string;
  providerParam?: string;
  providerMessage?: string;
  constructor(
    message: string,
    code: string,
    retryable = false,
    details: {
      status?: number;
      providerType?: string;
      providerCode?: string;
      providerParam?: string;
      providerMessage?: string;
    } = {}
  ) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
    this.retryable = retryable;
    this.status = details.status;
    this.providerType = details.providerType;
    this.providerCode = details.providerCode;
    this.providerParam = details.providerParam;
    this.providerMessage = details.providerMessage;
  }
}

export function buildChatCompletionBody(input: {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  jsonMode?: boolean;
  maxCompletionTokens?: number;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: input.model,
    messages: input.messages,
  };
  if (input.jsonMode) {
    body.response_format = { type: "json_object" };
  }
  if (isReasoningModel(input.model)) {
    // Luna and other GPT-5+/o-series models reject temperature, top_p, and max_tokens.
    // Use max_completion_tokens only when a cap is required.
    if (typeof input.maxCompletionTokens === "number" && input.maxCompletionTokens > 0) {
      body.max_completion_tokens = input.maxCompletionTokens;
    }
    return body;
  }
  if (typeof input.temperature === "number") {
    body.temperature = input.temperature;
  }
  return body;
}

function sanitizeProviderText(value: unknown, max = 300): string {
  return String(value || "")
    .replace(/sk-[a-zA-Z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .slice(0, max);
}

async function readProviderError(response: Response): Promise<{
  type?: string;
  code?: string;
  param?: string;
  message?: string;
}> {
  try {
    const json = (await response.json()) as {
      error?: { message?: string; type?: string; code?: string; param?: string };
      message?: string;
      type?: string;
      code?: string;
    };
    const err = json.error || json;
    return {
      type: err.type ? sanitizeProviderText(err.type, 80) : undefined,
      code: err.code ? sanitizeProviderText(err.code, 80) : undefined,
      param: "param" in err && err.param ? sanitizeProviderText(err.param, 80) : undefined,
      message: err.message ? sanitizeProviderText(err.message) : undefined,
    };
  } catch {
    return {};
  }
}

function logProviderFailure(status: number, details: { type?: string; code?: string; param?: string; message?: string }): void {
  console.error("AI provider request failed", {
    status,
    type: details.type || null,
    code: details.code || null,
    param: details.param || null,
    message: details.message || null,
  });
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
  temperature?: number;
  jsonMode?: boolean;
}): Promise<ProviderResult> {
  let response: Response;
  const payload = buildChatCompletionBody({
    model: input.model,
    messages: input.messages,
    temperature: input.temperature,
    jsonMode: input.jsonMode,
  });
  try {
    response = await fetch(input.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: timeoutSignal(getAiTimeoutMs()),
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    throw new AiProviderError(aborted ? "The AI request timed out." : "The AI provider could not be reached.", aborted ? "timeout" : "network", true);
  }

  if (!response.ok) {
    const details = await readProviderError(response);
    logProviderFailure(response.status, details);
    const errorDetails = {
      status: response.status,
      providerType: details.type,
      providerCode: details.code,
      providerParam: details.param,
      providerMessage: details.message,
    };
    if (response.status === 401 || response.status === 403) {
      throw new AiProviderError("The AI provider rejected the server credentials.", "auth", false, errorDetails);
    }
    if (response.status === 429 || response.status >= 500) {
      throw new AiProviderError("The AI provider is busy. Please try again.", "unavailable", true, errorDetails);
    }
    throw new AiProviderError("The AI provider could not complete this request.", "provider_error", false, errorDetails);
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
    url: `${getOpenAiBaseUrl()}/chat/completions`,
    apiKey,
    model: getOpenAiModel(),
    messages,
    temperature: options.temperature,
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

export function testDoubleResult(kind: "text" | "interview" | "ats" | "matcher" | "supporting" | "linkedin" | "suggest", userContent: string): ProviderResult {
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
  if (kind === "linkedin") {
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 11,
      completionTokens: 36,
      totalTokens: 47,
      text: JSON.stringify({
        headline: "Graduate analyst | Excel, SQL, and clear reporting",
        about: "I turn supplied experience into a clear professional profile. I use only roles, qualifications, and results that were actually provided.",
        experience: [
          {
            role: "NYSC Programme Assistant",
            description: "Prepared weekly Excel reports and coordinated workshop logistics using only the experience supplied.",
          },
        ],
        skills: ["Excel", "SQL", "Report writing"],
        keywords: ["analysis", "stakeholder reporting", "graduate analyst"],
        achievements: ["[Add a real achievement with a true result]"],
        recommendations: ["Keep the headline specific to the roles you are targeting.", "Add only achievements you can defend in an interview."],
      }),
    };
  }
  if (kind === "supporting") {
    const titleMatch = userContent.match(/Job title:\s*(.+)/i);
    const jobTitle = titleMatch?.[1]?.trim() || "the advertised role";
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 12,
      completionTokens: 40,
      totalTokens: 52,
      text: [
        `Supporting Statement for ${jobTitle}`,
        "",
        "I am applying for this role using only the experience and qualifications I have supplied.",
        "",
        "Essential criteria",
        "Where the supplied evidence matches a criterion, I have used that real example. [Add evidence of any essential criterion that is not yet covered.]",
        "",
        "I would welcome the opportunity to discuss how my real experience fits this role.",
      ].join("\n"),
    };
  }
  if (kind === "matcher") {
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 9,
      completionTokens: 14,
      totalTokens: 23,
      text: JSON.stringify({
        recommendations: [
          "Mirror the job description's required skills in your skills section using only experience you actually have.",
          "Add a short profile line that names the target role and two matching strengths from your CV.",
        ],
        missingExperience: ["The job description asks for stakeholder reporting that is not clearly evidenced on the CV."],
        improvementNotes: ["Use the employer's keywords where they honestly describe your existing work."],
      }),
    };
  }
  if (kind === "suggest") {
    const typeMatch = userContent.match(/Suggestion type:\s*(\w+)/i);
    const type = (typeMatch?.[1] || "bullets") as "bullets" | "skills" | "summary" | "cover_points" | "statement_points";
    const titleMatch = userContent.match(/Job title:\s*(.+)/i) || userContent.match(/Target role:\s*(.+)/i) || userContent.match(/Programme:\s*(.+)/i);
    const role = titleMatch?.[1]?.trim() || "";
    const company = userContent.match(/Company:\s*(.+)/i)?.[1]?.trim() || userContent.match(/Employer:\s*(.+)/i)?.[1]?.trim() || "the organisation";
    const universityRaw = userContent.match(/University:\s*(.+)/i)?.[1]?.trim() || "the university";
    const university = /^the\s/i.test(universityRaw) ? universityRaw : `the ${universityRaw}`;
    const programme = userContent.match(/Programme:\s*(.+)/i)?.[1]?.trim() || role || "this programme";
    const bank = findRoleBank(role);
    const summaryExtras = [
      "I focus on accurate work, clear updates, and results that colleagues can rely on.",
      "I use practical tools and careful checks so the people I support can trust the information I share.",
      "I work well with others, share progress early, and take responsibility for my part of the work.",
      "I am ready to apply this experience in the next role and keep building the skills the work needs.",
    ];
    const payload =
      type === "skills"
        ? { items: bank.skills.slice(0, 13) }
        : type === "summary"
          ? {
              items: bank.summaries.slice(0, 4).map((summary, index) => {
                const first = summary.trim().replace(/[.!?]+$/, "");
                return `${first}. ${summaryExtras[index] || summaryExtras[0]}`;
              }),
            }
          : type === "cover_points"
            ? {
                openings: [
                  `I am writing to apply for the ${role || "advertised"} position at ${company}.`,
                  `Please accept this letter as my application for the ${role || "advertised"} role at ${company}.`,
                  `I would welcome the opportunity to discuss the ${role || "advertised"} vacancy at ${company}.`,
                ],
                strengths: [
                  "I explain my experience clearly and keep records accurate.",
                  "I meet agreed deadlines and share progress before a task is overdue.",
                  "I work well with colleagues and take responsibility for my part of the work.",
                  "I check details before work is handed over.",
                ],
              }
            : type === "statement_points"
              ? {
                  motivation: [
                    `I am applying for ${programme} at ${university} because it matches the subject I want to study in depth.`,
                    `I am interested in ${programme} at ${university} because the course content connects with the work I hope to do afterwards.`,
                    `I want to join ${programme} at ${university} so I can build on the education I have already completed.`,
                  ],
                  goals: [
                    `I will use ${programme} at ${university} to strengthen my subject knowledge and produce careful academic work.`,
                    "I hope to leave the programme ready for a practical role after graduation.",
                    "I aim to contribute to seminars and group work, and to keep improving my written analysis.",
                  ],
                  experience: [
                    `I can draw on study, placement, or work experience that is relevant to ${programme} at ${university}.`,
                    "I will use a project I have already completed when it matches a module on this course.",
                    "I am ready to build on the research, writing, and practical skills I already use.",
                  ],
                }
              : { items: bank.bullets.slice(0, 7) };
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 8,
      completionTokens: 16,
      totalTokens: 24,
      text: JSON.stringify(payload),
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
  if (/STUDENT_VISA_SOP|final letter is between 700 and 900 words/i.test(userContent)) {
    const expand = /final letter is between 700 and 900 words/i.test(userContent);
    const paragraph = "The applicant is applying for the named course at the named university using only the facts already supplied in the draft. The statement stays formal, uses British English, and does not add universities, modules, financial figures, or job offers that were not provided.";
    const repeats = expand ? 19 : 4;
    return {
      provider: "test-double",
      model: "test-double",
      promptTokens: 5,
      completionTokens: expand ? 800 : 80,
      totalTokens: expand ? 805 : 85,
      text: Array.from({ length: repeats }, () => paragraph).join("\n\n"),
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
