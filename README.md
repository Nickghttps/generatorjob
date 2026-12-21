# GeneratorJob

Plataforma de recrutamento com IA para pequenas e médias empresas sem setor de RH: gera a descrição da vaga, publica um link de candidatura exclusivo e organiza os currículos recebidos em um ranking com nota de compatibilidade e justificativa.

**Ao vivo:** https://generatorjob.onrender.com
(a primeira abertura pode demorar alguns segundos — hospedagem gratuita)

Produto da **BusinessUtilitiesIA**, ao lado do [StockTalk](https://github.com/Nickghttps/StockTalk).

## O que faz

- **Geração de vagas** — a partir de poucos campos (cargo, empresa, local, salário, modelo de trabalho), gera a descrição completa da vaga e o texto pronto para postar no LinkedIn e nas redes sociais, sem inventar requisitos que não foram informados.
- **Link de candidatura por vaga** — cada vaga ganha uma página pública exclusiva. O candidato envia nome, contato e currículo (PDF/DOC/DOCX ou texto) sem precisar de login, e a candidatura cai direto no ranking da empresa, já analisada. A página pública nunca mostra outros candidatos.
- **Ranking de candidatos com IA** — cada currículo recebe nota de compatibilidade, pontos fortes, lacunas e trechos que sustentam a avaliação.
- **Roteiros de entrevista** — perguntas estruturadas a partir da vaga e do perfil buscado.
- **Login de empresa e histórico** — vagas, análises e entrevistas organizados por empresa; cada empresa só vê os próprios dados.
- **4 idiomas e 3 moedas** — português (BR e PT), inglês e espanhol; BRL, USD e EUR.
- **Teste gratuito com limites honestos** — 3 gerações de vaga e 5 análises por visitante, com contador visível. Nada de "ilimitado".
- **Privacidade** — dados de candidatos e empresas não são públicos. Chaves de API ficam somente no servidor, via variáveis de ambiente.

## Arquitetura

- **Front-end:** React + TypeScript + Vite
- **Back-end:** Node.js + Express (`server.ts`)
- **IA:** Google Gemini (`@google/genai`), chamadas sempre pelo servidor, nunca pelo navegador. Se a IA falhar, um modo reserva gera a vaga por modelos e analisa o currículo por regras, com aviso na tela.
- **Banco de dados:** Postgres (Neon), tabelas próprias do GeneratorJob
- **Segurança:** senha com hash (scrypt + salt), sessão em cookie assinado HttpOnly, limite de tentativas de login
- **Hospedagem:** Render
- **Pagamento:** manual (Pix no Brasil, PayPal no exterior), sem checkout automático por enquanto

## Como rodar localmente

Pré-requisito: Node.js.

1. `npm install`
2. Crie um `.env` a partir do `.env.example` e preencha suas variáveis.
3. `npm run dev`

## Autor

Nicolas Gonçalves — Juiz de Fora, MG. BusinessUtilitiesIA · businessutilitiesia@gmail.com
