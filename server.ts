import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Type } from '@google/genai';
import { generateAI, AiUnavailableError } from './ai/provider';
import {
  templateJobDescription,
  templateLinkedinPost,
  templateInterviewScript,
  ruleBasedResumeAnalysis,
} from './ai/fallbacks';
import {
  createCompany,
  findCompanyByEmail,
  findOrCreateCompanyByGoogleEmail,
  findCompanyById,
  verifyPassword,
  createSessionToken,
  parseSessionToken,
  addHistory,
  listHistory,
} from './server-lib/companies';
import {
  isGoogleAuthConfigured,
  googleRedirectUri,
  createOAuthState,
  parseOAuthStateCookie,
  buildGoogleAuthUrl,
  exchangeCodeForProfile,
} from './server-lib/google-auth';
import multer from 'multer';
import { extractText } from 'unpdf';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '10mb' }));

// Trial Mode & Global Daily Quota Store
const VISITOR_MAX_JOBS = 3;
const VISITOR_MAX_RESUMES = 5;

const parsePositiveInt = (raw: string | undefined, fallback: number): number => {
  const parsed = raw ? parseInt(raw, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const DAILY_GLOBAL_MAX_JOBS = parsePositiveInt(process.env.DAILY_GLOBAL_JOB_LIMIT, 100);
const DAILY_GLOBAL_MAX_RESUMES = parsePositiveInt(process.env.DAILY_GLOBAL_RESUME_LIMIT, 150);
const DAILY_GLOBAL_MAX_INTERVIEWS = parsePositiveInt(process.env.DAILY_GLOBAL_INTERVIEW_LIMIT, 150);
const PUBLIC_APPLY_HOURLY_IP_LIMIT = parsePositiveInt(process.env.PUBLIC_APPLY_HOURLY_IP_LIMIT, 15);
const MAX_RESUME_FILE_BYTES = 5 * 1024 * 1024;
const NTFY_LIMIT_ALERT_URL =
  process.env.NTFY_LIMIT_ALERT_URL || '';

const VISITOR_COOKIE_NAME = 'gj_visitor';
const VISITOR_TOKEN_SECRET = process.env.VISITOR_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

interface VisitorUsageRecord {
  jobsUsed: number;
  resumesUsed: number;
  jobsLimitAlertSent?: boolean;
  resumesLimitAlertSent?: boolean;
  createdAt: number;
  updatedAt: number;
}

interface DailyGlobalRecord {
  jobsUsed: number;
  resumesUsed: number;
  interviewsUsed: number;
  jobsLimitAlertSent?: boolean;
  resumesLimitAlertSent?: boolean;
  interviewsLimitAlertSent?: boolean;
}

interface UsageStoreData {
  visitors: Record<string, VisitorUsageRecord>;
  daily: Record<string, DailyGlobalRecord>;
}

interface JobBatchState {
  visitorId: string;
  hasDescription: boolean;
  hasPost: boolean;
  descriptionDone: boolean;
  descriptionOk: boolean;
  postDone: boolean;
  postOk: boolean;
  refunded: boolean;
  createdAt: number;
}

const DATA_DIR = path.resolve(__dirname, '.data');
const USAGE_FILE = path.resolve(DATA_DIR, 'usage.json');
const APPLICATIONS_FILE = path.resolve(DATA_DIR, 'applications.json');

interface PublicJobRecord {
  publicId: string;
  ownerVisitorId: string;
  title: string;
  seniority: string;
  companyName?: string;
  jobText: string;
  createdAt: number;
}

interface ServerApplicationRecord {
  id: string;
  publicJobId: string;
  ownerVisitorId: string;
  candidateName: string;
  contact: string;
  jobTitle: string;
  timestamp: number;
  source: 'Link Público';
  status: 'processed' | 'pending';
  pendingReason?: 'trial_limit' | 'daily_limit' | 'error';
  fileName?: string;
  matchPercentage: number;
  strengths: string[];
  gaps: string[];
  evidenceExcerpts: string[];
  recommendation: string;
  suggestedQuestions: string[];
}

interface ApplicationsStoreData {
  publicJobs: Record<string, PublicJobRecord>;
  applications: ServerApplicationRecord[];
}

const loadUsageStore = (): UsageStoreData => {
  try {
    if (USAGE_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(USAGE_FILE)) {
      const raw = fs.readFileSync(USAGE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        visitors: parsed && typeof parsed.visitors === 'object' && parsed.visitors ? parsed.visitors : {},
        daily: parsed && typeof parsed.daily === 'object' && parsed.daily ? parsed.daily : {},
      };
    }
  } catch (err) {
    console.warn('Could not load usage store, starting fresh:', err);
  }
  return { visitors: {}, daily: {} };
};

const loadApplicationsStore = (): ApplicationsStoreData => {
  try {
    if (APPLICATIONS_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(APPLICATIONS_FILE)) {
      const raw = fs.readFileSync(APPLICATIONS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        publicJobs:
          parsed && typeof parsed.publicJobs === 'object' && parsed.publicJobs ? parsed.publicJobs : {},
        applications: Array.isArray(parsed?.applications) ? parsed.applications : [],
      };
    }
  } catch (err) {
    console.warn('Could not load applications store, starting fresh:', err);
  }
  return { publicJobs: {}, applications: [] };
};

const usageStore: UsageStoreData = loadUsageStore();
const applicationsStore: ApplicationsStoreData = loadApplicationsStore();
const activeJobBatches = new Map<string, JobBatchState>();
const publicApplyIpHits = new Map<string, number[]>();
let saveTimer: NodeJS.Timeout | null = null;
let writeInFlight: Promise<void> = Promise.resolve();
let appsSaveTimer: NodeJS.Timeout | null = null;
let appsWriteInFlight: Promise<void> = Promise.resolve();

const scheduleStoreSave = () => {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (!USAGE_FILE.startsWith(DATA_DIR + path.sep)) return;
    const payload = JSON.stringify(usageStore);
    writeInFlight = writeInFlight
      .then(async () => {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        await fs.promises.writeFile(USAGE_FILE, payload, { encoding: 'utf-8', mode: 0o600 });
      })
      .catch((err) => {
        console.warn('Could not persist usage store:', err);
      });
  }, 200);
};

const scheduleApplicationsSave = () => {
  if (appsSaveTimer) return;
  appsSaveTimer = setTimeout(() => {
    appsSaveTimer = null;
    if (!APPLICATIONS_FILE.startsWith(DATA_DIR + path.sep)) return;
    const payload = JSON.stringify(applicationsStore);
    appsWriteInFlight = appsWriteInFlight
      .then(async () => {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        await fs.promises.writeFile(APPLICATIONS_FILE, payload, { encoding: 'utf-8', mode: 0o600 });
      })
      .catch((err) => {
        console.warn('Could not persist applications store:', err);
      });
  }, 200);
};

