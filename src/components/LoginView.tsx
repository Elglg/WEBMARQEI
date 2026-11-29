import React, { useState } from 'react';
import {
  CloudCheck,
  Lock,
  MonitorSmartphone,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { AuthService } from '../services/authService';

interface LoginViewProps {
  onLoginSuccess: (
    userEmail: string,
    userUid: string,
    displayName?: string,
    photoUrl?: string,
    emailVerified?: boolean
  ) => void;
}

const FEATURE_ITEMS = [
  {
    id: 'cloud',
    title: 'Banco de Dados na Nuvem',
    description: 'Seus clientes, agenda e faturamento salvos e sincronizados em tempo real.',
    extraDetail: 'Tudo atualizado automaticamente entre celular, tablet e computador.',
    icon: CloudCheck
  },
  {
    id: 'security',
    title: 'Segurança com Conta Google',
    description: 'Acesso exclusivo com sua conta, mantendo seus dados protegidos.',
    extraDetail: 'Cada conta acessa apenas os próprios agendamentos, clientes e caixa.',
    icon: Lock
  },
  {
    id: 'devices',
    title: 'Acesso em Qualquer Aparelho',
    description: 'Entre pelo celular, tablet ou computador e continue de onde parou sem perder nada.',
    extraDetail: 'Sincronização contínua com o aplicativo oficial MARQEI.',
    icon: MonitorSmartphone
  }
];

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const user = await AuthService.loginWithGoogle();
      onLoginSuccess(
        user.email || '',
        user.uid,
        user.displayName || undefined,
        user.photoURL || undefined,
        Boolean(user.emailVerified)
      );
    } catch (err: any) {
      const errCode = String(err?.code || '');
      if (errCode === 'auth/popup-closed-by-user' || errCode === 'auth/cancelled-popup-request') {
        setErrorMessage('Janela de login fechada antes da conclusão. Tente novamente.');
      } else if (errCode === 'auth/popup-blocked') {
        setErrorMessage('O navegador bloqueou a janela do Google. Permita pop-ups e tente novamente.');
      } else {
        setErrorMessage('Não foi possível entrar com a Conta Google agora. Tente novamente.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#FFFDF9] flex flex-col justify-center items-center px-5 py-10 selection:bg-[#FF7A1A] selection:text-white">
      {/* Formas orgânicas laranja de fundo (fiéis à tela mobile MARQEI) */}
      <div className="pointer-events-none select-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        {/* Onda creme suave superior direita */}
        <svg
          viewBox="0 0 800 800"
          className="absolute -top-28 -right-28 w-[520px] h-[520px] sm:w-[680px] sm:h-[680px] opacity-80"
        >
          <path
            d="M420,-40 C650,20 820,210 780,450 C740,680 510,760 320,660 C160,575 180,350 260,180 C315,65 340,-60 420,-40 Z"
            fill="#FFF2E3"
          />
        </svg>

        {/* Onda laranja vibrante superior esquerda */}
        <svg
          viewBox="0 0 420 520"
          className="absolute -top-10 -left-12 w-56 h-72 sm:w-80 sm:h-96"
        >
          <defs>
            <linearGradient id="marqeiTopWave" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF921F" />
              <stop offset="100%" stopColor="#FF5E00" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L220,0 C190,115 110,165 62,275 C28,352 12,430 0,480 Z"
            fill="url(#marqeiTopWave)"
          />
          <path
            d="M165,0 L280,0 C245,95 160,150 98,240 C55,302 22,360 0,400 L0,330 C40,220 125,130 165,0 Z"
            fill="#FFF2E3"
            opacity="0.45"
          />
        </svg>

        {/* Onda laranja dupla inferior direita */}
        <svg
          viewBox="0 0 700 420"
          className="absolute -bottom-8 -right-10 w-[340px] h-[220px] sm:w-[540px] sm:h-[320px] lg:w-[680px] lg:h-[380px]"
        >
          <defs>
            <linearGradient id="marqeiBottomLight" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFA947" />
              <stop offset="100%" stopColor="#FF881A" />
            </linearGradient>
            <linearGradient id="marqeiBottomDeep" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF7A00" />
              <stop offset="100%" stopColor="#EB5A00" />
            </linearGradient>
          </defs>
          <path
            d="M80,420 C240,275 430,130 700,40 L700,420 Z"
            fill="url(#marqeiBottomLight)"
          />
          <path
            d="M210,420 C355,305 510,195 700,125 L700,420 Z"
            fill="url(#marqeiBottomDeep)"
          />
        </svg>
      </div>

      {/* Conteúdo principal responsivo: coluna única fiel no mobile, grade equilibrada no desktop */}
      <div className="relative z-10 w-full max-w-[440px] lg:max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Bloco Marca + Ação principal (no mobile fica topo + botão via ordem visual; no desktop à esquerda) */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left">
            {/* Logo Oficial MARQEI (M + mini calendário) */}
            <div className="mb-3" aria-label="Logo MARQEI">
              <svg
                width="96"
                height="84"
                viewBox="0 0 96 84"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="drop-shadow-[0_6px_16px_rgba(255,107,0,0.18)]"
              >
                <defs>
                  <linearGradient id="marqeiMarkGrad" x1="8" y1="8" x2="72" y2="70" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFA21A" />
                    <stop offset="100%" stopColor="#FF5400" />
                  </linearGradient>
                </defs>
                {/* Letra M estilizada */}
                <path
                  d="M12 67V22C12 16.5 18.8 14 22.4 18.2L40 38.6L57.6 18.2C61.2 14 68 16.5 68 22V39H56V32.5L43.8 46.6C41.8 48.9 38.2 48.9 36.2 46.6L24 32.5V62.5L12 67Z"
                  fill="url(#marqeiMarkGrad)"
                />
                {/* Mini calendário integrado */}
                <rect x="49" y="39" width="35" height="32" rx="7.5" fill="#FFFFFF" stroke="#FF5E00" strokeWidth="3.5" />
                <path d="M49 50H84" stroke="#FF5E00" strokeWidth="3.2" />
                <path d="M59 34V42M74 34V42" stroke="#FF5E00" strokeWidth="3.5" strokeLinecap="round" />
                <rect x="55.5" y="55" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
                <rect x="64.25" y="55" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
                <rect x="73" y="55" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
                <rect x="55.5" y="62.2" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
                <rect x="64.25" y="62.2" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
                <rect x="73" y="62.2" width="4.5" height="4.5" rx="1" fill="#FF5E00" />
              </svg>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-[0.09em] text-[#0F172A]">
              MARQEI
            </h1>

            {/* Linha curva laranja abaixo de MARQEI */}
            <svg width="190" height="10" viewBox="0 0 190 10" fill="none" className="mt-1 mb-3">
              <path
                d="M4 7C58 2 132 2 186 7"
                stroke="#FF6B00"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>

            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#111827] tracking-tight">
              Painel da Beleza
            </h2>
            <p className="text-sm text-[#4B5563] mt-1.5 max-w-md">
              Gestão de Clientes, Agenda & Finanças
            </p>

            {/* Em telas grandes (lg+), o card aparece à direita e o botão + segurança ficam aqui na esquerda */}
            <div className="hidden lg:block w-full max-w-md mt-8 space-y-5">
              {errorMessage && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2.5 text-left">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full min-h-[56px] px-6 rounded-2xl bg-white hover:bg-[#FFF9F3] active:scale-[0.99] border-[1.5px] border-[#FF851B] shadow-[0_10px_28px_-12px_rgba(255,107,0,0.35)] flex items-center justify-center gap-4 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 text-[#FF6B00] animate-spin" />
                    <span className="text-[15px] font-semibold text-[#0F172A]">
                      Conectando com o Google...
                    </span>
                  </>
                ) : (
                  <>
                    <GoogleMark />
                    <span className="w-px h-6 bg-[#E6C9AD]" aria-hidden="true" />
                    <span className="text-[15px] font-semibold text-[#0F172A]">
                      Continuar com o Google
                    </span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-3.5 px-1 text-left">
                <div className="w-10 h-10 rounded-full bg-[#FFEAD5] text-[#FF6B00] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="w-px h-9 bg-[#FF851B]/50 shrink-0" aria-hidden="true" />
                <p className="text-xs text-[#374151] leading-relaxed">
                  Acesso exclusivo com sua Conta Google. Seus dados e agendamentos ficam salvos com segurança na nuvem.
                </p>
              </div>
            </div>
          </div>

          {/* Card de 3 recursos (idêntico ao card branco da versão mobile) */}
          <div className="lg:col-span-6 w-full">
            <div className="bg-white rounded-[26px] border border-[#EFE9E1] shadow-[0_16px_42px_-16px_rgba(15,23,42,0.12)] divide-y divide-gray-100 overflow-hidden">
              {FEATURE_ITEMS.map((item) => {
                const Icon = item.icon;
                const isExpanded = expandedFeature === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setExpandedFeature(isExpanded ? null : item.id)}
                    className="w-full p-5 flex items-center gap-4 text-left hover:bg-[#FFFBF6] transition cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#FFEAD5] text-[#FF6B00] flex items-center justify-center shrink-0">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-[15px] font-semibold text-[#0F172A] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-[13px] text-[#4B5563] leading-relaxed mt-0.5">
                        {item.description}
                      </p>
                      {isExpanded && (
                        <p className="text-xs text-[#D95500] font-medium mt-1.5">
                          {item.extraDetail}
                        </p>
                      )}
                    </div>
                    <ChevronRight
                      className={`w-4 h-4 text-[#6B7280] shrink-0 transition-transform ${
                        isExpanded ? 'rotate-90 text-[#FF6B00]' : ''
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Botão Google + Aviso de Segurança no Mobile/Tablet (ordem exata do print mobile) */}
            <div className="lg:hidden mt-7 space-y-5">
              {errorMessage && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 flex items-start gap-2.5 text-left">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="font-medium leading-relaxed">{errorMessage}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full min-h-[56px] px-6 rounded-2xl bg-white hover:bg-[#FFF9F3] active:scale-[0.99] border-[1.5px] border-[#FF851B] shadow-[0_10px_28px_-12px_rgba(255,107,0,0.35)] flex items-center justify-center gap-4 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 text-[#FF6B00] animate-spin" />
                    <span className="text-[15px] font-semibold text-[#0F172A]">
                      Conectando com o Google...
                    </span>
                  </>
                ) : (
                  <>
                    <GoogleMark />
                    <span className="w-px h-6 bg-[#E6C9AD]" aria-hidden="true" />
                    <span className="text-[15px] font-semibold text-[#0F172A]">
                      Continuar com o Google
                    </span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-3.5 px-1 text-left">
                <div className="w-10 h-10 rounded-full bg-[#FFEAD5] text-[#FF6B00] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="w-px h-9 bg-[#FF851B]/50 shrink-0" aria-hidden="true" />
                <p className="text-xs text-[#374151] leading-relaxed">
                  Acesso exclusivo com sua Conta Google. Seus dados e agendamentos ficam salvos com segurança na nuvem.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function GoogleMark() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
  );
}
