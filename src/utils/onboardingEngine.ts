import {
  BusinessSettings,
  OnlineBookingRequest,
  Professional,
  ServiceItem
} from '../types/marqei';
import { isValidSlug } from './marqeiUtils';

export type OnboardingStepId =
  | 'SERVICES'
  | 'PROFESSIONALS'
  | 'BUSINESS_INFO'
  | 'BOOKING_LINK'
  | 'FINISH';

export interface OnboardingStepMeta {
  id: OnboardingStepId;
  title: string;
  subtitle: string;
}

export const ONBOARDING_STEP_META: Record<OnboardingStepId, OnboardingStepMeta> = {
  SERVICES: {
    id: 'SERVICES',
    title: 'Seus Serviços',
    subtitle: 'Cadastre os atendimentos que você oferece para agilizar seus agendamentos.'
  },
  PROFESSIONALS: {
    id: 'PROFESSIONALS',
    title: 'Sua Equipe',
    subtitle: 'Adicione profissionais adicionais e configure comissões e login individual.'
  },
  BUSINESS_INFO: {
    id: 'BUSINESS_INFO',
    title: 'Seu Estabelecimento',
    subtitle: 'Personalize o nome e a apresentação do seu espaço no MARQEI.'
  },
  BOOKING_LINK: {
    id: 'BOOKING_LINK',
    title: 'Link Público e Horários',
    subtitle: 'Configure seus horários de atendimento e ative o link público para seus clientes.'
  },
  FINISH: {
    id: 'FINISH',
    title: 'Tudo Pronto!',
    subtitle: 'Confira o resumo da configuração real do seu espaço e comece a usar.'
  }
};

export function getOnboardingStepsForPlan(hasBusinessAccess: boolean): OnboardingStepId[] {
  if (hasBusinessAccess) {
    return ['SERVICES', 'PROFESSIONALS', 'BUSINESS_INFO', 'BOOKING_LINK', 'FINISH'];
  }
  return ['SERVICES', 'BUSINESS_INFO', 'FINISH'];
}

export type ChecklistItemId =
  | 'SERVICES'
  | 'PROFESSIONALS'
  | 'BOOKING_LINK_AND_HOURS'
  | 'BUSINESS_INFO'
  | 'SHARE_BOOKING_LINK';

export interface DashboardChecklistItem {
  id: ChecklistItemId;
  title: string;
  description: string;
  actionLabel: string;
  completed: boolean;
}

export interface DashboardChecklistState {
  hasBusinessAccess: boolean;
  items: DashboardChecklistItem[];
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
  dismissed: boolean;
}

export function hasCustomizedBusinessInfo(settings: BusinessSettings): boolean {
  const cleanName = (settings.businessName || '').trim();
  const cleanSubtitle = (settings.businessSubtitle || '').trim();
  return (
    (cleanName.length > 0 && cleanName.toLowerCase() !== 'meu negócio') ||
    (cleanSubtitle.length > 0 && cleanSubtitle !== 'Você está no seu painel de clientes') ||
    Boolean((settings.businessLogoBase64 || '').trim())
  );
}

export function computeDashboardChecklist(
  settings: BusinessSettings,
  services: ServiceItem[],
  professionals: Professional[],
  onlineBookingRequests: OnlineBookingRequest[],
  hasBusinessAccess: boolean
): DashboardChecklistState {
  const hasServices = services.length > 0;
  const hasBusinessInfo = hasCustomizedBusinessInfo(settings);

  const items: DashboardChecklistItem[] = hasBusinessAccess
    ? (() => {
        const hasProfessionals = professionals.length > 0;
        const hasBookingConfigured =
          Boolean(settings.onlineBookingEnabled) && isValidSlug(settings.bookingSlug || '');
        const hasSharedLink =
          Boolean(settings.bookingLinkShared) || onlineBookingRequests.length > 0;

        return [
          {
            id: 'SERVICES',
            title: 'Cadastrar serviços',
            description: hasServices
              ? `${services.length} serviço(s) cadastrado(s)`
              : 'Adicione ao menos 1 serviço com valor e duração',
            actionLabel: hasServices ? 'Gerenciar' : 'Cadastrar',
            completed: hasServices
          },
          {
            id: 'PROFESSIONALS',
            title: 'Adicionar profissionais',
            description: hasProfessionals
              ? `${professionals.length} profissional(is) na equipe`
              : 'Cadastre os membros da equipe e defina comissões',
            actionLabel: hasProfessionals ? 'Equipe' : 'Adicionar',
            completed: hasProfessionals
          },
          {
            id: 'BOOKING_LINK_AND_HOURS',
            title: 'Configurar horários e link público',
            description: hasBookingConfigured
              ? `Horários definidos e link /?p=${settings.bookingSlug} ativo`
              : 'Defina os dias/horários e ative seu link público',
            actionLabel: hasBookingConfigured ? 'Editar' : 'Configurar',
            completed: hasBookingConfigured
          },
          {
            id: 'BUSINESS_INFO',
            title: 'Concluir informações do estabelecimento',
            description: hasBusinessInfo
              ? settings.businessName.trim() || 'Estabelecimento configurado'
              : 'Personalize o nome e a logo do seu estabelecimento',
            actionLabel: hasBusinessInfo ? 'Editar' : 'Personalizar',
            completed: hasBusinessInfo
          },
          {
            id: 'SHARE_BOOKING_LINK',
            title: 'Compartilhar link de agendamento',
            description: hasSharedLink
              ? 'Link compartilhado com seus clientes'
              : 'Copie ou envie seu link pelo WhatsApp',
            actionLabel: hasSharedLink ? 'Enviar de novo' : 'Compartilhar',
            completed: hasSharedLink
          }
        ];
      })()
    : [
        {
          id: 'SERVICES',
          title: 'Cadastrar serviços',
          description: hasServices
            ? `${services.length} serviço(s) cadastrado(s)`
            : 'Adicione os serviços que você atende',
          actionLabel: hasServices ? 'Gerenciar' : 'Cadastrar',
          completed: hasServices
        },
        {
          id: 'BUSINESS_INFO',
          title: 'Concluir informações do estabelecimento',
          description: hasBusinessInfo
            ? settings.businessName.trim() || 'Estabelecimento configurado'
            : 'Personalize o nome e o perfil do seu espaço',
          actionLabel: hasBusinessInfo ? 'Editar' : 'Personalizar',
          completed: hasBusinessInfo
        }
      ];

  const completedCount = items.filter((item) => item.completed).length;
  return {
    hasBusinessAccess,
    items,
    completedCount,
    totalCount: items.length,
    allCompleted: items.length > 0 && completedCount === items.length,
    dismissed: Boolean(settings.checklistDismissed)
  };
}

