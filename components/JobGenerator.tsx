
import React, { useState, useRef, useEffect } from 'react';
import { ApiQuotaError, generateJobDescription, generateLinkedInPost } from '../services/geminiService';
import { AuthCompany, JobDescription, MyJob, UsageStatus } from '../types';
import TrialLimitNotice from './TrialLimitNotice';
import { Lang, pick, useLang } from '../i18n';

interface JobGeneratorProps {
  company?: AuthCompany | null;
  onAnalyzeClick: (job: MyJob | null) => void;
  usage?: UsageStatus | null;
  onUsageUpdate?: (usage: UsageStatus) => void;
  onRefreshUsage?: () => Promise<void>;
}

type StepStatus = 'pending' | 'done' | 'error';

const STR_PT_BR = {
  closeNotice: 'Fechar aviso',
  configureJob: 'Configurar Vaga',
  jobTitle: 'Título Profissional',
  jobTitlePh: 'Ex: Product Manager Sênior',
  level: 'Nível',
  intern: 'Estágio',
  junior: 'Júnior',
  mid: 'Pleno',
  senior: 'Sênior',
  specialist: 'Especialista',
  companyOpt: 'Empresa *',
  companyPh: 'Ex: TechNova Brasil',
  companyRequired: 'Informe o nome da empresa para gerar a vaga e analisar candidatos.',
  locationOpt: 'Local (Opcional)',
  locationPh: 'Ex: São Paulo - SP',
  workModelOpt: 'Modelo de trabalho (Opcional)',
  dontInform: 'Não informar',
  onsite: 'Presencial',
  hybrid: 'Híbrido',
  remote: 'Remoto',
  salaryOpt: 'Salário (Opcional)',
  salaryPh: 'Ex: R$ 8.000 - R$ 10.000',
  skills: 'Competências / Atributos (Separados por vírgula)',
  skillsPh: 'Ex: React, Node.js, Inglês Fluente',
  aboutCompany: 'Sobre a Empresa & Cultura',
  aboutCompanyPh: 'Diferenciais, benefícios ou informações sobre a empresa...',
  jobLinkOpt: 'Link da vaga (Opcional)',
  jobLinkPh: 'Ex: https://empresa.com/vagas/desenvolvedor',
  writing: 'Redigindo Vaga...',
  limitReached: 'Limite do Teste Atingido',
  generateElite: 'Gerar Oportunidade Elite',
  trialRemaining: (r: number, l: number) => `Modo de teste: restam ${r} de ${l} gerações de vaga (descrição + post).`,
  processing: 'GeneratorJob está processando sua vaga...',
  estimate: 'Estimativa: costuma levar de 5 a 25 segundos (podendo levar até ~1 minuto em horários de pico).',
  genDesc: 'Gerando a descrição…',
  descDone: 'Descrição gerada',
  descFail: 'Falha ao gerar descrição',
  genPost: 'Gerando o post…',
  postDone: 'Post do LinkedIn gerado',
  postFail: 'Falha ao gerar post',
  inProgress: 'Em andamento',
  completed: 'Concluído',
  error: 'Erro',
  cancel: 'Cancelar',
  printJob: 'Imprimir vaga',
  print: 'Imprimir',
  execSummary: 'Resumo Executivo',
  responsibilities: 'Responsabilidades',
  keyReq: 'Requisitos Chave',
  reqH: 'Requisitos',
  niceToHave: 'Diferenciais',
  benefits: 'Benefícios',
  publicLink: 'Link Público de Candidatura',
  publicLinkDesc: 'Compartilhe este link exclusivo. Os currículos recebidos entram automaticamente no Ranking desta vaga.',
  copyApplyLink: 'Copiar link de candidatura',
  suggestedText: 'Texto sugerido para postar com o link',
  copyTextLink: 'Copiar texto + link',
  linkedinPost: 'Post Otimizado para LinkedIn',
  copyPost: 'Copiar Post',
  publishNow: 'Publicar no LinkedIn',
  analyzeCandidates: 'Analisar Candidatos desta vaga',
  cancelled: 'Geração cancelada.',
  successBoth: 'Vaga e post do LinkedIn gerados com sucesso!',
  successNoPost: 'Vaga gerada, mas não foi possível gerar o post do LinkedIn.',
  errorGenerate: 'Erro ao gerar descrição. Verifique a conexão e tente novamente.',
  published: (_title: string) => 'Post copiado e LinkedIn aberto: cole o texto e confirme a publicação por lá.',
  linkCopied: 'Link de candidatura copiado!',
  textCopied: 'Texto sugerido com o link copiado!',
  postCopied: 'Post do LinkedIn copiado para a área de transferência!',
  shareText: (title: string, company: string | undefined, url: string) =>
    `Estamos com uma vaga aberta para ${title}${company ? ` na ${company}` : ''}! Candidate-se enviando seu currículo pelo link: ${url}`,
  metaLocation: 'Local',
  metaWorkModel: 'Modelo de trabalho',
  metaSalary: 'Salário',
  workModelLabel: (v: string) => v,
  seniorityLabel: (v: string) => v,
};
type Str = typeof STR_PT_BR;
const STR: Record<Lang, Str> = {
  'pt-BR': STR_PT_BR,
  'pt-PT': {
    closeNotice: 'Fechar aviso',
    configureJob: 'Configurar Vaga',
    jobTitle: 'Título Profissional',
    jobTitlePh: 'Ex.: Product Manager Sénior',
    level: 'Nível',
    intern: 'Estágio',
    junior: 'Júnior',
    mid: 'Intermédio',
    senior: 'Sénior',
    specialist: 'Especialista',
    companyOpt: 'Empresa *',
    companyPh: 'Ex.: TechNova Portugal',
    companyRequired: 'Indique o nome da empresa para gerar a vaga e analisar candidatos.',
    locationOpt: 'Local (Opcional)',
    locationPh: 'Ex.: Lisboa',
    workModelOpt: 'Modelo de trabalho (Opcional)',
    dontInform: 'Não indicar',
    onsite: 'Presencial',
    hybrid: 'Híbrido',
    remote: 'Remoto',
    salaryOpt: 'Salário (Opcional)',
    salaryPh: 'Ex.: R$ 8.000 - R$ 10.000',
    skills: 'Competências / Atributos (separados por vírgulas)',
    skillsPh: 'Ex.: React, Node.js, Inglês fluente',
    aboutCompany: 'Sobre a Empresa e Cultura',
    aboutCompanyPh: 'Pontos valorizados, benefícios ou informações sobre a empresa...',
    jobLinkOpt: 'Ligação da vaga (Opcional)',
    jobLinkPh: 'Ex.: https://empresa.com/vagas/programador',
    writing: 'A redigir a vaga...',
    limitReached: 'Limite do Teste Atingido',
    generateElite: 'Gerar Oportunidade Elite',
    trialRemaining: (r, l) => `Modo de teste: restam ${r} de ${l} gerações de vaga (descrição + publicação).`,
    processing: 'A GeneratorJob está a processar a sua vaga...',
    estimate: 'Estimativa: costuma demorar 5 a 25 segundos (podendo chegar a ~1 minuto em horas de pico).',
    genDesc: 'A gerar a descrição…',
    descDone: 'Descrição gerada',
    descFail: 'Falha ao gerar a descrição',
    genPost: 'A gerar a publicação…',
    postDone: 'Publicação do LinkedIn gerada',
    postFail: 'Falha ao gerar a publicação',
    inProgress: 'Em curso',
    completed: 'Concluído',
    error: 'Erro',
    cancel: 'Cancelar',
    printJob: 'Imprimir vaga',
    print: 'Imprimir',
    execSummary: 'Resumo Executivo',
    responsibilities: 'Responsabilidades',
    keyReq: 'Requisitos-Chave',
    reqH: 'Requisitos',
    niceToHave: 'Pontos Valorizados',
    benefits: 'Benefícios',
    publicLink: 'Ligação Pública de Candidatura',
    publicLinkDesc: 'Partilhe esta ligação exclusiva. Os currículos recebidos entram automaticamente no Ranking desta vaga.',
    copyApplyLink: 'Copiar ligação de candidatura',
    suggestedText: 'Texto sugerido para publicar com a ligação',
    copyTextLink: 'Copiar texto + ligação',
    linkedinPost: 'Publicação Otimizada para o LinkedIn',
    copyPost: 'Copiar Publicação',
    publishNow: 'Publicar no LinkedIn',
    analyzeCandidates: 'Analisar Candidatos desta vaga',
    cancelled: 'Geração cancelada.',
    successBoth: 'Vaga e publicação do LinkedIn geradas com sucesso!',
    successNoPost: 'Vaga gerada, mas não foi possível gerar a publicação do LinkedIn.',
    errorGenerate: 'Erro ao gerar a descrição. Verifique a ligação e tente novamente.',
    published: (_title) => 'Publicação copiada e LinkedIn aberto: cole o texto e confirme a publicação por lá.',
    linkCopied: 'Ligação de candidatura copiada!',
    textCopied: 'Texto sugerido com a ligação copiado!',
    postCopied: 'Publicação do LinkedIn copiada para a área de transferência!',
    shareText: (title, company, url) =>
      `Temos uma vaga aberta para ${title}${company ? ` na ${company}` : ''}! Candidate-se enviando o seu currículo através da ligação: ${url}`,
    metaLocation: 'Local',
    metaWorkModel: 'Modelo de trabalho',
    metaSalary: 'Salário',
    workModelLabel: (v) => v,
    seniorityLabel: (v) =>
      v === 'Pleno' ? 'Intermédio' : v === 'Sênior' ? 'Sénior' : v,
  },
  en: {
    closeNotice: 'Close notice',
    configureJob: 'Set Up Job',
    jobTitle: 'Professional Title',
    jobTitlePh: 'E.g. Senior Product Manager',
    level: 'Level',
    intern: 'Internship',
    junior: 'Junior',
    mid: 'Mid-level',
    senior: 'Senior',
    specialist: 'Specialist',
    companyOpt: 'Company *',
    companyRequired: 'Enter the company name to generate the job and analyze candidates.',
    companyPh: 'E.g. TechNova',
    locationOpt: 'Location (Optional)',
    locationPh: 'E.g. São Paulo, Brazil',
    workModelOpt: 'Work Model (Optional)',
    dontInform: 'Not specified',
    onsite: 'On-site',
    hybrid: 'Hybrid',
    remote: 'Remote',
    salaryOpt: 'Salary (Optional)',
    salaryPh: 'E.g. R$8,000 - R$10,000',
    skills: 'Skills / Attributes (Comma-separated)',
    skillsPh: 'E.g. React, Node.js, Fluent English',
    aboutCompany: 'About the Company & Culture',
    aboutCompanyPh: 'Perks, benefits or information about the company...',
    jobLinkOpt: 'Job Link (Optional)',
    jobLinkPh: 'E.g. https://company.com/jobs/developer',
    writing: 'Writing Job...',
    limitReached: 'Trial Limit Reached',
    generateElite: 'Generate Elite Opportunity',
    trialRemaining: (r, l) => `Trial mode: ${r} of ${l} job generations left (description + post).`,
    processing: 'GeneratorJob is processing your job...',
    estimate: 'Estimate: usually takes 5 to 25 seconds (up to ~1 minute at peak times).',
    genDesc: 'Generating the description…',
    descDone: 'Description generated',
    descFail: 'Failed to generate description',
    genPost: 'Generating the post…',
    postDone: 'LinkedIn post generated',
    postFail: 'Failed to generate post',
    inProgress: 'In progress',
    completed: 'Done',
    error: 'Error',
    cancel: 'Cancel',
    printJob: 'Print job',
    print: 'Print',
    execSummary: 'Executive Summary',
    responsibilities: 'Responsibilities',
    keyReq: 'Key Requirements',
    reqH: 'Requirements',
    niceToHave: 'Nice to Have',
    benefits: 'Benefits',
    publicLink: 'Public Application Link',
    publicLinkDesc: "Share this exclusive link. Résumés received go straight into this job's Ranking.",
    copyApplyLink: 'Copy application link',
    suggestedText: 'Suggested text to post with the link',
    copyTextLink: 'Copy text + link',
    linkedinPost: 'Optimized LinkedIn Post',
    copyPost: 'Copy Post',
    publishNow: 'Publish on LinkedIn',
    analyzeCandidates: 'Analyze Candidates for this job',
    cancelled: 'Generation cancelled.',
    successBoth: 'Job and LinkedIn post generated successfully!',
    successNoPost: 'Job generated, but the LinkedIn post could not be generated.',
    errorGenerate: 'Error generating the description. Check your connection and try again.',
    published: (_title) => 'Post copied and LinkedIn opened: paste the text and confirm publishing there.',
    linkCopied: 'Application link copied!',
    textCopied: 'Suggested text with the link copied!',
    postCopied: 'LinkedIn post copied to clipboard!',
    shareText: (title, company, url) =>
      `We have an open position for ${title}${company ? ` at ${company}` : ''}! Apply by sending your résumé through this link: ${url}`,
    metaLocation: 'Location',
    metaWorkModel: 'Work model',
    metaSalary: 'Salary',
    workModelLabel: (v) =>
      v === 'Presencial' ? 'On-site' : v === 'Híbrido' ? 'Hybrid' : v === 'Remoto' ? 'Remote' : v,
    seniorityLabel: (v) =>
      v === 'Estágio' ? 'Internship' : v === 'Júnior' ? 'Junior' : v === 'Pleno' ? 'Mid-level' : v === 'Sênior' ? 'Senior' : v === 'Especialista' ? 'Specialist' : v,
  },
  es: {
    closeNotice: 'Cerrar aviso',
    configureJob: 'Configurar Vacante',
    jobTitle: 'Título Profesional',
    jobTitlePh: 'Ej.: Product Manager Senior',
    level: 'Nivel',
    intern: 'Prácticas',
    junior: 'Junior',
    mid: 'Semi-senior',
    senior: 'Senior',
    specialist: 'Especialista',
    companyOpt: 'Empresa *',
    companyPh: 'Ej.: TechNova',
    companyRequired: 'Indica el nombre de la empresa para generar la vacante y analizar candidatos.',
    locationOpt: 'Ubicación (Opcional)',
    locationPh: 'Ej.: São Paulo, Brasil',
    workModelOpt: 'Modelo de trabajo (Opcional)',
    dontInform: 'No informar',
    onsite: 'Presencial',
    hybrid: 'Híbrido',
    remote: 'Remoto',
    salaryOpt: 'Salario (Opcional)',
    salaryPh: 'Ej.: R$ 8.000 - R$ 10.000',
    skills: 'Competencias / Atributos (Separados por coma)',
    skillsPh: 'Ej.: React, Node.js, Inglés fluido',
    aboutCompany: 'Sobre la Empresa y Cultura',
    aboutCompanyPh: 'Beneficios, diferenciales o información sobre la empresa...',
    jobLinkOpt: 'Enlace de la vacante (Opcional)',
    jobLinkPh: 'Ej.: https://empresa.com/vacantes/desarrollador',
    writing: 'Redactando Vacante...',
    limitReached: 'Límite de la Prueba Alcanzado',
    generateElite: 'Generar Oportunidad Elite',
    trialRemaining: (r, l) => `Modo de prueba: quedan ${r} de ${l} generaciones de vacante (descripción + publicación).`,
    processing: 'GeneratorJob está procesando tu vacante...',
    estimate: 'Estimación: suele tardar de 5 a 25 segundos (hasta ~1 minuto en horas pico).',
    genDesc: 'Generando la descripción…',
    descDone: 'Descripción generada',
    descFail: 'Error al generar la descripción',
    genPost: 'Generando la publicación…',
    postDone: 'Publicación de LinkedIn generada',
    postFail: 'Error al generar la publicación',
    inProgress: 'En curso',
    completed: 'Completado',
    error: 'Error',
    cancel: 'Cancelar',
    printJob: 'Imprimir vacante',
    print: 'Imprimir',
    execSummary: 'Resumen Ejecutivo',
    responsibilities: 'Responsabilidades',
    keyReq: 'Requisitos Clave',
    reqH: 'Requisitos',
    niceToHave: 'Diferenciales',
    benefits: 'Beneficios',
    publicLink: 'Enlace Público de Postulación',
    publicLinkDesc: 'Comparte este enlace exclusivo. Los currículums recibidos entran automáticamente en el Ranking de esta vacante.',
    copyApplyLink: 'Copiar enlace de postulación',
    suggestedText: 'Texto sugerido para publicar con el enlace',
    copyTextLink: 'Copiar texto + enlace',
    linkedinPost: 'Publicación Optimizada para LinkedIn',
    copyPost: 'Copiar Publicación',
    publishNow: 'Publicar en LinkedIn',
    analyzeCandidates: 'Analizar Candidatos de esta vacante',
    cancelled: 'Generación cancelada.',
    successBoth: '¡Vacante y publicación de LinkedIn generadas con éxito!',
    successNoPost: 'Vacante generada, pero no se pudo generar la publicación de LinkedIn.',
    errorGenerate: 'Error al generar la descripción. Verifica tu conexión e inténtalo de nuevo.',
    published: (_title) => 'Publicación copiada y LinkedIn abierto: pega el texto y confirma la publicación allí.',
    linkCopied: '¡Enlace de postulación copiado!',
    textCopied: '¡Texto sugerido con el enlace copiado!',
    postCopied: '¡Publicación de LinkedIn copiada al portapapeles!',
    shareText: (title, company, url) =>
      `¡Tenemos una vacante abierta para ${title}${company ? ` en ${company}` : ''}! Postúlate enviando tu currículum por este enlace: ${url}`,
    metaLocation: 'Ubicación',
    metaWorkModel: 'Modelo de trabajo',
    metaSalary: 'Salario',
    workModelLabel: (v) => v,
    seniorityLabel: (v) =>
      v === 'Estágio' ? 'Prácticas' : v === 'Júnior' ? 'Junior' : v === 'Pleno' ? 'Semi-senior' : v === 'Sênior' ? 'Senior' : v,
  },
};


