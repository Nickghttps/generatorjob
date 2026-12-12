# GeneratorJob

Plataforma de recrutamento com IA para pequenas e médias empresas: gera a descrição da vaga, publica um link de candidatura exclusivo e organiza os currículos recebidos em um ranking com nota de compatibilidade e justificativa.

**Demonstração ao vivo:** https://generatorjob.ai.studio

## O que faz

- **Geração de vagas** — a partir de poucos campos (cargo, empresa, local, salário, modelo de trabalho), gera a descrição completa da vaga e o texto pronto para postar no LinkedIn e nas redes sociais, sem inventar requisitos que não foram informados.
- **Link de candidatura por vaga** — cada vaga ganha uma página pública exclusiva (`/candidatura/<id>`). O candidato envia nome, contato e currículo (arquivo PDF/DOC/DOCX ou texto) sem precisar de login, e a candidatura cai direto no ranking da empresa, já analisada. A página pública nunca mostra outros candidatos.
- **Ranking de candidatos com IA** — cada currículo recebe nota de compatibilidade, pontos fortes, lacunas e trechos do currículo que sustentam a avaliação.
- **Roteiros de entrevista** — perguntas estruturadas a partir da vaga e do perfil buscado.
- **Histórico completo** — vagas, análises e entrevistas organizados em um cofre consultável.
- **Teste gratuito com limites** — 3 gerações de vaga e 5 análises por visitante, com contador visível, tetos diários de proteção e aviso ao fim do teste. Candidaturas recebidas após o limite ficam guardadas como "aguardando análise", sem custo de IA.
- **Privacidade** — dados de candidatos e empresas não são públicos; cada candidatura é visível apenas dentro da vaga correspondente. Chaves de API ficam somente no servidor, via variáveis de ambiente.

## Stack

- **Front-end:** React + TypeScript + Vite
- **Back-end:** Node.js + Express (`server.ts`)
- **IA:** Google Gemini (`@google/genai`), chamadas sempre pelo servidor
- **Controle de uso:** contador no servidor associado a cookie assinado (HttpOnly), limites por visitante e tetos globais diários configuráveis

## Como rodar localmente

Pré-requisito: Node.js.

1. Instale as dependências: `npm install`
2. Crie um arquivo `.env` a partir de `.env.example` e preencha sua `GEMINI_API_KEY`.
3. Rode o app: `npm run dev`

Variáveis de ambiente principais: `GEMINI_API_KEY`, `PORT`, `DAILY_GLOBAL_JOB_LIMIT`, `DAILY_GLOBAL_RESUME_LIMIT`, `DAILY_GLOBAL_INTERVIEW_LIMIT`, `PUBLIC_APPLY_HOURLY_IP_LIMIT`, `VISITOR_TOKEN_SECRET` e `NTFY_LIMIT_ALERT_URL` (opcional, para aviso de fim de teste).

## Autor

Nicolas Gonçalves — Juiz de Fora, MG.
