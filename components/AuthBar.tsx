import React, { useEffect, useState } from 'react';

interface Company { id: string; email: string; companyName: string }
interface HistoryItem { id: string; kind: 'job' | 'analysis'; title: string; createdAt: number; payload: any }

// Login simples da empresa + histórico salvo (só o da própria empresa).
const AuthBar: React.FC = () => {
  const [company, setCompany] = useState<Company | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setCompany(d.company || null))
      .catch(() => {});
  }, []);

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const res = await fetch(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, companyName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível continuar.');
      setCompany(data.company); setOpen(false); setPassword('');
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setCompany(null); setHistory(null); setOpen(false);
  };

  const loadHistory = async () => {
    const res = await fetch('/api/history', { credentials: 'include' });
    const data = await res.json();
    setHistory(data.items || []);
  };

  const inputCls = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm outline-none focus:border-orange-500';

  return (
    <div className="relative">
      <button
        onClick={() => { setOpen(!open); if (company && !open) loadHistory(); }}
        className="h-12 px-4 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-200 hover:text-orange-500 transition-all text-xs font-black uppercase tracking-widest flex items-center gap-2"
      >
        <i className="fas fa-building"></i>
        <span className="hidden sm:inline">{company ? company.companyName : 'Entrar'}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(false)}
        >
        <div
          className="relative w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => setOpen(false)}
            aria-label="Fechar"
            className="absolute right-3 top-3 h-8 w-8 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-red-500 transition-all text-sm font-black"
          >
            ×
          </button>
          {!company ? (
            <div className="space-y-3">
              <p className="font-black text-sm">{mode === 'login' ? 'Entrar na sua empresa' : 'Criar conta da empresa'}</p>
              <p className="text-xs text-slate-500">Com conta, suas vagas e análises ficam salvas no seu histórico, visíveis só para você.</p>
              {mode === 'register' && (
                <input className={inputCls} placeholder="Nome da empresa" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              )}
              <input className={inputCls} placeholder="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input className={inputCls} placeholder="Senha (mín. 8 caracteres)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              {error && <p className="text-xs font-bold text-red-500">{error}</p>}
              <button disabled={busy} onClick={submit} className="w-full rounded-xl bg-orange-500 text-white font-black py-3 text-sm disabled:opacity-50">
                {busy ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta grátis'}
              </button>
              <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="w-full text-xs font-bold text-slate-500 hover:text-orange-500">
                {mode === 'login' ? 'Ainda não tem conta? Criar grátis' : 'Já tem conta? Entrar'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="font-black text-sm">{company.companyName}</p>
              <p className="text-xs text-slate-500">{company.email}</p>
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">Seu histórico salvo</p>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {history === null && <p className="text-xs text-slate-500">Carregando...</p>}
                {history?.length === 0 && <p className="text-xs text-slate-500">Nada salvo ainda. Gere uma vaga ou analise um currículo logado e aparece aqui.</p>}
                {history?.map((h) => (
                  <div key={h.id} className="rounded-xl bg-slate-50 dark:bg-white/5 px-3 py-2">
                    <p className="text-xs font-bold">{h.kind === 'job' ? '💼' : '📄'} {h.title}</p>
                    <p className="text-[11px] text-slate-500">{new Date(h.createdAt).toLocaleString('pt-BR')}</p>
                  </div>
                ))}
              </div>
              <button onClick={logout} className="w-full text-xs font-bold text-slate-500 hover:text-red-500">Sair</button>
            </div>
          )}
        </div>
        </div>
      )}
    </div>
  );
};

export default AuthBar;