const JobGenerator: React.FC<JobGeneratorProps> = ({
  company,
  onAnalyzeClick,
  usage,
  onUsageUpdate,
  onRefreshUsage,
}) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [data, setData] = useState<JobDescription | null>(null);
  const [linkedInPost, setLinkedInPost] = useState<string>('');
  const [quotaErrorType, setQuotaErrorType] = useState<'jobs' | 'daily' | null>(null);
  const [steps, setSteps] = useState<{ description: StepStatus; post: StepStatus }>({
    description: 'pending',
    post: 'pending',
  });
  const abortControllerRef = useRef<AbortController | null>(null);
  const [form, setForm] = useState({
    title: '',
    seniority: 'Pleno',
    companyName: '',
    companyInfo: '',
    keywords: '',
    jobLink: '',
    location: '',
    salary: '',
    workModel: '' as '' | 'Presencial' | 'Híbrido' | 'Remoto',
  });

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (company?.companyName) {
      setForm((prev) => prev.companyName.trim() ? prev : { ...prev, companyName: company.companyName });
    }
  }, [company?.companyName]);

  const saveToHistory = (newJob: JobDescription) => {
    const saved = localStorage.getItem('recruitai_job_history');
    let history = [];
    if (saved) {
      try {
        history = JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    const updated = [newJob, ...history].slice(0, 50);
    localStorage.setItem('recruitai_job_history', JSON.stringify(updated));
  };

  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setLoading(false);
    showFeedback(s.cancelled, 'info');
  };

  const limitReachedType: 'jobs' | 'daily' | null =
    usage?.jobsRemaining === 0
      ? 'jobs'
      : usage?.dailyJobsRemaining === 0
      ? 'daily'
      : quotaErrorType;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (limitReachedType) return;
    if (!form.companyName.trim()) {
      showFeedback(s.companyRequired, 'error');
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const batchId = crypto.randomUUID();

    setLoading(true);
    setFeedback(null);
    setLinkedInPost('');
    setSteps({ description: 'pending', post: 'pending' });

    try {
      const descPromise = generateJobDescription(form, controller.signal, batchId)
        .then((res) => {
          if (!controller.signal.aborted) {
            setSteps((prev) => ({ ...prev, description: 'done' }));
          }
          return res;
        })
        .catch((err) => {
          if (err instanceof ApiQuotaError) {
            if (err.usage) onUsageUpdate?.(err.usage);
            setQuotaErrorType(err.code === 'DAILY_LIMIT_REACHED' ? 'daily' : 'jobs');
            controller.abort();
          } else if (!controller.signal.aborted) {
            setSteps((prev) => ({ ...prev, description: 'error' }));
          }
          throw err;
        });

      const postPromise = generateLinkedInPost(form, controller.signal, batchId)
        .then((post) => {
          if (!controller.signal.aborted) {
            setSteps((prev) => ({ ...prev, post: 'done' }));
          }
          return post;
        })
        .catch((err) => {
          if (err instanceof ApiQuotaError) {
            if (err.usage) onUsageUpdate?.(err.usage);
            setQuotaErrorType(err.code === 'DAILY_LIMIT_REACHED' ? 'daily' : 'jobs');
            controller.abort();
          } else if (!controller.signal.aborted) {
            setSteps((prev) => ({ ...prev, post: 'error' }));
          }
          throw err;
        });

      const [descOutcome, postOutcome] = await Promise.allSettled([descPromise, postPromise]);

      if (descOutcome.status === 'rejected' && descOutcome.reason instanceof ApiQuotaError) {
        return;
      }
      if (postOutcome.status === 'rejected' && postOutcome.reason instanceof ApiQuotaError) {
        return;
      }
      if (controller.signal.aborted) return;

      if (descOutcome.status === 'fulfilled') {
        const trimmedCompany = form.companyName.trim();
        const trimmedLink = form.jobLink.trim();
        const trimmedLocation = form.location.trim();
        const trimmedSalary = form.salary.trim();
        const jobWithMeta: JobDescription = {
          ...descOutcome.value,
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          keywords: form.keywords,
          ...(trimmedCompany ? { companyName: trimmedCompany } : {}),
          ...(trimmedLink ? { jobLink: trimmedLink } : {}),
          ...(trimmedLocation ? { location: trimmedLocation } : {}),
          ...(trimmedSalary ? { salary: trimmedSalary } : {}),
          ...(form.workModel ? { workModel: form.workModel } : {}),
        };
        setData(jobWithMeta);
        saveToHistory(jobWithMeta);

        if (postOutcome.status === 'fulfilled') {
          setLinkedInPost(postOutcome.value);
          showFeedback(s.successBoth, 'success');
        } else {
          console.warn('Failed to generate complementary LinkedIn post:', postOutcome.reason);
          showFeedback(s.successNoPost, 'info');
        }
      } else {
        const err: any = descOutcome.reason;
        if (err?.name === 'AbortError') return;
        console.error(err);
        showFeedback(err?.message || s.errorGenerate, 'error');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setLoading(false);
      }
      await onRefreshUsage?.();
    }
  };

  const handleLinkedInPublish = async () => {
    if (!linkedInPost) return;
    setPublishing(true);
    try {
      const applyUrl = data?.publicId ? `${window.location.origin}/candidatura/${data.publicId}` : '';
      const textToPost = applyUrl && !linkedInPost.includes(applyUrl)
        ? `${linkedInPost}\n\n${applyUrl}`
        : linkedInPost;
      await navigator.clipboard.writeText(textToPost);
      const shareUrl = applyUrl
        ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(applyUrl)}`
        : 'https://www.linkedin.com/feed/?shareActive=true';
      window.open(shareUrl, '_blank', 'noopener,noreferrer');
      showFeedback(s.published(data?.title || ''), 'success');
    } catch {
      showFeedback(s.postCopied, 'info');
      window.open('https://www.linkedin.com/feed/?shareActive=true', '_blank', 'noopener,noreferrer');
    } finally {
      setPublishing(false);
    }
  };

  const getFullJobText = () => {
    if (!data) return '';
    const metaParts = [
      data.location ? `${s.metaLocation}: ${data.location}` : '',
      data.workModel ? `${s.metaWorkModel}: ${s.workModelLabel(data.workModel)}` : '',
      data.salary ? `${s.metaSalary}: ${data.salary}` : '',
    ].filter(Boolean);
    const parts = [data.title, metaParts.join(' | '), data.summary];
    if (data.requirements?.length) parts.push(`${s.reqH}:\n${data.requirements.join('\n')}`);
    if (data.responsibilities?.length) parts.push(`${s.responsibilities}:\n${data.responsibilities.join('\n')}`);
    if (data.niceToHave?.length) parts.push(`${s.niceToHave}:\n${data.niceToHave.join('\n')}`);
    if (data.benefits?.length) parts.push(`${s.benefits}:\n${data.benefits.join('\n')}`);
    return parts.filter(Boolean).join('\n\n');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-10 animate-fade-in">
      {feedback && (
        <div className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold shadow-lg transition-all ${
          feedback.type === 'error' 
            ? 'bg-red-500/10 border border-red-500/30 text-red-500 dark:text-red-400' 
            : feedback.type === 'info'
            ? 'bg-blue-500/10 border border-blue-500/30 text-blue-500 dark:text-blue-400'
            : 'bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400'
        }`}>
          <div className="flex items-center gap-3">
            <i className={`fas ${
              feedback.type === 'error'
                ? 'fa-triangle-exclamation'
                : feedback.type === 'info'
                ? 'fa-circle-info'
                : 'fa-circle-check'
            } text-lg`}></i>
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            title={s.closeNotice}
            aria-label={s.closeNotice}
            className="opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Creation form */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 p-10 md:p-14 no-print relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/5 blur-[100px] rounded-full -mr-20 -mt-20"></div>
        
        <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-10 flex items-center gap-4 relative z-10">
          <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/20">
            <i className="fas fa-pen-nib"></i>
          </div>
          {s.configureJob}
        </h2>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.jobTitle}</label>
            <input
              type="text"
              required
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold text-lg"
              placeholder={s.jobTitlePh}
              value={form.title}
              onChange={e => setForm({...form, title: e.target.value})}
            />
          </div>
          
          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.level}</label>
            <select
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold text-lg cursor-pointer appearance-none"
              value={form.seniority}
              onChange={e => setForm({...form, seniority: e.target.value})}
            >
              <option value="Estágio">{s.intern}</option>
              <option value="Júnior">{s.junior}</option>
              <option value="Pleno">{s.mid}</option>
              <option value="Sênior">{s.senior}</option>
              <option value="Especialista">{s.specialist}</option>
            </select>
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.companyOpt}</label>
            <input
              type="text"
              required
              aria-required="true"
              className="w-full px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
              placeholder={s.companyPh}
              value={form.companyName}
              onChange={e => setForm({...form, companyName: e.target.value})}
            />
          </div>

          <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col gap-3">
              <label className="flex items-end md:min-h-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.locationOpt}</label>
              <input
                type="text"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
                placeholder={s.locationPh}
                value={form.location}
                onChange={e => setForm({...form, location: e.target.value})}
              />
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex items-end md:min-h-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.workModelOpt}</label>
              <select
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold cursor-pointer appearance-none"
                value={form.workModel}
                onChange={e => setForm({...form, workModel: e.target.value as '' | 'Presencial' | 'Híbrido' | 'Remoto'})}
              >
                <option value="">{s.dontInform}</option>
                <option value="Presencial">{s.onsite}</option>
                <option value="Híbrido">{s.hybrid}</option>
                <option value="Remoto">{s.remote}</option>
              </select>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex items-end md:min-h-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.salaryOpt}</label>
              <input
                type="text"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
                placeholder={s.salaryPh}
                value={form.salary}
                onChange={e => setForm({...form, salary: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.skills}</label>
            <input
              type="text"
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-600/10 focus:border-orange-600 outline-none transition-all font-bold"
              placeholder={s.skillsPh}
              value={form.keywords}
              onChange={e => setForm({...form, keywords: e.target.value})}
            />
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.aboutCompany}</label>
            <textarea
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-medium h-32 resize-none leading-relaxed"
              placeholder={s.aboutCompanyPh}
              value={form.companyInfo}
              onChange={e => setForm({...form, companyInfo: e.target.value})}
            />
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">{s.jobLinkOpt}</label>
            <input
              type="text"
              inputMode="url"
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
              placeholder={s.jobLinkPh}
              value={form.jobLink}
              onChange={e => setForm({...form, jobLink: e.target.value})}
            />
          </div>

          {limitReachedType && (
            <div className="md:col-span-2">
              <TrialLimitNotice type={limitReachedType} />
            </div>
          )}

          <div className="md:col-span-2 space-y-3">
            <button
              type="submit"
              disabled={loading || Boolean(limitReachedType)}
              className="w-full bg-gradient-to-r from-orange-600 to-amber-500 text-white font-black py-6 rounded-2xl transition-all flex items-center justify-center gap-4 shadow-2xl shadow-orange-500/30 hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed tracking-widest uppercase text-sm"
            >
              {loading ? <i className="fas fa-spinner animate-spin"></i> : <i className="fas fa-sparkles text-orange-500"></i>}
              {loading ? s.writing : limitReachedType ? s.limitReached : s.generateElite}
            </button>
            {usage && !limitReachedType && (
              <p className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
                {s.trialRemaining(usage.jobsRemaining, usage.jobsLimit)}
              </p>
            )}
          </div>
        </form>
      </div>

      {loading && (
        <div className="py-16 px-8 text-center bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm no-print">
          <div className="w-20 h-20 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin mx-auto mb-8"></div>
          <p className="font-black text-2xl text-slate-900 dark:text-white tracking-tighter">{s.processing}</p>
          <p className="text-slate-400 mt-2 font-medium text-sm">
            {s.estimate}
          </p>

          <div className="max-w-md mx-auto mt-8 space-y-3 text-left">
            <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {steps.description === 'pending' && <i className="fas fa-spinner animate-spin text-orange-500"></i>}
                {steps.description === 'done' && <i className="fas fa-circle-check text-green-500"></i>}
                {steps.description === 'error' && <i className="fas fa-circle-exclamation text-red-500"></i>}
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {steps.description === 'pending'
                    ? s.genDesc
                    : steps.description === 'done'
                    ? s.descDone
                    : s.descFail}
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                {steps.description === 'pending' ? s.inProgress : steps.description === 'done' ? s.completed : s.error}
              </span>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {steps.post === 'pending' && <i className="fas fa-spinner animate-spin text-blue-500"></i>}
                {steps.post === 'done' && <i className="fas fa-circle-check text-green-500"></i>}
                {steps.post === 'error' && <i className="fas fa-circle-exclamation text-red-500"></i>}
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {steps.post === 'pending'
                    ? s.genPost
                    : steps.post === 'done'
                    ? s.postDone
                    : s.postFail}
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                {steps.post === 'pending' ? s.inProgress : steps.post === 'done' ? s.completed : s.error}
              </span>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={handleCancel}
              className="px-8 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30 font-black text-xs uppercase tracking-widest transition-all inline-flex items-center gap-2"
            >
              <i className="fas fa-xmark"></i> {s.cancel}
            </button>
          </div>
        </div>
      )}

      {data && !loading && data.aiNotice && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40 px-5 py-4 text-sm font-medium text-amber-800 dark:text-amber-300">
          <i className="fas fa-triangle-exclamation mr-2"></i>{data.aiNotice}
        </div>
      )}
      {data && !loading && (
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-fade-in job-card">
          <div className="bg-slate-950 p-12 text-white relative">
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 blur-[120px] rounded-full"></div>
            <div className="no-print absolute top-8 right-8 sm:top-12 sm:right-12 flex gap-3">
              <button 
                onClick={() => window.print()}
                className="px-4 h-11 bg-white/5 hover:bg-white/10 rounded-xl backdrop-blur-md border border-white/10 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-all"
                title={s.printJob}
                aria-label={s.printJob}
              >
                <i className="fas fa-print"></i>
                <span>{s.print}</span>
              </button>
            </div>
            <span className="bg-orange-500 text-[10px] font-black px-4 py-1 rounded-full uppercase tracking-widest mb-6 inline-block shadow-lg shadow-orange-500/20">
              {s.seniorityLabel(data.seniority)}
            </span>
            <h3 className="text-5xl font-black mb-4 tracking-tighter leading-tight">{data.title}</h3>
            {(data.companyName || data.department || data.location || data.workModel || data.salary) && (
              <div className="flex flex-wrap items-center gap-6 text-slate-400 font-bold uppercase text-[11px] tracking-widest mt-2">
                {data.companyName && (
                  <span className="flex items-center gap-2 text-orange-400"><i className="fas fa-briefcase"></i> {data.companyName}</span>
                )}
                {data.department && (
                  <span className="flex items-center gap-2 text-orange-400"><i className="fas fa-building"></i> {data.department}</span>
                )}
                {data.location && (
                  <span className="flex items-center gap-2 text-slate-300"><i className="fas fa-location-dot text-orange-500"></i> {data.location}</span>
                )}
                {data.workModel && (
                  <span className="flex items-center gap-2 text-slate-300"><i className="fas fa-laptop-house text-orange-400"></i> {s.workModelLabel(data.workModel)}</span>
                )}
                {data.salary && (
                  <span className="flex items-center gap-2 text-green-400"><i className="fas fa-money-bill-wave"></i> {data.salary}</span>
                )}
              </div>
            )}
          </div>

          <div className="p-12 md:p-16 space-y-16">
            {data.summary && (
              <section>
                <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-6 flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-orange-500 rounded-full"></div> {s.execSummary}
                </h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-2xl font-medium tracking-tight italic">"{data.summary}"</p>
              </section>
            )}

            {(data.responsibilities?.length > 0 || data.requirements?.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
                {data.responsibilities?.length > 0 && (
                  <section>
                    <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.3em] mb-8">{s.responsibilities}</h4>
                    <ul className="space-y-6">
                      {data.responsibilities.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                            <i className="fas fa-check text-[10px]"></i>
                          </div>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {data.requirements?.length > 0 && (
                  <section>
                    <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">{s.keyReq}</h4>
                    <ul className="space-y-6">
                      {data.requirements.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                            <i className="fas fa-star text-[10px]"></i>
                          </div>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {(data.niceToHave?.length > 0 || data.benefits?.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
                {data.niceToHave?.length > 0 && (
                  <section>
                    <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.3em] mb-8">{s.niceToHave}</h4>
                    <ul className="space-y-6">
                      {data.niceToHave.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                            <i className="fas fa-plus text-[10px]"></i>
                          </div>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {data.benefits?.length > 0 && (
                  <section>
                    <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">{s.benefits}</h4>
                    <ul className="space-y-6">
                      {data.benefits.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                            <i className="fas fa-gift text-[10px]"></i>
                          </div>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}

            {data.publicId && (() => {
              const publicApplyUrl = `${window.location.origin}/candidatura/${data.publicId}`;
              const suggestedShareText = s.shareText(data.title, data.companyName, publicApplyUrl);
              return (
                <section className="bg-orange-50/70 dark:bg-orange-950/20 p-8 sm:p-10 rounded-[2rem] border border-orange-200 dark:border-orange-500/30 no-print space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] flex items-center gap-2.5">
                        <i className="fas fa-link text-sm"></i> {s.publicLink}
                      </h4>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                        {s.publicLinkDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(publicApplyUrl);
                        showFeedback(s.linkCopied, 'success');
                      }}
                      className="px-5 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 shrink-0"
                    >
                      <i className="fas fa-copy"></i> {s.copyApplyLink}
                    </button>
                  </div>

                  <div className="bg-white dark:bg-slate-950 px-4 py-3 rounded-xl border border-orange-200/80 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 break-all">
                    {publicApplyUrl}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                        {s.suggestedText}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(suggestedShareText);
                          showFeedback(s.textCopied, 'success');
                        }}
                        className="px-3.5 py-1.5 border border-orange-300 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 rounded-lg font-black text-[10px] uppercase tracking-wider hover:bg-white dark:hover:bg-slate-900 transition-all"
                      >
                        {s.copyTextLink}
                      </button>
                    </div>
                    <div className="bg-white dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {suggestedShareText}
                    </div>
                  </div>
                </section>
              );
            })()}

            {linkedInPost && (
              <section className="bg-blue-50/50 dark:bg-blue-900/10 p-10 rounded-[2rem] border border-blue-100 dark:border-blue-900/30 no-print">
                <h4 className="text-xs font-black text-blue-600 dark:text-blue-400 uppercase tracking-[0.3em] mb-6 flex items-center gap-3">
                  <i className="fab fa-linkedin text-lg"></i> {s.linkedinPost}
                </h4>
                <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 text-sm whitespace-pre-wrap leading-relaxed text-slate-600 dark:text-slate-300 mb-8">
                  {linkedInPost}
                </div>
                <div className="flex justify-end gap-4">
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(linkedInPost);
                      showFeedback(s.postCopied, 'success');
                    }}
                    className="px-6 py-3 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-white dark:hover:bg-slate-900 transition-all"
                  >
                    {s.copyPost}
                  </button>
                  <button 
                    onClick={handleLinkedInPublish}
                    disabled={publishing}
                    className="px-8 py-3 bg-blue-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-600/20 flex items-center gap-3 hover:bg-blue-700 transition-all"
                  >
                    {publishing ? <i className="fas fa-spinner animate-spin"></i> : <i className="fab fa-linkedin"></i>}
                    {s.publishNow}
                  </button>
                </div>
              </section>
            )}

            <div className="flex flex-col sm:flex-row justify-between items-center pt-12 gap-8 no-print border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                {data.keywords?.split(',').map(kw => kw.trim()).filter(Boolean).map((kw, i) => (
                  <span key={i} className="text-[10px] font-black text-slate-400 uppercase px-3 py-1 bg-slate-100 dark:bg-white/5 rounded-lg border border-slate-200 dark:border-white/5">
                    #{kw}
                  </span>
                ))}
              </div>
              <div className="flex gap-4 w-full sm:w-auto">
                <button 
                  onClick={() => onAnalyzeClick(data.publicId ? {
                    publicId: data.publicId,
                    title: data.title,
                    seniority: data.seniority,
                    companyName: data.companyName || form.companyName.trim(),
                    jobText: getFullJobText(),
                    createdAt: data.timestamp,
                    candidateCount: 0,
                  } : null)}
                  className="flex-1 sm:flex-none px-8 py-5 bg-orange-500 text-white rounded-2xl font-black hover:bg-orange-600 transition-all flex items-center justify-center gap-3 shadow-xl shadow-orange-500/20 text-xs tracking-widest uppercase"
                >
                  <i className="fas fa-user-magnifying-glass"></i> {s.analyzeCandidates}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JobGenerator;