const getTodayKey = (): string => {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

const getDailyRecord = (): DailyGlobalRecord => {
  const today = getTodayKey();
  if (!usageStore.daily[today]) {
    usageStore.daily[today] = { jobsUsed: 0, resumesUsed: 0, interviewsUsed: 0 };
    // Prune older daily keys (keep last 7 days)
    const keys = Object.keys(usageStore.daily).sort();
    while (keys.length > 7) {
      const oldest = keys.shift();
      if (oldest && oldest !== today) delete usageStore.daily[oldest];
    }
    scheduleStoreSave();
  }
  return usageStore.daily[today];
};

const formatAlertTimestamp = (): string => {
  try {
    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const timeStr = now.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${dateStr} às ${timeStr}`;
  } catch {
    return new Date().toISOString();
  }
};

const sendNtfyLimitAlert = (message: string) => {
  if (!NTFY_LIMIT_ALERT_URL) return;
  void (async () => {
    try {
      const response = await fetch(NTFY_LIMIT_ALERT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: message,
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        console.warn(`Alerta ntfy retornou status ${response.status}`);
      }
    } catch (err) {
      console.warn('Falha ao enviar alerta de limite para ntfy (ignorado):', err);
    }
  })();
};

const notifyVisitorLimitOnce = (visitor: VisitorUsageRecord, kind: 'jobs' | 'resumes') => {
  if (kind === 'jobs') {
    if (visitor.jobsUsed < VISITOR_MAX_JOBS || visitor.jobsLimitAlertSent) return;
    visitor.jobsLimitAlertSent = true;
    scheduleStoreSave();
    sendNtfyLimitAlert(
      `GeneratorJob: um visitante atingiu o limite de gerações de vagas do teste gratuito em ${formatAlertTimestamp()}`
    );
    return;
  }

  if (visitor.resumesUsed < VISITOR_MAX_RESUMES || visitor.resumesLimitAlertSent) return;
  visitor.resumesLimitAlertSent = true;
  scheduleStoreSave();
  sendNtfyLimitAlert(
    `GeneratorJob: um visitante atingiu o limite de análises do teste gratuito em ${formatAlertTimestamp()}`
  );
};

const notifyDailyLimitOnce = (daily: DailyGlobalRecord, kind: 'jobs' | 'resumes' | 'interviews') => {
  if (kind === 'jobs') {
    if (daily.jobsUsed < DAILY_GLOBAL_MAX_JOBS || daily.jobsLimitAlertSent) return;
    daily.jobsLimitAlertSent = true;
    scheduleStoreSave();
    sendNtfyLimitAlert(
      `GeneratorJob: o teto diário global de gerações de vagas foi atingido em ${formatAlertTimestamp()}`
    );
    return;
  }

  if (kind === 'resumes') {
    if (daily.resumesUsed < DAILY_GLOBAL_MAX_RESUMES || daily.resumesLimitAlertSent) return;
    daily.resumesLimitAlertSent = true;
    scheduleStoreSave();
    sendNtfyLimitAlert(
      `GeneratorJob: o teto diário global de análises de currículos foi atingido em ${formatAlertTimestamp()}`
    );
    return;
  }

  if (daily.interviewsUsed < DAILY_GLOBAL_MAX_INTERVIEWS || daily.interviewsLimitAlertSent) return;
  daily.interviewsLimitAlertSent = true;
  scheduleStoreSave();
  sendNtfyLimitAlert(
    `GeneratorJob: o teto diário global de roteiros de entrevista foi atingido em ${formatAlertTimestamp()}`
  );
};

const signVisitorId = (visitorId: string): string => {
  const sig = crypto.createHmac('sha256', VISITOR_TOKEN_SECRET).update(visitorId).digest('hex');
  return `${visitorId}.${sig}`;
};

const verifyVisitorToken = (rawToken: string | undefined): string | null => {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0) return null;
  const visitorId = rawToken.slice(0, dotIdx);
  const sig = rawToken.slice(dotIdx + 1);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitorId)) {
    return null;
  }
  if (!/^[0-9a-f]{64}$/i.test(sig)) {
    return null;
  }
  const expectedSig = crypto.createHmac('sha256', VISITOR_TOKEN_SECRET).update(visitorId).digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length) return null;
  return crypto.timingSafeEqual(sigBuf, expectedBuf) ? visitorId : null;
};

const getCookieValue = (req: Request, name: string): string | undefined => {
  const header = req.headers.cookie;
  if (!header) return undefined;
  const parts = header.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return part.slice(eqIdx + 1).trim();
      }
    }
  }
  return undefined;
};

const SESSION_COOKIE_NAME = 'gj_session';
const getSessionCompanyId = (req: Request): string | null =>
  parseSessionToken(getCookieValue(req, SESSION_COOKIE_NAME));

const setSessionCookie = (req: Request, res: Response, token: string | null) => {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${token ? encodeURIComponent(token) : ''}`,
    'Path=/',
    `Max-Age=${token ? 2592000 : 0}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  // append: permite mais de um cookie na mesma resposta (ex.: sessão +
  // limpeza do cookie de state do login com Google).
  res.append('Set-Cookie', attrs.join('; '));
};

const setVisitorCookie = (req: Request, res: Response, token: string) => {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieAttrs = [
    `${VISITOR_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'Max-Age=2592000',
    'HttpOnly',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', cookieAttrs.join('; '));
};

const resolveVisitor = (req: Request, res: Response) => {
  const cookieToken = getCookieValue(req, VISITOR_COOKIE_NAME);
  const headerToken = req.get('x-visitor-token') || undefined;

  let visitorId = verifyVisitorToken(cookieToken);
  let hasValidCookie = Boolean(visitorId);

  if (!visitorId) {
    visitorId = verifyVisitorToken(headerToken);
  }

  let tokenToUse: string;
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    tokenToUse = signVisitorId(visitorId);
    hasValidCookie = false;
  } else {
    tokenToUse = signVisitorId(visitorId);
  }

  if (!usageStore.visitors[visitorId]) {
    const now = Date.now();
    usageStore.visitors[visitorId] = {
      jobsUsed: 0,
      resumesUsed: 0,
      createdAt: now,
      updatedAt: now,
    };
    scheduleStoreSave();
  }

  if (!hasValidCookie) {
    setVisitorCookie(req, res, tokenToUse);
  }

  return {
    visitorId,
    visitorRecord: usageStore.visitors[visitorId],
    visitorToken: tokenToUse,
  };
};

const buildUsageStatus = (visitor: VisitorUsageRecord) => {
  const daily = getDailyRecord();
  const dailyJobsRemaining = Math.max(0, DAILY_GLOBAL_MAX_JOBS - daily.jobsUsed);
  const dailyResumesRemaining = Math.max(0, DAILY_GLOBAL_MAX_RESUMES - daily.resumesUsed);
  return {
    jobsUsed: visitor.jobsUsed,
    jobsLimit: VISITOR_MAX_JOBS,
    jobsRemaining: Math.max(0, VISITOR_MAX_JOBS - visitor.jobsUsed),
    resumesUsed: visitor.resumesUsed,
    resumesLimit: VISITOR_MAX_RESUMES,
    resumesRemaining: Math.max(0, VISITOR_MAX_RESUMES - visitor.resumesUsed),
    dailyJobsRemaining,
    dailyResumesRemaining,
    globalDailyCapReached: dailyJobsRemaining === 0 && dailyResumesRemaining === 0,
  };
};

const cleanupExpiredBatches = () => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [key, batch] of activeJobBatches.entries()) {
    if (batch.createdAt < cutoff) {
      activeJobBatches.delete(key);
    }
  }
};

