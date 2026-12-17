import React, { useEffect, useState } from 'react';
import { fetchPublicJob, submitPublicApplication } from '../services/geminiService';
import { PublicJobInfo } from '../types';
import { Lang, LanguageSelector, pick, useLang } from '../i18n';

interface PublicApplicationPageProps {
  publicId: string;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

const ptBR = {
  portal: 'Portal de Candidatura',
  toggleTheme: 'Alternar tema',
  toLight: 'Mudar para tema claro',
  toDark: 'Mudar para tema escuro',
  loadingJob: 'Carregando informações da vaga...',
  jobNotFound: 'Vaga não encontrada',
  loadFallback: 'Esta vaga não está disponível ou o link é inválido.',
  receivedTitle: 'Candidatura recebida!',
  receivedFor: 'Recebemos seu currículo para a vaga',
  atCompany: 'na empresa',
  receivedTail: '. Caso o seu perfil avance no processo seletivo, a equipe responsável entrará em contato pelo meio informado.',
  openBadge: 'Candidatura Aberta',
  aboutCompany: 'Sobre a empresa',
  companyWebsite: 'Site da empresa',
  nameLabel: 'Nome completo *',
  namePh: 'Digite seu nome completo',
  contactLabel: 'WhatsApp ou e-mail de contato *',
  contactPh: 'Ex: (11) 99999-9999 ou seu@email.com',
  resumeLabel: 'Seu Currículo *',
  uploadFile: 'Enviar arquivo',
  pasteText: 'Colar texto',
  selectResume: 'Selecione seu currículo (PDF, DOC ou DOCX)',
  maxSize: 'Tamanho máximo: 5 MB',
  changeFile: 'Trocar arquivo',
  chooseFile: 'Escolher arquivo',
  remove: 'Remover',
  pastePh: 'Cole aqui suas experiências profissionais, formação e principais habilidades...',
  privacy: 'Privacidade: seus dados e currículo serão enviados exclusivamente para a empresa responsável por esta vaga.',
  sending: 'Enviando candidatura...',
  send: 'Enviar Candidatura',
  errInvalidFormat: 'Formato inválido. Envie apenas arquivo PDF, DOC ou DOCX.',
  errTooLarge: 'O arquivo excede o limite de 5 MB.',
  errName: 'Por favor, informe seu nome completo.',
  errContact: 'Informe um WhatsApp (com DDD) ou e-mail válido para contato.',
  errNoFile: 'Selecione seu currículo em PDF, DOC ou DOCX (até 5 MB) ou escolha colar o texto.',
  errShortText: 'Cole o conteúdo completo do seu currículo (mínimo de 20 caracteres).',
  errSubmitFallback: 'Não foi possível enviar sua candidatura. Tente novamente.',
};
type Strings = typeof ptBR;
const STR: Record<Lang, Strings> = {
  'pt-BR': ptBR,
  'pt-PT': {
    portal: 'Portal de Candidatura',
    toggleTheme: 'Alternar tema',
    toLight: 'Mudar para tema claro',
    toDark: 'Mudar para tema escuro',
    loadingJob: 'A carregar informações da vaga...',
    jobNotFound: 'Vaga não encontrada',
    loadFallback: 'Esta vaga não está disponível ou a ligação é inválida.',
    receivedTitle: 'Candidatura recebida!',
    receivedFor: 'Recebemos o seu currículo para a vaga',
    atCompany: 'na empresa',
    receivedTail: '. Caso o seu perfil avance no processo de seleção, a equipa responsável entrará em contacto através do meio indicado.',
    openBadge: 'Candidatura Aberta',
  aboutCompany: 'Sobre a empresa',
  companyWebsite: 'Site da empresa',
    nameLabel: 'Nome completo *',
    namePh: 'Introduza o seu nome completo',
    contactLabel: 'WhatsApp ou e-mail de contacto *',
    contactPh: 'Ex.: 912 345 678 ou o-seu@email.com',
    resumeLabel: 'O Seu Currículo *',
    uploadFile: 'Enviar ficheiro',
    pasteText: 'Colar texto',
    selectResume: 'Selecione o seu currículo (PDF, DOC ou DOCX)',
    maxSize: 'Tamanho máximo: 5 MB',
    changeFile: 'Trocar ficheiro',
    chooseFile: 'Escolher ficheiro',
    remove: 'Remover',
    pastePh: 'Cole aqui as suas experiências profissionais, formação e principais competências...',
    privacy: 'Privacidade: os seus dados e currículo serão enviados exclusivamente para a empresa responsável por esta vaga.',
    sending: 'A enviar candidatura...',
    send: 'Enviar Candidatura',
    errInvalidFormat: 'Formato inválido. Envie apenas ficheiro PDF, DOC ou DOCX.',
    errTooLarge: 'O ficheiro excede o limite de 5 MB.',
    errName: 'Por favor, indique o seu nome completo.',
    errContact: 'Indique um número de telemóvel (WhatsApp) ou e-mail válido para contacto.',
    errNoFile: 'Selecione o seu currículo em PDF, DOC ou DOCX (até 5 MB) ou escolha colar o texto.',
    errShortText: 'Cole o conteúdo completo do seu currículo (mínimo de 20 caracteres).',
    errSubmitFallback: 'Não foi possível enviar a sua candidatura. Tente novamente.',
  },
  en: {
    portal: 'Application Portal',
    toggleTheme: 'Toggle theme',
    toLight: 'Switch to light theme',
    toDark: 'Switch to dark theme',
    loadingJob: 'Loading job information...',
    jobNotFound: 'Job not found',
    loadFallback: 'This job is not available or the link is invalid.',
    receivedTitle: 'Application received!',
    receivedFor: 'We received your résumé for the',
    atCompany: 'position at',
    receivedTail: '. If your profile moves forward in the selection process, the hiring team will contact you using the details you provided.',
    openBadge: 'Applications Open',
    aboutCompany: 'About the company',
    companyWebsite: 'Company website',
    nameLabel: 'Full name *',
    namePh: 'Enter your full name',
    contactLabel: 'WhatsApp or contact email *',
    contactPh: 'E.g. +1 555 000-0000 or you@email.com',
    resumeLabel: 'Your Résumé *',
    uploadFile: 'Upload file',
    pasteText: 'Paste text',
    selectResume: 'Select your résumé (PDF, DOC or DOCX)',
    maxSize: 'Maximum size: 5 MB',
    changeFile: 'Change file',
    chooseFile: 'Choose file',
    remove: 'Remove',
    pastePh: 'Paste your work experience, education and key skills here...',
    privacy: 'Privacy: your details and résumé will be sent exclusively to the company responsible for this job.',
    sending: 'Sending application...',
    send: 'Send Application',
    errInvalidFormat: 'Invalid format. Please upload only a PDF, DOC or DOCX file.',
    errTooLarge: 'The file exceeds the 5 MB limit.',
    errName: 'Please enter your full name.',
    errContact: 'Enter a valid WhatsApp number (with area code) or email for contact.',
    errNoFile: 'Select your résumé in PDF, DOC or DOCX (up to 5 MB) or choose to paste the text.',
    errShortText: 'Paste the full content of your résumé (minimum 20 characters).',
    errSubmitFallback: 'Could not send your application. Please try again.',
  },
  es: {
    portal: 'Portal de Postulación',
    toggleTheme: 'Cambiar tema',
    toLight: 'Cambiar a tema claro',
    toDark: 'Cambiar a tema oscuro',
    loadingJob: 'Cargando información de la vacante...',
    jobNotFound: 'Vacante no encontrada',
    loadFallback: 'Esta vacante no está disponible o el enlace no es válido.',
    receivedTitle: '¡Postulación recibida!',
    receivedFor: 'Recibimos tu currículum para la vacante',
    atCompany: 'en la empresa',
    receivedTail: '. Si tu perfil avanza en el proceso de selección, el equipo responsable se pondrá en contacto por el medio indicado.',
    openBadge: 'Postulación Abierta',
    aboutCompany: 'Sobre la empresa',
    companyWebsite: 'Sitio de la empresa',
    nameLabel: 'Nombre completo *',
    namePh: 'Escribe tu nombre completo',
    contactLabel: 'WhatsApp o correo de contacto *',
    contactPh: 'Ej.: +34 612 345 678 o tu@email.com',
    resumeLabel: 'Tu Currículum *',
    uploadFile: 'Subir archivo',
    pasteText: 'Pegar texto',
    selectResume: 'Selecciona tu currículum (PDF, DOC o DOCX)',
    maxSize: 'Tamaño máximo: 5 MB',
    changeFile: 'Cambiar archivo',
    chooseFile: 'Elegir archivo',
    remove: 'Quitar',
    pastePh: 'Pega aquí tu experiencia profesional, formación y principales habilidades...',
    privacy: 'Privacidad: tus datos y currículum se enviarán exclusivamente a la empresa responsable de esta vacante.',
    sending: 'Enviando postulación...',
    send: 'Enviar Postulación',
    errInvalidFormat: 'Formato no válido. Sube solo un archivo PDF, DOC o DOCX.',
    errTooLarge: 'El archivo supera el límite de 5 MB.',
    errName: 'Por favor, indica tu nombre completo.',
    errContact: 'Indica un WhatsApp (con código de área) o un correo válido de contacto.',
    errNoFile: 'Selecciona tu currículum en PDF, DOC o DOCX (hasta 5 MB) o elige pegar el texto.',
    errShortText: 'Pega el contenido completo de tu currículum (mínimo 20 caracteres).',
    errSubmitFallback: 'No se pudo enviar tu postulación. Inténtalo de nuevo.',
  },
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'];

const PublicApplicationPage: React.FC<PublicApplicationPageProps> = ({
  publicId,
  isDarkMode,
  onToggleTheme,
}) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [job, setJob] = useState<PublicJobInfo | null>(null);
  const [loadingJob, setLoadingJob] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [resumeMode, setResumeMode] = useState<'file' | 'text'>('file');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingJob(true);
    setLoadError(null);

    fetchPublicJob(publicId)
      .then((info) => {
        if (!active) return;
        setJob(info);
      })
      .catch((err: any) => {
        if (!active) return;
        setLoadError(err?.message || s.loadFallback);
      })
      .finally(() => {
        if (active) setLoadingJob(false);
      });

    return () => {
      active = false;
    };
  }, [publicId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setResumeFile(null);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setFormError(s.errInvalidFormat);
      e.target.value = '';
      setResumeFile(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFormError(s.errTooLarge);
      e.target.value = '';
      setResumeFile(null);
      return;
    }

    setResumeFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = fullName.trim();
    const cleanContact = contact.trim();

    if (cleanName.length < 2) {
      setFormError(s.errName);
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanContact);
    const digitCount = cleanContact.replace(/\D/g, '').length;
    if (!isEmail && (digitCount < 8 || digitCount > 20)) {
      setFormError(s.errContact);
      return;
    }

    const formData = new FormData();
    formData.append('fullName', cleanName);
    formData.append('contact', cleanContact);

    if (resumeMode === 'file') {
      if (!resumeFile) {
        setFormError(s.errNoFile);
        return;
      }
      formData.append('resumeFile', resumeFile);
    } else {
      const cleanText = resumeText.trim();
      if (cleanText.length < 20) {
        setFormError(s.errShortText);
        return;
      }
      formData.append('resumeText', cleanText);
    }

    setSubmitting(true);
    try {
      await submitPublicApplication(publicId, formData);
      setSubmitted(true);
    } catch (err: any) {
      setFormError(err?.message || s.errSubmitFallback);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-50 dark:bg-slate-950 transition-colors duration-500 text-slate-900 dark:text-slate-100">
      <header className="bg-white/80 dark:bg-black/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex justify-between items-center gap-2 h-16 sm:h-20 min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 bg-gradient-to-br from-orange-600 to-amber-500 rounded-2xl flex items-center justify-center text-white text-xl shadow-lg shadow-orange-500/30">
                <i className="fas fa-bolt-lightning"></i>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black tracking-tighter uppercase block leading-none truncate">
                  <span className="text-slate-900 dark:text-white">Generator</span>
                  <span className="text-orange-500">Job</span>
                </span>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {s.portal}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 p-1.5">
              <span className="w-[92px] sm:w-[110px]"><LanguageSelector compact /></span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={s.toggleTheme}
              title={isDarkMode ? s.toLight : s.toDark}
              className="w-10 h-10 shrink-0 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-orange-500 hover:scale-105 transition-all border border-transparent dark:border-white/10 flex items-center justify-center"
            >
              <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} text-lg`}></i>
            </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 py-10 sm:py-16 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto">
          {loadingJob && (
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-12 sm:p-16 text-center shadow-xl">
              <div className="w-16 h-16 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin mx-auto mb-6"></div>
              <p className="text-lg font-black text-slate-800 dark:text-white">{s.loadingJob}</p>
            </div>
          )}

          {!loadingJob && loadError && (
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-10 sm:p-14 text-center shadow-xl space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto text-2xl">
                <i className="fas fa-link-slash"></i>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {s.jobNotFound}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                {loadError}
              </p>
            </div>
          )}

          {!loadingJob && job && submitted && (
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-10 sm:p-14 text-center shadow-2xl space-y-6 animate-fade-in">
              <div className="w-20 h-20 rounded-3xl bg-green-500/10 text-green-500 flex items-center justify-center mx-auto text-3xl">
                <i className="fas fa-circle-check"></i>
              </div>
              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                  {s.receivedTitle}
                </h1>
                <p className="text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                  {s.receivedFor}{' '}
                  <strong className="text-slate-900 dark:text-white">{job.title}</strong>
                  {job.companyName ? (
                    <>
                      {' '}
                      {s.atCompany} <strong className="text-slate-900 dark:text-white">{job.companyName}</strong>
                    </>
                  ) : null}
                  {s.receivedTail}
                </p>
              </div>
            </div>
          )}

          {!loadingJob && job && !submitted && (
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-in">
              <div className="bg-slate-950 p-6 sm:p-12 text-white relative overflow-hidden" style={job.company?.brandColor ? { boxShadow: `inset 0 4px 0 ${job.company.brandColor}` } : undefined}>
                <div className="absolute top-0 right-0 w-72 h-72 bg-orange-500/10 blur-[100px] rounded-full -mr-20 -mt-20"></div>
                <div className="relative z-10 space-y-3">
                  <span className="inline-block text-[10px] font-black px-3.5 py-1 rounded-full uppercase tracking-widest text-white"
                    style={{ backgroundColor: job.company?.brandColor || '#f97316' }}>
                    {s.openBadge}
                  </span>
                  {job.company && (
                    <div className="flex items-start gap-3 min-w-0 pt-1">
                      {job.company.logoUrl && (
                        <img src={job.company.logoUrl} alt="" className="w-14 h-14 rounded-2xl object-contain bg-white p-1 shrink-0" />
                      )}
                      <div className="min-w-0 space-y-1">
                        <p className="font-black text-white truncate">{job.company.name}</p>
                        {(job.company.sector || job.company.city || job.company.country) && (
                          <p className="text-xs text-slate-300">{[job.company.sector, job.company.city, job.company.country].filter(Boolean).join(' • ')}</p>
                        )}
                        {job.company.description && (
                          <p className="text-sm text-slate-300 leading-relaxed"><span className="font-bold text-slate-100">{s.aboutCompany}: </span>{job.company.description}</p>
                        )}
                        {job.company.website && (
                          <a href={job.company.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-300 hover:text-orange-200 break-all">
                            <i className="fas fa-globe"></i>{s.companyWebsite}
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                    {job.title}
                  </h1>
                  {job.companyName && !job.company && (
                    <p className="text-slate-300 font-bold text-sm flex items-center gap-2">
                      <i className="fas fa-building text-orange-400"></i>
                      <span>{job.companyName}</span>
                    </p>
                  )}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-5 sm:p-12 space-y-7">
                {formError && (
                  <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-sm font-bold flex items-start gap-3">
                    <i className="fas fa-triangle-exclamation mt-0.5 shrink-0"></i>
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 block">
                    {s.nameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={s.namePh}
                    className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-semibold"
                  />
                </div>

                <div className="space-y-2.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1 block">
                    {s.contactLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={s.contactPh}
                    className="w-full px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none transition-all font-semibold"
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">
                      {s.resumeLabel}
                    </label>
                    <div className="inline-flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setResumeMode('file');
                          setFormError(null);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                          resumeMode === 'file'
                            ? 'bg-orange-500 text-white shadow'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {s.uploadFile}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResumeMode('text');
                          setFormError(null);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                          resumeMode === 'text'
                            ? 'bg-orange-500 text-white shadow'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {s.pasteText}
                      </button>
                    </div>
                  </div>

                  {resumeMode === 'file' ? (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-orange-500/10 text-orange-500 flex items-center justify-center mx-auto text-xl">
                        <i className="fas fa-file-arrow-up"></i>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                          {resumeFile ? resumeFile.name : s.selectResume}
                        </p>
                        <p className="text-xs text-slate-400">
                          {resumeFile
                            ? `${(resumeFile.size / (1024 * 1024)).toFixed(2)} MB`
                            : s.maxSize}
                        </p>
                      </div>
                      <div className="flex justify-center gap-3 pt-1">
                        <label className="cursor-pointer px-5 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-black uppercase tracking-wider hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all">
                          {resumeFile ? s.changeFile : s.chooseFile}
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                        </label>
                        {resumeFile && (
                          <button
                            type="button"
                            onClick={() => setResumeFile(null)}
                            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-500 hover:text-red-500 transition-all"
                          >
                            {s.remove}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <textarea
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                      placeholder={s.pastePh}
                      className="w-full h-56 px-5 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 dark:text-white focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 outline-none resize-none text-sm font-medium leading-relaxed"
                    />
                  )}
                </div>

                <div className="flex items-start gap-3 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3.5">
                  <i className="fas fa-shield-halved text-orange-600 mt-0.5 shrink-0"></i>
                  <span>
                    {s.privacy}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-slate-950 dark:bg-white text-white dark:text-slate-950 font-black py-5 rounded-2xl transition-all flex items-center justify-center gap-3 shadow-xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed uppercase text-xs tracking-[0.2em]"
                >
                  {submitting ? (
                    <>
                      <i className="fas fa-spinner animate-spin"></i>
                      <span>{s.sending}</span>
                    </>
                  ) : (
                    <>
                      <i className="fas fa-paper-plane"></i>
                      <span>{s.send}</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default PublicApplicationPage;