export type TourTargetId =
  | 'HOME_SUMMARY'
  | 'CHECKLIST_CARD'
  | 'QUICK_ADD_FAB'
  | 'NAV_AGENDA'
  | 'NAV_FINANCEIRO'
  | 'NAV_CLIENTES'
  | 'TOPBAR_SERVICES_OR_BUSINESS'
  | 'TOPBAR_HELP';

export type AppTabId = 'inicio' | 'agenda' | 'financeiro' | 'clientes' | 'servicos';

export interface TourStepSpec {
  id: string;
  targetId: TourTargetId;
  requiredTab: AppTabId;
  title: string;
  description: string;
  businessBadge?: string;
}

export function getTourStepsForPlan(
  hasBusinessAccess: boolean,
  isChecklistVisible: boolean
): TourStepSpec[] {
  const steps: TourStepSpec[] = [
    {
      id: 'home_summary',
      targetId: 'HOME_SUMMARY',
      requiredTab: 'inicio',
      title: 'Visão Geral do seu Espaço',
      description:
        'Aqui você acompanha faturamento, atendimentos do período e pendências reais em tempo real.'
    }
  ];

  if (isChecklistVisible) {
    steps.push({
      id: 'checklist_card',
      targetId: 'CHECKLIST_CARD',
      requiredTab: 'inicio',
      title: 'Checklist Inteligente',
      description: hasBusinessAccess
        ? 'Ele marca cada etapa automaticamente conforme serviços, equipe e link público são salvos no banco.'
        : 'Ele acompanha seu progresso real conforme seus serviços e dados do estabelecimento são cadastrados.'
    });
  }

  steps.push(
    {
      id: 'quick_add',
      targetId: 'QUICK_ADD_FAB',
      requiredTab: 'inicio',
      title: 'Acesso Rápido (+)',
      description: hasBusinessAccess
        ? 'Toque aqui a qualquer momento para criar agendamentos, gerenciar equipe ou abrir o link público.'
        : 'Toque aqui para criar novos agendamentos, clientes, lançamentos ou editar seus serviços.'
    },
    {
      id: 'agenda',
      targetId: 'NAV_AGENDA',
      requiredTab: 'agenda',
      title: 'Agenda Inteligente',
      description:
        'Visualize horários do dia, confirme atendimentos e evite conflitos de horário facilmente.'
    },
    {
      id: 'financeiro',
      targetId: 'NAV_FINANCEIRO',
      requiredTab: 'financeiro',
      title: 'Controle Financeiro',
      description: hasBusinessAccess
        ? 'Acompanhe entradas, despesas, saldo líquido e o repasse automático de comissões da sua equipe.'
        : 'Registre entradas, despesas e acompanhe seu faturamento real com clareza.'
    },
    {
      id: 'clientes',
      targetId: 'NAV_CLIENTES',
      requiredTab: 'clientes',
      title: 'Carteira de Clientes',
      description:
        'Consulte histórico de atendimentos, aniversariantes e contato direto pelo WhatsApp.'
    }
  );

  if (hasBusinessAccess) {
    steps.push({
      id: 'business_link',
      targetId: 'TOPBAR_SERVICES_OR_BUSINESS',
      requiredTab: 'inicio',
      title: 'Recursos Business Liberados',
      description:
        'Use os atalhos do topo e o botão (+) para gerenciar sua equipe e compartilhar o link de agendamento.',
      businessBadge: 'BUSINESS ATIVO'
    });
  }

  steps.push({
    id: 'help_center',
    targetId: 'TOPBAR_HELP',
    requiredTab: 'inicio',
    title: 'Central de Ajuda e Guia',
    description:
      'Sempre que quiser rever este guia ou tirar dúvidas do seu plano, toque no ícone de ajuda no topo.'
  });

  return steps;
}
