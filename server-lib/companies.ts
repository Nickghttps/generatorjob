// Contas de empresa + histórico isolado por empresa.
//
// Armazenamento:
// - Se DATABASE_URL estiver definida: Postgres (ex.: Neon ou Supabase,
//   planos gratuitos). É a opção certa no Render free, cujo disco é
//   temporário e apaga a cada reinício.
// - Sem DATABASE_URL: arquivo JSON local (.data/companies.json), bom
//   para desenvolvimento; no Render free os dados somem ao reiniciar.
//
// Segurança: senha guardada só como hash scrypt com salt; sessão em
// cookie httpOnly assinado (HMAC). Nenhum dado de uma empresa é
// retornado para outra: toda consulta filtra por company_id.

import crypto from 'crypto';
import fs from 'fs';
import { sessionSecret } from './session-secret';
import path from 'path';

export interface CompanyProfile {
  logoUrl?: string;
  sector?: string;
  city?: string;
  country?: string;
  website?: string;
  whatsapp?: string;
  description?: string;
  brandColor?: string;
}

export interface Company {
  id: string;
  email: string;
  companyName: string;
  passwordHash: string;
  createdAt: number;
  profile?: CompanyProfile;
}

export const emptyProfile = (): CompanyProfile => ({});

const rowToCompany = (r: any): Company => ({
  id: r.id, email: r.email, companyName: r.company_name,
  passwordHash: r.password_hash, createdAt: Number(r.created_at),
  profile: (r.profile && typeof r.profile === 'object') ? r.profile : {},
});

export interface HistoryItem {
  id: string;
  companyId: string;
  kind: 'job' | 'analysis';
  title: string;
  payload: any;
  createdAt: number;
}

interface StoreShape {
  companies: Company[];
  history: HistoryItem[];
}

const usePg = Boolean(process.env.DATABASE_URL);
let pool: any = null;
let pgReady: Promise<void> | null = null;

