import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lang, pick, useLang } from '../i18n';
import type { AuthCompany } from '../types';

interface CompanyProfile { logoUrl?: string; sector?: string; city?: string; country?: string; website?: string; whatsapp?: string; description?: string; brandColor?: string }
type Company = AuthCompany;
interface HistoryItem { id: string; kind: 'job' | 'analysis'; title: string; createdAt: number; payload: any }

const ptBR = {
  signIn: 'Entrar',
  close: 'Fechar',
  loginTitle: 'Entrar na sua empresa',
  registerTitle: 'Criar conta da empresa',
  intro: 'Com conta, suas vagas e análises ficam salvas no seu histórico, visíveis só para você.',
  google: 'Entrar com Google',
  orEmail: 'ou com e-mail',
  companyNamePh: 'Nome da empresa',
  emailPh: 'E-mail',
  passwordPh: 'Senha (mín. 8 caracteres)',
  wait: 'Aguarde...',
  createFree: 'Criar conta grátis',
  noAccount: 'Ainda não tem conta? Criar grátis',
  hasAccount: 'Já tem conta? Entrar',
  savedHistory: 'Seu histórico salvo',
  loading: 'Carregando...',
  emptyHistory: 'Nada salvo ainda. Gere uma vaga ou analise um currículo logado e aparece aqui.',
  signOut: 'Sair',
  profileTitle: 'Perfil da empresa',
  profileHint: 'Personalize como sua empresa aparece para os candidatos na página de candidatura.',
  editProfile: 'Editar perfil da empresa',
  logoLabel: 'Logo (imagem até 300 KB ou URL https)',
  logoUrlPh: 'URL da logo (https://...)',
  removeLogo: 'Remover logo',
  sectorPh: 'Setor (ex.: restaurante, loja, clínica)',
  cityPh: 'Cidade',
  countryPh: 'País',
  websitePh: 'Site (https://...)',
  whatsappPh: 'WhatsApp de contato (com DDD)',
  descriptionPh: 'Descrição curta da empresa (até 500 caracteres)',
  brandColorLabel: 'Cor principal da marca',
  saveProfile: 'Salvar perfil',
  profileSaved: 'Perfil salvo!',
  logoTooLarge: 'A logo precisa ter no máximo 300 KB e ser PNG, JPG ou WebP.',
  optionalProfile: 'Personalizar perfil (opcional)',
  genericError: 'Não foi possível continuar.',
  authErrors: {
    google_nao_configurado: 'Login com Google ainda não está ativado. Use e-mail e senha.',
    google_cancelado: 'Login com Google cancelado. Tente de novo ou use e-mail e senha.',
    google_sessao_invalida: 'A sessão do login com Google expirou. Tente de novo.',
    google_falhou: 'Não foi possível entrar com o Google agora. Tente de novo ou use e-mail e senha.',
  },
};
type Strings = typeof ptBR;
const STR: Record<Lang, Strings> = {
  'pt-BR': ptBR,
  'pt-PT': {
    signIn: 'Iniciar sessão',
    close: 'Fechar',
    loginTitle: 'Iniciar sessão na sua empresa',
    registerTitle: 'Criar conta da empresa',
    intro: 'Com conta, as suas vagas e análises ficam guardadas no seu histórico, visíveis apenas para si.',
    google: 'Iniciar sessão com o Google',
    orEmail: 'ou com e-mail',
    companyNamePh: 'Nome da empresa',
    emailPh: 'E-mail',
    passwordPh: 'Palavra-passe (mín. 8 caracteres)',
    wait: 'Aguarde...',
    createFree: 'Criar conta gratuita',
    noAccount: 'Ainda não tem conta? Criar gratuitamente',
    hasAccount: 'Já tem conta? Iniciar sessão',
    savedHistory: 'O seu histórico guardado',
    loading: 'A carregar...',
    emptyHistory: 'Ainda não há nada guardado. Gere uma vaga ou analise um currículo com a sessão iniciada e aparecerá aqui.',
    signOut: 'Terminar sessão',
    profileTitle: 'Perfil da empresa',
    profileHint: 'Personalize como a sua empresa aparece para os candidatos na página de candidatura.',
    editProfile: 'Editar perfil da empresa',
    logoLabel: 'Logótipo (imagem até 300 KB ou URL https)',
    logoUrlPh: 'URL do logótipo (https://...)',
    removeLogo: 'Remover logótipo',
    sectorPh: 'Setor (ex.: restaurante, loja, clínica)',
    cityPh: 'Cidade',
    countryPh: 'País',
    websitePh: 'Site (https://...)',
    whatsappPh: 'WhatsApp de contacto',
    descriptionPh: 'Descrição curta da empresa (até 500 caracteres)',
    brandColorLabel: 'Cor principal da marca',
    saveProfile: 'Guardar perfil',
    profileSaved: 'Perfil guardado!',
    logoTooLarge: 'O logótipo precisa de ter no máximo 300 KB e ser PNG, JPG ou WebP.',
    optionalProfile: 'Personalizar perfil (opcional)',
    genericError: 'Não foi possível continuar.',
    authErrors: {
      google_nao_configurado: 'O início de sessão com o Google ainda não está ativado. Utilize e-mail e palavra-passe.',
      google_cancelado: 'Início de sessão com o Google cancelado. Tente novamente ou utilize e-mail e palavra-passe.',
      google_sessao_invalida: 'A sessão do início de sessão com o Google expirou. Tente novamente.',
      google_falhou: 'Não foi possível iniciar sessão com o Google agora. Tente novamente ou utilize e-mail e palavra-passe.',
    },
  },
  en: {
    signIn: 'Sign in',
    close: 'Close',
    loginTitle: 'Sign in to your company',
    registerTitle: 'Create a company account',
    intro: 'With an account, your jobs and analyses are saved in your history, visible only to you.',
    google: 'Sign in with Google',
    orEmail: 'or with email',
    companyNamePh: 'Company name',
    emailPh: 'Email',
    passwordPh: 'Password (min. 8 characters)',
    wait: 'Please wait...',
    createFree: 'Create free account',
    noAccount: "Don't have an account yet? Create one for free",
    hasAccount: 'Already have an account? Sign in',
    savedHistory: 'Your saved history',
    loading: 'Loading...',
    emptyHistory: 'Nothing saved yet. Generate a job or analyze a résumé while signed in and it will show up here.',
    signOut: 'Sign out',
    profileTitle: 'Company profile',
    profileHint: 'Customize how your company appears to candidates on the application page.',
    editProfile: 'Edit company profile',
    logoLabel: 'Logo (image up to 300 KB or https URL)',
    logoUrlPh: 'Logo URL (https://...)',
    removeLogo: 'Remove logo',
    sectorPh: 'Sector (e.g. restaurant, store, clinic)',
    cityPh: 'City',
    countryPh: 'Country',
    websitePh: 'Website (https://...)',
    whatsappPh: 'Contact WhatsApp number',
    descriptionPh: 'Short company description (up to 500 characters)',
    brandColorLabel: 'Main brand color',
    saveProfile: 'Save profile',
    profileSaved: 'Profile saved!',
    logoTooLarge: 'The logo must be at most 300 KB and PNG, JPG or WebP.',
    optionalProfile: 'Customize profile (optional)',
    genericError: 'Could not continue.',
    authErrors: {
      google_nao_configurado: 'Sign-in with Google is not enabled yet. Use email and password.',
      google_cancelado: 'Sign-in with Google was cancelled. Try again or use email and password.',
      google_sessao_invalida: 'Your Google sign-in session expired. Please try again.',
      google_falhou: 'Could not sign in with Google right now. Try again or use email and password.',
    },
  },
  es: {
    signIn: 'Iniciar sesión',
    close: 'Cerrar',
    loginTitle: 'Inicia sesión en tu empresa',
    registerTitle: 'Crear cuenta de empresa',
    intro: 'Con una cuenta, tus vacantes y análisis quedan guardados en tu historial, visibles solo para ti.',
    google: 'Iniciar sesión con Google',
    orEmail: 'o con correo electrónico',
    companyNamePh: 'Nombre de la empresa',
    emailPh: 'Correo electrónico',
    passwordPh: 'Contraseña (mín. 8 caracteres)',
    wait: 'Espera...',
    createFree: 'Crear cuenta gratis',
    noAccount: '¿Aún no tienes cuenta? Créala gratis',
    hasAccount: '¿Ya tienes cuenta? Inicia sesión',
    savedHistory: 'Tu historial guardado',
    loading: 'Cargando...',
    emptyHistory: 'Aún no hay nada guardado. Genera una vacante o analiza un currículum con la sesión iniciada y aparecerá aquí.',
    signOut: 'Cerrar sesión',
    profileTitle: 'Perfil de la empresa',
    profileHint: 'Personaliza cómo aparece tu empresa para los candidatos en la página de postulación.',
    editProfile: 'Editar perfil de la empresa',
    logoLabel: 'Logo (imagen de hasta 300 KB o URL https)',
    logoUrlPh: 'URL del logo (https://...)',
    removeLogo: 'Quitar logo',
    sectorPh: 'Sector (ej.: restaurante, tienda, clínica)',
    cityPh: 'Ciudad',
    countryPh: 'País',
    websitePh: 'Sitio web (https://...)',
    whatsappPh: 'WhatsApp de contacto',
    descriptionPh: 'Descripción corta de la empresa (hasta 500 caracteres)',
    brandColorLabel: 'Color principal de la marca',
    saveProfile: 'Guardar perfil',
    profileSaved: '¡Perfil guardado!',
    logoTooLarge: 'El logo debe tener como máximo 300 KB y ser PNG, JPG o WebP.',
    optionalProfile: 'Personalizar perfil (opcional)',
    genericError: 'No se pudo continuar.',
    authErrors: {
      google_nao_configurado: 'El inicio de sesión con Google aún no está activado. Usa correo y contraseña.',
      google_cancelado: 'Inicio de sesión con Google cancelado. Inténtalo de nuevo o usa correo y contraseña.',
      google_sessao_invalida: 'La sesión de inicio con Google expiró. Inténtalo de nuevo.',
      google_falhou: 'No se pudo iniciar sesión con Google ahora. Inténtalo de nuevo o usa correo y contraseña.',
    },
  },
};

