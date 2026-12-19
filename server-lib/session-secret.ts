// Segredo que assina o cookie de sessão da empresa e o cookie de
// state/nonce do login com Google. Um único lugar, para os dois usos
// nunca divergirem.
//
// - Com SESSION_SECRET (ou VISITOR_TOKEN_SECRET, nome antigo) no
//   ambiente: usa esse valor. É o modo certo em produção.
// - Sem a variável: gera um segredo aleatório por boot e avisa no log.
//   As sessões caem a cada reinício (a empresa faz login de novo), mas
//   NENHUM valor conhecido/publicado assina cookie — antes havia um
//   fallback fixo no código, e quem lesse o repositório podia forjar
//   sessão de qualquer empresa se a variável faltasse em produção.
// - Se a variável estiver com o valor antigo conhecido, trata como
//   ausente (mesmo risco do fallback).

import crypto from 'crypto';

const KNOWN_WEAK = 'dev' + '-only' + '-secret';

let bootSecret: string | null = null;
let warnedWeak = false;

export const sessionSecret = (): string => {
  const fromEnv = (
    process.env.SESSION_SECRET ||
    process.env.VISITOR_TOKEN_SECRET ||
    ''
  ).trim();
  if (fromEnv && fromEnv !== KNOWN_WEAK) {
    if (fromEnv.length < 32 && !warnedWeak) {
      warnedWeak = true;
      console.warn(
        '[generatorjob] AVISO: SESSION_SECRET curta (menos de 32 caracteres). ' +
          'Troque por um valor aleatório longo em produção.'
      );
    }
    return fromEnv;
  }
  if (!bootSecret) {
    bootSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      '[generatorjob] AVISO: SESSION_SECRET não definida (ou com valor ' +
        'conhecido) — usando segredo aleatório deste boot. As sessões ' +
        'caem a cada reinício. Defina SESSION_SECRET em produção.'
    );
  }
  return bootSecret;
};