const reserveJobSlot = (
  visitorId: string,
  visitor: VisitorUsageRecord,
  rawBatchId: unknown,
  part: 'description' | 'post'
):
  | { ok: true; batchKey: string }
  | { ok: false; status: number; code: 'TRIAL_LIMIT_REACHED' | 'DAILY_LIMIT_REACHED' | 'INVALID_BATCH'; error: string } => {
  cleanupExpiredBatches();
  const daily = getDailyRecord();
  const validBatchId =
    typeof rawBatchId === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(rawBatchId) ? rawBatchId : null;

  if (validBatchId) {
    const existing = activeJobBatches.get(validBatchId);
    if (existing && !existing.refunded) {
      if (existing.visitorId !== visitorId) {
        return {
          ok: false,
          status: 403,
          code: 'INVALID_BATCH',
          error: 'Sessão de geração inválida para este visitante.',
        };
      }
      if (part === 'description' && !existing.hasDescription) {
        existing.hasDescription = true;
        return { ok: true, batchKey: validBatchId };
      }
      if (part === 'post' && !existing.hasPost) {
        existing.hasPost = true;
        return { ok: true, batchKey: validBatchId };
      }
    }
  }

  if (visitor.jobsUsed >= VISITOR_MAX_JOBS) {
    notifyVisitorLimitOnce(visitor, 'jobs');
    return {
      ok: false,
      status: 429,
      code: 'TRIAL_LIMIT_REACHED',
      error: 'Seu teste gratuito para geração de vagas terminou.',
    };
  }

  if (daily.jobsUsed >= DAILY_GLOBAL_MAX_JOBS) {
    notifyDailyLimitOnce(daily, 'jobs');
    return {
      ok: false,
      status: 429,
      code: 'DAILY_LIMIT_REACHED',
      error: 'O limite diário global de geração de vagas foi atingido para proteger a cota da API.',
    };
  }

  visitor.jobsUsed += 1;
  visitor.updatedAt = Date.now();
  daily.jobsUsed += 1;
  scheduleStoreSave();

  const batchKey = validBatchId && !activeJobBatches.has(validBatchId) ? validBatchId : crypto.randomUUID();
  activeJobBatches.set(batchKey, {
    visitorId,
    hasDescription: part === 'description',
    hasPost: part === 'post',
    descriptionDone: false,
    descriptionOk: false,
    postDone: false,
    postOk: false,
    refunded: false,
    createdAt: Date.now(),
  });

  return { ok: true, batchKey };
};

const finalizeJobPart = (
  batchKey: string,
  visitor: VisitorUsageRecord,
  part: 'description' | 'post',
  succeeded: boolean
) => {
  const batch = activeJobBatches.get(batchKey);
  if (!batch) return;
  if (part === 'description') {
    batch.descriptionDone = true;
    batch.descriptionOk = succeeded;
  } else {
    batch.postDone = true;
    batch.postOk = succeeded;
  }

  const daily = getDailyRecord();
  if (succeeded) {
    notifyVisitorLimitOnce(visitor, 'jobs');
    notifyDailyLimitOnce(daily, 'jobs');
  }

  const anySucceeded = batch.descriptionOk || batch.postOk;
  const descFinished = !batch.hasDescription || batch.descriptionDone;
  const postFinished = !batch.hasPost || batch.postDone;

  if (!anySucceeded && descFinished && postFinished && !batch.refunded) {
    batch.refunded = true;
    visitor.jobsUsed = Math.max(0, visitor.jobsUsed - 1);
    visitor.updatedAt = Date.now();
    daily.jobsUsed = Math.max(0, daily.jobsUsed - 1);
    activeJobBatches.delete(batchKey);
    scheduleStoreSave();
  }
};

// IA via camada de provedor (ai/provider.ts): Gemini por padrão,
// outro provedor por variável de ambiente, e fallback sem IA nos
// endpoints quando o provedor falha/estoura cota.
async function generateWithFallback(params: {
  contents: any;
  config?: any;
  abortSignal?: AbortSignal;
}): Promise<{ text: string }> {
  const text = await generateAI({
    contents: params.contents,
    responseSchema: params.config?.responseSchema,
    temperature: params.config?.temperature,
    abortSignal: params.abortSignal,
  });
  return { text };
}

const AI_FALLBACK_NOTICE =
  'A IA está indisponível no momento, então este resultado foi gerado automaticamente sem IA (modelo pronto/regras). Revise antes de usar.';

const cleanJson = (text: string): string => {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
};

// API: Get Trial Usage Status
app.get('/api/usage', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const { visitorRecord, visitorToken } = resolveVisitor(req, res);
  return res.json({
    usage: buildUsageStatus(visitorRecord),
    visitorToken,
  });
});

