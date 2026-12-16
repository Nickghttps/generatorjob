// Camada de provedor de IA: o restante do app só chama generateAI().
// Trocar ou adicionar provedor é só mudar variáveis de ambiente:
//
//   AI_PROVIDER=gemini              (padrão; usa GEMINI_API_KEY)
//   AI_PROVIDER=openai-compatible   (usa AI_API_KEY, AI_BASE_URL e
//                                    AI_MODEL — serve para Groq,
//                                    OpenRouter, Together etc.)
//   AI_PROVIDER=none                (sem IA: usa só os fallbacks)
//
// AI_MODELS (opcional): lista de modelos separados por vírgula, tentados
// em ordem quando um falha/estoura cota. AI_TIMEOUT_MS (opcional).

import { GoogleGenAI } from '@google/genai';

export interface AiRequest {
  /** Prompt de texto (ou partes multimodais no formato do Gemini). */
  contents: any;
  /** Schema JSON de resposta (formato Gemini); opcional. */
  responseSchema?: any;
  temperature?: number;
  abortSignal?: AbortSignal;
}

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiUnavailableError';
  }
}

const providerName = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const timeoutMs = parseInt(process.env.AI_TIMEOUT_MS || '20000', 10) || 20000;

const modelList = (fallback: string[]): string[] => {
  const fromEnv = (process.env.AI_MODELS || process.env.AI_MODEL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return fromEnv.length ? fromEnv : fallback;
};

let geminiClient: GoogleGenAI | null = null;
const getGemini = (): GoogleGenAI => {
  if (!process.env.GEMINI_API_KEY) {
    throw new AiUnavailableError('GEMINI_API_KEY não configurada.');
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { timeout: timeoutMs, headers: { 'User-Agent': 'generatorjob' } },
    });
  }
  return geminiClient;
};

async function generateGemini(req: AiRequest): Promise<string> {
  const ai = getGemini();
  const models = modelList(['gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-3.8-flash']);
  let lastError: any = null;
  for (const model of models) {
    if (req.abortSignal?.aborted) {
      const e = new Error('Requisição cancelada pelo usuário.');
      e.name = 'AbortError';
      throw e;
    }
    try {
      const response = await ai.models.generateContent({
        model,
        contents: req.contents,
        config: {
          temperature: req.temperature ?? 0.2,
          ...(req.responseSchema
            ? { responseMimeType: 'application/json', responseSchema: req.responseSchema }
            : {}),
          ...(req.abortSignal ? { abortSignal: req.abortSignal } : {}),
        },
      });
      return response.text || '';
    } catch (err: any) {
      if (req.abortSignal?.aborted || err?.name === 'AbortError') throw err;
      console.warn(`[ai] modelo ${model} falhou:`, err?.message || err);
      lastError = err;
    }
  }
  throw new AiUnavailableError(lastError?.message || 'Nenhum modelo Gemini respondeu.');
}

const contentsToText = (contents: any): string => {
  if (typeof contents === 'string') return contents;
  if (Array.isArray(contents)) {
    return contents.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('\n');
  }
  return String(contents ?? '');
};

async function generateOpenAiCompatible(req: AiRequest): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  const baseUrl = (process.env.AI_BASE_URL || '').replace(/\/$/, '');
  if (!apiKey || !baseUrl) {
    throw new AiUnavailableError('AI_API_KEY/AI_BASE_URL não configuradas.');
  }
  const models = modelList([]);
  if (!models.length) throw new AiUnavailableError('AI_MODEL não configurado.');
  let prompt = contentsToText(req.contents);
  if (req.responseSchema) {
    const keys = Object.keys(req.responseSchema.properties || {});
    prompt += `\n\nResponda SOMENTE com um JSON válido, sem markdown, com as chaves: ${keys.join(', ')}.`;
  }
  let lastError: any = null;
  for (const model of models) {
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          temperature: req.temperature ?? 0.2,
          messages: [{ role: 'user', content: prompt }],
          ...(req.responseSchema ? { response_format: { type: 'json_object' } } : {}),
        }),
        signal: req.abortSignal
          ? AbortSignal.any([req.abortSignal, AbortSignal.timeout(timeoutMs)])
          : AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: any = await res.json();
      return data?.choices?.[0]?.message?.content || '';
    } catch (err: any) {
      if (req.abortSignal?.aborted || err?.name === 'AbortError') throw err;
      console.warn(`[ai] modelo ${model} falhou:`, err?.message || err);
      lastError = err;
    }
  }
  throw new AiUnavailableError(lastError?.message || 'Nenhum modelo respondeu.');
}

/** Retorna o texto gerado ou lança AiUnavailableError (o chamador usa o fallback sem IA). */
export async function generateAI(req: AiRequest): Promise<string> {
  if (providerName === 'none') throw new AiUnavailableError('IA desativada (AI_PROVIDER=none).');
  if (providerName === 'openai-compatible') return generateOpenAiCompatible(req);
  return generateGemini(req);
}

export const aiProviderName = providerName;
