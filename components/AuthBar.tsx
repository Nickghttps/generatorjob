import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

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
  const [googleEnabled, setGoogleEnabled] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setCompany(d.company || null))
      .catch(() => {});
    // Botão do Google só aparece se o servidor tiver as credenciais.
    fetch('/api/auth/providers', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setGoogleEnabled(Boolean(d.google)))
      .catch(() => {});
    // Retorno do login com Google: mostra o erro no modal, se houver.
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth_error');
    if (authError) {
      const messages: Record<string, string> = {
        google_nao_configurado: 'Login com Google ainda não está ativado. Use e-mail e senha.',
        google_cancelado: 'Login com Google cancelado. Tente de novo ou use e-mail e senha.',
        google_sessao_invalida: 'A sessão do login com Google expirou. Tente de novo.',
        google_falhou: 'Não foi possível entrar com o Google agora. Tente de novo ou use e-mail e senha.',
      };
      setError(messages[authError] || messages.google_falhou);
      setOpen(true);
    }
    if (authError || params.get('auth')) {
      params.delete('auth_error'); params.delete('auth');
      const query = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    }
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

      {open && createPortal(
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(false)}
        >
        <div
          className="relative m-auto w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5"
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
              {googleEnabled && (
                <>
                  <a
                    href="/auth/google"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 font-black py-3 text-sm flex items-center justify-center gap-3 hover:border-orange-500 transition-all"
                  >
                    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
                      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
                      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
                      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
                    </svg>
                    Entrar com Google
                  </a>
                  <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    <span className="flex-1 border-t border-slate-200 dark:border-slate-800"></span>
                    ou com e-mail
                    <span className="flex-1 border-t border-slate-200 dark:border-slate-800"></span>
                  </div>
                </>
              )}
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
        </div>, document.body)}
    </div>
  );
};

export default AuthBar;
