import { GoogleGenAI, ThinkingLevel, type Content } from '@google/genai';
import { getOrCreateGuildConfig } from './store.ts';

interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

const channelHistories = new Map<string, ChatTurn[]>();

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets yet.');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function formatFriendlyGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const lower = raw.toLowerCase();

  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    const retryMatch = raw.match(/Please retry in ([^."\\]+)/i);
    const retryHint = retryMatch ? ` (retry in ${retryMatch[1].trim()})` : '';
    return new Error(
      `Gemini free-tier quota reached${retryHint}. Use a billing-enabled key in Settings > Secrets for higher daily limits.`
    );
  }

  if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return new Error('Gemini API key is invalid or missing. Check Settings > Secrets.');
  }

  // Strip raw JSON payloads if any
  const jsonStart = raw.indexOf('{');
  const cleanMsg = (jsonStart > 0 ? raw.slice(0, jsonStart) : raw).trim();
  return new Error(cleanMsg ? cleanMsg.slice(0, 180) : 'Gemini chat request failed.');
}

async function generateChatText(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
): Promise<string> {
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
    { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
    { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  ];

  let lastErr: unknown = null;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: attempt.thinkingLevel,
          },
        },
      });
      const text = (response.text ?? '').trim();
      if (text) return text;
      lastErr = new Error('Empty response returned from Gemini.');
    } catch (err) {
      lastErr = err;
      if (i < attempts.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }

  throw formatFriendlyGeminiError(lastErr);
}

export function clearChannelChatHistory(guildId: string, channelId: string): void {
  channelHistories.delete(`${guildId}:${channelId}`);
}

export function recordChannelContext(
  guildId: string,
  channelId: string,
  username: string,
  content: string
): void {
  const cleaned = content.trim();
  if (!cleaned) return;
  const key = `${guildId}:${channelId}`;
  const history = channelHistories.get(key) ?? [];
  const nextLine = `${username}: ${cleaned.slice(0, 300)}`;
  if (history.length > 0 && history[history.length - 1]?.text === nextLine) {
    return;
  }
  const updated = [...history, { role: 'user' as const, text: nextLine }];
  if (updated.length > 16) {
    updated.splice(0, updated.length - 16);
  }
  channelHistories.set(key, updated);
}

export async function generateBotChatReply(params: {
  guildId: string;
  guildName: string;
  channelId: string;
  username: string;
  userMessage: string;
}): Promise<string> {
  const config = getOrCreateGuildConfig(params.guildId, params.guildName);
  const ai = getAiClient();

  const historyKey = `${params.guildId}:${params.channelId}`;
  const history = channelHistories.get(historyKey) ?? [];

  const systemInstruction = [
    config.aiChat.personality,
    `you are chatting in the discord server "${config.guildName}".`,
    'keep replies concise (1 to 3 short casual sentences max, under 350 characters when possible), natural, funny, and strictly lowercase unless yelling for comedic effect once in a while. do not wrap your message in quotes.',
  ]
    .filter(Boolean)
    .join('\n');

  const userTurnText = `${params.username}: ${params.userMessage}`;
  const contents: Content[] = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: userTurnText }],
    },
  ];

  const rawText = await generateChatText(ai, contents, systemInstruction);

  // Keep authentic lowercase typing style
  const reply = rawText.toLowerCase().slice(0, 1900);

  const updated = [
    ...history,
    { role: 'user' as const, text: userTurnText },
    { role: 'model' as const, text: reply },
  ];
  if (updated.length > 16) {
    updated.splice(0, updated.length - 16);
  }
  channelHistories.set(historyKey, updated);

  return reply;
}

export async function generateSpontaneousStarter(params: {
  guildId: string;
  guildName: string;
  channelId: string;
}): Promise<string> {
  const config = getOrCreateGuildConfig(params.guildId, params.guildName);
  const ai = getAiClient();

  const historyKey = `${params.guildId}:${params.channelId}`;
  const history = channelHistories.get(historyKey) ?? [];

  const systemInstruction = [
    config.aiChat.personality,
    `you are casually dropping a random message into the discord server "${config.guildName}" to start chika or tease the members.`,
    'keep it super short (1 to 2 casual sentences, under 220 characters), natural, strictly lowercase, and do not wrap in quotes.',
  ]
    .filter(Boolean)
    .join('\n');

  const prompt =
    history.length > 0
      ? 'drop a short funny random comment, reaction, or question in the chat based on recent vibes (or start a fresh chika).'
      : 'say hi randomly to the server members and start a fun casual chika in your taglish bading lowercase style.';

  const contents: Content[] = [
    ...history.slice(-8).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: prompt }],
    },
  ];

  const rawText = await generateChatText(ai, contents, systemInstruction);

  const starter = rawText.toLowerCase().slice(0, 1900);
  const updated = [...history, { role: 'model' as const, text: starter }];
  if (updated.length > 16) {
    updated.splice(0, updated.length - 16);
  }
  channelHistories.set(historyKey, updated);

  return starter;
}
