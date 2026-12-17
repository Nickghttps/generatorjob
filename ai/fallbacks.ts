// Fallbacks sem IA: quando o provedor de IA falha, demora ou estoura a
// cota, o GeneratorJob continua útil com templates por área/cargo e
// análise de currículo por regras. Tudo aqui é determinístico, roda no
// servidor e não depende de nenhuma chave.
//
// Idiomas: pt-BR (completo, por área), pt-PT (adaptado do pt-BR com
// vocabulário europeu), en e es (templates por área mais simples, mas
// completos: título, resumo, responsabilidades, requisitos e benefício
// genérico honesto — sem prometer benefício específico não informado).

export type Lang = 'pt-BR' | 'pt-PT' | 'en' | 'es';

export const SUPPORTED_LANGS: Lang[] = ['pt-BR', 'pt-PT', 'en', 'es'];

export function normalizeLang(raw: unknown): Lang {
  return typeof raw === 'string' && (SUPPORTED_LANGS as string[]).includes(raw)
    ? (raw as Lang)
    : 'pt-BR';
}

export const AI_FALLBACK_NOTICES: Record<Lang, string> = {
  'pt-BR':
    'A IA está indisponível no momento, então este resultado foi gerado automaticamente sem IA (modelo pronto/regras). Revise antes de usar.',
  'pt-PT':
    'A IA está indisponível de momento, por isso este resultado foi gerado automaticamente sem IA (modelo pronto/regras). Reveja antes de utilizar.',
  en: 'AI is currently unavailable, so this result was generated automatically without AI (ready-made template/rules). Please review it before using it.',
  es: 'La IA no está disponible en este momento, así que este resultado se generó automáticamente sin IA (plantilla/reglas). Revísalo antes de usarlo.',
};

export function aiFallbackNotice(lang?: unknown): string {
  return AI_FALLBACK_NOTICES[normalizeLang(lang)];
}

export interface JobTemplateInput {
  title: string;
  seniority?: string;
  companyName?: string;
  companyInfo?: string;
  keywords?: string;
  location?: string;
  salary?: string;
  workModel?: string;
  lang?: Lang | string;
}

interface AreaTemplate {
  match: RegExp;
  department: string;
  responsibilities: string[];
  requirements: string[];
}

// Adaptação pt-BR -> pt-PT: vocabulário europeu (equipa, telemóvel,
// carta de condução, "estamos a contratar", gerúndio evitado nos casos
// mais visíveis). Não é uma tradução palavra a palavra perfeita, mas
// remove os brasileirismos óbvios dos templates.
const PT_PT_REPLACEMENTS: [RegExp, string][] = [
  [/Estamos contratando/g, 'Estamos a contratar'],
  [/estamos contratando/g, 'estamos a contratar'],
  [/Candidate-se pelo link/g, 'Candidate-se através da ligação'],
  [/Candidate-se/g, 'Candidate-se'],
  [/somar ao time/g, 'juntar-se à equipa'],
  [/\btime\b/g, 'equipa'],
  [/\bequipe\b/g, 'equipa'],
  [/\bcelular\b/gi, 'telemóvel'],
  [/\bCNH\b/g, 'Carta de condução'],
  [/\bcardápio\b/g, 'menu'],
  [/\bpraça de trabalho\b/g, 'posto de trabalho'],
  [/\bhorários de pico\b/g, 'horas de ponta'],
  [/\bhorário de pico\b/g, 'hora de ponta'],
  [/\bfins de semana\b/g, 'fins de semana'],
  [/\btirar dúvidas\b/g, 'esclarecer dúvidas'],
  [/\bcaixa\b/g, 'caixa'],
  [/\btela\b/g, 'ecrã'],
  [/\bônibus\b/g, 'autocarro'],
  [/\bcontratando\b/g, 'a contratar'],
  [/você/g, 'você'],
];

