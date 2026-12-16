// Fallbacks sem IA: quando o provedor de IA falha, demora ou estoura a
// cota, o GeneratorJob continua útil com templates por área/cargo e
// análise de currículo por regras. Tudo aqui é determinístico, roda no
// servidor e não depende de nenhuma chave.

export interface JobTemplateInput {
  title: string;
  seniority?: string;
  companyName?: string;
  companyInfo?: string;
  keywords?: string;
  location?: string;
  salary?: string;
  workModel?: string;
}

interface AreaTemplate {
  match: RegExp;
  department: string;
  responsibilities: string[];
  requirements: string[];
}

const AREAS: AreaTemplate[] = [
  {
    match: /cozinh|chef|ajudante de cozinha|pizzaiolo|churrasqueiro|sushiman|confeiteir/i,
    department: 'Cozinha',
    responsibilities: [
      'Preparar os pratos do cardápio seguindo as fichas técnicas e o padrão da casa',
      'Organizar a praça de trabalho, mantendo higiene e boas práticas de manipulação de alimentos',
      'Controlar validade e armazenamento dos insumos, avisando sobre faltas',
      'Apoiar a equipe nos horários de pico, mantendo agilidade sem perder qualidade',
    ],
    requirements: [
      'Experiência anterior em cozinha profissional',
      'Conhecimento de boas práticas de higiene e manipulação de alimentos',
      'Agilidade e organização para trabalhar em horários de pico',
      'Disponibilidade para escala de trabalho, incluindo fins de semana',
    ],
  },
  {
    match: /garçom|garcom|atendente|balconista|caixa|recepcionista|vendedor|loja|comercial/i,
    department: 'Atendimento',
    responsibilities: [
      'Atender os clientes com cordialidade, do primeiro contato ao fechamento',
      'Apresentar produtos/serviços e tirar dúvidas, buscando a melhor solução para o cliente',
      'Manter o ambiente de atendimento organizado e abastecido',
      'Registrar vendas/atendimentos no sistema e apoiar o fechamento do caixa quando necessário',
    ],
    requirements: [
      'Boa comunicação e facilidade para lidar com público',
      'Experiência anterior com atendimento ao cliente',
      'Organização e atenção aos detalhes',
      'Disponibilidade de horário conforme a escala da empresa',
    ],
  },
  {
    match: /entregador|motoboy|motorista|logíst|estoquista|almoxarif/i,
    department: 'Logística',
    responsibilities: [
      'Realizar entregas/coleta dentro dos prazos e rotas definidos',
      'Conferir mercadorias na saída e na entrega, zelando pela integridade dos itens',
      'Manter o veículo/equipamento em boas condições e comunicar qualquer problema',
      'Registrar as entregas e ocorrências conforme o processo da empresa',
    ],
    requirements: [
      'CNH compatível com o veículo utilizado (quando aplicável)',
      'Conhecimento da região de atuação',
      'Responsabilidade e pontualidade',
      'Celular com internet para uso dos aplicativos de entrega/rota',
    ],
  },
  {
    match: /desenvolvedor|programador|software|suporte.*ti|analista de sistemas|dados|devops/i,
    department: 'Tecnologia',
    responsibilities: [
      'Desenvolver e manter sistemas/aplicações conforme as demandas da área',
      'Investigar e corrigir problemas, propondo melhorias contínuas',
      'Trabalhar em conjunto com a equipe, documentando o que for entregue',
      'Apoiar usuários internos quando necessário',
    ],
    requirements: [
      'Experiência prática na função',
      'Raciocínio lógico e capacidade de resolver problemas de forma autônoma',
      'Boa comunicação para trabalhar em equipe',
      'Organização para lidar com prazos e prioridades',
    ],
  },
  {
    match: /administrativ|financeiro|contas|auxiliar de escritório|assistente/i,
    department: 'Administrativo',
    responsibilities: [
      'Apoiar as rotinas administrativas e financeiras da empresa',
      'Organizar documentos, planilhas e controles internos',
      'Atender demandas internas e de fornecedores/clientes por telefone e e-mail',
      'Manter os registros atualizados nos sistemas utilizados',
    ],
    requirements: [
      'Organização e atenção aos detalhes',
      'Conhecimento básico de informática (planilhas e e-mail)',
      'Boa comunicação escrita e verbal',
      'Experiência anterior em rotinas administrativas é um diferencial',
    ],
  },
  {
    match: /limpeza|serviços gerais|zelador|faxin/i,
    department: 'Serviços Gerais',
    responsibilities: [
      'Manter os ambientes limpos e organizados conforme a rotina definida',
      'Utilizar corretamente os produtos e equipamentos de limpeza',
      'Repor materiais de higiene e avisar sobre necessidades de compra',
      'Zelar pelo patrimônio e comunicar qualquer dano ou problema',
    ],
    requirements: [
      'Experiência anterior na função',
      'Capricho, pontualidade e responsabilidade',
      'Disponibilidade de horário conforme a escala',
    ],
  },
  {
    match: /saúde|enferm|cuidador|técnico de enfermagem|farmác/i,
    department: 'Saúde',
    responsibilities: [
      'Prestar atendimento e cuidados conforme os protocolos da instituição',
      'Registrar atendimentos e evoluções de forma clara e completa',
      'Trabalhar em equipe multidisciplinar, seguindo as orientações da coordenação',
      'Zelar pela segurança e bem-estar dos pacientes/clientes',
    ],
    requirements: [
      'Formação/registro profissional compatível com a função',
      'Experiência anterior na área',
      'Empatia, paciência e boa comunicação',
      'Disponibilidade para escala de trabalho',
    ],
  },
];

