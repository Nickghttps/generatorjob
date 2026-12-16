import React from 'react';

interface TrialLimitNoticeProps {
  type: 'jobs' | 'resumes' | 'daily';
}

const TrialLimitNotice: React.FC<TrialLimitNoticeProps> = ({ type }) => {
  const copy =
    type === 'jobs'
      ? {
          title: 'Seu teste gratuito de geração de vagas terminou',
          description:
            'Você utilizou as 3 gerações de vagas (descrição + post) disponíveis no modo de teste. Entre em contato conosco para conhecer os planos e continuar usando todos os recursos sem interrupções. Você ainda pode navegar normalmente pelas outras abas e consultar seu histórico.',
        }
      : type === 'resumes'
      ? {
          title: 'Seu teste gratuito de análise de currículos terminou',
          description:
            'Você utilizou as 5 análises de currículos disponíveis no modo de teste. Entre em contato conosco para conhecer os planos e continuar avaliando candidatos. Você ainda pode consultar o Ranking atual, preparar entrevistas e acessar seu histórico.',
        }
      : {
          title: 'Limite diário de demonstração atingido',
          description:
            'O teto diário de usos de teste foi atingido hoje para preservar a estabilidade da plataforma. Tente novamente amanhã ou entre em contato conosco para conhecer os planos com ambiente dedicado.',
        };

  return (
    <div className="rounded-3xl border border-orange-500/30 bg-orange-500/5 dark:bg-orange-500/10 p-6 sm:p-8 space-y-5 text-left animate-fade-in no-print">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/20">
          <i className="fas fa-hourglass-end text-lg"></i>
        </div>
        <div className="space-y-1.5">
          <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
            {copy.title}
          </h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
            {copy.description}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-white/60 dark:bg-white/5 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300 space-y-1">
        <p className="font-black text-slate-900 dark:text-white">Planos, sem letra miúda:</p>
        <p>Avulso: R$ 29 por vaga, até 30 análises de currículo.</p>
        <p>Essencial: R$ 49/mês, 5 vagas e 100 análises por mês.</p>
        <p>Profissional: R$ 99/mês, 15 vagas, 300 análises e roteiros de entrevista.</p>
        <p>Cliente fundador paga metade nos 3 primeiros meses.</p>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        <a
          href="https://wa.me/5532991404161"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black uppercase tracking-wider transition-all inline-flex items-center gap-2 shadow-md"
        >
          <i className="fab fa-whatsapp text-sm"></i>
          <span>Conhecer planos no WhatsApp</span>
        </a>
        <a
          href="https://www.linkedin.com/in/nicolasgoncalves223004"
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-purple-500 hover:text-purple-500 text-xs font-black uppercase tracking-wider transition-all inline-flex items-center gap-2"
        >
          <i className="fab fa-linkedin text-sm"></i>
          <span>Contato via LinkedIn</span>
        </a>
      </div>
    </div>
  );
};

export default TrialLimitNotice;