// API: Generate Job Description
app.post('/api/jobs/generate', async (req: Request, res: Response) => {
  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const { visitorId, visitorRecord } = resolveVisitor(req, res);
  let reservedBatchKey: string | null = null;

  try {
    const { title, seniority, companyName, companyInfo, keywords, location, salary, workModel, batchId } = req.body;
    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Título do cargo é obrigatório' });
    }

    const reservation = reserveJobSlot(visitorId, visitorRecord, batchId, 'description');
    if ('error' in reservation) {
      return res.status(reservation.status).json({
        error: reservation.error,
        code: reservation.code,
        resource: 'jobs',
        usage: buildUsageStatus(visitorRecord),
      });
    }
    reservedBatchKey = reservation.batchKey;

    const cleanTitle = String(title).trim();
    const cleanSeniority = String(seniority || '').trim();
    const cleanCompanyName = String(companyName || '').trim().slice(0, 120);
    const cleanKeywords = String(keywords || '').trim();
    const cleanCompanyInfo = String(companyInfo || '').trim();
    const cleanLocation = String(location || '').trim();
    const cleanSalary = String(salary || '').trim();
    const cleanWorkModel = String(workModel || '').trim();

    let parsed: any;
    let usedAiFallback = false;
    try {
    const response = await generateWithFallback({
      abortSignal: abortController.signal,
      contents: `Gere uma descrição de vaga estruturada em Português usando EXCLUSIVAMENTE as informações fornecidas no formulário abaixo.

REGRAS OBRIGATÓRIAS:
1. USE SOMENTE AS INFORMAÇÕES FORNECIDAS: Não invente, não presuma e não acrescente exigências, ferramentas, tecnologias, idiomas, formação, números (anos de experiência, valores, prazos), porte/tamanho de empresa ou condições de trabalho (remoto, híbrido, presencial, CLT, PJ, salário, local, horário) que não estejam explicitamente informados nos dados abaixo.
2. REQUISITOS CONTINUAM COMO REQUISITOS: Tudo o que foi informado como requisito, stack ou atributo obrigatório (incluindo tecnologias e atributos listados em "Stack / Atributos" ou exigências descritas em "Sobre a Empresa & Cultura") deve ir para "requirements" (Requisitos). NUNCA rebaixe ou mova um requisito pedido para "niceToHave" (Diferenciais). Só preencha "niceToHave" se o formulário indicar explicitamente algo como diferencial ou desejável.
3. OMITA O QUE NÃO FOI INFORMADO: Se alguma informação estiver faltando no formulário (como responsabilidades, diferenciais, benefícios, empresa, local, salário, modelo de trabalho ou departamento), NÃO invente itens para preencher a seção — retorne array vazio [] para listas não informadas ou string vazia "" para "department".
4. RESUMO ("summary"): Escreva um resumo objetivo e direto usando apenas o cargo, nível e informações realmente fornecidas no formulário (incluindo Empresa, Local, Salário e Modelo de trabalho caso tenham sido informados), sem inventar cultura, missão ou porte da empresa.

DADOS DO FORMULÁRIO:
- Título Profissional: ${cleanTitle}
- Nível: ${cleanSeniority || 'Não informado'}
- Empresa: ${cleanCompanyName || 'Não informado'}
- Local: ${cleanLocation || 'Não informado'}
- Modelo de trabalho: ${cleanWorkModel || 'Não informado'}
- Salário: ${cleanSalary || 'Não informado'}
- Stack / Atributos informados: ${cleanKeywords || 'Não informado'}
- Sobre a Empresa & Cultura: ${cleanCompanyInfo || 'Não informado'}`,
      config: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            seniority: { type: Type.STRING },
            department: { type: Type.STRING },
            summary: { type: Type.STRING },
            responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
            requirements: { type: Type.ARRAY, items: { type: Type.STRING } },
            niceToHave: { type: Type.ARRAY, items: { type: Type.STRING } },
            benefits: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'seniority', 'summary'],
        },
      },
    });

    parsed = JSON.parse(cleanJson(response.text || '{}'));
    } catch (aiErr: any) {
      if (abortController.signal.aborted || aiErr?.name === 'AbortError') throw aiErr;
      console.warn('IA indisponível, usando template de vaga:', aiErr?.message || aiErr);
      parsed = templateJobDescription({
        title: cleanTitle, seniority: cleanSeniority, companyName: cleanCompanyName,
        companyInfo: cleanCompanyInfo, keywords: cleanKeywords,
        location: cleanLocation, salary: cleanSalary, workModel: cleanWorkModel,
      });
      usedAiFallback = true;
    }
    if (reservedBatchKey) finalizeJobPart(reservedBatchKey, visitorRecord, 'description', true);

    const finalTitle = parsed.title || cleanTitle;
    const finalSeniority = parsed.seniority || cleanSeniority || 'Pleno';
    const department = typeof parsed.department === 'string' ? parsed.department.trim() : '';
    const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
    const responsibilities: string[] = Array.isArray(parsed.responsibilities)
      ? parsed.responsibilities.filter(Boolean)
      : [];
    const requirements: string[] = Array.isArray(parsed.requirements)
      ? parsed.requirements.filter(Boolean)
      : [];
    const niceToHave: string[] = Array.isArray(parsed.niceToHave)
      ? parsed.niceToHave.filter(Boolean)
      : [];
    const benefits: string[] = Array.isArray(parsed.benefits)
      ? parsed.benefits.filter(Boolean)
      : [];

    const publicId = crypto.randomBytes(12).toString('base64url');
    const jobTextParts = [
      `Cargo: ${finalTitle} (${finalSeniority})`,
      cleanCompanyName ? `Empresa: ${cleanCompanyName}` : '',
      cleanLocation ? `Local: ${cleanLocation}` : '',
      cleanWorkModel ? `Modelo de trabalho: ${cleanWorkModel}` : '',
      cleanSalary ? `Salário: ${cleanSalary}` : '',
      summary ? `Resumo: ${summary}` : '',
      responsibilities.length ? `Responsabilidades:\n- ${responsibilities.join('\n- ')}` : '',
      requirements.length ? `Requisitos:\n- ${requirements.join('\n- ')}` : '',
      niceToHave.length ? `Diferenciais:\n- ${niceToHave.join('\n- ')}` : '',
      benefits.length ? `Benefícios:\n- ${benefits.join('\n- ')}` : '',
    ].filter(Boolean);

    applicationsStore.publicJobs[publicId] = {
      publicId,
      ownerVisitorId: visitorId,
      title: finalTitle,
      seniority: finalSeniority,
      ...(cleanCompanyName ? { companyName: cleanCompanyName } : {}),
      jobText: jobTextParts.join('\n\n'),
      createdAt: Date.now(),
    };
    scheduleApplicationsSave();

    const companyId = getSessionCompanyId(req);
    if (companyId) {
      addHistory(companyId, 'job', finalTitle, {
        publicId, title: finalTitle, seniority: finalSeniority, department,
        summary, responsibilities, requirements, niceToHave, benefits,
        generatedBy: usedAiFallback ? 'template' : 'ai',
      }).catch((e) => console.warn('Falha ao salvar histórico:', e?.message || e));
    }

    return res.json({
      ...(usedAiFallback ? { generatedBy: 'template', aiNotice: AI_FALLBACK_NOTICE } : { generatedBy: 'ai' }),
      publicId,
      title: finalTitle,
      seniority: finalSeniority,
      ...(cleanCompanyName ? { companyName: cleanCompanyName } : {}),
      department,
      summary,
      responsibilities,
      requirements,
      niceToHave,
      benefits,
      ...(cleanLocation ? { location: cleanLocation } : {}),
      ...(cleanSalary ? { salary: cleanSalary } : {}),
      ...(cleanWorkModel ? { workModel: cleanWorkModel } : {}),
    });
  } catch (error: any) {
    if (reservedBatchKey) finalizeJobPart(reservedBatchKey, visitorRecord, 'description', false);
    if (abortController.signal.aborted || error?.name === 'AbortError') {
      return res.status(499).end();
    }
    console.error('Error generating job description:', error);
    return res.status(500).json({
      error: error?.message || 'Falha ao gerar descrição da vaga com IA',
    });
  }
});

const sanitizePlainTextPost = (rawText: string, jobLink?: string): string => {
  let text = rawText.trim();

  // Strip wrapping code fences if any
  if (text.startsWith('```')) {
    text = text.replace(/^```[a-zA-Z]*\s*\n?/, '').replace(/\n?```$/, '');
  }

  // Strip common conversational intro lines (e.g. "Aqui está uma sugestão de post:")
  text = text.replace(
    /^(?:aqui est[áa]|segue|claro|com certeza|abaixo est[áa]|sugest[ãa]o de post|ótima escolha)[^\n]*:\s*\n+/i,
    ''
  );

  // Convert Markdown links [label](url) to plain text
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|www\.[^\s)]+)\)/gi, (_m, label, url) => {
    const cleanLabel = String(label).trim();
    const cleanUrl = String(url).trim();
    return cleanLabel === cleanUrl ? cleanUrl : `${cleanLabel}: ${cleanUrl}`;
  });

  // Remove bold/underline markdown (**text**, __text__)
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '$1');
  text = text.replace(/__([^_\n]+)__/g, '$1');

  // Remove italic markdown (*text*, _text_) without breaking hashtags/URLs
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/gm, '$1$2');
  text = text.replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/gm, '$1$2');

  // Remove inline code backticks
  text = text.replace(/`([^`\n]+)`/g, '$1');

  // Process line by line for horizontal rules, headings, and bullet asterisks
  const lines = text
    .split('\n')
    .filter((line) => !/^\s*([-*_]){3,}\s*$/.test(line))
    .map((line) => {
      let cleaned = line.replace(/^\s*#{1,6}\s+/, '');
      cleaned = cleaned.replace(/^(\s*)\*\s+/, '$1- ');
      return cleaned;
    });

  text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  // Ensure real link is present if provided
  if (jobLink && !text.includes(jobLink)) {
    text = `${text}\n\nCandidate-se: ${jobLink}`;
  }

  return text;
};

// API: Generate LinkedIn Post
app.post('/api/jobs/linkedin-post', async (req: Request, res: Response) => {
  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  const { visitorId, visitorRecord } = resolveVisitor(req, res);
  let reservedBatchKey: string | null = null;

  try {
    const { form, job, batchId } = req.body;
    const title = String(form?.title ?? job?.title ?? '').trim();
    const seniority = String(form?.seniority ?? job?.seniority ?? '').trim();
    const companyName = String(form?.companyName ?? job?.companyName ?? '').trim().slice(0, 120);
    const keywords = String(form?.keywords ?? job?.keywords ?? '').trim();
    const companyInfo = String(form?.companyInfo ?? '').trim();
    const jobLink = String(form?.jobLink ?? job?.jobLink ?? '').trim();
    const location = String(form?.location ?? job?.location ?? '').trim();
    const salary = String(form?.salary ?? job?.salary ?? '').trim();
    const workModel = String(form?.workModel ?? job?.workModel ?? '').trim();

    if (!title) {
      return res.status(400).json({ error: 'Dados da vaga são obrigatórios' });
    }

    const reservation = reserveJobSlot(visitorId, visitorRecord, batchId, 'post');
    if ('error' in reservation) {
      return res.status(reservation.status).json({
        error: reservation.error,
        code: reservation.code,
        resource: 'jobs',
        usage: buildUsageStatus(visitorRecord),
      });
    }
    reservedBatchKey = reservation.batchKey;

    const linkInstruction = jobLink
      ? `LINK DA VAGA INFORMADO: ${jobLink}
