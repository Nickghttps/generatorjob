import {
  JobDescription,
  JobFormInput,
  AnalysisResult,
  InterviewScript,
  UsageStatus,
  PublicJobInfo,
  ServerApplicationsResponse,
  MyJob,
  CandidateAnalysis,
} from '../types';
import { currentLang, pick, type Lang } from '../i18n';

// Idioma atual da interface (localStorage 'generatorjob_lang', via i18n).
// Vai em toda chamada ao servidor: header 'x-lang' e, nos POSTs JSON,
// também body.lang — o servidor valida contra pt-BR/pt-PT/en/es.
const langHeaders = (): Record<string, string> => ({ 'x-lang': currentLang() });

type FallbackKey =
  | 'usage' | 'job' | 'post' | 'resume' | 'interview'
  | 'jobNotFound' | 'apply' | 'applications' | 'deleteApplication' | 'error';

const FALLBACK_MESSAGES: Record<Lang, Record<FallbackKey, string>> = {
  'pt-BR': {
    usage: 'Falha ao consultar limites de teste.',
    job: 'Falha ao gerar descrição da vaga.',
    post: 'Falha ao gerar post para LinkedIn.',
    resume: 'Falha ao analisar currículo.',
    interview: 'Falha ao gerar roteiro de entrevista.',
    jobNotFound: 'Vaga não encontrada.',
    apply: 'Não foi possível enviar sua candidatura.',
    applications: 'Falha ao sincronizar candidaturas recebidas.',
    deleteApplication: 'Falha ao excluir candidatura.',
    error: 'Erro',
  },
  'pt-PT': {
    usage: 'Falha ao consultar os limites do teste.',
    job: 'Falha ao gerar a descrição da vaga.',
    post: 'Falha ao gerar a publicação para o LinkedIn.',
    resume: 'Falha ao analisar o currículo.',
    interview: 'Falha ao gerar o guião de entrevista.',
    jobNotFound: 'Vaga não encontrada.',
    apply: 'Não foi possível enviar a sua candidatura.',
    applications: 'Falha ao sincronizar as candidaturas recebidas.',
    deleteApplication: 'Falha ao eliminar a candidatura.',
    error: 'Erro',
  },
  en: {
    usage: 'Failed to check trial limits.',
    job: 'Failed to generate the job description.',
    post: 'Failed to generate the LinkedIn post.',
    resume: 'Failed to analyze the resume.',
    interview: 'Failed to generate the interview script.',
    jobNotFound: 'Job not found.',
    apply: 'Could not send your application.',
    applications: 'Failed to sync received applications.',
    deleteApplication: 'Failed to delete the application.',
    error: 'Error',
  },
  es: {
    usage: 'No se pudieron consultar los límites de la prueba.',
    job: 'No se pudo generar la descripción de la vacante.',
    post: 'No se pudo generar la publicación de LinkedIn.',
    resume: 'No se pudo analizar el currículum.',
    interview: 'No se pudo generar el guion de entrevista.',
    jobNotFound: 'Vacante no encontrada.',
    apply: 'No se pudo enviar tu candidatura.',
    applications: 'No se pudieron sincronizar las candidaturas recibidas.',
    deleteApplication: 'No se pudo eliminar la candidatura.',
    error: 'Error',
  },
};

const fallbackMsg = (key: FallbackKey): string => pick(FALLBACK_MESSAGES, currentLang())[key];

export type QuotaErrorCode = 'TRIAL_LIMIT_REACHED' | 'DAILY_LIMIT_REACHED';

export class ApiQuotaError extends Error {
  code: QuotaErrorCode;
  resource?: 'jobs' | 'resumes' | 'interviews';
  usage?: UsageStatus;

  constructor(
    message: string,
    code: QuotaErrorCode,
    resource?: 'jobs' | 'resumes' | 'interviews',
    usage?: UsageStatus
  ) {
    super(message);
    this.name = 'ApiQuotaError';
    this.code = code;
    this.resource = resource;
    this.usage = usage;
  }
}

let inMemoryVisitorToken: string | null = null;
let usageInitPromise: Promise<UsageStatus> | null = null;

