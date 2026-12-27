import React, { useState, useEffect } from 'react';
import {
  CandidateAnalysis,
  InterviewPrefill,
  JobDescription,
  SavedInterviewScript,
  AuthCompany,
} from '../types';
import { deleteServerApplication, fetchMyApplications } from '../services/geminiService';
import { Lang, pick, useLang } from '../i18n';
import AuthBar from './AuthBar';

const ptBR = {
  jobRemoved: 'Vaga removida do histórico.',
  analysisRemoved: 'Análise de currículo removida do histórico.',
  scriptRemoved: 'Roteiro de entrevista removido do histórico.',
  jobCopied: 'Vaga copiada para a área de transferência!',
  linkCopied: 'Link de candidatura copiado!',
  suggestedCopied: 'Texto sugerido com o link copiado!',
  analysisCopied: 'Resumo da análise copiado!',
  scriptCopied: 'Roteiro de entrevista copiado!',
  jobsCleared: 'Histórico de vagas limpo com sucesso.',
  analysesCleared: 'Histórico de análises limpo com sucesso.',
  scriptsCleared: 'Histórico de roteiros limpo com sucesso.',
  locLabel: 'Local',
  workModelLabel: 'Modelo de trabalho',
  salaryLabel: 'Salário',
  requirementsLabel: 'Requisitos',
  responsibilitiesLabel: 'Responsabilidades',
  niceToHaveLabel: 'Diferenciais',
  benefitsLabel: 'Benefícios',
  shareTitle: (title: string) => `Vaga: ${title}`,
  shareText: (title: string, seniority: string, summary: string) =>
    `Confira esta vaga gerada via GeneratorJob: ${title} (${seniority})\n\n${summary}`,
  suggestedPost: (title: string, companyName: string | undefined, url: string) =>
    `Estamos com uma vaga aberta para ${title}${companyName ? ` na ${companyName}` : ''}! Candidate-se enviando seu currículo pelo link: ${url}`,
  candidateLabel: 'Candidato',
  jobLabel: 'Vaga',
  matchLabel: 'Compatibilidade',
  verdictLabel: 'Parecer',
  strengthsLabel: 'Pontos Fortes',
  gapsLabel: 'Lacunas',
  excerptsLabel: 'Trechos do Currículo',
  scriptLabel: 'Roteiro de Entrevista',
  focusLabel: 'Foco',
  intentLabel: 'Intenção',
  successLabel: 'Evidências de Sucesso',
  prefillCandidate: (name: string, pct: number) => `Candidato: ${name} (${pct}% de compatibilidade)`,
  prefillGaps: (list: string) => `Lacunas a investigar: ${list}`,
  prefillStrengths: (list: string) => `Pontos fortes a validar: ${list}`,
  clearJobsTitle: 'Limpar histórico de vagas?',
  clearJobsDesc: 'Esta ação apagará permanentemente todas as vagas salvas neste dispositivo.',
  clearAnalysesTitle: 'Limpar histórico de análises?',
  clearAnalysesDesc: 'Esta ação apagará permanentemente todas as análises de currículo salvas neste dispositivo.',
  clearScriptsTitle: 'Limpar histórico de roteiros?',
  clearScriptsDesc: 'Esta ação apagará permanentemente todos os roteiros de entrevista salvos neste dispositivo.',
  tabJobs: 'Vagas',
  tabAnalyses: 'Análises',
  tabInterviews: 'Entrevistas',
  closeNotice: 'Fechar aviso',
  cancel: 'Cancelar',
  confirm: 'Confirmar',
  titleA: 'Cofre de',
  titleB: 'Histórico',
  subtitle: 'Vagas e candidatos da sua empresa, visíveis só com login.',
  loginGateTitle: 'Entre na conta da empresa para ver o histórico',
  loginGateDesc: 'Vagas e candidatos não ficam expostos antes do login.',
  clearCategory: 'Limpar Categoria',
  emptyJobsTitle: 'Nenhuma vaga salva',
  emptyJobsDesc: 'Inicie a geração de vagas para preencher seu banco de oportunidades.',
  delete: 'Excluir',
  deleteJobAria: (title: string) => `Excluir vaga ${title}`,
  deleteJobTitle: 'Excluir vaga',
  copyApplyLink: 'Copiar link de candidatura',
  copyApplyLinkTitle: 'Copiar link público de candidatura desta vaga',
  open: 'Abrir',
  openJobTitle: 'Abrir detalhes da vaga',
  share: 'Compartilhar',
  shareJobTitle: 'Compartilhar vaga',
  shareJobAria: (title: string) => `Compartilhar vaga ${title}`,
  emptyAnalysesTitle: 'Nenhuma análise salva',
  emptyAnalysesDesc: 'Avalie currículos na aba Ranking para manter seu histórico de triagens.',
  awaiting: 'Aguardando análise',
  compatible: (pct: number) => `${pct}% Compatível`,
  manual: 'Manual',
  publicLink: 'Link Público',
  deleteAnalysisAria: (name: string) => `Excluir análise de ${name}`,
  deleteAnalysisTitle: 'Excluir análise',
  strengthsGaps: (n: number, m: number) => `${n} pontos fortes e ${m} lacunas identificadas.`,
  openAnalysisTitle: 'Abrir detalhes da análise',
  copy: 'Copiar',
  copySummaryTitle: 'Copiar resumo da análise',
  copySummaryAria: (name: string) => `Copiar resumo de ${name}`,
  emptyScriptsTitle: 'Nenhum roteiro salvo',
  emptyScriptsDesc: 'Gere roteiros na aba Entrevistas para acessá-los aqui quando precisar.',
  questions: (n: number) => `${n} Questões`,
  deleteScriptAria: (role: string) => `Excluir roteiro para ${role}`,
  deleteScriptTitle: 'Excluir roteiro',
  scriptFallback: 'Roteiro estruturado baseado em competências e comportamento.',
  openScriptTitle: 'Abrir roteiro completo',
  copyScriptTitle: 'Copiar roteiro de entrevista',
  copyScriptAria: (role: string) => `Copiar roteiro para ${role}`,
  historyJob: 'Histórico / Vaga',
  closeJob: 'Fechar vaga',
  mission: 'A Missão',
  responsibilities: 'Responsabilidades',
  keyRequirements: 'Requisitos Chave',
  niceToHave: 'Diferenciais',
  benefits: 'Benefícios',
  publicLinkTitle: 'Link Público de Candidatura',
  copyTextLink: 'Copiar texto + link',
  downloadPdf: 'Baixar PDF',
  analysisOf: 'Análise de Currículo',
  closeAnalysis: 'Fechar análise',
  matchWithJob: 'Compatibilidade com a Vaga',
  verdictGeneral: 'Parecer Geral',
  strengths: 'Pontos Fortes',
  noStrengths: 'Nenhum ponto forte registrado.',
  gapsTitle: 'Lacunas nos Requisitos',
  noGaps: 'Nenhuma lacuna relevante identificada.',
  excerptsTitle: 'Trechos do Currículo que Sustentam a Avaliação',
  noExcerpts: 'Nenhum trecho literal registrado para esta análise.',
  suggestedQuestions: 'Perguntas Sugeridas',
  prepareInterview: 'Preparar Entrevista',
  close: 'Fechar',
  closeScript: 'Fechar roteiro',
  questionIntent: 'Intenção da Pergunta',
  successEvidence: 'Evidências de Sucesso',
  copyScript: 'Copiar Roteiro',
};
type Strings = typeof ptBR;
const STR: Record<Lang, Strings> = {
  'pt-BR': ptBR,
  'pt-PT': {
    jobRemoved: 'Vaga removida do histórico.',
    analysisRemoved: 'Análise de currículo removida do histórico.',
    scriptRemoved: 'Guião de entrevista removido do histórico.',
    jobCopied: 'Vaga copiada para a área de transferência!',
    linkCopied: 'Ligação de candidatura copiada!',
    suggestedCopied: 'Texto sugerido com a ligação copiado!',
    analysisCopied: 'Resumo da análise copiado!',
    scriptCopied: 'Guião de entrevista copiado!',
    jobsCleared: 'Histórico de vagas limpo com sucesso.',
    analysesCleared: 'Histórico de análises limpo com sucesso.',
    scriptsCleared: 'Histórico de guiões limpo com sucesso.',
    locLabel: 'Local',
    workModelLabel: 'Modelo de trabalho',
    salaryLabel: 'Salário',
    requirementsLabel: 'Requisitos',
    responsibilitiesLabel: 'Responsabilidades',
    niceToHaveLabel: 'Diferenciais',
    benefitsLabel: 'Benefícios',
    shareTitle: (title: string) => `Vaga: ${title}`,
    shareText: (title: string, seniority: string, summary: string) =>
      `Veja esta vaga gerada através do GeneratorJob: ${title} (${seniority})\n\n${summary}`,
    suggestedPost: (title: string, companyName: string | undefined, url: string) =>
      `Temos uma vaga aberta para ${title}${companyName ? ` na ${companyName}` : ''}! Candidate-se enviando o seu currículo através da ligação: ${url}`,
    candidateLabel: 'Candidato',
    jobLabel: 'Vaga',
    matchLabel: 'Compatibilidade',
    verdictLabel: 'Parecer',
    strengthsLabel: 'Pontos Fortes',
    gapsLabel: 'Lacunas',
    excerptsLabel: 'Trechos do Currículo',
    scriptLabel: 'Guião de Entrevista',
    focusLabel: 'Foco',
    intentLabel: 'Intenção',
    successLabel: 'Evidências de Sucesso',
    prefillCandidate: (name: string, pct: number) => `Candidato: ${name} (${pct}% de compatibilidade)`,
    prefillGaps: (list: string) => `Lacunas a investigar: ${list}`,
    prefillStrengths: (list: string) => `Pontos fortes a validar: ${list}`,
    clearJobsTitle: 'Limpar histórico de vagas?',
    clearJobsDesc: 'Esta ação apagará permanentemente todas as vagas guardadas neste dispositivo.',
    clearAnalysesTitle: 'Limpar histórico de análises?',
    clearAnalysesDesc: 'Esta ação apagará permanentemente todas as análises de currículo guardadas neste dispositivo.',
    clearScriptsTitle: 'Limpar histórico de guiões?',
    clearScriptsDesc: 'Esta ação apagará permanentemente todos os guiões de entrevista guardados neste dispositivo.',
    tabJobs: 'Vagas',
    tabAnalyses: 'Análises',
    tabInterviews: 'Entrevistas',
    closeNotice: 'Fechar aviso',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    titleA: 'Cofre de',
    titleB: 'Histórico',
    subtitle: 'Vagas e candidatos da sua empresa, visíveis apenas com sessão iniciada.',
    loginGateTitle: 'Inicie sessão na conta da empresa para ver o histórico',
    loginGateDesc: 'Vagas e candidatos não ficam expostos antes do início de sessão.',
    clearCategory: 'Limpar Categoria',
    emptyJobsTitle: 'Nenhuma vaga guardada',
    emptyJobsDesc: 'Inicie a geração de vagas para preencher o seu banco de oportunidades.',
    delete: 'Eliminar',
    deleteJobAria: (title: string) => `Eliminar vaga ${title}`,
    deleteJobTitle: 'Eliminar vaga',
    copyApplyLink: 'Copiar ligação de candidatura',
    copyApplyLinkTitle: 'Copiar ligação pública de candidatura desta vaga',
    open: 'Abrir',
    openJobTitle: 'Abrir detalhes da vaga',
    share: 'Partilhar',
    shareJobTitle: 'Partilhar vaga',
    shareJobAria: (title: string) => `Partilhar vaga ${title}`,
    emptyAnalysesTitle: 'Nenhuma análise guardada',
    emptyAnalysesDesc: 'Avalie currículos no separador Ranking para manter o seu histórico de triagens.',
    awaiting: 'A aguardar análise',
    compatible: (pct: number) => `${pct}% Compatível`,
    manual: 'Manual',
    publicLink: 'Ligação Pública',
    deleteAnalysisAria: (name: string) => `Eliminar análise de ${name}`,
    deleteAnalysisTitle: 'Eliminar análise',
    strengthsGaps: (n: number, m: number) => `${n} pontos fortes e ${m} lacunas identificadas.`,
    openAnalysisTitle: 'Abrir detalhes da análise',
    copy: 'Copiar',
    copySummaryTitle: 'Copiar resumo da análise',
    copySummaryAria: (name: string) => `Copiar resumo de ${name}`,
    emptyScriptsTitle: 'Nenhum guião guardado',
    emptyScriptsDesc: 'Gere guiões no separador Entrevistas para aceder-lhes aqui quando precisar.',
    questions: (n: number) => `${n} Questões`,
    deleteScriptAria: (role: string) => `Eliminar guião para ${role}`,
    deleteScriptTitle: 'Eliminar guião',
    scriptFallback: 'Guião estruturado baseado em competências e comportamento.',
    openScriptTitle: 'Abrir guião completo',
    copyScriptTitle: 'Copiar guião de entrevista',
    copyScriptAria: (role: string) => `Copiar guião para ${role}`,
    historyJob: 'Histórico / Vaga',
    closeJob: 'Fechar vaga',
    mission: 'A Missão',
    responsibilities: 'Responsabilidades',
    keyRequirements: 'Requisitos-Chave',
    niceToHave: 'Diferenciais',
    benefits: 'Benefícios',
    publicLinkTitle: 'Ligação Pública de Candidatura',
    copyTextLink: 'Copiar texto + ligação',
    downloadPdf: 'Descarregar PDF',
    analysisOf: 'Análise de Currículo',
    closeAnalysis: 'Fechar análise',
    matchWithJob: 'Compatibilidade com a Vaga',
    verdictGeneral: 'Parecer Geral',
    strengths: 'Pontos Fortes',
    noStrengths: 'Nenhum ponto forte registado.',
    gapsTitle: 'Lacunas nos Requisitos',
    noGaps: 'Nenhuma lacuna relevante identificada.',
    excerptsTitle: 'Trechos do Currículo que Sustentam a Avaliação',
    noExcerpts: 'Nenhum trecho literal registado para esta análise.',
    suggestedQuestions: 'Perguntas Sugeridas',
    prepareInterview: 'Preparar Entrevista',
    close: 'Fechar',
    closeScript: 'Fechar guião',
    questionIntent: 'Intenção da Pergunta',
    successEvidence: 'Evidências de Sucesso',
    copyScript: 'Copiar Guião',
  },
  en: {
    jobRemoved: 'Job removed from history.',
    analysisRemoved: 'Résumé analysis removed from history.',
    scriptRemoved: 'Interview script removed from history.',
    jobCopied: 'Job copied to clipboard!',
    linkCopied: 'Application link copied!',
    suggestedCopied: 'Suggested text with the link copied!',
    analysisCopied: 'Analysis summary copied!',
    scriptCopied: 'Interview script copied!',
    jobsCleared: 'Job history cleared successfully.',
    analysesCleared: 'Analysis history cleared successfully.',
    scriptsCleared: 'Script history cleared successfully.',
    locLabel: 'Location',
    workModelLabel: 'Work model',
    salaryLabel: 'Salary',
    requirementsLabel: 'Requirements',
    responsibilitiesLabel: 'Responsibilities',
    niceToHaveLabel: 'Nice to have',
    benefitsLabel: 'Benefits',
    shareTitle: (title: string) => `Job: ${title}`,
    shareText: (title: string, seniority: string, summary: string) =>
      `Check out this job generated with GeneratorJob: ${title} (${seniority})\n\n${summary}`,
    suggestedPost: (title: string, companyName: string | undefined, url: string) =>
      `We have an open position for ${title}${companyName ? ` at ${companyName}` : ''}! Apply by sending your résumé through this link: ${url}`,
    candidateLabel: 'Candidate',
    jobLabel: 'Job',
    matchLabel: 'Match',
    verdictLabel: 'Verdict',
    strengthsLabel: 'Strengths',
    gapsLabel: 'Gaps',
    excerptsLabel: 'Résumé Excerpts',
    scriptLabel: 'Interview Script',
    focusLabel: 'Focus',
    intentLabel: 'Intent',
    successLabel: 'Evidence of Success',
    prefillCandidate: (name: string, pct: number) => `Candidate: ${name} (${pct}% match)`,
    prefillGaps: (list: string) => `Gaps to investigate: ${list}`,
    prefillStrengths: (list: string) => `Strengths to validate: ${list}`,
    clearJobsTitle: 'Clear job history?',
    clearJobsDesc: 'This will permanently delete all jobs saved on this device.',
    clearAnalysesTitle: 'Clear analysis history?',
    clearAnalysesDesc: 'This will permanently delete all résumé analyses saved on this device.',
    clearScriptsTitle: 'Clear script history?',
    clearScriptsDesc: 'This will permanently delete all interview scripts saved on this device.',
    tabJobs: 'Jobs',
    tabAnalyses: 'Analyses',
    tabInterviews: 'Interviews',
    closeNotice: 'Dismiss notice',
    cancel: 'Cancel',
    confirm: 'Confirm',
    titleA: 'History',
    titleB: 'Vault',
    subtitle: 'Your company jobs and candidates, visible only when signed in.',
    loginGateTitle: 'Sign in to your company account to see history',
    loginGateDesc: 'Jobs and candidates are not exposed before sign-in.',
    clearCategory: 'Clear Category',
    emptyJobsTitle: 'No saved jobs',
    emptyJobsDesc: 'Start generating jobs to fill your pool of opportunities.',
    delete: 'Delete',
    deleteJobAria: (title: string) => `Delete job ${title}`,
    deleteJobTitle: 'Delete job',
    copyApplyLink: 'Copy application link',
    copyApplyLinkTitle: 'Copy the public application link for this job',
    open: 'Open',
    openJobTitle: 'Open job details',
    share: 'Share',
    shareJobTitle: 'Share job',
    shareJobAria: (title: string) => `Share job ${title}`,
    emptyAnalysesTitle: 'No saved analyses',
    emptyAnalysesDesc: 'Evaluate résumés in the Ranking tab to keep your screening history.',
    awaiting: 'Awaiting analysis',
    compatible: (pct: number) => `${pct}% Match`,
    manual: 'Manual',
    publicLink: 'Public Link',
    deleteAnalysisAria: (name: string) => `Delete analysis of ${name}`,
    deleteAnalysisTitle: 'Delete analysis',
    strengthsGaps: (n: number, m: number) => `${n} strengths and ${m} gaps identified.`,
    openAnalysisTitle: 'Open analysis details',
    copy: 'Copy',
    copySummaryTitle: 'Copy analysis summary',
    copySummaryAria: (name: string) => `Copy summary of ${name}`,
    emptyScriptsTitle: 'No saved scripts',
    emptyScriptsDesc: 'Generate scripts in the Interviews tab to access them here whenever you need.',
    questions: (n: number) => `${n} Questions`,
    deleteScriptAria: (role: string) => `Delete script for ${role}`,
    deleteScriptTitle: 'Delete script',
    scriptFallback: 'Structured script based on skills and behavior.',
    openScriptTitle: 'Open full script',
    copyScriptTitle: 'Copy interview script',
    copyScriptAria: (role: string) => `Copy script for ${role}`,
    historyJob: 'History / Job',
    closeJob: 'Close job',
    mission: 'The Mission',
    responsibilities: 'Responsibilities',
    keyRequirements: 'Key Requirements',
    niceToHave: 'Nice to Have',
    benefits: 'Benefits',
    publicLinkTitle: 'Public Application Link',
    copyTextLink: 'Copy text + link',
    downloadPdf: 'Download PDF',
    analysisOf: 'Résumé Analysis',
    closeAnalysis: 'Close analysis',
    matchWithJob: 'Match with the Job',
    verdictGeneral: 'Overall Verdict',
    strengths: 'Strengths',
    noStrengths: 'No strengths recorded.',
    gapsTitle: 'Requirement Gaps',
    noGaps: 'No relevant gaps identified.',
    excerptsTitle: 'Résumé Excerpts Supporting the Evaluation',
    noExcerpts: 'No literal excerpts recorded for this analysis.',
    suggestedQuestions: 'Suggested Questions',
    prepareInterview: 'Prepare Interview',
    close: 'Close',
    closeScript: 'Close script',
    questionIntent: 'Question Intent',
    successEvidence: 'Evidence of Success',
    copyScript: 'Copy Script',
  },
  es: {
    jobRemoved: 'Vacante eliminada del historial.',
    analysisRemoved: 'Análisis de currículum eliminado del historial.',
    scriptRemoved: 'Guion de entrevista eliminado del historial.',
    jobCopied: '¡Vacante copiada al portapapeles!',
    linkCopied: '¡Enlace de postulación copiado!',
    suggestedCopied: '¡Texto sugerido con el enlace copiado!',
    analysisCopied: '¡Resumen del análisis copiado!',
    scriptCopied: '¡Guion de entrevista copiado!',
    jobsCleared: 'Historial de vacantes borrado con éxito.',
    analysesCleared: 'Historial de análisis borrado con éxito.',
    scriptsCleared: 'Historial de guiones borrado con éxito.',
    locLabel: 'Ubicación',
    workModelLabel: 'Modalidad de trabajo',
    salaryLabel: 'Salario',
    requirementsLabel: 'Requisitos',
    responsibilitiesLabel: 'Responsabilidades',
    niceToHaveLabel: 'Diferenciales',
    benefitsLabel: 'Beneficios',
    shareTitle: (title: string) => `Vacante: ${title}`,
    shareText: (title: string, seniority: string, summary: string) =>
      `Mira esta vacante generada con GeneratorJob: ${title} (${seniority})\n\n${summary}`,
    suggestedPost: (title: string, companyName: string | undefined, url: string) =>
      `¡Tenemos una vacante abierta para ${title}${companyName ? ` en ${companyName}` : ''}! Postúlate enviando tu currículum por este enlace: ${url}`,
    candidateLabel: 'Candidato',
    jobLabel: 'Vacante',
    matchLabel: 'Compatibilidad',
    verdictLabel: 'Dictamen',
    strengthsLabel: 'Puntos Fuertes',
    gapsLabel: 'Brechas',
    excerptsLabel: 'Fragmentos del Currículum',
    scriptLabel: 'Guion de Entrevista',
    focusLabel: 'Enfoque',
    intentLabel: 'Intención',
    successLabel: 'Evidencias de Éxito',
    prefillCandidate: (name: string, pct: number) => `Candidato: ${name} (${pct}% de compatibilidad)`,
    prefillGaps: (list: string) => `Brechas a investigar: ${list}`,
    prefillStrengths: (list: string) => `Puntos fuertes a validar: ${list}`,
    clearJobsTitle: '¿Borrar el historial de vacantes?',
    clearJobsDesc: 'Esta acción eliminará permanentemente todas las vacantes guardadas en este dispositivo.',
    clearAnalysesTitle: '¿Borrar el historial de análisis?',
    clearAnalysesDesc: 'Esta acción eliminará permanentemente todos los análisis de currículum guardados en este dispositivo.',
    clearScriptsTitle: '¿Borrar el historial de guiones?',
    clearScriptsDesc: 'Esta acción eliminará permanentemente todos los guiones de entrevista guardados en este dispositivo.',
    tabJobs: 'Vacantes',
    tabAnalyses: 'Análisis',
    tabInterviews: 'Entrevistas',
    closeNotice: 'Cerrar aviso',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    titleA: 'Cofre de',
    titleB: 'Historial',
    subtitle: 'Vacantes y candidatos de tu empresa, visibles solo con sesión iniciada.',
    loginGateTitle: 'Inicia sesión en la cuenta de la empresa para ver el historial',
    loginGateDesc: 'Las vacantes y los candidatos no quedan expuestos antes de iniciar sesión.',
    clearCategory: 'Borrar Categoría',
    emptyJobsTitle: 'Ninguna vacante guardada',
    emptyJobsDesc: 'Empieza a generar vacantes para llenar tu banco de oportunidades.',
    delete: 'Eliminar',
    deleteJobAria: (title: string) => `Eliminar vacante ${title}`,
    deleteJobTitle: 'Eliminar vacante',
    copyApplyLink: 'Copiar enlace de postulación',
    copyApplyLinkTitle: 'Copiar enlace público de postulación de esta vacante',
    open: 'Abrir',
    openJobTitle: 'Abrir detalles de la vacante',
    share: 'Compartir',
    shareJobTitle: 'Compartir vacante',
    shareJobAria: (title: string) => `Compartir vacante ${title}`,
    emptyAnalysesTitle: 'Ningún análisis guardado',
    emptyAnalysesDesc: 'Evalúa currículums en la pestaña Ranking para mantener tu historial de selección.',
    awaiting: 'Esperando análisis',
    compatible: (pct: number) => `${pct}% Compatible`,
    manual: 'Manual',
    publicLink: 'Enlace Público',
    deleteAnalysisAria: (name: string) => `Eliminar análisis de ${name}`,
    deleteAnalysisTitle: 'Eliminar análisis',
    strengthsGaps: (n: number, m: number) => `${n} puntos fuertes y ${m} brechas identificadas.`,
    openAnalysisTitle: 'Abrir detalles del análisis',
    copy: 'Copiar',
    copySummaryTitle: 'Copiar resumen del análisis',
    copySummaryAria: (name: string) => `Copiar resumen de ${name}`,
    emptyScriptsTitle: 'Ningún guion guardado',
    emptyScriptsDesc: 'Genera guiones en la pestaña Entrevistas para acceder a ellos aquí cuando lo necesites.',
    questions: (n: number) => `${n} Preguntas`,
    deleteScriptAria: (role: string) => `Eliminar guion para ${role}`,
    deleteScriptTitle: 'Eliminar guion',
    scriptFallback: 'Guion estructurado basado en competencias y comportamiento.',
    openScriptTitle: 'Abrir guion completo',
    copyScriptTitle: 'Copiar guion de entrevista',
    copyScriptAria: (role: string) => `Copiar guion para ${role}`,
    historyJob: 'Historial / Vacante',
    closeJob: 'Cerrar vacante',
    mission: 'La Misión',
    responsibilities: 'Responsabilidades',
    keyRequirements: 'Requisitos Clave',
    niceToHave: 'Diferenciales',
    benefits: 'Beneficios',
    publicLinkTitle: 'Enlace Público de Postulación',
    copyTextLink: 'Copiar texto + enlace',
    downloadPdf: 'Descargar PDF',
    analysisOf: 'Análisis de Currículum',
    closeAnalysis: 'Cerrar análisis',
    matchWithJob: 'Compatibilidad con la Vacante',
    verdictGeneral: 'Dictamen General',
    strengths: 'Puntos Fuertes',
    noStrengths: 'Ningún punto fuerte registrado.',
    gapsTitle: 'Brechas en los Requisitos',
    noGaps: 'Ninguna brecha relevante identificada.',
    excerptsTitle: 'Fragmentos del Currículum que Respaldan la Evaluación',
    noExcerpts: 'Ningún fragmento literal registrado para este análisis.',
    suggestedQuestions: 'Preguntas Sugeridas',
    prepareInterview: 'Preparar Entrevista',
    close: 'Cerrar',
    closeScript: 'Cerrar guion',
    questionIntent: 'Intención de la Pregunta',
    successEvidence: 'Evidencias de Éxito',
    copyScript: 'Copiar Guion',
  },
};

