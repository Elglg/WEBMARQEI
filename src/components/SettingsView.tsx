import React, { useState } from 'react';
import {
  Settings,
  Bell,
  CreditCard,
  Copy,
  Check,
  MessageCircle,
  Clock,
  Sparkles,
  ShieldCheck,
  Store
} from 'lucide-react';
import { BusinessSettings, SubscriptionData, AppConfigPayment } from '../types/marqei';

interface SettingsViewProps {
  settings: BusinessSettings;
  subscription: SubscriptionData;
  appConfig: AppConfigPayment;
  onUpdateSettings: (newSettings: Partial<BusinessSettings>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  subscription,
  appConfig,
  onUpdateSettings
}) => {
  const [copied, setCopied] = useState(false);
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [businessSubtitle, setBusinessSubtitle] = useState(settings.businessSubtitle);
  const [reminderMinutes, setReminderMinutes] = useState(settings.reminderMinutesBefore.toString());
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleCopyPix = () => {
    navigator.clipboard.writeText(appConfig.pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSaveBusiness = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      businessName,
      businessSubtitle,
      reminderMinutesBefore: parseInt(reminderMinutes, 10) || 30
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const supportLink = `https://wa.me/${appConfig.supportWhatsApp}?text=${encodeURIComponent(
    `Olá Bruno, estou enviando o comprovante do MARQEI referente à minha assinatura (${subscription.userName || businessName}).`
  )}`;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
          <Settings className="w-5 h-5 text-indigo-400" />
          <span>Configurações do Negócio & Assinatura</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Personalize as informações do seu salão e acompanhe a renovação do seu MARQEI.
        </p>
      </div>

      {/* Grid: Dados do Negócio & Assinatura */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Painel do Negócio */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100 border-b border-slate-800 pb-3">
            <Store className="w-4 h-4 text-indigo-400" />
            <span>Perfil do Estabelecimento</span>
          </div>

          <form onSubmit={handleSaveBusiness} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Nome do Negócio
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Subtítulo / Descrição
              </label>
              <input
                type="text"
                value={businessSubtitle}
                onChange={(e) => setBusinessSubtitle(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Antecedência de Lembrete aos Clientes (minutos)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="10"
                  max="120"
                  step="5"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="w-24 bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                />
                <span className="text-xs text-slate-400">minutos antes do horário</span>
              </div>
            </div>

            {savedSuccess && (
              <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>Configurações atualizadas com sucesso!</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow transition cursor-pointer"
            >
              Salvar Alterações
            </button>
          </form>
        </div>

        {/* Notificações e Avisos Automáticos */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100 border-b border-slate-800 pb-3">
            <Bell className="w-4 h-4 text-purple-400" />
            <span>Notificações & Alertas</span>
          </div>

          <div className="space-y-3">
            {[
              {
                id: 'notifyUpcomingReminder',
                label: 'Lembretes de Horário Próximo',
                desc: 'Avisar clientes antes do atendimento',
                checked: settings.notifyUpcomingReminder
              },
              {
                id: 'notifyCancelledAppointments',
                label: 'Avisos de Cancelamento',
                desc: 'Notificar quando um horário for desmarcado',
                checked: settings.notifyCancelledAppointments
              },
              {
                id: 'notifyClientBirthday',
                label: 'Alerta de Aniversariantes',
                desc: 'Lembrar data de aniversário dos clientes',
                checked: settings.notifyClientBirthday
              },
              {
                id: 'notifyNewClient',
                label: 'Boas-vindas a Novos Clientes',
                desc: 'Identificar novos clientes cadastrados',
                checked: settings.notifyNewClient
              },
              {
                id: 'notifyOnlineBookingRequest',
                label: 'Solicitação de Agendamento Online',
                desc: 'Alertas de novas reservas',
                checked: settings.notifyOnlineBookingRequest
              }
            ].map((item) => (
              <label
                key={item.id}
                className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/80 cursor-pointer hover:bg-slate-950/80 transition"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-200">{item.label}</p>
                  <p className="text-[11px] text-slate-400">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) =>
                    onUpdateSettings({ [item.id]: e.target.checked } as Partial<BusinessSettings>)
                  }
                  className="rounded text-indigo-600 focus:ring-indigo-500 bg-slate-800 border-slate-700 h-4 w-4 mt-0.5"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Módulo de Assinatura & Pagamento Pix (Baseado no app_config/payment) */}
      <div className="bg-gradient-to-br from-indigo-950/60 to-slate-900 border border-indigo-900/50 rounded-2xl p-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-indigo-900/40 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              Assinatura: {subscription.notes || 'Plano Mensal Ativo'}
            </span>
            <h3 className="text-base font-bold text-slate-100 mt-2">Plano MARQEI Profissional</h3>
            <p className="text-xs text-slate-400">
              Acesso irrestrito ao aplicativo Android e à versão Web para computadores e iPhones.
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block">Mensalidade</span>
            <span className="text-2xl font-black text-slate-100">
              R$ {appConfig.monthlyPrice.toFixed(2).replace('.', ',')}
              <span className="text-xs font-normal text-slate-400"> /mês</span>
            </span>
          </div>
        </div>

        {/* Dados do Pix Oficiais */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
            <p className="text-xs font-semibold text-slate-300 flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Dados para Pagamento via Pix</span>
            </p>
            <div className="space-y-1.5 text-xs text-slate-400">
              <p>Chave Pix ({appConfig.pixKeyType}): <strong className="text-slate-200 font-mono select-all">{appConfig.pixKey}</strong></p>
              <p>Beneficiário: <strong className="text-slate-200">{appConfig.beneficiaryName}</strong> ({appConfig.beneficiaryCity})</p>
              <p>Opção Anual com Desconto: <strong className="text-emerald-400 font-semibold">R$ {appConfig.yearlyPrice.toFixed(2).replace('.', ',')}</strong></p>
            </div>

            <button
              onClick={handleCopyPix}
              className="mt-3.5 inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition shadow-xs cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Chave Pix Copiada!' : 'Copiar Chave Pix'}</span>
            </button>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-300 flex items-center gap-2 mb-2">
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>Instruções de Liberação</span>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                {appConfig.instructions}
              </p>
            </div>

            <a
              href={supportLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-750 text-emerald-300 border border-slate-700 rounded-lg transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Enviar Comprovante no WhatsApp ({appConfig.supportWhatsApp})</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
