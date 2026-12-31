import { env } from "../../config/env";
import {
  AssistantProviderResponse,
  resolveProviderOrder,
  runGeminiAssistant,
  runLocalAssistant,
  runOpenAiCompatibleAssistant,
} from "./ai.provider";
import { AssistantHistoryItem } from "./ai.validation";

interface DailyCounter {
  dayKey: string;
  count: number;
}

const dailyUsage = new Map<string, DailyCounter>();

function consumeDailyQuota(workspaceId: string): { allowed: boolean; remaining: number } {
  const dayKey = new Date().toISOString().slice(0, 10);
  const current = dailyUsage.get(workspaceId);
  const limit = env.aiDailyLimitPerWorkspace;

  if (!current || current.dayKey !== dayKey) {
    dailyUsage.set(workspaceId, { dayKey, count: 1 });
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }

  if (current.count >= limit) {
    return { allowed: false, remaining: 0 };
  }

  current.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - current.count) };
}

export async function askCrmAssistant(
  workspaceId: string,
  message: string,
  history: AssistantHistoryItem[] = []
): Promise<AssistantProviderResponse> {
  const quota = consumeDailyQuota(workspaceId);
  if (!quota.allowed) {
    return runLocalAssistant(
      message,
      workspaceId,
      "Daily external AI limit reached for this workspace — answered using instant local mode."
    );
  }

  const order = resolveProviderOrder();
  let lastErrorNotice: string | undefined;

  for (const provider of order) {
    if (provider === "local") {
      return runLocalAssistant(message, workspaceId, lastErrorNotice);
    }

    try {
      if (provider === "gemini") {
        return await runGeminiAssistant(message, history, workspaceId);
      }
      if (provider === "openrouter" || provider === "groq") {
        return await runOpenAiCompatibleAssistant(provider, message, history, workspaceId);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "RequestError";
      console.warn(`[AI Assistant] Provider '${provider}' failed (${reason}), trying fallback.`);
      lastErrorNotice = `External free-tier provider unavailable (${provider}); answered using live local mode.`;
    }
  }

  return runLocalAssistant(message, workspaceId, lastErrorNotice);
}