interface HistoryViewProps {
  company?: AuthCompany | null;
  onCompanyChange?: (company: AuthCompany | null) => void;
  onInterviewClick?: (prefill: InterviewPrefill) => void;
}

type HistoryTab = 'jobs' | 'analyses' | 'interviews';

const HistoryView: React.FC<HistoryViewProps> = ({ company, onCompanyChange, onInterviewClick }) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const sourceLabel = (src?: string) => (src === 'Link Público' ? s.publicLink : !src || src === 'Manual' ? s.manual : src);
  const [activeTab, setActiveTab] = useState<HistoryTab>('jobs');

  const [jobHistory, setJobHistory] = useState<JobDescription[]>([]);
  const [analysisHistory, setAnalysisHistory] = useState<CandidateAnalysis[]>([]);
  const [interviewHistory, setInterviewHistory] = useState<SavedInterviewScript[]>([]);

  const [selectedJob, setSelectedJob] = useState<JobDescription | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<CandidateAnalysis | null>(null);
  const [selectedScript, setSelectedScript] = useState<SavedInterviewScript | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    if (!company) {
      setJobHistory([]);
      setAnalysisHistory([]);
      setInterviewHistory([]);
      return;
    }
    try {
      const savedInterviews = localStorage.getItem('recruitai_interview_history');
      if (savedInterviews) setInterviewHistory(JSON.parse(savedInterviews));
    } catch (e) {
      console.error(e);
    }
    fetch('/api/history', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const items = Array.isArray(data.items) ? data.items : [];
        setJobHistory(items.filter((i: any) => i.kind === 'job').map((i: any) => ({
          id: i.payload?.publicId || i.id,
          timestamp: i.createdAt,
          keywords: '',
          ...i.payload,
        })));
      })
      .catch((err) => console.warn('Error loading company history:', err));
    fetchMyApplications()
      .then((res) => setAnalysisHistory(res.applications || []))
      .catch((err) => console.warn('Error syncing applications in history:', err));
  }, [company]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const deleteJobFromHistory = (id: string) => {
    const updated = jobHistory.filter(j => j.id !== id);
    setJobHistory(updated);
    localStorage.setItem('recruitai_job_history', JSON.stringify(updated));
    if (selectedJob?.id === id) setSelectedJob(null);
    showFeedback(s.jobRemoved);
  };

  const deleteAnalysisFromHistory = (id: string) => {
    const target = analysisHistory.find(a => a.id === id);
    const updated = analysisHistory.filter(a => a.id !== id);
    setAnalysisHistory(updated);
    if (selectedAnalysis?.id === id) setSelectedAnalysis(null);
    if (target) {
      deleteServerApplication(id).catch(() => undefined);
    }
    showFeedback(s.analysisRemoved);
  };

  const deleteScriptFromHistory = (id: string) => {
    const updated = interviewHistory.filter(s => s.id !== id);
    setInterviewHistory(updated);
    localStorage.setItem('recruitai_interview_history', JSON.stringify(updated));
    if (selectedScript?.id === id) setSelectedScript(null);
    showFeedback(s.scriptRemoved);
  };

  const copyJobToClipboard = (job: JobDescription) => {
    const metaParts = [
      job.location ? `${s.locLabel}: ${job.location}` : '',
      job.workModel ? `${s.workModelLabel}: ${job.workModel}` : '',
      job.salary ? `${s.salaryLabel}: ${job.salary}` : '',
    ].filter(Boolean);
    const parts = [`${job.title} (${job.seniority})`, metaParts.join(' | '), job.summary];
    if (job.requirements?.length) parts.push(`${s.requirementsLabel}:\n${job.requirements.join('\n')}`);
    if (job.responsibilities?.length) parts.push(`${s.responsibilitiesLabel}:\n${job.responsibilities.join('\n')}`);
    if (job.niceToHave?.length) parts.push(`${s.niceToHaveLabel}:\n${job.niceToHave.join('\n')}`);
    if (job.benefits?.length) parts.push(`${s.benefitsLabel}:\n${job.benefits.join('\n')}`);
    navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
    showFeedback(s.jobCopied);
  };

  const shareJob = async (job: JobDescription) => {
    const shareData = {
      title: s.shareTitle(job.title),
      text: s.shareText(job.title, job.seniority, job.summary),
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (e) {
        copyJobToClipboard(job);
      }
    } else {
      copyJobToClipboard(job);
    }
  };

  const getPublicApplyUrl = (publicId: string) =>
    `${window.location.origin}/candidatura/${publicId}`;

  const getSuggestedPostText = (job: JobDescription) => {
    if (!job.publicId) return '';
    const url = getPublicApplyUrl(job.publicId);
    return s.suggestedPost(job.title, job.companyName, url);
  };

  const copyPublicApplyLink = (job: JobDescription) => {
    if (!job.publicId) return;
    navigator.clipboard.writeText(getPublicApplyUrl(job.publicId));
    showFeedback(s.linkCopied);
  };

  const copySuggestedPostWithLink = (job: JobDescription) => {
    const text = getSuggestedPostText(job);
    if (!text) return;
    navigator.clipboard.writeText(text);
    showFeedback(s.suggestedCopied);
  };

  const copyAnalysisToClipboard = (analysis: CandidateAnalysis) => {
    const parts = [
      `${s.candidateLabel}: ${analysis.candidateName}`,
      `${s.jobLabel}: ${analysis.jobTitle}`,
      `${s.matchLabel}: ${analysis.matchPercentage}%`,
      analysis.recommendation ? `${s.verdictLabel}: ${analysis.recommendation}` : '',
      analysis.strengths?.length ? `${s.strengthsLabel}:\n- ${analysis.strengths.join('\n- ')}` : '',
      analysis.gaps?.length ? `${s.gapsLabel}:\n- ${analysis.gaps.join('\n- ')}` : '',
      analysis.evidenceExcerpts?.length ? `${s.excerptsLabel}:\n- "${analysis.evidenceExcerpts.join('"\n- "')}"` : '',
    ];
    navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
    showFeedback(s.analysisCopied);
  };

  const copyScriptToClipboard = (script: SavedInterviewScript) => {
    const header = [
      `${s.scriptLabel}: ${script.role}`,
      script.focus ? `${s.focusLabel}: ${script.focus}` : '',
    ].filter(Boolean).join('\n');

    const body = script.questions
      .map(
        (q, i) =>
          `${i + 1}. [${q.category}] ${q.question}\n${s.intentLabel}: ${q.intent}\n${s.successLabel}: ${q.expectedAnswer}`
      )
      .join('\n\n');

    navigator.clipboard.writeText(`${header}\n\n${body}`);
    showFeedback(s.scriptCopied);
  };

  const downloadPDF = () => {
    window.print();
  };

  const confirmClearHistory = () => {
    if (activeTab === 'jobs') {
      localStorage.removeItem('recruitai_job_history');
      setJobHistory([]);
      setSelectedJob(null);
      showFeedback(s.jobsCleared);
    } else if (activeTab === 'analyses') {
      localStorage.removeItem('recruitai_candidate_history');
      setAnalysisHistory([]);
      setSelectedAnalysis(null);
      showFeedback(s.analysesCleared);
    } else {
      localStorage.removeItem('recruitai_interview_history');
      setInterviewHistory([]);
      setSelectedScript(null);
      showFeedback(s.scriptsCleared);
    }
    setShowClearConfirm(false);
  };

  const buildPrefillFromAnalysis = (analysis: CandidateAnalysis): InterviewPrefill => {
    const focusParts = [s.prefillCandidate(analysis.candidateName, analysis.matchPercentage)];
    if (analysis.gaps?.length) {
      focusParts.push(s.prefillGaps(analysis.gaps.slice(0, 2).join('; ')));
    } else if (analysis.strengths?.length) {
      focusParts.push(s.prefillStrengths(analysis.strengths.slice(0, 2).join('; ')));
    }
    return {
      role: analysis.jobTitle,
      focus: focusParts.join(' | '),
      candidateId: analysis.id,
      candidateName: analysis.candidateName,
    };
  };

  const activeCount =
    activeTab === 'jobs'
      ? jobHistory.length
      : activeTab === 'analyses'
      ? analysisHistory.length
      : interviewHistory.length;

  const clearModalCopy =
    activeTab === 'jobs'
      ? { title: s.clearJobsTitle, desc: s.clearJobsDesc }
      : activeTab === 'analyses'
      ? { title: s.clearAnalysesTitle, desc: s.clearAnalysesDesc }
      : { title: s.clearScriptsTitle, desc: s.clearScriptsDesc };

  const tabs: { id: HistoryTab; label: string; icon: string; count: number }[] = [
    { id: 'jobs', label: s.tabJobs, icon: 'fa-briefcase', count: jobHistory.length },
    { id: 'analyses', label: s.tabAnalyses, icon: 'fa-file-lines', count: analysisHistory.length },
    { id: 'interviews', label: s.tabInterviews, icon: 'fa-comments', count: interviewHistory.length },
  ];

  if (!company) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 p-10 md:p-14 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-6 animate-fade-in">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-orange-500 text-white flex items-center justify-center text-2xl shadow-lg shadow-orange-500/30">
          <i className="fas fa-lock"></i>
        </div>
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">{s.loginGateTitle}</h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-3 leading-relaxed">{s.loginGateDesc}</p>
        </div>
        <div className="max-w-sm mx-auto">
          <AuthBar fullWidth company={company} onCompanyChange={onCompanyChange} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-12 animate-fade-in pb-20">
      {feedback && (
        <div className="p-4 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400 shadow-lg no-print">
          <div className="flex items-center gap-3">
            <i className="fas fa-circle-check text-lg"></i>
            <span>{feedback}</span>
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

      {showClearConfirm && (
        <div className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in no-print">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 rounded-3xl max-w-md w-full m-auto shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto text-2xl">
              <i className="fas fa-triangle-exclamation"></i>
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">{clearModalCopy.title}</h3>
              <p className="text-slate-500 text-sm font-medium">{clearModalCopy.desc}</p>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all text-xs uppercase tracking-wider"
              >
                {s.cancel}
              </button>
              <button
                onClick={confirmClearHistory}
                className="flex-1 py-3 px-4 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 transition-all text-xs uppercase tracking-wider shadow-lg shadow-red-500/20"
              >
                {s.confirm}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 no-print">
        <div className="text-left">
          <h1 className="text-5xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">
            {s.titleA} <span className="text-orange-500">{s.titleB}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-lg font-medium">
            {s.subtitle}
          </p>
        </div>
        {activeCount > 0 && (
          <button
            onClick={() => setShowClearConfirm(true)}
            className="px-6 py-3 text-red-500 hover:bg-red-500/10 rounded-2xl text-xs font-black transition-all border border-red-500/20 flex items-center gap-2 uppercase tracking-widest shrink-0"
          >
            <i className="fas fa-fire-alt"></i> {s.clearCategory}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-slate-100 dark:bg-white/5 p-2 rounded-2xl w-fit no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-2.5 ${
              activeTab === tab.id
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30'
                : 'text-slate-500 hover:text-orange-500 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <i className={`fas ${tab.icon}`}></i>
            <span>{tab.label}</span>
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] ${
                activeTab === tab.id
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Jobs tab */}
      {activeTab === 'jobs' && (
        jobHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-archive"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{s.emptyJobsTitle}</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">{s.emptyJobsDesc}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {jobHistory.map((job) => (
              <div
                key={job.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-orange-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-orange-500/5 to-amber-500/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <span className="text-[10px] font-black bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 px-3 py-1 rounded-full uppercase tracking-widest">
                      {job.seniority}
                    </span>
                    <button
                      onClick={() => deleteJobFromHistory(job.id)}
                      aria-label={s.deleteJobAria(job.title)}
                      title={s.deleteJobTitle}
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>{s.delete}</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3 leading-tight group-hover:text-orange-500 transition-colors">{job.title}</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {job.summary}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-orange-600"></i>
                    {new Date(job.timestamp).toLocaleDateString(lang)}
                  </div>
                </div>

                <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  {job.publicId && (
                    <button
                      onClick={() => copyPublicApplyLink(job)}
                      title={s.copyApplyLinkTitle}
                      className="w-full py-3 px-4 rounded-xl bg-orange-500/10 hover:bg-orange-500 text-orange-600 dark:text-orange-400 hover:text-white border border-orange-500/20 font-black text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                      <i className="fas fa-link"></i>
                      <span>{s.copyApplyLink}</span>
                    </button>
                  )}
                  <div className="flex gap-3">
                    <button
                      onClick={() => setSelectedJob(job)}
                      title={s.openJobTitle}
                      className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                    >
                      <i className="fas fa-external-link-alt text-xs"></i> {s.open}
                    </button>
                    <button
                      onClick={() => shareJob(job)}
                      title={s.shareJobTitle}
                      aria-label={s.shareJobAria(job.title)}
                      className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-orange-600 dark:hover:text-orange-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                    >
                      <i className="fas fa-share-nodes"></i>
                      <span>{s.share}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Analyses tab */}
      {activeTab === 'analyses' && (
        analysisHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-file-lines"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{s.emptyAnalysesTitle}</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">{s.emptyAnalysesDesc}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {analysisHistory.map((analysis) => (
              <div
                key={analysis.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-orange-600/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <div className="flex items-center gap-2 flex-wrap">
                      {analysis.status === 'pending' ? (
                        <span className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">
                          {s.awaiting}
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${
                            analysis.matchPercentage > 80
                              ? 'bg-green-100 dark:bg-green-500/20 text-green-600 dark:text-green-400'
                              : 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400'
                          }`}
                        >
                          {s.compatible(analysis.matchPercentage)}
                        </span>
                      )}
                      <span className="text-[10px] font-black bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-3 py-1 rounded-full uppercase tracking-widest">
                        {sourceLabel(analysis.source)}
                      </span>
                    </div>
                    <button
                      onClick={() => deleteAnalysisFromHistory(analysis.id)}
                      aria-label={s.deleteAnalysisAria(analysis.candidateName)}
                      title={s.deleteAnalysisTitle}
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold shrink-0"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>{s.delete}</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-1 leading-tight group-hover:text-orange-600 transition-colors">
                    {analysis.candidateName}
                  </h3>
                  <p className="text-xs font-bold text-orange-500 uppercase tracking-wider mb-4">
                    {analysis.jobTitle}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {analysis.recommendation || s.strengthsGaps(analysis.strengths?.length || 0, analysis.gaps?.length || 0)}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-orange-600"></i>
                    {new Date(analysis.timestamp).toLocaleDateString(lang)}
                  </div>
                </div>

                <div className="flex gap-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  <button
                    onClick={() => setSelectedAnalysis(analysis)}
                    title={s.openAnalysisTitle}
                    className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-600 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                  >
                    <i className="fas fa-external-link-alt text-xs"></i> {s.open}
                  </button>
                  <button
                    onClick={() => copyAnalysisToClipboard(analysis)}
                    title={s.copySummaryTitle}
                    aria-label={s.copySummaryAria(analysis.candidateName)}
                    className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-orange-600 dark:hover:text-orange-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                  >
                    <i className="fas fa-copy"></i>
                    <span>{s.copy}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Interview scripts tab */}
      {activeTab === 'interviews' && (
        interviewHistory.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-24 text-center no-print">
            <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center mx-auto mb-8 text-slate-300 dark:text-slate-600 text-4xl shadow-sm">
              <i className="fas fa-comments"></i>
            </div>
            <h3 className="text-2xl font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{s.emptyScriptsTitle}</h3>
            <p className="text-slate-400 dark:text-slate-600 mt-2 font-medium">{s.emptyScriptsDesc}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 no-print">
            {interviewHistory.map((script) => (
              <div
                key={script.id}
                className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl shadow-slate-200/50 dark:shadow-black/50 hover:shadow-2xl hover:border-orange-500/50 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-orange-500/5 to-amber-500/5 rounded-full -mr-10 -mt-10 blur-xl"></div>

                <div className="relative z-10">
                  <div className="flex justify-between items-start gap-2 mb-6">
                    <span className="text-[10px] font-black bg-orange-100 dark:bg-orange-600/20 text-orange-600 dark:text-orange-400 px-3 py-1 rounded-full uppercase tracking-widest">
                      {s.questions(script.questions.length)}
                    </span>
                    <button
                      onClick={() => deleteScriptFromHistory(script.id)}
                      aria-label={s.deleteScriptAria(script.role)}
                      title={s.deleteScriptTitle}
                      className="px-2.5 py-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors flex items-center gap-1.5 text-[11px] font-bold"
                    >
                      <i className="fas fa-trash-alt"></i>
                      <span>{s.delete}</span>
                    </button>
                  </div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-3 leading-tight group-hover:text-orange-500 transition-colors">
                    {script.role}
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 line-clamp-3 leading-relaxed font-medium">
                    {script.focus || s.scriptFallback}
                  </p>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-600 mb-8 flex items-center gap-3 uppercase tracking-wider">
                    <i className="far fa-calendar-alt text-orange-600"></i>
                    {new Date(script.timestamp).toLocaleDateString(lang)}
                  </div>
                </div>

                <div className="flex gap-3 pt-6 border-t border-slate-100 dark:border-slate-800 relative z-10">
                  <button
                    onClick={() => setSelectedScript(script)}
                    title={s.openScriptTitle}
                    className="flex-1 bg-slate-950 dark:bg-white dark:text-slate-950 text-white text-[11px] font-black py-4 rounded-2xl hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center justify-center gap-2.5 uppercase tracking-widest shadow-lg"
                  >
                    <i className="fas fa-external-link-alt text-xs"></i> {s.open}
                  </button>
                  <button
                    onClick={() => copyScriptToClipboard(script)}
                    title={s.copyScriptTitle}
                    aria-label={s.copyScriptAria(script.role)}
                    className="px-4 py-4 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-orange-600 dark:hover:text-orange-400 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-2 text-[11px] font-black uppercase tracking-wider"
                  >
                    <i className="fas fa-copy"></i>
                    <span>{s.copy}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Job modal */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedJob(null)}
        >
          <div
            className="m-auto bg-white dark:bg-slate-900 w-full max-w-5xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">{s.historyJob}</span>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                title={s.closeJob}
                aria-label={s.closeJob}
                className="w-10 h-10 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-12">
              <div className="job-card">
                <div className="bg-slate-950 p-12 rounded-3xl text-white mb-12 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-orange-500/10 blur-[100px] rounded-full"></div>
                  <span className="bg-orange-500 text-[10px] font-black px-4 py-1 rounded-full uppercase tracking-widest mb-4 inline-block">{selectedJob.seniority}</span>
                  <h3 className="text-5xl font-black mb-4 tracking-tighter leading-tight">{selectedJob.title}</h3>
                  <div className="flex flex-wrap items-center gap-6 text-slate-400 font-bold text-xs uppercase tracking-[0.2em]">
                    {selectedJob.companyName && (
                      <span className="flex items-center gap-2 text-orange-400"><i className="fas fa-briefcase"></i> {selectedJob.companyName}</span>
                    )}
                    {selectedJob.department && (
                      <span className="flex items-center gap-2"><i className="fas fa-layer-group text-orange-600"></i> {selectedJob.department}</span>
                    )}
                    {selectedJob.location && (
                      <span className="flex items-center gap-2"><i className="fas fa-location-dot text-orange-500"></i> {selectedJob.location}</span>
                    )}
                    {selectedJob.workModel && (
                      <span className="flex items-center gap-2"><i className="fas fa-laptop-house text-orange-400"></i> {selectedJob.workModel}</span>
                    )}
                    {selectedJob.salary && (
                      <span className="flex items-center gap-2 text-green-400"><i className="fas fa-money-bill-wave"></i> {selectedJob.salary}</span>
                    )}
                    <span className="flex items-center gap-2"><i className="fas fa-fingerprint text-orange-500"></i> ID: {selectedJob.id.substring(0, 8)}</span>
                  </div>
                </div>

                <div className="space-y-16">
                  {selectedJob.summary && (
                    <section>
                      <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-6">{s.mission}</h4>
                      <p className="text-slate-700 dark:text-slate-300 text-2xl font-medium leading-relaxed">{selectedJob.summary}</p>
                    </section>
                  )}
                  {(selectedJob.responsibilities?.length > 0 || selectedJob.requirements?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                      {selectedJob.responsibilities?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.3em] mb-8">{s.responsibilities}</h4>
                          <ul className="space-y-4">
                            {selectedJob.responsibilities.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-chevron-right text-orange-500 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {selectedJob.requirements?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">{s.keyRequirements}</h4>
                          <ul className="space-y-4">
                            {selectedJob.requirements.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <div className="w-2 h-2 rounded-full bg-orange-600 mt-2 shrink-0"></div> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}
                  {(selectedJob.niceToHave?.length > 0 || selectedJob.benefits?.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
                      {selectedJob.niceToHave?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.3em] mb-8">{s.niceToHave}</h4>
                          <ul className="space-y-4">
                            {selectedJob.niceToHave.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-plus text-orange-600 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                      {selectedJob.benefits?.length > 0 && (
                        <section>
                          <h4 className="text-xs font-black text-orange-500 uppercase tracking-[0.3em] mb-8">{s.benefits}</h4>
                          <ul className="space-y-4">
                            {selectedJob.benefits.map((r, i) => (
                              <li key={i} className="flex gap-4 text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                                <i className="fas fa-gift text-orange-500 mt-1.5 text-[10px]"></i> {r}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </div>
                  )}
                  {selectedJob.publicId && (
                    <section className="bg-orange-50/70 dark:bg-orange-950/20 p-6 sm:p-8 rounded-3xl border border-orange-200 dark:border-orange-500/30 no-print space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.25em] flex items-center gap-2">
                          <i className="fas fa-link"></i> {s.publicLinkTitle}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => copyPublicApplyLink(selectedJob)}
                            className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black text-[10px] uppercase tracking-wider transition-all flex items-center gap-1.5"
                          >
                            <i className="fas fa-copy"></i> {s.copyApplyLink}
                          </button>
                          <button
                            type="button"
                            onClick={() => copySuggestedPostWithLink(selectedJob)}
                            className="px-4 py-2 border border-orange-300 dark:border-orange-500/40 text-orange-600 dark:text-orange-400 rounded-xl font-black text-[10px] uppercase tracking-wider hover:bg-white dark:hover:bg-slate-900 transition-all"
                          >
                            {s.copyTextLink}
                          </button>
                        </div>
                      </div>
                      <div className="bg-white dark:bg-slate-950 px-4 py-3 rounded-xl border border-orange-200/80 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 break-all">
                        {getPublicApplyUrl(selectedJob.publicId)}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 leading-relaxed">
                        {getSuggestedPostText(selectedJob)}
                      </p>
                    </section>
                  )}
                </div>
              </div>
            </div>

            <div className="p-8 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-4 bg-slate-50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteJobFromHistory(selectedJob.id)}
                className="px-6 py-4 border border-red-500/30 text-red-500 rounded-2xl font-black hover:bg-red-500/10 transition-all flex items-center gap-2 text-[11px] uppercase tracking-widest"
              >
                <i className="fas fa-trash-alt"></i> {s.delete}
              </button>
              <div className="flex flex-wrap gap-4">
                {selectedJob.publicId && (
                  <button
                    onClick={() => copyPublicApplyLink(selectedJob)}
                    className="px-6 py-4 bg-orange-500 text-white rounded-2xl font-black hover:bg-orange-600 transition-all flex items-center gap-2 text-[11px] uppercase tracking-widest shadow-lg shadow-orange-500/20"
                  >
                    <i className="fas fa-link"></i> {s.copyApplyLink}
                  </button>
                )}
                <button
                  onClick={() => shareJob(selectedJob)}
                  className="px-8 py-4 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-3 text-[11px] uppercase tracking-widest"
                >
                  <i className="fas fa-share-nodes text-orange-600"></i> {s.share}
                </button>
                <button
                  onClick={downloadPDF}
                  className="px-10 py-4 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-2xl font-black hover:bg-orange-600 dark:hover:bg-orange-500 dark:hover:text-white transition-all flex items-center gap-3 text-[11px] uppercase tracking-widest shadow-xl"
                >
                  <i className="fas fa-file-pdf"></i> {s.downloadPdf}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Analysis modal */}
      {selectedAnalysis && (
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedAnalysis(null)}
        >
          <div
            className="m-auto bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-orange-600 uppercase tracking-[0.3em] block mb-1">
                  {s.analysisOf} • {sourceLabel(selectedAnalysis.source)}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedAnalysis.candidateName}
                </h3>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">
                  {selectedAnalysis.jobTitle}
                </p>
                {(selectedAnalysis.contact || selectedAnalysis.fileName) && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap gap-3">
                    {selectedAnalysis.contact && (
                      <span><i className="fas fa-address-book text-orange-500 mr-1.5"></i>{selectedAnalysis.contact}</span>
                    )}
                    {selectedAnalysis.fileName && (
                      <span><i className="fas fa-file text-orange-600 mr-1.5"></i>{selectedAnalysis.fileName}</span>
                    )}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedAnalysis(null)}
                title={s.closeAnalysis}
                aria-label={s.closeAnalysis}
                className="w-11 h-11 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shrink-0"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50 dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">
                    {s.matchWithJob}
                  </span>
                  {selectedAnalysis.status === 'pending' ? (
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-black uppercase tracking-wider mt-1">
                      <i className="fas fa-clock"></i> {s.awaiting}
                    </span>
                  ) : (
                    <div className="flex items-center gap-4">
                      <span className={`text-4xl font-black ${selectedAnalysis.matchPercentage > 80 ? 'text-green-500' : 'text-orange-500'}`}>
                        {selectedAnalysis.matchPercentage}%
                      </span>
                      <div className="w-36 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${selectedAnalysis.matchPercentage > 80 ? 'bg-green-500' : 'bg-orange-500'}`}
                          style={{ width: `${selectedAnalysis.matchPercentage}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>
                <span className="text-xs font-bold text-slate-400">
                  {new Date(selectedAnalysis.timestamp).toLocaleDateString(lang)}
                </span>
              </div>

              {selectedAnalysis.recommendation && (
                <div className="bg-slate-50 dark:bg-slate-950/60 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <h4 className="text-[10px] font-black text-orange-600 uppercase tracking-[0.3em] mb-2">{s.verdictGeneral}</h4>
                  <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                    {selectedAnalysis.recommendation}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-green-600 dark:text-green-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-circle-check"></i> {s.strengths}
                  </h4>
                  {selectedAnalysis.strengths?.length ? (
                    <ul className="space-y-2.5">
                      {selectedAnalysis.strengths.map((s, idx) => (
                        <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                          <i className="fas fa-check text-green-500 mt-1 text-xs shrink-0"></i>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400">{s.noStrengths}</p>
                  )}
                </div>

                <div className="bg-orange-500/5 border border-orange-500/20 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-orange-600 dark:text-orange-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-triangle-exclamation"></i> {s.gapsTitle}
                  </h4>
                  {selectedAnalysis.gaps?.length ? (
                    <ul className="space-y-2.5">
                      {selectedAnalysis.gaps.map((g, idx) => (
                        <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                          <i className="fas fa-minus text-orange-500 mt-1 text-xs shrink-0"></i>
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-400">{s.noGaps}</p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                <h4 className="text-xs font-black text-orange-600 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                  <i className="fas fa-quote-left"></i> {s.excerptsTitle}
                </h4>
                {selectedAnalysis.evidenceExcerpts?.length ? (
                  <div className="space-y-3">
                    {selectedAnalysis.evidenceExcerpts.map((excerpt, idx) => (
                      <blockquote
                        key={idx}
                        className="pl-4 border-l-4 border-orange-600 text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed bg-white dark:bg-slate-900 p-4 rounded-r-xl"
                      >
                        "{excerpt}"
                      </blockquote>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">{s.noExcerpts}</p>
                )}
              </div>

              {selectedAnalysis.suggestedQuestions?.length > 0 && (
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <h4 className="text-xs font-black text-blue-500 uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                    <i className="fas fa-comments"></i> {s.suggestedQuestions}
                  </h4>
                  <ul className="space-y-2.5">
                    {selectedAnalysis.suggestedQuestions.map((q, idx) => (
                      <li key={idx} className="flex gap-2.5 text-sm text-slate-700 dark:text-slate-300 font-medium leading-relaxed">
                        <span className="text-blue-500 font-black">{idx + 1}.</span>
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteAnalysisFromHistory(selectedAnalysis.id)}
                className="px-6 py-3 border border-red-500/30 text-red-500 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center gap-2"
              >
                <i className="fas fa-trash-alt"></i> {s.delete}
              </button>
              <div className="flex flex-wrap gap-3">
                {onInterviewClick && (
                  <button
                    onClick={() => {
                      const prefill = buildPrefillFromAnalysis(selectedAnalysis);
                      setSelectedAnalysis(null);
                      onInterviewClick(prefill);
                    }}
                    className="px-6 py-3 bg-orange-600 hover:bg-orange-600 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-all flex items-center gap-2"
                  >
                    <i className="fas fa-comments"></i> {s.prepareInterview}
                  </button>
                )}
                <button
                  onClick={() => copyAnalysisToClipboard(selectedAnalysis)}
                  className="px-6 py-3 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-2"
                >
                  <i className="fas fa-copy"></i> {s.copy}
                </button>
                <button
                  onClick={() => setSelectedAnalysis(null)}
                  className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
                >
                  {s.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interview script modal */}
      {selectedScript && (
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/90 backdrop-blur-md animate-fade-in no-print"
          onClick={() => setSelectedScript(null)}
        >
          <div
            className="m-auto bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-950/50">
              <div>
                <span className="text-[10px] font-black text-orange-500 uppercase tracking-[0.3em] block mb-1">
                  {s.scriptLabel} • {s.questions(selectedScript.questions.length)}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {selectedScript.role}
                </h3>
                {selectedScript.focus && (
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                    {s.focusLabel}: {selectedScript.focus}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedScript(null)}
                title={s.closeScript}
                aria-label={s.closeScript}
                className="w-11 h-11 rounded-xl hover:bg-red-500 hover:text-white flex items-center justify-center text-slate-400 transition-all shrink-0"
              >
                <i className="fas fa-times text-lg"></i>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-6">
              {selectedScript.questions.map((q, i) => (
                <div
                  key={i}
                  className="bg-slate-50 dark:bg-slate-950/60 p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <span className="inline-block px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 mb-3">
                        {q.category}
                      </span>
                      <h4 className="text-xl font-black text-slate-800 dark:text-white leading-tight">
                        {q.question}
                      </h4>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 text-orange-500 flex items-center justify-center shrink-0 font-black text-lg border border-slate-200 dark:border-slate-800">
                      {i + 1}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm pt-4 border-t border-slate-200 dark:border-slate-800">
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                      <span className="block font-black text-orange-500 uppercase tracking-widest text-[10px] mb-2">
                        {s.questionIntent}
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed">{q.intent}</p>
                    </div>
                    <div className="bg-orange-50/50 dark:bg-orange-900/10 p-5 rounded-2xl border border-orange-100/50 dark:border-orange-900/20">
                      <span className="block font-black text-orange-600 uppercase tracking-widest text-[10px] mb-2">
                        {s.successEvidence}
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed italic">"{q.expectedAnswer}"</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-between gap-3 bg-slate-50/50 dark:bg-slate-950/50">
              <button
                onClick={() => deleteScriptFromHistory(selectedScript.id)}
                className="px-6 py-3 border border-red-500/30 text-red-500 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center gap-2"
              >
                <i className="fas fa-trash-alt"></i> {s.delete}
              </button>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => copyScriptToClipboard(selectedScript)}
                  className="px-6 py-3 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center gap-2"
                >
                  <i className="fas fa-copy"></i> {s.copyScript}
                </button>
                <button
                  onClick={() => setSelectedScript(null)}
                  className="px-8 py-3 bg-slate-950 dark:bg-white text-white dark:text-slate-950 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-orange-500 dark:hover:bg-orange-500 dark:hover:text-white transition-all"
                >
                  {s.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HistoryView;
