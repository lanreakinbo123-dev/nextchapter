import { getAiMaxRetries, getAiProviderId, isAiTestDoubleEnabled, isFreeAiEnabled } from "@/lib/config";
import { PROMPT_INJECTION_SYSTEM_RULE } from "@/lib/ai/prompt-guard";
import { extractJsonObject } from "@/lib/ai/validate";
import { estimateOpenAiCostUsd, logAiUsage } from "@/lib/ai/usage";
import {
  AiProviderError,
  callFreeAi,
  callOpenAi,
  testDoubleResult,
  type ChatMessage,
  type ProviderResult,
} from "@/lib/ai/providers";

export type AiCompletionRequest = {
  serviceCode: string;
  messages: ChatMessage[];
  temperature?: number;
  jsonMode?: boolean;
  containsRealUserData?: boolean;
  testDoubleKind?: "text" | "interview" | "ats" | "matcher" | "supporting" | "linkedin" | "suggest";
};

function withGuard(messages: ChatMessage[]): ChatMessage[] {
  if (!messages.length) return [{ role: "system", content: PROMPT_INJECTION_SYSTEM_RULE }];
  const [first, ...rest] = messages;
  if (first.role === "system") {
    return [{ role: "system", content: `${first.content}\n\n${PROMPT_INJECTION_SYSTEM_RULE}` }, ...rest];
  }
  return [{ role: "system", content: PROMPT_INJECTION_SYSTEM_RULE }, ...messages];
}

async function invokeProvider(request: AiCompletionRequest): Promise<ProviderResult> {
  if (isAiTestDoubleEnabled()) {
    const user = request.messages.find((message) => message.role === "user")?.content || "";
    return testDoubleResult(request.testDoubleKind || (request.jsonMode ? "interview" : "text"), user);
  }

  const provider = getAiProviderId();
  if (provider === "freeai") {
    if (!isFreeAiEnabled()) {
      throw new AiProviderError("FreeAI is feature-flagged off.", "freeai_disabled", false);
    }
    if (request.containsRealUserData !== false) {
      throw new AiProviderError("FreeAI is blocked from real user data.", "freeai_privacy", false);
    }
    return callFreeAi(request.messages, { temperature: request.temperature, jsonMode: request.jsonMode, allowRealUserData: false });
  }
  return callOpenAi(request.messages, { temperature: request.temperature, jsonMode: request.jsonMode });
}

export async function completeAi(request: AiCompletionRequest): Promise<ProviderResult> {
  const messages = withGuard(request.messages);
  const retries = getAiMaxRetries();
  let lastError: unknown;
  const started = Date.now();

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await invokeProvider({ ...request, messages });
      try {
        await logAiUsage({
          serviceCode: request.serviceCode,
          provider: result.provider,
          model: result.model,
          success: true,
          latencyMs: Date.now() - started,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
          estimatedCostUsd: estimateOpenAiCostUsd(result.model, result.promptTokens, result.completionTokens),
        });
      } catch (logErr) {
        console.warn("Could not log AI usage:", logErr instanceof Error ? logErr.message : "unknown");
      }
      return result;
    } catch (err) {
      lastError = err;
      const retryable = err instanceof AiProviderError ? err.retryable : false;
      if (!retryable || attempt === retries) break;
    }
  }

  const errorCode = lastError instanceof AiProviderError ? lastError.code : "unknown";
  if (lastError instanceof AiProviderError) {
    console.error("AI request failed", {
      serviceCode: request.serviceCode,
      code: lastError.code,
      status: lastError.status || null,
      type: lastError.providerType || null,
      providerCode: lastError.providerCode || null,
      param: lastError.providerParam || null,
      message: lastError.providerMessage || lastError.message,
    });
  }
  try {
    await logAiUsage({
      serviceCode: request.serviceCode,
      provider: getAiProviderId(),
      model: "unknown",
      success: false,
      latencyMs: Date.now() - started,
      errorCode,
    });
  } catch (logErr) {
    console.warn("Could not log AI usage:", logErr instanceof Error ? logErr.message : "unknown");
  }
  throw lastError instanceof Error ? lastError : new Error("AI request failed.");
}

export async function completeAiJson<T>(
  request: AiCompletionRequest,
  validate: (value: unknown) => T
): Promise<{ data: T; result: ProviderResult }> {
  const result = await completeAi({ ...request, jsonMode: true });
  const parsed = extractJsonObject(result.text);
  return { data: validate(parsed), result };
}
