import {
  JobDescription,
  JobFormInput,
  AnalysisResult,
  InterviewScript,
  UsageStatus,
  PublicJobInfo,
  ServerApplicationsResponse,
} from '../types';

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
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error('Falha ao consultar limites de teste.');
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
  throw new Error(errorData.error || `Erro ${response.status}: ${fallbackMessage}`);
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
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ ...params, ...(batchId ? { batchId } : {}) }),
    signal,
  });

  if (!response.ok) {
    await parseApiError(response, 'Falha ao gerar descrição da vaga.');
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
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ form, ...(batchId ? { batchId } : {}) }),
    signal,
  });

  if (!response.ok) {
    await parseApiError(response, 'Falha ao gerar post para LinkedIn.');
  }

  const data = await response.json();
  return data.post || '';
};

export const analyzeResume = async (jobText: string, resumeText: string): Promise<AnalysisResult> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/resumes/analyze', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ jobText, resumeText }),
  });

  if (!response.ok) {
    await parseApiError(response, 'Falha ao analisar currículo.');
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
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    body: JSON.stringify({ role: title, focus }),
  });

  if (!response.ok) {
    await parseApiError(response, 'Falha ao gerar roteiro de entrevista.');
  }

  return response.json();
};

export const fetchPublicJob = async (publicId: string): Promise<PublicJobInfo> => {
  const response = await fetch(`/api/public/jobs/${encodeURIComponent(publicId)}`, {
    method: 'GET',
    cache: 'no-store',
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || 'Vaga não encontrada.');
  }

  return response.json();
};

export const submitPublicApplication = async (
  publicId: string,
  formData: FormData
): Promise<{ ok: boolean; message: string }> => {
  const response = await fetch(`/api/public/jobs/${encodeURIComponent(publicId)}/apply`, {
    method: 'POST',
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Não foi possível enviar sua candidatura.');
  }

  return data;
};

export const fetchMyApplications = async (): Promise<ServerApplicationsResponse> => {
  await ensureVisitorInitialized();
  const response = await fetch('/api/applications', {
    method: 'GET',
    credentials: 'include',
    headers: {
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error('Falha ao sincronizar candidaturas recebidas.');
  }

  return response.json();
};

export const deleteServerApplication = async (id: string): Promise<void> => {
  await ensureVisitorInitialized();
  const response = await fetch(`/api/applications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: {
      ...(inMemoryVisitorToken ? { 'X-Visitor-Token': inMemoryVisitorToken } : {}),
    },
  });

  if (!response.ok && response.status !== 404) {
    throw new Error('Falha ao excluir candidatura.');
  }
};