export const fetchUsageStatus = async (): Promise<UsageStatus> => {
  const response = await fetch('/api/usage', {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(fallbackMsg('usage'));
  }

  const data = await response.json();
  if (typeof data.visitorToken === 'string' && data.visitorToken) {
    inMemoryVisitorToken = data.visitorToken;
  }
  return data.usage;
};

const ensureVisitorInitialized = async (): Promise<void> => {
  if (inMemoryVisitorToken) return;
  if (!usageInitPromise) {
    usageInitPromise = fetchUsageStatus().finally(() => {
      usageInitPromise = null;
    });
  }
  await usageInitPromise.catch(() => undefined);
};

const parseApiError = async (response: Response, fallbackMessage: string): Promise<never> => {
  const errorData = await response.json().catch(() => ({}));
  if (
    response.status === 429 &&
    (errorData.code === 'TRIAL_LIMIT_REACHED' || errorData.code === 'DAILY_LIMIT_REACHED')
  ) {
    throw new ApiQuotaError(
      errorData.error || fallbackMessage,
      errorData.code,
      errorData.resource,
      errorData.usage
    );
  }
  throw new Error(errorData.error || `${fallbackMsg('error')} ${response.status}: ${fallbackMessage}`);
};

export const generateJobDescription = async (
  params: JobFormInput,
  signal?: AbortSignal,
  batchId?: string
): Promise<JobDescription> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/jobs/generate', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ ...params, lang: currentLang(), ...(batchId ? { batchId } : {}) }),
    signal,
  });

  if (!response.ok) {
    await parseApiError(response, fallbackMsg('job'));
  }

  return response.json();
};

export const generateLinkedInPost = async (
  form: JobFormInput,
  signal?: AbortSignal,
  batchId?: string
): Promise<string> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/jobs/linkedin-post', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ form, lang: currentLang(), ...(batchId ? { batchId } : {}) }),
    signal,
  });

  if (!response.ok) {
    await parseApiError(response, fallbackMsg('post'));
  }

  const data = await response.json();
  return data.post || '';
};

export const fetchMyJobs = async (): Promise<MyJob[]> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/jobs/mine', {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    await parseApiError(response, fallbackMsg('applications'));
  }
  const data = await response.json();
  return Array.isArray(data.jobs) ? data.jobs : [];
};

export const analyzeResume = async (
  publicJobId: string,
  candidateName: string,
  resumeText: string
): Promise<CandidateAnalysis> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/resumes/analyze', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ publicJobId, candidateName, resumeText, lang: currentLang() }),
  });

  if (!response.ok) {
    await parseApiError(response, fallbackMsg('resume'));
  }

  return response.json();
};

export const generateInterviewScript = async (title: string, focus: string): Promise<InterviewScript> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/interviews/generate-script', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ role: title, focus, lang: currentLang() }),
  });

  if (!response.ok) {
    await parseApiError(response, fallbackMsg('interview'));
  }

  return response.json();
};

export const fetchPublicJob = async (publicId: string): Promise<PublicJobInfo> => {
  const response = await fetch(`/api/public/jobs/${encodeURIComponent(publicId)}`, {
    method: 'GET',
    headers: { ...langHeaders() },
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || fallbackMsg('jobNotFound'));
  }

  return response.json();
};

export const submitPublicApplication = async (
  publicId: string,
  formData: FormData
): Promise<{ ok: boolean; message: string }> => {
  // Idioma do candidato: header 'x-lang' + campo 'lang' no multipart
  // (o servidor lê o header mesmo se o upload falhar no multer).
  if (!formData.has('lang')) formData.append('lang', currentLang());
  const response = await fetch(`/api/public/jobs/${encodeURIComponent(publicId)}/apply`, {
    method: 'POST',
    headers: { ...langHeaders() },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || fallbackMsg('apply'));
  }

  return data;
};

export const fetchMyApplications = async (): Promise<ServerApplicationsResponse> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/applications', {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    await parseApiError(response, fallbackMsg('applications'));
  }

  return response.json();
};

export const deleteServerApplication = async (id: string): Promise<void> => {
  await ensureVisitorInitialized();
  const response = await fetch(`/api/applications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      ...langHeaders(),
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
  });

  if (!response.ok && response.status !== 404) {
    throw new Error(fallbackMsg('deleteApplication'));
  }
};