- Como o link foi informado, inclua exatamente esta URL real (${jobLink}) no post como texto puro (sem colchetes ou parênteses de Markdown).`
      : `LINK DA VAGA: NÃO INFORMADO.
- Como nenhum link foi informado, NÃO mencione a palavra "link", NÃO sugira "link na bio", "link nos comentários", "acesse o link" e NÃO coloque placeholders como [link] ou URLs fictícias.`;

    const response = await generateWithFallback({
      abortSignal: abortController.signal,
      contents: `Escreva um post para LinkedIn em Português divulgando a vaga abaixo.

REGRAS OBRIGATÓRIAS DE FORMATO:
1. Retorne SOMENTE o texto puro do post, pronto para copiar e colar no LinkedIn.
2. NÃO escreva nenhuma frase introdutória ou explicativa (como "Aqui está uma sugestão de post", "Claro!", "Segue:", etc.) nem comentários finais. Comece diretamente pelo texto do post.
3. NÃO use nenhum tipo de formatação Markdown: proibido usar ** (negrito), * (itálico ou asteriscos de lista), _ (sublinhado/itálico), --- (traços divisores), # seguido de espaço (títulos), crases ou links [texto](url). Para listas, use apenas hífen simples (-) se necessário.

REGRAS OBRIGATÓRIAS DE CONTEÚDO (FIDELIDADE ESTRITA AO FORMULÁRIO):
1. Use EXCLUSIVAMENTE as informações fornecidas nos campos do formulário abaixo.
2. NÃO invente, NÃO deduza e NÃO acrescente nenhum benefício (ex: plano de saúde, vale-refeição, gympass, day-off), condição de trabalho (ex: remoto, híbrido, presencial, CLT, PJ, salário, local, horário flexível) ou exigência/requisito (ex: inglês, graduação, anos de experiência, ferramentas não citadas) que não esteja explicitamente escrito nos campos abaixo.
3. Inclua no post os dados de Empresa, Local, Modelo de trabalho e Salário que estiverem preenchidos abaixo; se algum estiver como "Não informado", não o mencione nem o invente.
4. Se houver benefícios informados no texto do formulário, inclua todos os benefícios informados com clareza no post. Se nenhum benefício foi informado, não crie seção nem mencione benefícios.
5. ${linkInstruction}

DADOS DO FORMULÁRIO DA VAGA:
- Título Profissional: ${title}
- Nível: ${seniority || 'Não informado'}
- Empresa: ${companyName || 'Não informado'}
- Local: ${location || 'Não informado'}
- Modelo de trabalho: ${workModel || 'Não informado'}
- Salário: ${salary || 'Não informado'}
- Stack / Atributos informados: ${keywords || 'Não informado'}
- Sobre a Empresa & Cultura (inclui diferenciais/benefícios informados): ${companyInfo || 'Não informado'}`,
      config: {
        temperature: 0.2,
      },
    });

    const sanitizedPost = sanitizePlainTextPost(response.text || '', jobLink || undefined);
    if (reservedBatchKey) finalizeJobPart(reservedBatchKey, visitorRecord, 'post', true);
    return res.json({ post: sanitizedPost, generatedBy: 'ai' });
  } catch (error: any) {
    if (abortController.signal.aborted || error?.name === 'AbortError') {
      if (reservedBatchKey) finalizeJobPart(reservedBatchKey, visitorRecord, 'post', false);
      return res.status(499).end();
    }
    console.warn('IA indisponível, usando template de post:', error?.message || error);
    if (reservedBatchKey) finalizeJobPart(reservedBatchKey, visitorRecord, 'post', true);
    const { form, job } = req.body || {};
    const post = templateLinkedinPost({
      title: String(form?.title ?? job?.title ?? 'Vaga aberta'),
      seniority: String(form?.seniority ?? job?.seniority ?? ''),
      companyName: String(form?.companyName ?? job?.companyName ?? ''),
      keywords: String(form?.keywords ?? job?.keywords ?? ''),
      location: String(form?.location ?? job?.location ?? ''),
      salary: String(form?.salary ?? job?.salary ?? ''),
      workModel: String(form?.workModel ?? job?.workModel ?? ''),
      jobLink: String(form?.jobLink ?? job?.jobLink ?? '') || undefined,
    });
    return res.json({ post, generatedBy: 'template', aiNotice: AI_FALLBACK_NOTICE });
  }
});

const runResumeAnalysisAI = async (params: {
  jobText: string;
  resumeText?: string;
  pdfBase64?: string;
}) => {
  const promptHeader = `Atue como um Especialista Sênior em Recrutamento & Seleção (Tech Recruiter).
Compare minuciosamente o currículo fornecido com a descrição da vaga e retorne a análise em Português no formato JSON estruturado.

REGRAS OBRIGATÓRIAS:
1. matchPercentage: score numérico de 0 a 100 refletindo a aderência real aos requisitos da vaga.
2. strengths: liste os pontos fortes do candidato em relação à vaga com base apenas no que consta no currículo.
3. gaps: liste as lacunas e requisitos da vaga não comprovados ou ausentes no currículo.
4. evidenceExcerpts: extraia trechos literais e exatos (citações curtas copiadas diretamente do texto do currículo) que sustentam sua avaliação de pontos fortes ou lacunas. NÃO invente nem parafraseie trechos como se fossem citações; copie frases/trechos reais do currículo.
5. recommendation: parecer executivo objetivo sobre a aderência do candidato.
6. suggestedQuestions: perguntas práticas de entrevista para investigar as lacunas identificadas.

