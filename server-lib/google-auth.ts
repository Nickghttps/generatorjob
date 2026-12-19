// Login com Google (OAuth 2.0 / OpenID Connect), só no servidor.
//
// - Credenciais apenas por variáveis de ambiente: GOOGLE_CLIENT_ID e
//   GOOGLE_CLIENT_SECRET. Sem elas, o login com Google fica desligado
//   e o restante do site funciona normalmente.
// - Fluxo: /auth/google -> Google -> /auth/google/callback, com
//   `state` anti-CSRF e `nonce` guardados em cookie httpOnly assinado.
// - O código é trocado por token no servidor e o ID token é validado
//   (assinatura RS256 contra as chaves públicas do Google, emissor,
//   audiência, expiração, nonce e e-mail verificado) antes de criar
//   a sessão da empresa.

import crypto from 'crypto';
import { sessionSecret } from './session-secret';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);

export const googleClientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim();
const googleClientSecret = () => (process.env.GOOGLE_CLIENT_SECRET || '').trim();

export const isGoogleAuthConfigured = (): boolean =>
  Boolean(googleClientId() && googleClientSecret());

// URL de retorno registrada no Google Cloud Console. Em produção:
// https://generatorjob.onrender.com/auth/google/callback
// Pode ser fixada com GOOGLE_REDIRECT_URI; sem ela, é derivada do
// host da requisição (funciona no Render e em localhost para teste).
// O Google só aceita URLs previamente registradas, então um host
// forjado não consegue desviar o código para outro lugar.
export const googleRedirectUri = (req: {
  secure?: boolean;
  headers: Record<string, any>;
  get?: (name: string) => string | undefined;
}): string => {
  const fixed = (process.env.GOOGLE_REDIRECT_URI || '').trim();
  if (fixed) return fixed;
  const proto =
    req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}/auth/google/callback`;
};

// ---- state + nonce em cookie assinado (anti-CSRF) ----
// Mesmo segredo da sessão (./session-secret), sem fallback conhecido.
const stateSecret = sessionSecret;

export interface OAuthState {
  state: string;
  nonce: string;
}

export const createOAuthState = (): { data: OAuthState; cookieValue: string } => {
  const data: OAuthState = {
    state: crypto.randomBytes(32).toString('base64url'),
    nonce: crypto.randomBytes(32).toString('base64url'),
  };
  const payload = Buffer.from(
    JSON.stringify({ ...data, exp: Date.now() + 10 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', stateSecret()).update(payload).digest('base64url');
  return { data, cookieValue: `${payload}.${sig}` };
};

export const parseOAuthStateCookie = (value?: string | null): OAuthState | null => {
  if (!value) return null;
  const [payload, sig] = value.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', stateSecret()).update(payload).digest('base64url');
  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!data.state || !data.nonce || data.exp < Date.now()) return null;
    return { state: data.state, nonce: data.nonce };
  } catch {
    return null;
  }
};

export const buildGoogleAuthUrl = (redirectUri: string, data: OAuthState): string => {
  const params = new URLSearchParams({
    client_id: googleClientId(),
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state: data.state,
    nonce: data.nonce,
    prompt: 'select_account',
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
};

// ---- troca do código e validação do ID token ----
export interface GoogleProfile {
  email: string;
  name: string;
}

let jwksCache: { keys: any[]; fetchedAt: number } | null = null;

async function getGoogleJwks(): Promise<any[]> {
  if (jwksCache && Date.now() - jwksCache.fetchedAt < 60 * 60 * 1000) {
    return jwksCache.keys;
  }
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error('Não foi possível obter as chaves do Google.');
  const data: any = await res.json();
  jwksCache = { keys: data.keys || [], fetchedAt: Date.now() };
  return jwksCache.keys;
}

const decodeJwtPart = (part: string): any =>
  JSON.parse(Buffer.from(part, 'base64url').toString());

async function verifyIdToken(idToken: string, expectedNonce: string): Promise<GoogleProfile> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Token do Google inválido.');
  const [headerPart, payloadPart, signaturePart] = parts;
  const header = decodeJwtPart(headerPart);
  const payload = decodeJwtPart(payloadPart);

  if (header.alg !== 'RS256' || !header.kid) throw new Error('Token do Google inválido.');
  const keys = await getGoogleJwks();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Chave do Google não reconhecida.');
  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' } as any);
  const valid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerPart}.${payloadPart}`),
    publicKey,
    Buffer.from(signaturePart, 'base64url')
  );
  if (!valid) throw new Error('Assinatura do token do Google inválida.');

  if (!GOOGLE_ISSUERS.has(payload.iss)) throw new Error('Emissor do token inválido.');
  if (payload.aud !== googleClientId()) throw new Error('Token emitido para outro aplicativo.');
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new Error('Token do Google expirado.');
  if (payload.nonce !== expectedNonce) throw new Error('Token do Google não confere com o pedido.');

  const email = String(payload.email || '').trim().toLowerCase();
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
  if (!email || !emailVerified) {
    throw new Error('O Google não confirmou esse e-mail como verificado.');
  }
  return { email, name: String(payload.name || '').trim() };
}

export async function exchangeCodeForProfile(
  code: string,
  redirectUri: string,
  expectedNonce: string
): Promise<GoogleProfile> {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: googleClientId(),
      client_secret: googleClientSecret(),
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) {
    throw new Error('O Google recusou a troca do código de acesso.');
  }
  return verifyIdToken(String(data.id_token), expectedNonce);
}