async function getPool() {
  if (!pool) {
    const { default: pg } = await import('pg');
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 3,
    });
  }
  if (!pgReady) {
    pgReady = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS gj_companies (
        id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL,
        company_name TEXT NOT NULL, password_hash TEXT NOT NULL,
        created_at BIGINT NOT NULL)`);
      await pool.query(`ALTER TABLE gj_companies ADD COLUMN IF NOT EXISTS profile JSONB NOT NULL DEFAULT '{}'::jsonb`);
      await pool.query(`CREATE TABLE IF NOT EXISTS gj_history (
        id TEXT PRIMARY KEY, company_id TEXT NOT NULL REFERENCES gj_companies(id),
        kind TEXT NOT NULL, title TEXT NOT NULL, payload JSONB NOT NULL,
        created_at BIGINT NOT NULL)`);
      await pool.query(`ALTER TABLE gj_companies ADD COLUMN IF NOT EXISTS profile JSONB NOT NULL DEFAULT '{}'::jsonb`);
      await pool.query(`CREATE INDEX IF NOT EXISTS gj_history_company_idx
        ON gj_history (company_id, created_at DESC)`);
    })();
  }
  await pgReady;
  return pool;
}

// ---- arquivo JSON (desenvolvimento / sem DATABASE_URL) ----
const dataFile = path.resolve(process.cwd(), '.data', 'companies.json');
let fileStore: StoreShape | null = null;
const loadFile = (): StoreShape => {
  if (!fileStore) {
    try {
      fileStore = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    } catch {
      fileStore = { companies: [], history: [] };
    }
  }
  return fileStore;
};
const saveFile = () => {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(fileStore));
};

// ---- senha ----
export const hashPassword = (password: string): string => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
};

export const verifyPassword = (password: string, stored: string): boolean => {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
};

// ---- sessão (cookie assinado) ----
// O segredo vem de ./session-secret: variável de ambiente ou, sem ela,
// aleatório por boot — nunca um valor fixo conhecido do código.

export const createSessionToken = (companyId: string): string => {
  const payload = Buffer.from(
    JSON.stringify({ cid: companyId, exp: Date.now() + 30 * 24 * 3600 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
};

export const parseSessionToken = (token?: string | null): string | null => {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!data.cid || data.exp < Date.now()) return null;
    return data.cid;
  } catch {
    return null;
  }
};

// ---- operações ----
export async function findCompanyByEmail(email: string): Promise<Company | null> {
  const normalized = email.trim().toLowerCase();
  if (usePg) {
    const db = await getPool();
    const { rows } = await db.query('SELECT * FROM gj_companies WHERE email = $1', [normalized]);
    if (!rows.length) return null;
    return rowToCompany(rows[0]);
  }
  const found = loadFile().companies.find((c) => c.email === normalized) || null;
  return found ? { ...found, profile: found.profile || {} } : null;
}

export async function findCompanyById(id: string): Promise<Company | null> {
  if (usePg) {
    const db = await getPool();
    const { rows } = await db.query('SELECT * FROM gj_companies WHERE id = $1', [id]);
    if (!rows.length) return null;
    return rowToCompany(rows[0]);
  }
  const found = loadFile().companies.find((c) => c.id === id) || null;
  return found ? { ...found, profile: found.profile || {} } : null;
}

export async function createCompany(email: string, companyName: string, password: string, profile: CompanyProfile = {}): Promise<Company> {
  const company: Company = {
    id: crypto.randomUUID(),
    email: email.trim().toLowerCase(),
    companyName: companyName.trim().slice(0, 120),
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
    profile,
  };
  if (usePg) {
    const db = await getPool();
    await db.query(
      'INSERT INTO gj_companies (id, email, company_name, password_hash, created_at, profile) VALUES ($1,$2,$3,$4,$5,$6)',
      [company.id, company.email, company.companyName, company.passwordHash, company.createdAt, JSON.stringify(company.profile || {})]
    );
  } else {
    const store = loadFile();
    store.companies.push(company);
    saveFile();
  }
  return company;
}

// Login com Google: mesma empresa pelo e-mail verificado. Se já existe
// conta (criada com e-mail/senha ou Google), retorna ela, sem duplicar
// histórico. Se não existe, cria com senha aleatória inutilizável
// (a pessoa entra pelo Google; pode definir senha depois, se um dia
// houver esse fluxo).
export async function findOrCreateCompanyByGoogleEmail(
  email: string,
  displayName: string
): Promise<Company> {
  const existing = await findCompanyByEmail(email);
  if (existing) return existing;
  const fallbackName = email.split('@')[0] || 'Minha empresa';
  try {
    return await createCompany(
      email,
      displayName.trim() || fallbackName,
      crypto.randomBytes(32).toString('hex')
    );
  } catch (err) {
    // Corrida entre dois logins simultâneos: a outra criação venceu.
    const winner = await findCompanyByEmail(email);
    if (winner) return winner;
    throw err;
  }
}

export async function updateCompanyProfile(
  id: string, companyName: string, profile: CompanyProfile
): Promise<Company | null> {
  if (usePg) {
    const db = await getPool();
    const { rows } = await db.query(
      'UPDATE gj_companies SET company_name = $2, profile = $3 WHERE id = $1 RETURNING *',
      [id, companyName, JSON.stringify(profile || {})]
    );
    return rows.length ? rowToCompany(rows[0]) : null;
  }
  const store = loadFile();
  const found = store.companies.find((c) => c.id === id);
  if (!found) return null;
  found.companyName = companyName;
  found.profile = profile || {};
  saveFile();
  return { ...found, profile: found.profile };
}

export async function addHistory(companyId: string, kind: 'job' | 'analysis', title: string, payload: any): Promise<void> {
  const item: HistoryItem = {
    id: crypto.randomUUID(),
    companyId,
    kind,
    title: title.slice(0, 200),
    payload,
    createdAt: Date.now(),
  };
  if (usePg) {
    const db = await getPool();
    await db.query(
      'INSERT INTO gj_history (id, company_id, kind, title, payload, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [item.id, item.companyId, item.kind, item.title, JSON.stringify(item.payload), item.createdAt]
    );
  } else {
    const store = loadFile();
    store.history.unshift(item);
    store.history = store.history.slice(0, 2000);
    saveFile();
  }
}

export async function listHistory(companyId: string, limit = 100): Promise<HistoryItem[]> {
  if (usePg) {
    const db = await getPool();
    const { rows } = await db.query(
      'SELECT * FROM gj_history WHERE company_id = $1 ORDER BY created_at DESC LIMIT $2',
      [companyId, limit]
    );
    return rows.map((r: any) => ({
      id: r.id, companyId: r.company_id, kind: r.kind, title: r.title,
      payload: r.payload, createdAt: Number(r.created_at),
    }));
  }
  return loadFile().history.filter((h) => h.companyId === companyId).slice(0, limit);
}

export const storageMode = usePg ? 'postgres' : 'arquivo-local';