VAGA:
${params.jobText}`;

  const contents = params.pdfBase64
    ? [
        { text: `${promptHeader}\n\nCURRÍCULO DO CANDIDATO (PDF ANEXO):` },
        { inlineData: { mimeType: 'application/pdf', data: params.pdfBase64 } },
      ]
    : `${promptHeader}\n\nCURRÍCULO DO CANDIDATO:\n${params.resumeText || ''}`;

  let response: { text: string };
  try {
    response = await generateWithFallback({
    contents,
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          matchPercentage: {
            type: Type.NUMBER,
            description: 'Percentual de compatibilidade de 0 a 100',
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Pontos fortes do candidato em relação à vaga',
          },
          gaps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Lacunas em relação aos requisitos da vaga',
          },
          evidenceExcerpts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Trechos literais do currículo que sustentam a avaliação',
          },
          recommendation: {
            type: Type.STRING,
            description: 'Parecer executivo do recrutador',
          },
          suggestedQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Perguntas recomendadas para testar as lacunas',
          },
        },
        required: ['matchPercentage', 'strengths', 'gaps', 'evidenceExcerpts', 'recommendation'],
      },
    },
  });

  } catch (aiErr: any) {
    if (!params.resumeText) throw aiErr;
    console.warn('IA indisponível, usando análise por regras:', aiErr?.message || aiErr);
    return {
      ...ruleBasedResumeAnalysis(params.jobText, params.resumeText),
      generatedBy: 'rules' as const,
      aiNotice: AI_FALLBACK_NOTICE,
    };
  }
  const parsed = JSON.parse(cleanJson(response.text || '{}'));
  return {
    generatedBy: 'ai' as const,
    matchPercentage:
      typeof parsed.matchPercentage === 'number'
        ? Math.max(0, Math.min(100, Math.round(parsed.matchPercentage)))
        : 0,
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter(Boolean) : [],
    gaps: Array.isArray(parsed.gaps) ? parsed.gaps.filter(Boolean) : [],
    evidenceExcerpts: Array.isArray(parsed.evidenceExcerpts) ? parsed.evidenceExcerpts.filter(Boolean) : [],
    recommendation: typeof parsed.recommendation === 'string' ? parsed.recommendation : '',
    suggestedQuestions: Array.isArray(parsed.suggestedQuestions) ? parsed.suggestedQuestions.filter(Boolean) : [],
  };
};

// API: Analyze Resume
app.post('/api/resumes/analyze', async (req: Request, res: Response) => {
  const { visitorRecord } = resolveVisitor(req, res);
  let reserved = false;

  try {
    const { jobText, resumeText } = req.body;
    if (!jobText || !resumeText) {
      return res.status(400).json({ error: 'Descrição da vaga e currículo são obrigatórios' });
    }

    const daily = getDailyRecord();
    if (visitorRecord.resumesUsed >= VISITOR_MAX_RESUMES) {
      notifyVisitorLimitOnce(visitorRecord, 'resumes');
      return res.status(429).json({
        error: 'Seu teste gratuito para análise de currículos terminou.',
        code: 'TRIAL_LIMIT_REACHED',
        resource: 'resumes',
        usage: buildUsageStatus(visitorRecord),
      });
    }
    if (daily.resumesUsed >= DAILY_GLOBAL_MAX_RESUMES) {
      notifyDailyLimitOnce(daily, 'resumes');
      return res.status(429).json({
        error: 'O limite diário global de análises foi atingido para proteger a cota da API.',
        code: 'DAILY_LIMIT_REACHED',
        resource: 'resumes',
        usage: buildUsageStatus(visitorRecord),
      });
    }

    visitorRecord.resumesUsed += 1;
    visitorRecord.updatedAt = Date.now();
    daily.resumesUsed += 1;
    reserved = true;
    scheduleStoreSave();

    const analysis = await runResumeAnalysisAI({
      jobText: String(jobText),
      resumeText: String(resumeText),
    });
    const companyId = getSessionCompanyId(req);
    if (companyId) {
      addHistory(companyId, 'analysis', `Análise de currículo (${analysis.matchPercentage}%)`, analysis)
        .catch((e) => console.warn('Falha ao salvar histórico:', e?.message || e));
    }
    notifyVisitorLimitOnce(visitorRecord, 'resumes');
    notifyDailyLimitOnce(daily, 'resumes');
    return res.json(analysis);
  } catch (error: any) {
    if (reserved) {
      const daily = getDailyRecord();
      visitorRecord.resumesUsed = Math.max(0, visitorRecord.resumesUsed - 1);
      visitorRecord.updatedAt = Date.now();
      daily.resumesUsed = Math.max(0, daily.resumesUsed - 1);
      scheduleStoreSave();
    }
    console.error('Error analyzing resume:', error);
    return res.status(500).json({
      error: error?.message || 'Falha ao analisar currículo',
    });
  }
});

// Public Application Links: Upload, Validation, Anti-Spam, & Owner-Scoped Ranking Sync
const PUBLIC_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_FILE_BYTES,
    files: 1,
  },
});

const handleResumeUpload = (req: Request, res: Response, next: NextFunction) => {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  resumeUpload.single('resumeFile')(req, res, (err: any) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'O arquivo de currículo deve ter no máximo 5 MB.' });
    }
    return res.status(400).json({ error: 'Não foi possível processar o arquivo enviado. Use PDF, DOC ou DOCX até 5 MB.' });
  });
};

const checkPublicApplyIpLimit = (req: Request): boolean => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowStart = now - 60 * 60 * 1000;
  const recent = (publicApplyIpHits.get(ip) || []).filter((ts) => ts > windowStart);
  if (recent.length >= PUBLIC_APPLY_HOURLY_IP_LIMIT) {
    publicApplyIpHits.set(ip, recent);
    return false;
  }
  recent.push(now);
  publicApplyIpHits.set(ip, recent);
  if (publicApplyIpHits.size > 5000) {
    for (const [key, timestamps] of publicApplyIpHits.entries()) {
      const valid = timestamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) publicApplyIpHits.delete(key);
      else publicApplyIpHits.set(key, valid);
    }
  }
  return true;
};

const hasMagicBytes = (buffer: Buffer, ext: '.pdf' | '.doc' | '.docx'): boolean => {
  if (ext === '.pdf') {
    return buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  if (ext === '.doc') {
    const oleMagic = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    return buffer.length >= 8 && oleMagic.every((b, idx) => buffer[idx] === b);
  }
  return false;
};

const extractResumePayload = async (
  file: Express.Multer.File
): Promise<{ resumeText?: string; pdfBase64?: string; fileName: string }> => {
  if (!file || !file.buffer || file.size === 0) {
    throw new Error('O arquivo enviado está vazio.');
  }
  if (file.size > MAX_RESUME_FILE_BYTES) {
    throw new Error('O arquivo de currículo deve ter no máximo 5 MB.');
  }

  const rawName = path.basename(file.originalname || 'curriculo');
  const safeFileName = rawName.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'curriculo';
  const ext = path.extname(rawName).toLowerCase();

  if (ext !== '.pdf' && ext !== '.doc' && ext !== '.docx') {
    throw new Error('Formato não suportado. Envie um arquivo PDF, DOC ou DOCX.');
  }

  if (!hasMagicBytes(file.buffer, ext)) {
    throw new Error('O conteúdo do arquivo não corresponde ao formato esperado (PDF, DOC ou DOCX).');
  }

  if (ext === '.pdf') {
    try {
      const { text } = await extractText(new Uint8Array(file.buffer), { mergePages: true });
      const cleaned = typeof text === 'string' ? text.trim() : '';
      if (cleaned.length >= 20) {
        return { resumeText: cleaned.slice(0, 30000), fileName: safeFileName };
      }
    } catch (pdfErr) {
      console.warn('PDF text extraction fell back to multimodal:', pdfErr);
    }
    return { pdfBase64: file.buffer.toString('base64'), fileName: safeFileName };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const cleaned = (result.value || '').trim();
    if (cleaned.length < 20) {
      throw new Error('Não foi possível extrair texto legível do arquivo DOCX. Tente colar o texto do currículo.');
    }
    return { resumeText: cleaned.slice(0, 30000), fileName: safeFileName };
  }

  const extractor = new WordExtractor();
  const doc = await extractor.extract(file.buffer);
  const cleaned = (doc.getBody() || '').trim();
  if (cleaned.length < 20) {
    throw new Error('Não foi possível extrair texto legível do arquivo DOC. Tente salvar como PDF/DOCX ou colar o texto.');
  }
  return { resumeText: cleaned.slice(0, 30000), fileName: safeFileName };
};

const isValidContact = (contact: string): boolean => {
  if (!contact || contact.length < 5 || contact.length > 120) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (emailRegex.test(contact)) return true;
  const digits = contact.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 20;
};

// Public: Get Safe Public Job Metadata (no auth, no candidates, no usage counts)
app.get('/api/public/jobs/:publicId', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const publicId = String(req.params.publicId || '');
  if (!PUBLIC_ID_REGEX.test(publicId)) {
    return res.status(404).json({ error: 'Vaga não encontrada.' });
  }
  const job = applicationsStore.publicJobs[publicId];
  if (!job) {
    return res.status(404).json({ error: 'Vaga não encontrada ou link inválido.' });
  }
  return res.json({
    publicId: job.publicId,
    title: job.title,
    seniority: job.seniority,
    ...(job.companyName ? { companyName: job.companyName } : {}),
  });
});

// Public: Submit Candidate Application
app.post('/api/public/jobs/:publicId/apply', handleResumeUpload, async (req: Request, res: Response) => {
  try {
    if (!checkPublicApplyIpLimit(req)) {
      return res.status(429).json({
        error: 'Muitas candidaturas enviadas deste endereço recentemente. Tente novamente mais tarde.',
      });
    }

    const publicId = String(req.params.publicId || '');
    if (!PUBLIC_ID_REGEX.test(publicId)) {
      return res.status(404).json({ error: 'Vaga não encontrada.' });
    }
    const publicJob = applicationsStore.publicJobs[publicId];
    if (!publicJob) {
      return res.status(404).json({ error: 'Vaga não encontrada ou link inválido.' });
    }

    const fullName = String(req.body?.fullName || '').trim().slice(0, 120);
    const contact = String(req.body?.contact || '').trim().slice(0, 120);
    const pastedText = String(req.body?.resumeText || '').trim();

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Informe seu nome completo.' });
    }
    if (!isValidContact(contact)) {
      return res.status(400).json({ error: 'Informe um WhatsApp (com DDD) ou e-mail válido para contato.' });
    }

    let extracted: { resumeText?: string; pdfBase64?: string; fileName?: string };
    if (req.file) {
      try {
        extracted = await extractResumePayload(req.file);
      } catch (fileErr: any) {
        return res.status(400).json({
          error: fileErr?.message || 'Arquivo de currículo inválido.',
        });
      }
    } else if (pastedText.length >= 20) {
      extracted = { resumeText: pastedText.slice(0, 30000) };
    } else {
      return res.status(400).json({
        error: 'Envie um arquivo de currículo (PDF, DOC ou DOCX até 5 MB) ou cole o texto completo do seu currículo.',
      });
    }

    if (!usageStore.visitors[publicJob.ownerVisitorId]) {
      const now = Date.now();
      usageStore.visitors[publicJob.ownerVisitorId] = {
        jobsUsed: 0,
        resumesUsed: 0,
        createdAt: now,
        updatedAt: now,
      };
      scheduleStoreSave();
    }

    const ownerVisitor = usageStore.visitors[publicJob.ownerVisitorId];
    const daily = getDailyRecord();
    const appId = crypto.randomUUID();
    const jobTitleLabel = publicJob.seniority
      ? `${publicJob.title} (${publicJob.seniority})`
      : publicJob.title;

    let status: 'processed' | 'pending' = 'pending';
    let pendingReason: 'trial_limit' | 'daily_limit' | 'error' | undefined;
    let analysis: any = {
      matchPercentage: 0,
      strengths: [] as string[],
      gaps: [] as string[],
      evidenceExcerpts: [] as string[],
      recommendation: '',
      suggestedQuestions: [] as string[],
    };

    if (ownerVisitor.resumesUsed >= VISITOR_MAX_RESUMES) {
      notifyVisitorLimitOnce(ownerVisitor, 'resumes');
      status = 'pending';
      pendingReason = 'trial_limit';
      analysis.recommendation =
        'Candidatura recebida, aguardando análise porque o limite de análises do teste gratuito terminou.';
    } else if (daily.resumesUsed >= DAILY_GLOBAL_MAX_RESUMES) {
      notifyDailyLimitOnce(daily, 'resumes');
      status = 'pending';
      pendingReason = 'daily_limit';
      analysis.recommendation =
        'Candidatura recebida, aguardando análise porque o limite diário global foi atingido.';
    } else {
      ownerVisitor.resumesUsed += 1;
      ownerVisitor.updatedAt = Date.now();
      daily.resumesUsed += 1;
      scheduleStoreSave();

      try {
        analysis = await runResumeAnalysisAI({
          jobText: publicJob.jobText,
          resumeText: extracted.resumeText,
          pdfBase64: extracted.pdfBase64,
        });
        status = 'processed';
        notifyVisitorLimitOnce(ownerVisitor, 'resumes');
        notifyDailyLimitOnce(daily, 'resumes');
      } catch (aiErr) {
        console.error('Error auto-analyzing public application:', aiErr);
        ownerVisitor.resumesUsed = Math.max(0, ownerVisitor.resumesUsed - 1);
        ownerVisitor.updatedAt = Date.now();
        daily.resumesUsed = Math.max(0, daily.resumesUsed - 1);
        scheduleStoreSave();

        status = 'pending';
        pendingReason = 'error';
        analysis.recommendation =
          'Candidatura recebida, aguardando análise após instabilidade temporária no processamento.';
      }
    }

    const newRecord: ServerApplicationRecord = {
      id: appId,
      publicJobId: publicJob.publicId,
      ownerVisitorId: publicJob.ownerVisitorId,
      candidateName: fullName,
      contact,
      jobTitle: jobTitleLabel,
      timestamp: Date.now(),
      source: 'Link Público',
      status,
      ...(pendingReason ? { pendingReason } : {}),
      ...(extracted.fileName ? { fileName: extracted.fileName } : {}),
      matchPercentage: analysis.matchPercentage,
      strengths: analysis.strengths,
      gaps: analysis.gaps,
      evidenceExcerpts: analysis.evidenceExcerpts,
      recommendation: analysis.recommendation,
      suggestedQuestions: analysis.suggestedQuestions,
    };

    applicationsStore.applications.unshift(newRecord);
    scheduleApplicationsSave();

    return res.status(201).json({
      ok: true,
      message: 'Candidatura recebida com sucesso!',
    });
  } catch (error: any) {
    console.error('Error submitting public application:', error);
    return res.status(500).json({
      error: 'Ocorreu um erro ao enviar sua candidatura. Tente novamente em instantes.',
    });
  }
});

// Company-Scoped: List Incoming Applications for Current Visitor's Jobs
app.get('/api/applications', (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const { visitorId, visitorRecord } = resolveVisitor(req, res);

  const myApps = applicationsStore.applications
    .filter((appRecord) => appRecord.ownerVisitorId === visitorId)
    .map(({ ownerVisitorId: _ignored, ...rest }) => rest);

  const hasPendingTrialLimit =
    myApps.some((appRecord) => appRecord.status === 'pending' && appRecord.pendingReason === 'trial_limit') ||
    (myApps.some((appRecord) => appRecord.status === 'pending') &&
      visitorRecord.resumesUsed >= VISITOR_MAX_RESUMES);

  return res.json({
    applications: myApps,
    hasPendingTrialLimit,
  });
});

// Company-Scoped: Delete an Application Belonging to Current Visitor
app.delete('/api/applications/:id', (req: Request, res: Response) => {
  const { visitorId } = resolveVisitor(req, res);
  const id = String(req.params.id || '');
  const idx = applicationsStore.applications.findIndex(
    (appRecord) => appRecord.id === id && appRecord.ownerVisitorId === visitorId
  );

  if (idx === -1) {
    return res.status(404).json({ error: 'Candidatura não encontrada.' });
  }

  applicationsStore.applications.splice(idx, 1);
  scheduleApplicationsSave();
  return res.json({ ok: true });
});

// API: Generate Interview Script
app.post('/api/interviews/generate-script', async (req: Request, res: Response) => {
  const { visitorRecord } = resolveVisitor(req, res);
  let reservedDaily = false;

  try {
    const { role, focus } = req.body;
    if (!role) {
      return res.status(400).json({ error: 'Cargo é obrigatório' });
    }

    const daily = getDailyRecord();
    if (daily.interviewsUsed >= DAILY_GLOBAL_MAX_INTERVIEWS) {
      notifyDailyLimitOnce(daily, 'interviews');
      return res.status(429).json({
        error: 'O limite diário global de roteiros foi atingido para proteger a cota da API.',
        code: 'DAILY_LIMIT_REACHED',
        resource: 'interviews',
        usage: buildUsageStatus(visitorRecord),
      });
    }
    daily.interviewsUsed += 1;
    reservedDaily = true;
    scheduleStoreSave();

    const response = await generateWithFallback({
      contents: `Crie um roteiro profissional de entrevista por competências em Português para o cargo de "${role}".
