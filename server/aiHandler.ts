import { GoogleGenAI } from '@google/genai';

export interface IncomingChatMessage {
  role?: unknown;
  content?: unknown;
}

export interface ChatRequestBody {
  messages?: unknown;
  systemInstruction?: unknown;
}

const DEFAULT_SYSTEM_INSTRUCTION =
  'You are the intelligent assistant inside Zenia, an all-in-one superapp for connecting, creating, discovering, and earning. Keep responses friendly, helpful, and concise.';

const FALLBACK_TEXT =
  'Habari! Ninaweza kukusaidia kuandika jumbe, kutafsiri lugha, kueleza kuhusu bidhaa, au kutoa maelezo ya Zenia Superapp.';

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_SYSTEM_INSTRUCTION_LENGTH = 1500;

export const MAX_REQUEST_BODY_BYTES = 100 * 1024; // 100 KB

interface ValidatedMessage {
  role: 'user' | 'model';
  parts: [{ text: string }];
}

export function validateChatPayload(body: ChatRequestBody): {
  messages: ValidatedMessage[];
  systemInstruction: string;
  isPing: boolean;
} | null {
  if (!body || typeof body !== 'object') return null;

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  if (rawMessages.length === 0) return null;

  const bounded = rawMessages.slice(-MAX_MESSAGES);
  const messages: ValidatedMessage[] = [];

  for (const item of bounded) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as IncomingChatMessage;
    const roleRaw = msg.role;
    if (roleRaw !== 'user' && roleRaw !== 'assistant' && roleRaw !== 'model') continue;
    if (typeof msg.content !== 'string') continue;

    const text = msg.content.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!text) continue;

    messages.push({
      role: roleRaw === 'assistant' || roleRaw === 'model' ? 'model' : 'user',
      parts: [{ text }],
    });
  }

  if (messages.length === 0) return null;

  const systemInstruction =
    typeof body.systemInstruction === 'string' && body.systemInstruction.trim()
      ? body.systemInstruction.trim().slice(0, MAX_SYSTEM_INSTRUCTION_LENGTH)
      : DEFAULT_SYSTEM_INSTRUCTION;

  const isPing =
    messages.length === 1 &&
    messages[0].role === 'user' &&
    messages[0].parts[0].text.toLowerCase() === 'ping';

  return { messages, systemInstruction, isPing };
}

export async function handleAiChatRequest(body: ChatRequestBody): Promise<{
  status: number;
  payload: { text: string; status?: string; error?: string };
}> {
  const validated = validateChatPayload(body);
  if (!validated) {
    return {
      status: 400,
      payload: {
        text: 'Tafadhali andika ujumbe sahihi kisha ujaribu tena.',
        error: 'Invalid chat payload',
      },
    };
  }

  if (validated.isPing) {
    return {
      status: 200,
      payload: { text: 'pong', status: 'ready' },
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      status: 200,
      payload: {
        text: 'Habari! Zenia AI iko tayari kukusaidia. Karibu uulize swali au uombe ushauri wowote.',
      },
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
        timeout: 15000,
      },
    });

    let generatedText = '';
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-helium',
        contents: validated.messages,
        config: {
          systemInstruction: validated.systemInstruction,
        },
      });
      generatedText = response.text || '';
    } catch (primaryErr) {
      console.warn('Primary model unavailable, using lite fallback:', primaryErr instanceof Error ? primaryErr.message : primaryErr);
      const fallbackResponse = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: validated.messages,
        config: {
          systemInstruction: validated.systemInstruction,
        },
      });
      generatedText = fallbackResponse.text || '';
    }

    return {
      status: 200,
      payload: { text: generatedText || FALLBACK_TEXT },
    };
  } catch (error) {
    console.warn('Gemini API graceful fallback:', error instanceof Error ? error.message : error);
    return {
      status: 200,
      payload: { text: FALLBACK_TEXT },
    };
  }
}
