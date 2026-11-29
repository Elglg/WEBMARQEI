import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  CheckCircle,
  ExternalLink,
  Copy,
  Check,
  Settings,
  ArrowRight
} from 'lucide-react';
import { AuthService } from '../services/authService';
import { MARQEI_FIREBASE_CONSTANTS } from '../firebase/config';

interface LoginViewProps {
  onLoginSuccess: (userEmail: string, userUid: string) => void;
  onEnterDemoMode: () => void;
  isFirebaseConfigured: boolean;
  onSaveApiKey: (apiKey: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLoginSuccess,
  onEnterDemoMode
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const [copiedDomain, setCopiedDomain] = useState(false);
  const [unauthorizedDomainError, setUnauthorizedDomainError] = useState(false);
  const [passwordDisabledError, setPasswordDisabledError] = useState(false);

  const currentDomain = typeof window !== 'undefined' ? window.location.hostname : 'run.app';

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 3000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setResetSent(false);
    setUnauthorizedDomainError(false);
    setPasswordDisabledError(false);

    if (!email.trim() || !password) {
      setErrorMessage('Por favor, informe seu e-mail e sua senha.');
      return;
    }

    setIsLoading(true);

    try {
      if (isRegistering) {
        const user = await AuthService.registerWithEmail(email.trim(), password);
        onLoginSuccess(user.email || email.trim(), user.uid);
      } else {
        const user = await AuthService.loginWithEmail(email.trim(), password);
        onLoginSuccess(user.email || email.trim(), user.uid);
      }
    } catch (err: any) {
      console.warn('Erro na autenticação:', err);
      let msg = 'Erro ao realizar login. Verifique seus dados.';
      const errMsg = String(err?.message || '');
      const errCode = String(err?.code || '');

      if (errMsg.includes('PASSWORD_LOGIN_DISABLED') || errCode.includes('password-login-disabled')) {
        setPasswordDisabledError(true);
        msg = 'O login por E-mail e Senha está desativado no Firebase Console. Ative o provedor "E-mail/senha" em Authentication > Sign-in method.';
      } else if (errCode === 'auth/unauthorized-domain' || errMsg.includes('unauthorized-domain')) {
        setUnauthorizedDomainError(true);
        msg = 'Domínio da Web não autorizado no Firebase Console. Adicione "run.app" em Domínios Autorizados.';
      } else if (errCode === 'auth/invalid-credential' || errCode === 'auth/wrong-password') {
        msg = 'E-mail ou senha incorretos.';
      } else if (errCode === 'auth/user-not-found') {
        msg = 'Conta não encontrada para este e-mail.';
      } else if (errCode === 'auth/email-already-in-use') {
        msg = 'Este e-mail já possui cadastro. Faça login.';
      } else if (errCode === 'auth/weak-password') {
        msg = 'A senha deve conter no mínimo 6 caracteres.';
      } else if (errCode === 'auth/popup-closed-by-user') {
        msg = 'Janela de login fechada antes da conclusão.';
      } else if (err.message) {
        msg = err.message;
      }
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setUnauthorizedDomainError(false);
    setPasswordDisabledError(false);
    setIsLoading(true);
    try {
      const user = await AuthService.loginWithGoogle();
      onLoginSuccess(user.email || 'usuario@google.com', user.uid);
    } catch (err: any) {
      console.warn('Erro login Google:', err);
      const errMsg = String(err?.message || '');
      const errCode = String(err?.code || '');

      if (errCode === 'auth/unauthorized-domain' || errMsg.includes('unauthorized-domain')) {
        setUnauthorizedDomainError(true);
        setErrorMessage('Domínio web não autorizado no Firebase Auth. Siga o passo a passo abaixo para liberar em 15 segundos.');
      } else if (errCode !== 'auth/popup-closed-by-user') {
        setErrorMessage(err.message || 'Erro ao entrar com a conta Google.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setErrorMessage('Digite seu e-mail no campo acima para enviarmos o link de recuperação de senha.');
      return;
    }

    try {
      await AuthService.resetPassword(email.trim());
      setResetSent(true);
      setErrorMessage(null);
    } catch (err: any) {
      setErrorMessage('Erro ao enviar e-mail de redefinição. Verifique o endereço digitado.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col justify-center items-center p-4 selection:bg-orange-500 selection:text-white">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-md border border-gray-100">
        {/* Logo & Marca MARQEI */}
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-orange-500 text-white font-black text-2xl flex items-center justify-center mx-auto shadow-lg shadow-orange-500/30">
            M
          </div>
          <h1 className="text-xl font-bold text-gray-900 mt-3 tracking-tight">
            MARQEI <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-200">WEB</span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            {isRegistering ? 'Crie sua conta para gerenciar seus horários' : 'Acesse sua conta para ver seus agendamentos'}
          </p>
        </div>

        {/* Notificação de Status Conectado ao Firebase Oficial */}
        <div className="mb-4 p-2.5 bg-emerald-50 border border-emerald-200/80 rounded-2xl text-[11px] text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Conectado ao Firebase Oficial</span>
          </span>
          <span className="font-mono text-[10px] text-emerald-700 font-bold bg-emerald-100/60 px-2 py-0.5 rounded-full">
            Pronto para Login
          </span>
        </div>

        {/* Mensagens de Alerta ou Sucesso */}
        {errorMessage && (
          <div className="mb-4">
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span className="font-medium">{errorMessage}</span>
            </div>

            {/* Painel Explicativo Passo a Passo para auth/unauthorized-domain */}
            {unauthorizedDomainError && (
              <div className="mt-2.5 p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <Settings className="w-4 h-4 text-amber-600" />
                  <span>Como liberar o acesso Web em 15 segundos:</span>
                </div>

                <div className="space-y-2 text-[11px] leading-relaxed text-amber-900">
                  <div className="p-2 bg-white/80 rounded-xl border border-amber-200/60">
                    <p className="font-bold text-orange-700 mb-1">Opção 1 (Recomendada): Ativar E-mail/Senha</p>
                    <p className="text-gray-600">
                      Não exige autorizar domínio! Vá em <b>Authentication ➔ Sign-in method</b>, clique em <b>E-mail/senha</b>, ative a chave e clique em <b>Salvar</b>.
                    </p>
                    <a
                      href={`https://console.firebase.google.com/project/${MARQEI_FIREBASE_CONSTANTS.projectId}/authentication/providers`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-orange-600 font-bold hover:underline mt-1.5"
                    >
                      <span>Abrir Sign-in method no Firebase Console</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="p-2 bg-white/80 rounded-xl border border-amber-200/60">
                    <p className="font-bold text-amber-800 mb-1">Opção 2: Autorizar Domínio para Botão Google</p>
                    <p className="text-gray-600 mb-1.5">
                      Vá em <b>Authentication ➔ Configurações ➔ Domínios autorizados</b>, clique em <b>Adicionar domínio</b> e cole:
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="bg-amber-100/80 px-2 py-1 rounded text-amber-900 font-mono text-[11px] font-bold">
                        run.app
                      </code>
                      <button
                        type="button"
                        onClick={() => copyToClipboard('run.app')}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition"
                      >
                        {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedDomain ? 'Copiado!' : 'Copiar run.app'}</span>
                      </button>
                    </div>
                    <a
                      href={`https://console.firebase.google.com/project/${MARQEI_FIREBASE_CONSTANTS.projectId}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-amber-700 font-bold hover:underline mt-1.5"
                    >
                      <span>Abrir Domínios Autorizados no Firebase</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between">
                  <span className="text-[11px] text-amber-800">Quer visualizar o app agora mesmo?</span>
                  <button
                    type="button"
                    onClick={onEnterDemoMode}
                    className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold rounded-xl flex items-center gap-1 cursor-pointer shadow-xs"
                  >
                    <span>Entrar no Painel do Dono</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Painel Explicativo para PASSWORD_LOGIN_DISABLED */}
            {passwordDisabledError && !unauthorizedDomainError && (
              <div className="mt-2.5 p-3.5 bg-amber-50/90 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-2">
                <p className="font-bold text-amber-800">
                  Para ativar o login com E-mail e Senha:
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-gray-700">
                  <li>Acesse o Firebase Console na aba <b>Sign-in method</b>.</li>
                  <li>Clique na linha <b>E-mail/senha</b>.</li>
                  <li>Ative o primeiro switch (Ativar) e clique em <b>Salvar</b>.</li>
                </ol>
                <a
                  href={`https://console.firebase.google.com/project/${MARQEI_FIREBASE_CONSTANTS.projectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-orange-600 font-bold hover:underline text-[11px] mt-1"
                >
                  <span>Ativar E-mail/Senha no Firebase Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        )}

        {resetSent && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-700 flex items-start gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>Enviamos um link de redefinição para o seu e-mail!</span>
          </div>
        )}

        {/* Formulário Principal de Login */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-gray-400" />
              <span>Seu E-mail</span>
            </label>
            <input
              type="email"
              required
              placeholder="seuemail@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-2xl px-4 py-3 text-xs focus:outline-none focus:border-orange-500 focus:bg-white transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-gray-400" />
                <span>Sua Senha</span>
              </label>
              {!isRegistering && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-[11px] text-orange-600 hover:underline font-medium cursor-pointer"
                >
                  Esqueci minha senha
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 text-gray-900 rounded-2xl px-4 py-3 pr-10 text-xs focus:outline-none focus:border-orange-500 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Botão de Entrar */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 rounded-2xl bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold text-xs shadow-md shadow-orange-500/20 transition cursor-pointer disabled:opacity-50 mt-2"
          >
            {isLoading ? 'Conectando ao MARQEI...' : isRegistering ? 'Criar Minha Conta' : 'Entrar no MARQEI'}
          </button>
        </form>

        {/* Divisor */}
        <div className="flex items-center my-5">
          <div className="flex-1 border-t border-gray-200"></div>
          <span className="px-3 text-[11px] text-gray-400 font-medium">ou</span>
          <div className="flex-1 border-t border-gray-200"></div>
        </div>

        {/* Login com Google */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full py-3 rounded-2xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-xs flex items-center justify-center gap-2.5 transition shadow-2xs cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Entrar com a Conta Google</span>
        </button>

        {/* Alternar entre Login e Cadastro */}
        <div className="text-center mt-5">
          <button
            type="button"
            onClick={() => {
              setIsRegistering(!isRegistering);
              setErrorMessage(null);
            }}
            className="text-xs text-orange-600 hover:underline font-semibold cursor-pointer"
          >
            {isRegistering
              ? 'Já tem uma conta? Clique para entrar'
              : 'Não tem conta? Cadastre-se no MARQEI'}
          </button>
        </div>

        {/* Acesso Direto para Teste de Telas / Painel do Dono */}
        <div className="mt-6 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={onEnterDemoMode}
            className="w-full py-2.5 px-4 bg-orange-50 hover:bg-orange-100 border border-orange-200/80 rounded-2xl text-xs font-semibold text-orange-700 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>Ver Layout do App & Painel do Dono Agora</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <p className="text-[10px] text-gray-400 text-center mt-1.5">
            Permite inspecionar a interface, fontes, botões e funções idênticas ao Android com dados de teste seguros.
          </p>
        </div>
      </div>

      <p className="text-xs text-gray-400 mt-4 text-center max-w-sm">
        MARQEI · Sistema de Agendamentos e Gestão Multiplataforma.
      </p>
    </div>
  );
};