Foco técnico ou competência principal: "${focus || 'Geral do cargo'}".
O roteiro deve conter de 4 a 6 perguntas profundas, mesclando Soft Skills (comportamentais) e Hard Skills (técnicas).
Para cada pergunta, explique a intenção do entrevistador e o que se espera de uma resposta de nível A (evidências de sucesso).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            role: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  question: { type: Type.STRING },
                  intent: { type: Type.STRING },
                  expectedAnswer: { type: Type.STRING },
                },
                required: ['category', 'question', 'intent', 'expectedAnswer'],
              },
            },
          },
          required: ['role', 'questions'],
        },
      },
    });

    const parsed = JSON.parse(cleanJson(response.text || '{}'));
    notifyDailyLimitOnce(daily, 'interviews');
    return res.json({ ...parsed, generatedBy: 'ai' });
  } catch (error: any) {
    console.warn('IA indisponível, usando roteiro modelo:', error?.message || error);
    notifyDailyLimitOnce(daily, 'interviews');
    return res.json({
      ...templateInterviewScript(String(role), focus ? String(focus) : undefined),
      generatedBy: 'template',
      aiNotice: AI_FALLBACK_NOTICE,
    });
  }
});

// ---- Conta da empresa (login simples) + histórico isolado ----
const publicCompany = (c: { id: string; email: string; companyName: string }) => ({
  id: c.id, email: c.email, companyName: c.companyName,
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { email, password, companyName } = req.body || {};
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email))) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    if (!password || String(password).length < 8) {
      return res.status(400).json({ error: 'A senha precisa ter pelo menos 8 caracteres.' });
    }
    if (!companyName || !String(companyName).trim()) {
      return res.status(400).json({ error: 'Informe o nome da empresa.' });
    }
    if (await findCompanyByEmail(String(email))) {
      return res.status(409).json({ error: 'Já existe uma conta com esse e-mail. Faça login.' });
    }
    const company = await createCompany(String(email), String(companyName), String(password));
    setSessionCookie(req, res, createSessionToken(company.id));
    return res.status(201).json({ company: publicCompany(company) });
  } catch (err: any) {
    console.error('Erro no cadastro:', err);
    return res.status(500).json({ error: 'Não foi possível criar a conta agora.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    const company = email ? await findCompanyByEmail(String(email)) : null;
    if (!company || !verifyPassword(String(password || ''), company.passwordHash)) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    }
    setSessionCookie(req, res, createSessionToken(company.id));
    return res.json({ company: publicCompany(company) });
  } catch (err: any) {
    console.error('Erro no login:', err);
    return res.status(500).json({ error: 'Não foi possível entrar agora.' });
  }
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  setSessionCookie(req, res, null);
  return res.json({ ok: true });
});