const GENERIC: Omit<AreaTemplate, 'match'> = {
  department: '',
  responsibilities: [
    'Executar as atividades da função com qualidade e dentro dos prazos',
    'Trabalhar em equipe, apoiando colegas e a liderança no dia a dia',
    'Manter o local de trabalho organizado e seguir os processos da empresa',
    'Comunicar problemas e sugerir melhorias quando identificar oportunidades',
  ],
  requirements: [
    'Experiência anterior na função ou em atividades semelhantes',
    'Responsabilidade, pontualidade e comprometimento',
    'Boa comunicação e facilidade para trabalhar em equipe',
  ],
};

const splitList = (raw?: string): string[] =>
  (raw || '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

export function templateJobDescription(input: JobTemplateInput) {
  const title = input.title.trim();
  const seniority = (input.seniority || '').trim() || 'Pleno';
  const area = AREAS.find((a) => a.match.test(title)) || GENERIC;
  const keywords = splitList(input.keywords);
  const requirements = [...area.requirements];
  for (const kw of keywords) {
    if (!requirements.some((r) => r.toLowerCase().includes(kw.toLowerCase()))) {
      requirements.push(`Conhecimento/experiência com ${kw}`);
    }
  }
  const summaryParts = [
    `Estamos contratando ${title} (${seniority})${input.companyName ? ` para a ${input.companyName}` : ''}.`,
    input.location ? `Local: ${input.location}.` : '',
    input.workModel ? `Modelo de trabalho: ${input.workModel}.` : '',
    input.salary ? `Salário: ${input.salary}.` : '',
    (input.companyInfo || '').trim(),
  ].filter(Boolean);
  return {
    title,
    seniority,
    department: area.department,
    summary: summaryParts.join(' '),
    responsibilities: area.responsibilities,
    requirements,
    niceToHave: [] as string[],
    benefits: [] as string[],
  };
}

export function templateLinkedinPost(input: JobTemplateInput & { jobLink?: string }): string {
  const lines = [
    `Estamos contratando: ${input.title}${input.seniority ? ` (${input.seniority})` : ''}`,
    '',
    input.companyName ? `A ${input.companyName} está com uma vaga aberta e procura alguém para somar ao time.` : 'Estamos com uma vaga aberta e procuramos alguém para somar ao time.',
    input.location ? `Local: ${input.location}` : '',
    input.workModel ? `Modelo: ${input.workModel}` : '',
    input.salary ? `Salário: ${input.salary}` : '',
    input.keywords ? `Procuramos experiência com: ${input.keywords}` : '',
    '',
    input.jobLink ? `Candidate-se pelo link: ${input.jobLink}` : 'Interessados, entrem em contato para se candidatar.',
    '',
    '#vaga #contratando #emprego',
  ].filter((l) => l !== '');
  return lines.join('\n');
}

export function templateInterviewScript(role: string, focus?: string) {
  const f = (focus || '').trim() || 'as principais atividades do cargo';
  return {
    role,
    questions: [
      {
        category: 'Experiência',
        question: `Conte sobre sua experiência mais relevante como ${role}. O que você fazia no dia a dia?`,
        intent: 'Confirmar experiência real e profundidade na função.',
        expectedAnswer: 'Relato concreto de tarefas, ferramentas e resultados, sem respostas genéricas.',
      },
      {
        category: 'Técnica',
        question: `Como você lidaria com uma situação difícil envolvendo ${f}? Descreva passo a passo.`,
        intent: 'Avaliar conhecimento técnico aplicado e raciocínio prático.',
        expectedAnswer: 'Passo a passo coerente, com prioridades claras e preocupação com qualidade/segurança.',
      },
      {
        category: 'Comportamental',
        question: 'Conte uma situação em que algo deu errado no trabalho. O que você fez?',
        intent: 'Observar responsabilidade, aprendizado e postura diante de problemas.',
        expectedAnswer: 'Assume a parte dele, explica a correção e o que mudou depois.',
      },
      {
        category: 'Equipe',
        question: 'Como você lida com horários de pico ou muitas demandas ao mesmo tempo?',
        intent: 'Verificar organização, priorização e trabalho sob pressão.',
        expectedAnswer: 'Critérios de prioridade claros e comunicação com a equipe/liderança.',
      },
      {
        category: 'Expectativas',
        question: 'O que você espera desta vaga e o que faria você ficar na empresa por bastante tempo?',
        intent: 'Checar alinhamento de expectativas e risco de saída rápida.',
        expectedAnswer: 'Expectativas compatíveis com a vaga (horário, local, salário e crescimento).',
      },
    ],
  };
}

// ---------- Análise de currículo por regras (sem IA) ----------

const normalize = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const STOPWORDS = new Set(
  'para com uma que dos das como mais pelo pela pelos pelas sobre entre apos antes durante onde quando tambem muito voce empresa vaga cargo trabalho experiencia conhecimento necessario desejavel requisitos responsabilidades beneficios salario local modelo resumo diferenciais nivel pleno junior senior'.split(' ')
);

function extractKeywords(jobText: string): string[] {
  const freq = new Map<string, number>();
  for (const raw of normalize(jobText).split(/[^a-z0-9+#.]+/)) {
    const w = raw.trim();
    if (w.length < 4 || STOPWORDS.has(w) || /^\d+$/.test(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([w]) => w);
}

export function ruleBasedResumeAnalysis(jobText: string, resumeText: string) {
  const resume = normalize(resumeText);
  const keywords = extractKeywords(jobText);
  const found = keywords.filter((k) => resume.includes(k));
  const missing = keywords.filter((k) => !resume.includes(k));

  // Pontuação: 60% palavras-chave da vaga, 20% sinais de experiência,
  // 20% formação/estrutura do currículo.
  const keywordScore = keywords.length ? (found.length / keywords.length) * 60 : 30;

  const yearsMatch = resume.match(/(\d{1,2})\s*(anos?|meses?)\s*(de\s*)?(experiencia|atuacao|trabalho)/);
  const hasExperienceSection = /experiencia|historico profissional|trajetoria/.test(resume);
  let experienceScore = hasExperienceSection ? 10 : 3;
  if (yearsMatch) {
    const n = parseInt(yearsMatch[1], 10);
    const years = yearsMatch[2].startsWith('mes') ? n / 12 : n;
    experienceScore += Math.min(10, years * 2.5);
  }

  const hasEducation = /graduacao|faculdade|universidade|tecnico|ensino medio|curso|formacao|bacharel|licenciatura/.test(resume);
  const hasContact = /@|\(\d{2}\)|\d{4,5}-\d{4}/.test(resumeText);
  const educationScore = (hasEducation ? 12 : 4) + (hasContact ? 4 : 0) + (resumeText.length > 800 ? 4 : 1);

  const matchPercentage = Math.max(5, Math.min(97, Math.round(keywordScore + experienceScore + educationScore)));

  const strengths: string[] = [];
  if (found.length) strengths.push(`Currículo menciona itens pedidos na vaga: ${found.slice(0, 8).join(', ')}.`);
  if (hasExperienceSection) strengths.push('Currículo traz seção de experiência profissional.');
  if (yearsMatch) strengths.push(`Tempo de experiência citado no currículo: ${yearsMatch[0]}.`);
  if (hasEducation) strengths.push('Formação/cursos mencionados no currículo.');
  if (!strengths.length) strengths.push('Nenhum ponto forte claro foi detectado automaticamente — vale ler o currículo manualmente.');

  const gaps: string[] = [];
  if (missing.length) gaps.push(`Itens da vaga não encontrados no currículo: ${missing.slice(0, 8).join(', ')}.`);
  if (!hasExperienceSection) gaps.push('Não foi detectada uma seção de experiência profissional clara.');
  if (!hasEducation) gaps.push('Formação não identificada no currículo.');

  const evidenceExcerpts = resumeText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 25 && found.some((k) => normalize(l).includes(k)))
    .slice(0, 3);

  const recommendation =
    matchPercentage >= 70
      ? 'Boa aderência pelos critérios automáticos. Recomendado chamar para entrevista e confirmar os pontos na conversa.'
      : matchPercentage >= 45
        ? 'Aderência parcial pelos critérios automáticos. Vale entrevistar se houver poucas candidaturas, investigando as lacunas.'
        : 'Baixa aderência pelos critérios automáticos. Priorize outros candidatos e só avance se faltarem opções.';

  return {
    matchPercentage,
    strengths,
    gaps,
    evidenceExcerpts,
    recommendation,
    suggestedQuestions: missing.slice(0, 4).map((k) => `Você tem experiência com ${k}? Pode dar um exemplo prático?`),
  };
}