// Login simples da empresa + histórico salvo (só o da própria empresa).
interface AuthBarProps {
  fullWidth?: boolean;
  company?: Company | null;
  onCompanyChange?: (company: Company | null) => void;
  autoOpen?: boolean;
}

const AuthBar: React.FC<AuthBarProps> = ({ fullWidth, company: controlledCompany, onCompanyChange, autoOpen }) => {
  const { lang } = useLang();
  const s = pick(STR, lang);
  const [internalCompany, setInternalCompany] = useState<Company | null>(null);
  const company = controlledCompany !== undefined ? controlledCompany : internalCompany;
  const setCompany = (next: Company | null) => {
    setInternalCompany(next);
    onCompanyChange?.(next);
  };
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState('');
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profile, setProfile] = useState<CompanyProfile>({});
  const [profileName, setProfileName] = useState('');
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    if (autoOpen) setOpen(true);
    if (controlledCompany === undefined) {
      fetch('/api/auth/me', { credentials: 'include' })
        .then((r) => r.json())
        .then((d) => setCompany(d.company || null))
        .catch(() => {});
    }
    // Botão do Google só aparece se o servidor tiver as credenciais.
    fetch('/api/auth/providers', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setGoogleEnabled(Boolean(d.google)))
      .catch(() => {});
    // Retorno do login com Google: mostra o erro no modal, se houver.
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth_error');
    if (authError) {
      setAuthErrorCode(authError);
      setOpen(true);
    }
    if (authError || params.get('auth')) {
      params.delete('auth_error'); params.delete('auth');
      const query = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
    }
  }, []);

  useEffect(() => {
    if (company) { setProfile(company.profile || {}); setProfileName(company.companyName); }
  }, [company]);

  const onLogoFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 300 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError(s.logoTooLarge); return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile((pr) => ({ ...pr, logoUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const saveProfile = async () => {
    setBusy(true); setError(''); setProfileMsg('');
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName: profileName, profile }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || s.genericError);
      setCompany(data.company); setProfileMsg(s.profileSaved);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const submit = async () => {
    setBusy(true); setError(''); setAuthErrorCode(null);
    try {
      const res = await fetch(mode === 'login' ? '/api/auth/login' : '/api/auth/register', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, companyName, profile: mode === 'register' ? profile : undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || s.genericError);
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

  const inputClsEarly = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm outline-none focus:border-orange-500';
  const profileFields = (
    <div className="space-y-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 p-3">
      <p className="text-xs font-black uppercase tracking-widest text-slate-400">{s.profileTitle}</p>
      <p className="text-[11px] text-slate-500">{s.profileHint}</p>
      {profile.logoUrl && (
        <div className="flex items-center gap-3">
          <img src={profile.logoUrl} alt="" className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200" />
          <button type="button" onClick={() => setProfile((pr) => ({ ...pr, logoUrl: '' }))} className="text-xs font-bold text-slate-500 hover:text-red-500">{s.removeLogo}</button>
        </div>
      )}
      <label className="block text-[11px] font-bold text-slate-500">{s.logoLabel}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-xs"
          onChange={(e) => onLogoFile(e.target.files?.[0] || null)} />
      </label>
      <input className={inputClsEarly} placeholder={s.logoUrlPh}
        value={profile.logoUrl && !profile.logoUrl.startsWith('data:') ? profile.logoUrl : ''}
        onChange={(e) => setProfile((pr) => ({ ...pr, logoUrl: e.target.value }))} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input className={inputClsEarly} placeholder={s.sectorPh} value={profile.sector || ''} onChange={(e) => setProfile((pr) => ({ ...pr, sector: e.target.value }))} />
        <input className={inputClsEarly} placeholder={s.cityPh} value={profile.city || ''} onChange={(e) => setProfile((pr) => ({ ...pr, city: e.target.value }))} />
        <input className={inputClsEarly} placeholder={s.countryPh} value={profile.country || ''} onChange={(e) => setProfile((pr) => ({ ...pr, country: e.target.value }))} />
        <input className={inputClsEarly} placeholder={s.whatsappPh} value={profile.whatsapp || ''} onChange={(e) => setProfile((pr) => ({ ...pr, whatsapp: e.target.value }))} />
      </div>
      <input className={inputClsEarly} placeholder={s.websitePh} value={profile.website || ''} onChange={(e) => setProfile((pr) => ({ ...pr, website: e.target.value }))} />
      <textarea className={inputClsEarly} rows={3} maxLength={500} placeholder={s.descriptionPh} value={profile.description || ''} onChange={(e) => setProfile((pr) => ({ ...pr, description: e.target.value }))} />
      <label className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
        <span>{s.brandColorLabel}</span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-[11px]">{profile.brandColor || '#f97316'}</span>
          <input type="color" value={profile.brandColor || '#f97316'}
            onChange={(e) => setProfile((pr) => ({ ...pr, brandColor: e.target.value }))}
            className="w-10 h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer" />
        </span>
      </label>
    </div>
  );

  const inputCls = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm outline-none focus:border-orange-500';

  return (
    <div className="relative">
      <button
        onClick={() => { setOpen(!open); if (company && !open) loadHistory(); }}
        className={`${fullWidth ? 'w-full justify-center' : ''} h-12 px-4 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-200 hover:text-orange-500 transition-all text-xs font-black uppercase tracking-widest flex items-center gap-2 min-w-0`}
        style={company?.profile?.brandColor ? { boxShadow: `inset 0 0 0 2px ${company.profile.brandColor}` } : undefined}
      >
        {company?.profile?.logoUrl
          ? <img src={company.profile.logoUrl} alt="" className="w-7 h-7 rounded-lg object-contain bg-white shrink-0" />
          : <i className="fas fa-building shrink-0"></i>}
        <span className={`${fullWidth ? 'inline' : 'hidden sm:inline'} truncate max-w-[160px]`}>{company ? company.companyName : s.signIn}</span>
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[100] flex overflow-y-auto p-4 sm:p-6 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setOpen(false)}
        >
        <div
          className="relative m-auto w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => setOpen(false)}
            aria-label={s.close}
            className="absolute right-3 top-3 h-8 w-8 rounded-full bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-red-500 transition-all text-sm font-black"
          >
            ×
          </button>
          {!company ? (
            <div className="space-y-3">
              <p className="font-black text-sm">{mode === 'login' ? s.loginTitle : s.registerTitle}</p>
              <p className="text-xs text-slate-500">{s.intro}</p>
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
                    {s.google}
                  </a>
                  <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    <span className="flex-1 border-t border-slate-200 dark:border-slate-800"></span>
                    {s.orEmail}
                    <span className="flex-1 border-t border-slate-200 dark:border-slate-800"></span>
                  </div>
                </>
              )}
              {mode === 'register' && (
                <>
                  <input className={inputCls} placeholder={s.companyNamePh} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                  <button type="button" onClick={() => setShowProfile(!showProfile)} className="w-full text-xs font-bold text-slate-500 hover:text-orange-500">
                    {showProfile ? '−' : '+'} {s.optionalProfile}
                  </button>
                  {showProfile && profileFields}
                </>
              )}
              <input className={inputCls} placeholder={s.emailPh} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <input className={inputCls} placeholder={s.passwordPh} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              {(error || authErrorCode) && <p className="text-xs font-bold text-red-500">{error || (s.authErrors as Record<string, string>)[authErrorCode || ''] || s.authErrors.google_falhou}</p>}
              <button disabled={busy} onClick={submit} className="w-full rounded-xl bg-orange-500 text-white font-black py-3 text-sm disabled:opacity-50">
                {busy ? s.wait : mode === 'login' ? s.signIn : s.createFree}
              </button>
              <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setAuthErrorCode(null); }} className="w-full text-xs font-bold text-slate-500 hover:text-orange-500">
                {mode === 'login' ? s.noAccount : s.hasAccount}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3 min-w-0">
                {company.profile?.logoUrl && <img src={company.profile.logoUrl} alt="" className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 shrink-0" />}
                <div className="min-w-0">
                  <p className="font-black text-sm truncate">{company.companyName}</p>
                  <p className="text-xs text-slate-500 truncate">{company.email}</p>
                  {(company.profile?.sector || company.profile?.city) && (
                    <p className="text-[11px] text-slate-400 truncate">{[company.profile?.sector, company.profile?.city, company.profile?.country].filter(Boolean).join(' • ')}</p>
                  )}
                </div>
              </div>
              {company.profile?.description && <p className="text-xs text-slate-500">{company.profile.description}</p>}
              <button type="button" onClick={() => setShowProfile(!showProfile)} className="w-full rounded-xl border border-slate-300 dark:border-slate-700 font-black py-2.5 text-xs hover:border-orange-500 transition-all">
                {s.editProfile}
              </button>
              {showProfile && (
                <div className="space-y-2.5">
                  <input className={inputCls} placeholder={s.companyNamePh} value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                  {profileFields}
                  {error && <p className="text-xs font-bold text-red-500">{error}</p>}
                  {profileMsg && <p className="text-xs font-bold text-green-500">{profileMsg}</p>}
                  <button disabled={busy} onClick={saveProfile} className="w-full rounded-xl bg-orange-500 text-white font-black py-3 text-sm disabled:opacity-50"
                    style={profile.brandColor ? { backgroundColor: profile.brandColor } : undefined}>
                    {busy ? s.wait : s.saveProfile}
                  </button>
                </div>
              )}
              <p className="text-xs font-black uppercase tracking-widest text-slate-400">{s.savedHistory}</p>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {history === null && <p className="text-xs text-slate-500">{s.loading}</p>}
                {history?.length === 0 && <p className="text-xs text-slate-500">{s.emptyHistory}</p>}
                {history?.map((h) => (
                  <div key={h.id} className="rounded-xl bg-slate-50 dark:bg-white/5 px-3 py-2">
                    <p className="text-xs font-bold">{h.kind === 'job' ? '💼' : '📄'} {h.title}</p>
                    <p className="text-[11px] text-slate-500">{new Date(h.createdAt).toLocaleString(lang)}</p>
                  </div>
                ))}
              </div>
              <button onClick={logout} className="w-full text-xs font-bold text-slate-500 hover:text-red-500">{s.signOut}</button>
            </div>
          )}
        </div>
        </div>, document.body)}
    </div>
  );
};

export default AuthBar;
