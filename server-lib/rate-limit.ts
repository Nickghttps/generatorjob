// Rate limit simples em memória para login/cadastro, no mesmo padrão
// já usado no StockTalk: janela deslizante por IP + rota.
//
// Limites honestos: é por processo e zera a cada reinício — freia
// tentativa repetida de senha a partir de um endereço, não substitui
// um limitador distribuído. Para o tamanho atual (1 instância) basta.

interface RateLimitOptions {
  max?: number;
  windowMs?: number;
  /** Mensagem de erro já traduzida para a requisição. */
  message: (req: any) => string;
}

export const rateLimit = ({
  max = 20,
  windowMs = 15 * 60 * 1000,
  message,
}: RateLimitOptions) => {
  const attempts = new Map<string, number[]>();
  return (req: any, res: any, next: () => void) => {
    const key = `${req.ip || req.socket?.remoteAddress || 'sem-ip'}:${req.path}`;
    const nowTs = Date.now();
    const recent = (attempts.get(key) || []).filter((t) => nowTs - t < windowMs);
    if (recent.length >= max) {
      res.setHeader?.('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: message(req) });
    }
    recent.push(nowTs);
    attempts.set(key, recent);
    if (attempts.size > 10000) attempts.clear(); // não crescer sem limite
    return next();
  };
};