app.get('/api/auth/me', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const companyId = getSessionCompanyId(req);
  if (!companyId) return res.json({ company: null });
  const company = await findCompanyById(companyId).catch(() => null);
  return res.json({ company: company ? publicCompany(company) : null });
});

// ---- Login com Google (OAuth 2.0 / OpenID Connect) ----
// Sem GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET, o botão some da tela e
// estas rotas respondem com aviso amigável, sem quebrar o site.
const OAUTH_STATE_COOKIE_NAME = 'gj_oauth_state';

app.get('/api/auth/providers', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ google: isGoogleAuthConfigured() });
});

const setOAuthStateCookie = (req: Request, res: Response, value: string | null) => {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${OAUTH_STATE_COOKIE_NAME}=${value ? encodeURIComponent(value) : ''}`,
    'Path=/auth',
    `Max-Age=${value ? 600 : 0}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(isHttps ? ['Secure'] : []),
  ];
  res.append('Set-Cookie', attrs.join('; '));
};

app.get('/auth/google', (req: Request, res: Response) => {
  if (!isGoogleAuthConfigured()) {
    return res.redirect('/app?auth_error=google_nao_configurado');
  }
  const { data, cookieValue } = createOAuthState();
  setOAuthStateCookie(req, res, cookieValue);
  return res.redirect(buildGoogleAuthUrl(googleRedirectUri(req), data));
});

app.get('/auth/google/callback', async (req: Request, res: Response) => {
  const fail = (code: string) => {
    setOAuthStateCookie(req, res, null);
    return res.redirect(`/app?auth_error=${code}`);
  };
  try {
    if (!isGoogleAuthConfigured()) return fail('google_nao_configurado');
    if (req.query.error) return fail('google_cancelado');
    const saved = parseOAuthStateCookie(getCookieValue(req, OAUTH_STATE_COOKIE_NAME));
    const state = String(req.query.state || '');
    const code = String(req.query.code || '');
    if (!saved || !state || state !== saved.state || !code) {
      return fail('google_sessao_invalida');
    }
    const profile = await exchangeCodeForProfile(code, googleRedirectUri(req), saved.nonce);
    // Mesma empresa pelo e-mail verificado: conta Google e conta
    // e-mail/senha com o mesmo e-mail compartilham o histórico.
    const company = await findOrCreateCompanyByGoogleEmail(profile.email, profile.name);
    setOAuthStateCookie(req, res, null);
    setSessionCookie(req, res, createSessionToken(company.id));
    return res.redirect('/app?auth=google_ok');
  } catch (err: any) {
    console.error('Erro no login com Google:', err?.message || err);
    return fail('google_falhou');
  }
});

// Histórico somente da própria empresa logada.
app.get('/api/history', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const companyId = getSessionCompanyId(req);
  if (!companyId) return res.status(401).json({ error: 'Faça login para ver seu histórico.' });
  try {
    const items = await listHistory(companyId);
    return res.json({ items });
  } catch (err: any) {
    console.error('Erro ao listar histórico:', err);
    return res.status(500).json({ error: 'Não foi possível carregar o histórico.' });
  }
});

// Vite Dev Server or Production Static Serving
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    // Página inicial profissional em "/" e o aplicativo em "/app".
    // As rotas /api/* e /candidatura/:id continuam como antes.
    app.get('/', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'landing.html'));
    });
    app.get('/app', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
