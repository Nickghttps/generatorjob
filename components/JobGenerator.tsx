
import React, { useState, useRef, useEffect } from 'react';
import { ApiQuotaError, generateJobDescription, generateLinkedInPost } from '../services/geminiService';
import { JobDescription, UsageStatus } from '../types';
import TrialLimitNotice from './TrialLimitNotice';

interface JobGeneratorProps {
  onAnalyzeClick: (jobText: string) => void;
  usage?: UsageStatus | null;
  onUsageUpdate?: (usage: UsageStatus) => void;
  onRefreshUsage?: () => Promise<void>;
}

type StepStatus = 'pending' | 'done' | 'error';

const JobGenerator: React.FC<JobGeneratorProps> = ({
  onAnalyzeClick,
  usage,
  onUsageUpdate,
  onRefreshUsage,
}) => {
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
    showFeedback('Geração cancelada.', 'info');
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
          showFeedback('Vaga e post do LinkedIn gerados com sucesso!', 'success');
        } else {
          console.warn('Erro ao gerar post LinkedIn complementar:', postOutcome.reason);
          showFeedback('Vaga gerada, mas não foi possível gerar o post do LinkedIn.', 'info');
        }
      } else {
        const err: any = descOutcome.reason;
        if (err?.name === 'AbortError') return;
        console.error(err);
        showFeedback(err?.message || 'Erro ao gerar descrição. Verifique a conexão e tente novamente.', 'error');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setLoading(false);
      }
      await onRefreshUsage?.();
    }
  };

  const handleLinkedInPublish = () => {
    setPublishing(true);
    setTimeout(() => {
      setPublishing(false);
      showFeedback(`Vaga "${data?.title}" publicada com sucesso no LinkedIn!`, 'success');
    }, 1500);
  };

  const getFullJobText = () => {
    if (!data) return '';
    const metaParts = [
      data.location ? `Local: ${data.location}` : '',
      data.workModel ? `Modelo de trabalho: ${data.workModel}` : '',
      data.salary ? `Salário: ${data.salary}` : '',
    ].filter(Boolean);
    const parts = [data.title, metaParts.join(' | '), data.summary];
    if (data.requirements?.length) parts.push(`Requisitos:\n${data.requirements.join('\n')}`);
    if (data.responsibilities?.length) parts.push(`Responsabilidades:\n${data.responsibilities.join('\n')}`);
    if (data.niceToHave?.length) parts.push(`Diferenciais:\n${data.niceToHave.join('\n')}`);
    if (data.benefits?.length) parts.push(`Benefícios:\n${data.benefits.join('\n')}`);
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
            title="Fechar aviso"
            aria-label="Fechar aviso"
            className="opacity-70 hover:opacity-100"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Formulário de Criação */}
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 p-10 md:p-14 no-print relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/5 blur-[100px] rounded-full -mr-20 -mt-20"></div>
        
        <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-10 flex items-center gap-4 relative z-10">
          <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/20">
            <i className="fas fa-pen-nib"></i>
          </div>
          Configurar Vaga
        </h2>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Título Profissional</label>
            <input
              type="text"
              required
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold text-lg"
              placeholder="Ex: Product Manager Sênior"
              value={form.title}
              onChange={e => setForm({...form, title: e.target.value})}
            />
          </div>
          
          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Nível</label>
            <select
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold text-lg cursor-pointer appearance-none"
              value={form.seniority}
              onChange={e => setForm({...form, seniority: e.target.value})}
            >
              <option>Estágio</option>
              <option>Júnior</option>
              <option>Pleno</option>
              <option>Sênior</option>
              <option>Especialista</option>
            </select>
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Empresa (Opcional)</label>
            <input
              type="text"
              className="w-full px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
              placeholder="Ex: TechNova Brasil"
              value={form.companyName}
              onChange={e => setForm({...form, companyName: e.target.value})}
            />
          </div>

          <div className="space-y-3 md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Local (Opcional)</label>
              <input
                type="text"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
                placeholder="Ex: São Paulo - SP"
                value={form.location}
                onChange={e => setForm({...form, location: e.target.value})}
              />
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Modelo de trabalho (Opcional)</label>
              <select
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold cursor-pointer appearance-none"
                value={form.workModel}
                onChange={e => setForm({...form, workModel: e.target.value as '' | 'Presencial' | 'Híbrido' | 'Remoto'})}
              >
                <option value="">Não informar</option>
                <option value="Presencial">Presencial</option>
                <option value="Híbrido">Híbrido</option>
                <option value="Remoto">Remoto</option>
              </select>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Salário (Opcional)</label>
              <input
                type="text"
                className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
                placeholder="Ex: R$ 8.000 - R$ 10.000"
                value={form.salary}
                onChange={e => setForm({...form, salary: e.target.value})}
              />
            </div>
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Competências / Atributos (Separados por vírgula)</label>
            <input
              type="text"
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-bold"
              placeholder="Ex: React, Node.js, Inglês Fluente"
              value={form.keywords}
              onChange={e => setForm({...form, keywords: e.target.value})}
            />
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Sobre a Empresa & Cultura</label>
            <textarea
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-medium h-32 resize-none leading-relaxed"
              placeholder="Diferenciais, benefícios ou informações sobre a empresa..."
              value={form.companyInfo}
              onChange={e => setForm({...form, companyInfo: e.target.value})}
            />
          </div>

          <div className="space-y-3 md:col-span-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Link da vaga (Opcional)</label>
            <input
              type="text"
              inputMode="url"
              className="w-full px-6 py-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-bold"
              placeholder="Ex: https://empresa.com/vagas/desenvolvedor"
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
              className="w-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-black py-6 rounded-2xl transition-all flex items-center justify-center gap-4 shadow-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed tracking-widest uppercase text-sm"
            >
              {loading ? <i className="fas fa-spinner animate-spin"></i> : <i className="fas fa-sparkles text-orange-500"></i>}
              {loading ? 'Redigindo Vaga...' : limitReachedType ? 'Limite do Teste Atingido' : 'Gerar Oportunidade Elite'}
            </button>
            {usage && !limitReachedType && (
              <p className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
                Modo de teste: restam {usage.jobsRemaining} de {usage.jobsLimit} gerações de vaga (descrição + post).
              </p>
            )}
          </div>
        </form>
      </div>

      {loading && (
        <div className="py-16 px-8 text-center bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-sm no-print">
          <div className="w-20 h-20 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin mx-auto mb-8"></div>
          <p className="font-black text-2xl text-slate-900 dark:text-white tracking-tighter">GeneratorJob está processando sua vaga...</p>
          <p className="text-slate-400 mt-2 font-medium text-sm">
            Estimativa: costuma levar de 5 a 25 segundos (podendo levar até ~1 minuto em horários de pico).
          </p>

          <div className="max-w-md mx-auto mt-8 space-y-3 text-left">
            <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {steps.description === 'pending' && <i className="fas fa-spinner animate-spin text-orange-500"></i>}
                {steps.description === 'done' && <i className="fas fa-circle-check text-green-500"></i>}
                {steps.description === 'error' && <i className="fas fa-circle-exclamation text-red-500"></i>}
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {steps.description === 'pending'
                    ? 'Gerando a descrição…'
                    : steps.description === 'done'
                    ? 'Descrição gerada'
                    : 'Falha ao gerar descrição'}
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                {steps.description === 'pending' ? 'Em andamento' : steps.description === 'done' ? 'Concluído' : 'Erro'}
              </span>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {steps.post === 'pending' && <i className="fas fa-spinner animate-spin text-blue-500"></i>}
                {steps.post === 'done' && <i className="fas fa-circle-check text-green-500"></i>}
                {steps.post === 'error' && <i className="fas fa-circle-exclamation text-red-500"></i>}
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {steps.post === 'pending'
                    ? 'Gerando o post…'
                    : steps.post === 'done'
                    ? 'Post do LinkedIn gerado'
                    : 'Falha ao gerar post'}
                </span>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                {steps.post === 'pending' ? 'Em andamento' : steps.post === 'done' ? 'Concluído' : 'Erro'}
              </span>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={handleCancel}
              className="px-8 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30 font-black text-xs uppercase tracking-widest transition-all inline-flex items-center gap-2"
            >
              <i className="fas fa-xmark"></i> Cancelar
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
            <div className="absolute top-0 right-0 w-96 h-96 bg-purple-600/10 blur-[120px] rounded-full"></div>
            <div className="no-print absolute top-8 right-8 sm:top-12 sm:right-12 flex gap-3">
              <button 
                onClick={() => window.print()}
                className="px-4 h-11 bg-white/5 hover:bg-white/10 rounded-xl backdrop-blur-md border border-white/10 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider transition-all"
                title="Imprimir vaga"
                aria-label="Imprimir vaga"
              >
                <i className="fas fa-print"></i>
                <span>Imprimir</span>
              </button>
            </div>
            <span className="bg-orange-500 text-[10px] font-black px-4 py-1 rounded-full uppercase tracking-widest mb-6 inline-block shadow-lg shadow-orange-500/20">
              {data.seniority}
            </span>
            <h3 className="text-5xl font-black mb-4 tracking-tighter leading-tight">{data.title}</h3>
            {(data.companyName || data.department || data.location || data.workModel || data.salary) && (
              <div className="flex flex-wrap items-center gap-6 text-slate-400 font-bold uppercase text-[11px] tracking-widest mt-2">
                {data.companyName && (
                  <span className="flex items-center gap-2 text-orange-400"><i className="fas fa-briefcase"></i> {data.companyName}</span>
                )}
                {data.department && (
                  <span className="flex items-center gap-2 text-purple-400"><i className="fas fa-building"></i> {data.department}</span>
                )}
                {data.location && (
                  <span className="flex items-center gap-2 text-slate-300"><i className="fas fa-location-dot text-orange-500"></i> {data.location}</span>
                )}
                {data.workModel && (
                  <span className="flex items-center gap-2 text-slate-300"><i className="fas fa-laptop-house text-purple-400"></i> {data.workModel}</span>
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
                  <div className="w-1.5 h-6 bg-orange-500 rounded-full"></div> Resumo Executivo
                </h4>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-2xl font-medium tracking-tight italic">"{data.summary}"</p>
              </section>
            )}

            {(data.responsibilities?.length > 0 || data.requirements?.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
                {data.responsibilities?.length > 0 && (
                  <section>
                    <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.3em] mb-8">Responsabilidades</h4>
                    <ul className="space-y-6">
                      {data.responsibilities.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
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
                    <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">Requisitos Chave</h4>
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
                    <h4 className="text-xs font-black text-purple-500 uppercase tracking-[0.3em] mb-8">Diferenciais</h4>
                    <ul className="space-y-6">
                      {data.niceToHave.map((item, i) => (
                        <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                          <div className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center shrink-0 mt-0.5">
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
                    <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">Benefícios</h4>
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
              const suggestedShareText = `Estamos com uma vaga aberta para ${data.title}${data.companyName ? ` na ${data.companyName}` : ''}! Candidate-se enviando seu currículo pelo link: ${publicApplyUrl}`;
              return (
                <section className="bg-orange-50/70 dark:bg-orange-950/20 p-8 sm:p-10 rounded-[2rem] border border-orange-200 dark:border-orange-500/30 no-print space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] flex items-center gap-2.5">
                        <i className="fas fa-link text-sm"></i> Link Público de Candidatura
                      </h4>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                        Compartilhe este link exclusivo. Os currículos recebidos entram automaticamente no Ranking desta vaga.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(publicApplyUrl);
                        showFeedback('Link de candidatura copiado!', 'success');
                      }}
                      className="px-5 py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 shrink-0"
                    >
                      <i className="fas fa-copy"></i> Copiar link de candidatura
                    </button>
                  </div>

                  <div className="bg-white dark:bg-slate-950 px-4 py-3 rounded-xl border border-orange-200/80 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 break-all">
                    {publicApplyUrl}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
                        Texto sugerido para postar com o link
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(suggestedShareText);
                          showFeedback('Texto sugerido com o link copiado!', 'success');
                        }}
                        className="px-3.5 py-1.5 border border-orange-300 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 rounded-lg font-black text-[10px] uppercase tracking-wider hover:bg-white dark:hover:bg-slate-900 transition-all"
                      >
                        Copiar texto + link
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
                  <i className="fab fa-linkedin text-lg"></i> Post Otimizado para LinkedIn
                </h4>
                <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 text-sm whitespace-pre-wrap leading-relaxed text-slate-600 dark:text-slate-300 mb-8">
                  {linkedInPost}
                </div>
                <div className="flex justify-end gap-4">
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(linkedInPost);
                      showFeedback('Post do LinkedIn copiado para a área de transferência!', 'success');
                    }}
                    className="px-6 py-3 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-white dark:hover:bg-slate-900 transition-all"
                  >
                    Copiar Post
                  </button>
                  <button 
                    onClick={handleLinkedInPublish}
                    disabled={publishing}
                    className="px-8 py-3 bg-blue-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-blue-600/20 flex items-center gap-3 hover:bg-blue-700 transition-all"
                  >
                    {publishing ? <i className="fas fa-spinner animate-spin"></i> : <i className="fab fa-linkedin"></i>}
                    Publicar Agora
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
                  onClick={() => onAnalyzeClick(getFullJobText())}
                  className="flex-1 sm:flex-none px-8 py-5 bg-orange-500 text-white rounded-2xl font-black hover:bg-orange-600 transition-all flex items-center justify-center gap-3 shadow-xl shadow-orange-500/20 text-xs tracking-widest uppercase"
                >
                  <i className="fas fa-user-magnifying-glass"></i> Analisar Candidatos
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