export function toPtPt(text: string): string {
  let out = text;
  for (const [pattern, replacement] of PT_PT_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const mapPtPt = (items: string[]): string[] => items.map(toPtPt);

// ---------------------------------------------------------------------
// Áreas pt-BR (originais) — os regex também reconhecem títulos em en/es
// para o fallback funcionar quando o cargo é escrito nesses idiomas.
// ---------------------------------------------------------------------

const AREAS_PT: AreaTemplate[] = [
  {
    match: /cozinh|chef|ajudante de cozinha|pizzaiolo|churrasqueiro|sushiman|confeiteir|cook|kitchen|cocinero|cocina/i,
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
    match: /garçom|garcom|atendente|balconista|caixa|recepcionista|vendedor|loja|comercial|waiter|waitress|customer service|sales|cashier|receptionist|camarero|mesero|atención al cliente|ventas|cajero|recepcionista|vendedor/i,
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
    match: /entregador|motoboy|motorista|logíst|estoquista|almoxarif|driver|delivery|logistics|warehouse|conductor|repartidor|logística|almacén/i,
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
    match: /desenvolvedor|programador|software|suporte.*ti|analista de sistemas|dados|devops|developer|programmer|data analyst|desarrollador|programador|datos/i,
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
    match: /administrativ|financeiro|contas|auxiliar de escritório|assistente|administrative|finance|accounting|office assistant|administrativo|financiero|contabilidad|asistente/i,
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
    match: /limpeza|serviços gerais|zelador|faxin|cleaner|cleaning|janitor|limpieza|conserje/i,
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
    match: /saúde|enferm|cuidador|técnico de enfermagem|farmác|health|nurse|nursing|caregiver|pharmacy|salud|enfermer|cuidador|farmacia/i,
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

const GENERIC_PT: Omit<AreaTemplate, 'match'> = {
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

// Áreas en/es: mesma ordem de AREAS_PT (índice casa com o regex que
// reconheceu o título), textos mais simples, mas completos.
const AREAS_EN: Omit<AreaTemplate, 'match'>[] = [
  {
    department: 'Kitchen',
    responsibilities: [
      'Prepare menu dishes following the recipes and the house standard',
      'Keep your workstation organized, following hygiene and food-handling best practices',
      'Check expiry dates and storage of ingredients, flagging anything running low',
      'Support the team during peak hours, staying fast without losing quality',
    ],
    requirements: [
      'Previous experience in a professional kitchen',
      'Knowledge of hygiene and food-handling best practices',
      'Speed and organization to work peak hours',
      'Availability for shift work, including weekends',
    ],
  },
  {
    department: 'Customer Service',
    responsibilities: [
      'Serve customers politely, from first contact to checkout',
      'Present products/services and answer questions, looking for the best solution for the customer',
      'Keep the service area organized and stocked',
      'Record sales/service in the system and help close the register when needed',
    ],
    requirements: [
      'Good communication skills and ease dealing with the public',
      'Previous customer service experience',
      'Organization and attention to detail',
      'Availability to work the company schedule',
    ],
  },
  {
    department: 'Logistics',
    responsibilities: [
      'Make deliveries/pickups within the agreed deadlines and routes',
      'Check goods on dispatch and delivery, protecting the items',
      'Keep the vehicle/equipment in good condition and report any problem',
      'Record deliveries and incidents following the company process',
    ],
    requirements: [
      'Driving licence matching the vehicle used (when applicable)',
      'Knowledge of the area you will work in',
      'Responsibility and punctuality',
      'Smartphone with internet access for delivery/route apps',
    ],
  },
  {
    department: 'Technology',
    responsibilities: [
      'Build and maintain systems/applications according to the team needs',
      'Investigate and fix problems, suggesting continuous improvements',
      'Work together with the team, documenting what you deliver',
      'Support internal users when needed',
    ],
    requirements: [
      'Hands-on experience in the role',
      'Logical thinking and ability to solve problems independently',
      'Good communication to work in a team',
      'Organization to handle deadlines and priorities',
    ],
  },
  {
    department: 'Administration',
    responsibilities: [
      'Support the company administrative and financial routines',
      'Organize documents, spreadsheets and internal controls',
      'Handle internal and supplier/customer requests by phone and email',
      'Keep records up to date in the systems used',
    ],
    requirements: [
      'Organization and attention to detail',
      'Basic computer skills (spreadsheets and email)',
      'Good written and verbal communication',
      'Previous experience with administrative routines is a plus',
    ],
  },
  {
    department: 'General Services',
    responsibilities: [
      'Keep the premises clean and organized following the defined routine',
      'Use cleaning products and equipment correctly',
      'Restock hygiene supplies and flag anything that needs buying',
      'Look after the premises and report any damage or problem',
    ],
    requirements: [
      'Previous experience in the role',
      'Care, punctuality and responsibility',
      'Availability to work the schedule',
    ],
  },
  {
    department: 'Health',
    responsibilities: [
      'Provide care following the institution protocols',
      'Record care and progress clearly and completely',
      'Work in a multidisciplinary team, following coordination guidance',
      'Look after the safety and well-being of patients/customers',
    ],
    requirements: [
      'Training/professional registration matching the role',
      'Previous experience in the field',
      'Empathy, patience and good communication',
      'Availability for shift work',
    ],
  },
];

const GENERIC_EN: Omit<AreaTemplate, 'match'> = {
  department: '',
  responsibilities: [
    'Carry out the role activities with quality and within deadlines',
    'Work as a team, supporting colleagues and leadership day to day',
    'Keep the workplace organized and follow company processes',
    'Report problems and suggest improvements when you spot opportunities',
  ],
  requirements: [
    'Previous experience in the role or similar activities',
    'Responsibility, punctuality and commitment',
    'Good communication and ease working in a team',
  ],
};

const AREAS_ES: Omit<AreaTemplate, 'match'>[] = [
  {
    department: 'Cocina',
    responsibilities: [
      'Preparar los platos del menú siguiendo las fichas técnicas y el estándar de la casa',
      'Organizar tu puesto de trabajo, manteniendo la higiene y las buenas prácticas de manipulación de alimentos',
      'Controlar la caducidad y el almacenamiento de los insumos, avisando de lo que falte',
      'Apoyar al equipo en las horas pico, con agilidad sin perder calidad',
    ],
    requirements: [
      'Experiencia previa en cocina profesional',
      'Conocimiento de buenas prácticas de higiene y manipulación de alimentos',
      'Agilidad y organización para trabajar en horas pico',
      'Disponibilidad para trabajar por turnos, incluidos fines de semana',
    ],
  },
  {
    department: 'Atención al cliente',
    responsibilities: [
      'Atender a los clientes con cordialidad, desde el primer contacto hasta el cierre',
      'Presentar productos/servicios y resolver dudas, buscando la mejor solución para el cliente',
      'Mantener el área de atención organizada y abastecida',
      'Registrar ventas/atenciones en el sistema y apoyar el cierre de caja cuando haga falta',
    ],
    requirements: [
      'Buena comunicación y facilidad para tratar con el público',
      'Experiencia previa en atención al cliente',
      'Organización y atención al detalle',
      'Disponibilidad de horario según los turnos de la empresa',
    ],
  },
  {
    department: 'Logística',
    responsibilities: [
      'Realizar entregas/recogidas dentro de los plazos y rutas definidos',
      'Comprobar la mercancía a la salida y a la entrega, cuidando la integridad de los artículos',
      'Mantener el vehículo/equipo en buen estado y comunicar cualquier problema',
      'Registrar las entregas e incidencias según el proceso de la empresa',
    ],
    requirements: [
      'Permiso de conducir acorde al vehículo utilizado (cuando aplique)',
      'Conocimiento de la zona de trabajo',
      'Responsabilidad y puntualidad',
      'Teléfono móvil con internet para usar las aplicaciones de entrega/ruta',
    ],
  },
  {
    department: 'Tecnología',
    responsibilities: [
      'Desarrollar y mantener sistemas/aplicaciones según las necesidades del área',
      'Investigar y corregir problemas, proponiendo mejoras continuas',
      'Trabajar junto al equipo, documentando lo que entregues',
      'Apoyar a los usuarios internos cuando haga falta',
    ],
    requirements: [
      'Experiencia práctica en el puesto',
      'Razonamiento lógico y capacidad de resolver problemas de forma autónoma',
      'Buena comunicación para trabajar en equipo',
      'Organización para manejar plazos y prioridades',
    ],
  },
  {
    department: 'Administración',
    responsibilities: [
      'Apoyar las rutinas administrativas y financieras de la empresa',
      'Organizar documentos, hojas de cálculo y controles internos',
      'Atender demandas internas y de proveedores/clientes por teléfono y correo',
      'Mantener los registros actualizados en los sistemas utilizados',
    ],
    requirements: [
      'Organización y atención al detalle',
      'Conocimientos básicos de informática (hojas de cálculo y correo)',
      'Buena comunicación escrita y verbal',
      'La experiencia previa en rutinas administrativas es un plus',
    ],
  },
  {
    department: 'Servicios generales',
    responsibilities: [
      'Mantener los espacios limpios y organizados según la rutina definida',
      'Utilizar correctamente los productos y equipos de limpieza',
      'Reponer materiales de higiene y avisar de lo que haya que comprar',
      'Cuidar las instalaciones y comunicar cualquier daño o problema',
    ],
    requirements: [
      'Experiencia previa en el puesto',
      'Cuidado, puntualidad y responsabilidad',
      'Disponibilidad de horario según los turnos',
    ],
  },
  {
    department: 'Salud',
    responsibilities: [
      'Prestar atención y cuidados según los protocolos de la institución',
      'Registrar atenciones y evoluciones de forma clara y completa',
      'Trabajar en equipo multidisciplinar, siguiendo las indicaciones de la coordinación',
      'Velar por la seguridad y el bienestar de pacientes/clientes',
    ],
    requirements: [
      'Formación/registro profesional acorde al puesto',
      'Experiencia previa en el área',
      'Empatía, paciencia y buena comunicación',
      'Disponibilidad para trabajar por turnos',
    ],
  },
];

const GENERIC_ES: Omit<AreaTemplate, 'match'> = {
  department: '',
  responsibilities: [
    'Ejecutar las actividades del puesto con calidad y dentro de los plazos',
    'Trabajar en equipo, apoyando a compañeros y a la dirección en el día a día',
    'Mantener el lugar de trabajo organizado y seguir los procesos de la empresa',
    'Comunicar problemas y sugerir mejoras cuando identifiques oportunidades',
  ],
  requirements: [
    'Experiencia previa en el puesto o en actividades similares',
    'Responsabilidad, puntualidad y compromiso',
    'Buena comunicación y facilidad para trabajar en equipo',
  ],
};

function areaFor(lang: Lang, title: string): Omit<AreaTemplate, 'match'> {
  const idx = AREAS_PT.findIndex((a) => a.match.test(title));
  if (lang === 'en') return idx >= 0 ? AREAS_EN[idx] : GENERIC_EN;
  if (lang === 'es') return idx >= 0 ? AREAS_ES[idx] : GENERIC_ES;
  const base = idx >= 0 ? AREAS_PT[idx] : GENERIC_PT;
  if (lang === 'pt-PT') {
    return {
      department: toPtPt(base.department),
      responsibilities: mapPtPt(base.responsibilities),
      requirements: mapPtPt(base.requirements),
    };
  }
  return base;
}

const splitList = (raw?: string): string[] =>
  (raw || '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

const DEFAULT_SENIORITY: Record<Lang, string> = {
  'pt-BR': 'Pleno',
  'pt-PT': 'Pleno',
  en: 'Mid-level',
  es: 'Nivel medio',
};

// Benefício genérico e honesto: não promete nada específico que não
// tenha sido informado; só diz para confirmar com a empresa.
const GENERIC_BENEFIT: Record<Lang, string> = {
  'pt-BR': 'Benefícios conforme a política da empresa (confirmar os detalhes no processo seletivo)',
  'pt-PT': 'Benefícios de acordo com a política da empresa (confirmar os detalhes no processo de recrutamento)',
  en: 'Benefits according to company policy (please confirm the details during the hiring process)',
  es: 'Beneficios según la política de la empresa (confirma los detalles durante el proceso de selección)',
};

const KEYWORD_REQUIREMENT: Record<Lang, (kw: string) => string> = {
  'pt-BR': (kw) => `Conhecimento/experiência com ${kw}`,
  'pt-PT': (kw) => `Conhecimento/experiência com ${kw}`,
  en: (kw) => `Knowledge/experience with ${kw}`,
  es: (kw) => `Conocimientos/experiencia con ${kw}`,
};

export function templateJobDescription(input: JobTemplateInput) {
  const lang = normalizeLang(input.lang);
  const title = input.title.trim();
  const seniority = (input.seniority || '').trim() || DEFAULT_SENIORITY[lang];
  const area = areaFor(lang, title);
  const keywords = splitList(input.keywords);
  const requirements = [...area.requirements];
  for (const kw of keywords) {
    if (!requirements.some((r) => r.toLowerCase().includes(kw.toLowerCase()))) {
      requirements.push(KEYWORD_REQUIREMENT[lang](kw));
    }
  }
  const companyInfo = (input.companyInfo || '').trim();
  const summaryParts: Record<Lang, string[]> = {
    'pt-BR': [
      `Estamos contratando ${title} (${seniority})${input.companyName ? ` para a ${input.companyName}` : ''}.`,
      input.location ? `Local: ${input.location}.` : '',
      input.workModel ? `Modelo de trabalho: ${input.workModel}.` : '',
      input.salary ? `Salário: ${input.salary}.` : '',
      companyInfo,
    ],
    'pt-PT': [
      `Estamos a contratar ${title} (${seniority})${input.companyName ? ` para a ${input.companyName}` : ''}.`,
      input.location ? `Local: ${input.location}.` : '',
      input.workModel ? `Modelo de trabalho: ${input.workModel}.` : '',
      input.salary ? `Salário: ${input.salary}.` : '',
      companyInfo,
    ],
    en: [
      `We are hiring a ${title} (${seniority})${input.companyName ? ` for ${input.companyName}` : ''}.`,
      input.location ? `Location: ${input.location}.` : '',
      input.workModel ? `Work model: ${input.workModel}.` : '',
      input.salary ? `Salary: ${input.salary}.` : '',
      companyInfo,
    ],
    es: [
      `Estamos contratando ${title} (${seniority})${input.companyName ? ` para ${input.companyName}` : ''}.`,
      input.location ? `Ubicación: ${input.location}.` : '',
      input.workModel ? `Modalidad de trabajo: ${input.workModel}.` : '',
      input.salary ? `Salario: ${input.salary}.` : '',
      companyInfo,
    ],
  };
  return {
    title,
    seniority,
    department: area.department,
    summary: summaryParts[lang].filter(Boolean).join(' '),
    responsibilities: area.responsibilities,
    requirements,
    niceToHave: [] as string[],
    benefits: [GENERIC_BENEFIT[lang]],
  };
}

export function templateLinkedinPost(input: JobTemplateInput & { jobLink?: string }): string {
  const lang = normalizeLang(input.lang);
  const lines: string[] = [];
  const push = (line?: string) => {
    if (line) lines.push(line);
  };

  if (lang === 'en') {
    push(`We are hiring: ${input.title}${input.seniority ? ` (${input.seniority})` : ''}`);
    lines.push('');
    push(
      input.companyName
        ? `${input.companyName} has an open position and is looking for someone to join the team.`
        : 'We have an open position and are looking for someone to join the team.'
    );
    push(input.location ? `Location: ${input.location}` : '');
    push(input.workModel ? `Work model: ${input.workModel}` : '');
    push(input.salary ? `Salary: ${input.salary}` : '');
    push(input.keywords ? `We are looking for experience with: ${input.keywords}` : '');
    push((input.companyInfo || '').trim());
    lines.push('');
    push(input.jobLink ? `Apply here: ${input.jobLink}` : 'If you are interested, get in touch to apply.');
    lines.push('');
    push('#hiring #jobs #careers');
  } else if (lang === 'es') {
    push(`Estamos contratando: ${input.title}${input.seniority ? ` (${input.seniority})` : ''}`);
    lines.push('');
    push(
      input.companyName
        ? `${input.companyName} tiene una vacante abierta y busca a alguien para sumarse al equipo.`
        : 'Tenemos una vacante abierta y buscamos a alguien para sumarse al equipo.'
    );
    push(input.location ? `Ubicación: ${input.location}` : '');
    push(input.workModel ? `Modalidad: ${input.workModel}` : '');
    push(input.salary ? `Salario: ${input.salary}` : '');
    push(input.keywords ? `Buscamos experiencia con: ${input.keywords}` : '');
    push((input.companyInfo || '').trim());
    lines.push('');
    push(input.jobLink ? `Postúlate aquí: ${input.jobLink}` : 'Si te interesa, ponte en contacto para postularte.');
    lines.push('');
    push('#empleo #contratando #vacante');
  } else if (lang === 'pt-PT') {
    push(`Estamos a contratar: ${input.title}${input.seniority ? ` (${input.seniority})` : ''}`);
    lines.push('');
    push(
      input.companyName
        ? `A ${input.companyName} tem uma vaga em aberto e procura alguém para se juntar à equipa.`
        : 'Temos uma vaga em aberto e procuramos alguém para se juntar à equipa.'
    );
    push(input.location ? `Local: ${input.location}` : '');
    push(input.workModel ? `Modelo: ${input.workModel}` : '');
    push(input.salary ? `Salário: ${input.salary}` : '');
    push(input.keywords ? `Procuramos experiência com: ${input.keywords}` : '');
    push((input.companyInfo || '').trim());
    lines.push('');
    push(input.jobLink ? `Candidate-se através da ligação: ${input.jobLink}` : 'Interessados, entrem em contacto para se candidatarem.');
    lines.push('');
    push('#vaga #emprego #contratação');
  } else {
    push(`Estamos contratando: ${input.title}${input.seniority ? ` (${input.seniority})` : ''}`);
    lines.push('');
    push(
      input.companyName
        ? `A ${input.companyName} está com uma vaga aberta e procura alguém para somar ao time.`
        : 'Estamos com uma vaga aberta e procuramos alguém para somar ao time.'
    );
    push(input.location ? `Local: ${input.location}` : '');
    push(input.workModel ? `Modelo: ${input.workModel}` : '');
    push(input.salary ? `Salário: ${input.salary}` : '');
    push(input.keywords ? `Procuramos experiência com: ${input.keywords}` : '');
    push((input.companyInfo || '').trim());
    lines.push('');
    push(input.jobLink ? `Candidate-se pelo link: ${input.jobLink}` : 'Interessados, entrem em contato para se candidatar.');
    lines.push('');
    push('#vaga #contratando #emprego');
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

interface InterviewQuestion {
  category: string;
  question: string;
  intent: string;
  expectedAnswer: string;
}

export function templateInterviewScript(role: string, focus?: string, lang?: Lang | string) {
  const l = normalizeLang(lang);
  const defaultFocus: Record<Lang, string> = {
    'pt-BR': 'as principais atividades do cargo',
    'pt-PT': 'as principais atividades do cargo',
    en: 'the main activities of the role',
    es: 'las principales actividades del puesto',
  };
  const f = (focus || '').trim() || defaultFocus[l];

  const questions: Record<Lang, InterviewQuestion[]> = {
    'pt-BR': [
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
    'pt-PT': [
      {
        category: 'Experiência',
        question: `Fale da sua experiência mais relevante como ${role}. O que fazia no dia a dia?`,
        intent: 'Confirmar experiência real e profundidade na função.',
        expectedAnswer: 'Relato concreto de tarefas, ferramentas e resultados, sem respostas genéricas.',
      },
      {
        category: 'Técnica',
        question: `Como lidaria com uma situação difícil envolvendo ${f}? Descreva passo a passo.`,
        intent: 'Avaliar conhecimento técnico aplicado e raciocínio prático.',
        expectedAnswer: 'Passo a passo coerente, com prioridades claras e preocupação com qualidade/segurança.',
      },
      {
        category: 'Comportamental',
        question: 'Conte uma situação em que algo correu mal no trabalho. O que fez?',
        intent: 'Observar responsabilidade, aprendizagem e postura perante problemas.',
        expectedAnswer: 'Assume a sua parte, explica a correção e o que mudou depois.',
      },
      {
        category: 'Equipa',
        question: 'Como lida com horas de ponta ou muitas tarefas ao mesmo tempo?',
        intent: 'Verificar organização, priorização e trabalho sob pressão.',
        expectedAnswer: 'Critérios de prioridade claros e comunicação com a equipa/chefia.',
      },
      {
        category: 'Expectativas',
        question: 'O que espera desta vaga e o que o faria ficar na empresa por bastante tempo?',
        intent: 'Verificar alinhamento de expectativas e risco de saída rápida.',
        expectedAnswer: 'Expectativas compatíveis com a vaga (horário, local, salário e progressão).',
      },
    ],
    en: [
      {
        category: 'Experience',
        question: `Tell me about your most relevant experience as a ${role}. What did you do day to day?`,
        intent: 'Confirm real experience and depth in the role.',
        expectedAnswer: 'Concrete account of tasks, tools and results, without generic answers.',
      },
      {
        category: 'Technical',
        question: `How would you handle a difficult situation involving ${f}? Walk me through it step by step.`,
        intent: 'Assess applied technical knowledge and practical reasoning.',
        expectedAnswer: 'A coherent step-by-step approach, with clear priorities and concern for quality/safety.',
      },
      {
        category: 'Behavioural',
        question: 'Tell me about a time something went wrong at work. What did you do?',
        intent: 'Observe accountability, learning and attitude towards problems.',
        expectedAnswer: 'Owns their part, explains the fix and what changed afterwards.',
      },
      {
        category: 'Teamwork',
        question: 'How do you handle peak hours or many demands at the same time?',
        intent: 'Check organization, prioritization and working under pressure.',
        expectedAnswer: 'Clear priority criteria and communication with the team/leadership.',
      },
      {
        category: 'Expectations',
        question: 'What do you expect from this role, and what would make you stay at the company for a long time?',
        intent: 'Check expectation alignment and risk of leaving quickly.',
        expectedAnswer: 'Expectations compatible with the role (schedule, location, salary and growth).',
      },
    ],
    es: [
      {
        category: 'Experiencia',
        question: `Cuéntame tu experiencia más relevante como ${role}. ¿Qué hacías en el día a día?`,
        intent: 'Confirmar experiencia real y profundidad en el puesto.',
        expectedAnswer: 'Relato concreto de tareas, herramientas y resultados, sin respuestas genéricas.',
      },
      {
        category: 'Técnica',
        question: `¿Cómo manejarías una situación difícil relacionada con ${f}? Descríbelo paso a paso.`,
        intent: 'Evaluar conocimiento técnico aplicado y razonamiento práctico.',
        expectedAnswer: 'Paso a paso coherente, con prioridades claras y preocupación por la calidad/seguridad.',
      },
      {
        category: 'Conductual',
        question: 'Cuéntame una situación en la que algo salió mal en el trabajo. ¿Qué hiciste?',
        intent: 'Observar responsabilidad, aprendizaje y actitud ante los problemas.',
        expectedAnswer: 'Asume su parte, explica la corrección y qué cambió después.',
      },
      {
        category: 'Equipo',
        question: '¿Cómo manejas las horas pico o muchas demandas al mismo tiempo?',
        intent: 'Verificar organización, priorización y trabajo bajo presión.',
        expectedAnswer: 'Criterios de prioridad claros y comunicación con el equipo/la dirección.',
      },
      {
        category: 'Expectativas',
        question: '¿Qué esperas de esta vacante y qué haría que te quedaras en la empresa por mucho tiempo?',
        intent: 'Comprobar alineación de expectativas y riesgo de salida rápida.',
        expectedAnswer: 'Expectativas compatibles con la vacante (horario, ubicación, salario y crecimiento).',
      },
    ],
  };

  return { role, questions: questions[l] };
}

// ---------- Análise de currículo por regras (sem IA) ----------

const normalize = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Stopwords dos 4 idiomas (forma normalizada, sem acentos).
const STOPWORDS = new Set(
  (
    // pt
    'para com uma que dos das como mais pelo pela pelos pelas sobre entre apos antes durante onde quando tambem muito voce empresa vaga cargo trabalho experiencia conhecimento necessario desejavel requisitos responsabilidades beneficios salario local modelo resumo diferenciais nivel pleno junior senior ' +
    // en
    'the and for with you your our are will this that from have has who what when where work working team role job position experience knowledge required requirements responsibilities benefits salary location model summary senior junior level skills ability able including ' +
    // es
    'para con una que los las como mas por sobre entre antes durante donde cuando tambien muy empresa vacante puesto trabajo experiencia conocimiento necesario deseable requisitos responsabilidades beneficios salario ubicacion modalidad resumen nivel medio habilidades'
  ).split(' ')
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

const ANALYSIS_TEXT: Record<
  Lang,
  {
    mentions: (items: string) => string;
    hasExperienceSection: string;
    experienceTime: (match: string) => string;
    hasEducation: string;
    noStrengths: string;
    missingItems: (items: string) => string;
    noExperienceSection: string;
    noEducation: string;
    recommendationHigh: string;
    recommendationMid: string;
    recommendationLow: string;
    question: (kw: string) => string;
  }
> = {
  'pt-BR': {
    mentions: (items) => `Currículo menciona itens pedidos na vaga: ${items}.`,
    hasExperienceSection: 'Currículo traz seção de experiência profissional.',
    experienceTime: (m) => `Tempo de experiência citado no currículo: ${m}.`,
    hasEducation: 'Formação/cursos mencionados no currículo.',
    noStrengths: 'Nenhum ponto forte claro foi detectado automaticamente — vale ler o currículo manualmente.',
    missingItems: (items) => `Itens da vaga não encontrados no currículo: ${items}.`,
    noExperienceSection: 'Não foi detectada uma seção de experiência profissional clara.',
    noEducation: 'Formação não identificada no currículo.',
    recommendationHigh:
      'Boa aderência pelos critérios automáticos. Recomendado chamar para entrevista e confirmar os pontos na conversa.',
    recommendationMid:
      'Aderência parcial pelos critérios automáticos. Vale entrevistar se houver poucas candidaturas, investigando as lacunas.',
    recommendationLow:
      'Baixa aderência pelos critérios automáticos. Priorize outros candidatos e só avance se faltarem opções.',
    question: (kw) => `Você tem experiência com ${kw}? Pode dar um exemplo prático?`,
  },
  'pt-PT': {
    mentions: (items) => `O currículo menciona itens pedidos na vaga: ${items}.`,
    hasExperienceSection: 'O currículo traz secção de experiência profissional.',
    experienceTime: (m) => `Tempo de experiência referido no currículo: ${m}.`,
    hasEducation: 'Formação/cursos mencionados no currículo.',
    noStrengths: 'Não foi detetado nenhum ponto forte claro automaticamente — vale a pena ler o currículo manualmente.',
    missingItems: (items) => `Itens da vaga não encontrados no currículo: ${items}.`,
    noExperienceSection: 'Não foi detetada uma secção de experiência profissional clara.',
    noEducation: 'Formação não identificada no currículo.',
    recommendationHigh:
      'Boa adequação pelos critérios automáticos. Recomenda-se chamar para entrevista e confirmar os pontos na conversa.',
    recommendationMid:
      'Adequação parcial pelos critérios automáticos. Vale a pena entrevistar se houver poucas candidaturas, investigando as lacunas.',
    recommendationLow:
      'Baixa adequação pelos critérios automáticos. Priorize outros candidatos e só avance se faltarem opções.',
    question: (kw) => `Tem experiência com ${kw}? Pode dar um exemplo prático?`,
  },
  en: {
    mentions: (items) => `The resume mentions items asked for in the job: ${items}.`,
    hasExperienceSection: 'The resume includes a professional experience section.',
    experienceTime: (m) => `Experience time mentioned in the resume: ${m}.`,
    hasEducation: 'Education/courses mentioned in the resume.',
    noStrengths: 'No clear strength was detected automatically — it is worth reading the resume manually.',
    missingItems: (items) => `Job items not found in the resume: ${items}.`,
    noExperienceSection: 'No clear professional experience section was detected.',
    noEducation: 'Education not identified in the resume.',
    recommendationHigh:
      'Good match by the automatic criteria. Recommended to invite for an interview and confirm the points in conversation.',
    recommendationMid:
      'Partial match by the automatic criteria. Worth interviewing if there are few applications, probing the gaps.',
    recommendationLow:
      'Low match by the automatic criteria. Prioritize other candidates and only move forward if options are lacking.',
    question: (kw) => `Do you have experience with ${kw}? Can you give a practical example?`,
  },
  es: {
    mentions: (items) => `El currículum menciona elementos pedidos en la vacante: ${items}.`,
    hasExperienceSection: 'El currículum incluye una sección de experiencia profesional.',
    experienceTime: (m) => `Tiempo de experiencia citado en el currículum: ${m}.`,
    hasEducation: 'Formación/cursos mencionados en el currículum.',
    noStrengths: 'No se detectó ningún punto fuerte claro automáticamente: vale la pena leer el currículum manualmente.',
    missingItems: (items) => `Elementos de la vacante no encontrados en el currículum: ${items}.`,
    noExperienceSection: 'No se detectó una sección de experiencia profesional clara.',
    noEducation: 'Formación no identificada en el currículum.',
    recommendationHigh:
      'Buena adecuación según los criterios automáticos. Se recomienda llamar a entrevista y confirmar los puntos en la conversación.',
    recommendationMid:
      'Adecuación parcial según los criterios automáticos. Vale la pena entrevistar si hay pocas candidaturas, investigando las brechas.',
    recommendationLow:
      'Baja adecuación según los criterios automáticos. Prioriza a otros candidatos y solo avanza si faltan opciones.',
    question: (kw) => `¿Tienes experiencia con ${kw}? ¿Puedes dar un ejemplo práctico?`,
  },
};

export function ruleBasedResumeAnalysis(jobText: string, resumeText: string, lang?: Lang | string) {
  const l = normalizeLang(lang);
  const text = ANALYSIS_TEXT[l];
  const resume = normalize(resumeText);
  const keywords = extractKeywords(jobText);
  const found = keywords.filter((k) => resume.includes(k));
  const missing = keywords.filter((k) => !resume.includes(k));

  // Pontuação: 60% palavras-chave da vaga, 20% sinais de experiência,
  // 20% formação/estrutura do currículo.
  const keywordScore = keywords.length ? (found.length / keywords.length) * 60 : 30;

  // Tempo de experiência nos 4 idiomas (texto normalizado, sem acentos).
  const yearsMatch = resume.match(
    /(\d{1,2})\s*(anos?|meses?|years?|months?)\s*(de\s+|of\s+)?(experiencia|atuacao|trabalho|experience)/
  );
  const hasExperienceSection =
    /experiencia|historico profissional|trajetoria|professional experience|work experience|employment history|experiencia profesional|historial laboral|experiencia laboral/.test(
      resume
    );
  let experienceScore = hasExperienceSection ? 10 : 3;
  if (yearsMatch && yearsMatch[0].trim().length > 0) {
    const n = parseInt(yearsMatch[1], 10);
    const years = /^(mes|month)/.test(yearsMatch[2]) ? n / 12 : n;
    experienceScore += Math.min(10, years * 2.5);
  }

  const hasEducation =
    /graduacao|faculdade|universidade|tecnico|ensino medio|curso|formacao|bacharel|licenciatura|degree|university|college|education|bachelor|high school|course|graduacion|universidad|tecnico|bachillerato|formacion|licenciatura/.test(
      resume
    );
  const hasContact = /@|\+?\d[\d\s().-]{7,}\d/.test(resumeText);
  const educationScore = (hasEducation ? 12 : 4) + (hasContact ? 4 : 0) + (resumeText.length > 800 ? 4 : 1);

  const matchPercentage = Math.max(5, Math.min(97, Math.round(keywordScore + experienceScore + educationScore)));

  const strengths: string[] = [];
  if (found.length) strengths.push(text.mentions(found.slice(0, 8).join(', ')));
  if (hasExperienceSection) strengths.push(text.hasExperienceSection);
  if (yearsMatch) {
    // Exibe o trecho como está no currículo (com acentos), não a forma normalizada.
    const originalMatch = resumeText
      .toLowerCase()
      .match(/(\d{1,2})\s*(anos?|años?|meses?|years?|months?)\s*(de\s+|of\s+)?(experiência|experiencia|atuação|trabalho|experience)/);
    strengths.push(text.experienceTime((originalMatch?.[0] || yearsMatch[0]).trim()));
  }
  if (hasEducation) strengths.push(text.hasEducation);
  if (!strengths.length) strengths.push(text.noStrengths);

  const gaps: string[] = [];
  if (missing.length) gaps.push(text.missingItems(missing.slice(0, 8).join(', ')));
  if (!hasExperienceSection) gaps.push(text.noExperienceSection);
  if (!hasEducation) gaps.push(text.noEducation);

  const evidenceExcerpts = resumeText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 25 && found.some((k) => normalize(line).includes(k)))
    .slice(0, 3);

  const recommendation =
    matchPercentage >= 70
      ? text.recommendationHigh
      : matchPercentage >= 45
        ? text.recommendationMid
        : text.recommendationLow;

  return {
    matchPercentage,
    strengths,
    gaps,
    evidenceExcerpts,
    recommendation,
    suggestedQuestions: missing.slice(0, 4).map((k) => text.question(k)),
  };
}
