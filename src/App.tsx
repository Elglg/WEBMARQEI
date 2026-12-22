import React, { useState, useEffect, useMemo, useRef } from 'react';
import { MobileHeader } from './components/MobileHeader';
import { BottomNavBar } from './components/BottomNavBar';
import { HomeDashboardView } from './components/HomeDashboardView';
import { MobileAgendaView } from './components/MobileAgendaView';
import { MobileFinancialView } from './components/MobileFinancialView';
import { MobileClientsView } from './components/MobileClientsView';
import { ServicesView } from './components/ServicesView';
import { LoginView } from './components/LoginView';
import { BlockedAccessView } from './components/BlockedAccessView';
import { StaffModeView } from './components/StaffModeView';
import { ErrorPopupToast } from './components/ErrorPopupToast';
import { OnboardingWelcomeView } from './components/OnboardingWelcomeView';
import { OnboardingWizardModal } from './components/OnboardingWizardModal';
import { HelpCenterModal } from './components/HelpCenterModal';
import { ProductTourOverlay } from './components/ProductTourOverlay';
import { ServiceModal } from './components/ServiceModal';
import { PublicBookingView } from './components/PublicBookingView';

import { ActionsModal } from './components/ActionsModal';
import { OwnerPanelModal } from './components/OwnerPanelModal';
import { AppointmentModal } from './components/AppointmentModal';
import { AppointmentDetailModal } from './components/AppointmentDetailModal';
import { ClientModal } from './components/ClientModal';
import { ClientDetailSheet } from './components/ClientDetailSheet';
import { FirebaseSyncModal } from './components/FirebaseSyncModal';
import { NewTransactionModal } from './components/NewTransactionModal';
import { InventoryModal } from './components/InventoryModal';
import { BlockTimeModal } from './components/BlockTimeModal';
import { ServiceStatsModal } from './components/ServiceStatsModal';
import { NotificationSettingsModal } from './components/NotificationSettingsModal';
import { EditBusinessModal } from './components/EditBusinessModal';
import { EquipeModal } from './components/EquipeModal';
import { BookingLinkModal } from './components/BookingLinkModal';
import { OnlineBookingRequestsModal } from './components/OnlineBookingRequestsModal';
import { PixSubscriptionModal } from './components/PixSubscriptionModal';
import { BusinessUpgradeModal } from './components/BusinessUpgradeModal';
import { OfflineIndicator } from './components/OfflineIndicator';

import {
  INITIAL_USER_PROFILE,
  INITIAL_SETTINGS,
  INITIAL_APP_CONFIG,
  INITIAL_SUBSCRIPTION
} from './data/initialData';

import {
  Appointment,
  BlockedTime,
  BusinessSettings,
  Client,
  ClientType,
  OnlineBookingRequest,
  OnlineBookingStatus,
  PaymentMethod,
  Product,
  Professional,
  ServiceItem,
  StaffWorkspaceLink,
  SubscriptionData,
  Transaction,
  UserRole,
  AppointmentStatus,
  AppConfigPayment
} from './types/marqei';

import { KAROL_PROTECTED_UID, MarqeiService } from './services/marqeiService';
import { AuthService } from './services/authService';
import { initializeMarqeiFirebase } from './firebase/config';
import {
  addDaysToIsoDate,
  buildBookingUrl,
  checkAppointmentConflict,
  decodeAppointmentProducts,
  encodeAppointmentProducts,
  encodeAppointmentServices,
  formatIsoDateShort,
  formatMoney,
  formatWorkingDays,
  getRemainingTrialDays,
  getTodayIsoDate,
  hasBusinessAccess,
  isBusinessTrialActive,
  isSubscriptionAccessAllowed,
  isSubscriptionActive,
  isTrialActive,
  isValidSlug,
  joinAppointmentProductLabels,
  normalizePhoneForWhatsApp,
  resolveAppointmentProductsTotal,
  resolveClientName
} from './utils/marqeiUtils';
import { resolvePublicBookingSlugFromLocation } from './utils/publicBookingUtils';
import {
  ChecklistItemId,
  computeDashboardChecklist,
  getOnboardingStepsForPlan,
  getTourStepsForPlan,
  hasCustomizedBusinessInfo,
  OnboardingStepId
} from './utils/onboardingEngine';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [isSubscriptionLoaded, setIsSubscriptionLoaded] = useState<boolean>(false);
  const [isSettingsLoaded, setIsSettingsLoaded] = useState<boolean>(false);
  const [isStaffInvitesLoaded, setIsStaffInvitesLoaded] = useState<boolean>(false);
  const [isAppointmentsLoaded, setIsAppointmentsLoaded] = useState<boolean>(false);
  const [isServicesLoaded, setIsServicesLoaded] = useState<boolean>(false);
  const [isBlockedTimesLoaded, setIsBlockedTimesLoaded] = useState<boolean>(false);
  const [isProfessionalsLoaded, setIsProfessionalsLoaded] = useState<boolean>(false);

  const [profile, setProfile] = useState(INITIAL_USER_PROFILE);
  const [currentRole, setCurrentRole] = useState<UserRole>('dono');
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_SETTINGS);
  const [appConfig, setAppConfig] = useState<AppConfigPayment>(INITIAL_APP_CONFIG);
  const [subscription, setSubscription] = useState<SubscriptionData>(INITIAL_SUBSCRIPTION);

  const authMetaRef = useRef<{ email: string; displayName: string; photoUrl: string }>({
    email: '',
    displayName: '',
    photoUrl: ''
  });
  const appConfigRef = useRef<AppConfigPayment>(INITIAL_APP_CONFIG);
  appConfigRef.current = appConfig;

  const [services, setServices] = useState<ServiceItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<BlockedTime[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [onlineBookingRequests, setOnlineBookingRequests] = useState<OnlineBookingRequest[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<SubscriptionData[]>([]);

  // Modo Equipe (Staff Mode)
  const [staffWorkspaces, setStaffWorkspaces] = useState<StaffWorkspaceLink[]>([]);
  const [activeStaffWorkspace, setActiveStaffWorkspace] = useState<StaffWorkspaceLink | null>(null);
  const [staffAppointments, setStaffAppointments] = useState<Appointment[]>([]);
  const [staffBlockedTimes, setStaffBlockedTimes] = useState<BlockedTime[]>([]);
  const [staffSettings, setStaffSettings] = useState<Partial<BusinessSettings> | null>(null);
  const [staffProfessional, setStaffProfessional] = useState<Professional | null>(null);
  const [isStaffSyncing, setIsStaffSyncing] = useState<boolean>(false);
  const [staffWorkspaceError, setStaffWorkspaceError] = useState<string | null>(null);
  const [staffBannerNotice, setStaffBannerNotice] = useState<string>('');
  const lastStaffSyncSigRef = useRef<string>('');

  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate());
  const [selectedAgendaProfId, setSelectedAgendaProfId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('inicio');

  // Modais e Sheets
  const [isActionsModalOpen, setIsActionsModalOpen] = useState(false);
  const [isOwnerPanelOpen, setIsOwnerPanelOpen] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [initialAppointmentTime, setInitialAppointmentTime] = useState<string | undefined>(undefined);
  const [preselectedClientId, setPreselectedClientId] = useState<string | undefined>(undefined);

  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [prefillContact, setPrefillContact] = useState<{ name: string; phone: string } | null>(null);

  const [selectedClientDetail, setSelectedClientDetail] = useState<Client | null>(null);
  const [isClientDetailOpen, setIsClientDetailOpen] = useState(false);

  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [isServiceStatsOpen, setIsServiceStatsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isEditBusinessOpen, setIsEditBusinessOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isEquipeOpen, setIsEquipeOpen] = useState(false);
  const [equipeInitialMode, setEquipeInitialMode] = useState<'list' | 'create' | 'edit'>('list');
  const [equipeInitialProf, setEquipeInitialProf] = useState<Professional | null>(null);
  const [isBookingLinkOpen, setIsBookingLinkOpen] = useState(false);
  const [isOnlineRequestsOpen, setIsOnlineRequestsOpen] = useState(false);
  const [isPixModalOpen, setIsPixModalOpen] = useState(false);
  const [pixInitialTier, setPixInitialTier] = useState<'individual' | 'business'>('individual');
  const [businessUpgradeFeature, setBusinessUpgradeFeature] = useState<string | null>(null);

  // Onboarding, Checklist, Central de Ajuda e Tour Interativo
  const [isOnboardingWizardOpen, setIsOnboardingWizardOpen] = useState(false);
  const [onboardingWizardStepIndex, setOnboardingWizardStepIndex] = useState(0);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingServiceForModal, setEditingServiceForModal] = useState<ServiceItem | null>(null);
  const [isHelpCenterOpen, setIsHelpCenterOpen] = useState(false);
  const [isTourActive, setIsTourActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [infoNotice, setInfoNotice] = useState('');
  const infoNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSettingsRef = useRef<BusinessSettings>(INITIAL_SETTINGS);
  latestSettingsRef.current = settings;
  const latestOnlineBookingRequestsRef = useRef<OnlineBookingRequest[]>([]);
  latestOnlineBookingRequestsRef.current = onlineBookingRequests;
  const seenBookingReqStatusRef = useRef<Map<string, OnlineBookingStatus>>(new Map());
  const notifiedBookingKeysRef = useRef<Set<string>>(new Set());
  const requestsListenerHydratedRef = useRef<boolean>(false);
  const pendingConfirmTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const pendingMirrorSyncRef = useRef<boolean>(false);
  const mirrorBaselineArmedRef = useRef<boolean>(false);
  const lastMirrorTriggerSigRef = useRef<string>('');
  const availabilityBaselineArmedRef = useRef<boolean>(false);
  const staffBaselineArmedRef = useRef<boolean>(false);
  const downgradeAttemptedUidRef = useRef<string | null>(null);
  const tourCompletionSentRef = useRef<boolean>(false);
  const retriedRequestDecisionsRef = useRef<Set<string>>(new Set());
  const buildMirrorSettingsSig = (s: BusinessSettings) =>
    JSON.stringify({
      onlineBookingEnabled: s.onlineBookingEnabled,
      autoConfirmOnlineBooking: s.autoConfirmOnlineBooking,
      bookingSlug: s.bookingSlug,
      businessName: s.businessName,
      businessSubtitle: s.businessSubtitle,
      businessLogoBase64: s.businessLogoBase64,
      coverPhotoBase64: s.coverPhotoBase64,
      primaryColorHex: s.primaryColorHex,
      secondaryColorHex: s.secondaryColorHex,
      backgroundColorHex: s.backgroundColorHex,
      businessAddress: s.businessAddress,
      businessWhatsapp: s.businessWhatsapp,
      businessInstagram: s.businessInstagram,
      galleryPhotosJson: s.galleryPhotosJson,
      bookingWorkingDays: s.bookingWorkingDays,
      bookingStartHour: s.bookingStartHour,
      bookingEndHour: s.bookingEndHour,
      bookingDayHoursJson: s.bookingDayHoursJson,
      bookingSlotStepMinutes: s.bookingSlotStepMinutes,
      bookingMinAdvanceHours: s.bookingMinAdvanceHours,
      bookingMaxDaysAhead: s.bookingMaxDaysAhead
    });
  const serverSyncedRef = useRef({
    appointments: false,
    services: false,
    blockedTimes: false,
    professionals: false,
    settings: false,
    products: false,
    subscription: false,
    requests: false
  });
  const [isServerMirrorReady, setIsServerMirrorReady] = useState(false);
  const [isServerAvailabilityReady, setIsServerAvailabilityReady] = useState(false);
  const [isServerRequestsReady, setIsServerRequestsReady] = useState(false);
  const [isServerStaffReady, setIsServerStaffReady] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const decidedRequestsRef = useRef<
    Map<
      string,
      {
        status: 'aprovado' | 'recusado';
        appointmentId?: string | null;
        clientId?: string | null;
        rejectionReason?: string | null;
        stockDeducted?: boolean;
        updatedAt: number;
      }
    >
  >(new Map());
  const pendingRequestDecisionsRef = useRef<
    Map<
      string,
      {
        slug: string;
        status: 'aprovado' | 'recusado';
        appointmentId?: string | null;
        clientId?: string | null;
        rejectionReason?: string | null;
        stockDeducted?: boolean;
      }
    >
  >(new Map());

  const [isFirebaseLive, setIsFirebaseLive] = useState(false);
  const [publicBookingSlug, setPublicBookingSlug] = useState<string>(() =>
    resolvePublicBookingSlugFromLocation(
      typeof window !== 'undefined' ? window.location.search : '',
      typeof window !== 'undefined' ? window.location.pathname : ''
    )
  );

  useEffect(() => {
    const onPopState = () => {
      setPublicBookingSlug(
        resolvePublicBookingSlugFromLocation(window.location.search, window.location.pathname)
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const isAdmin =
    isAuthenticated &&
    isEmailVerified &&
    profile.email.trim().toLowerCase() === 'becca2julia@gmail.com';
  const businessAccess = hasBusinessAccess(subscription, isAdmin);

  useEffect(() => {
    const { isConfigured } = initializeMarqeiFirebase();
    setIsFirebaseLive(isConfigured);

    if (publicBookingSlug) {
      setIsAuthLoading(false);
      return;
    }

    if (isConfigured) {
      const unsubscribeAuth = AuthService.subscribeToAuthState((user) => {
        if (user) {
          handleLoginSuccess(
            user.email || '',
            user.uid,
            user.displayName || undefined,
            user.photoURL || undefined,
            Boolean(user.emailVerified)
          );
        } else {
          authMetaRef.current = { email: '', displayName: '', photoUrl: '' };
          setCurrentUid(null);
          setIsEmailVerified(false);
          setIsSubscriptionLoaded(false);
          setIsSettingsLoaded(false);
          setIsStaffInvitesLoaded(false);
          setIsAppointmentsLoaded(false);
          setIsServicesLoaded(false);
          setIsBlockedTimesLoaded(false);
          setIsProfessionalsLoaded(false);
          pendingMirrorSyncRef.current = false;
          mirrorBaselineArmedRef.current = false;
          availabilityBaselineArmedRef.current = false;
          staffBaselineArmedRef.current = false;
          serverSyncedRef.current = {
            appointments: false,
            services: false,
            blockedTimes: false,
            professionals: false,
            settings: false,
            products: false,
            subscription: false,
            requests: false
          };
          setIsServerMirrorReady(false);
          setIsServerAvailabilityReady(false);
          setIsServerRequestsReady(false);
          setIsServerStaffReady(false);
          MarqeiService.clearSessionCaches();
          decidedRequestsRef.current.clear();
          pendingRequestDecisionsRef.current.clear();
          retriedRequestDecisionsRef.current.clear();
          downgradeAttemptedUidRef.current = null;
          tourCompletionSentRef.current = false;
          setStaffWorkspaces([]);
          setActiveStaffWorkspace(null);
          setStaffAppointments([]);
          setStaffBlockedTimes([]);
          setStaffSettings(null);
          setStaffProfessional(null);
          setStaffWorkspaceError(null);
          setIsOnboardingWizardOpen(false);
          setIsHelpCenterOpen(false);
          setIsTourActive(false);
          setIsAuthenticated(false);
        }
        setIsAuthLoading(false);
      });
      return () => unsubscribeAuth();
    } else {
      setIsAuthLoading(false);
    }
  }, []);

  // Sincronização em tempo real com Cloud Firestore (mesmas coleções e schemas do Android)
  useEffect(() => {
    if (!isFirebaseLive || !currentUid) {
      return;
    }

    // Zera estado local antes de receber snapshots reais
    setIsSubscriptionLoaded(false);
    setIsSettingsLoaded(false);
    setIsStaffInvitesLoaded(false);
    setIsAppointmentsLoaded(false);
    setIsServicesLoaded(false);
    setIsBlockedTimesLoaded(false);
    setIsProfessionalsLoaded(false);
    pendingMirrorSyncRef.current = false;
    mirrorBaselineArmedRef.current = false;
    availabilityBaselineArmedRef.current = false;
    staffBaselineArmedRef.current = false;
    serverSyncedRef.current = {
      appointments: false,
      services: false,
      blockedTimes: false,
      professionals: false,
      settings: false,
      products: false,
      subscription: false,
      requests: false
    };
    setIsServerMirrorReady(false);
    setIsServerAvailabilityReady(false);
    setIsServerRequestsReady(false);
    setIsServerStaffReady(false);
    decidedRequestsRef.current.clear();
    pendingRequestDecisionsRef.current.clear();
    retriedRequestDecisionsRef.current.clear();
    downgradeAttemptedUidRef.current = null;
    tourCompletionSentRef.current = false;
    setAppointments([]);
    setClients([]);
    setServices([]);
    setTransactions([]);
    setProducts([]);
    setBlockedTimes([]);
    setProfessionals([]);
    setOnlineBookingRequests([]);
    setAllSubscriptions([]);
    setSelectedAgendaProfId(null);

    const checkMirrorServerReady = () => {
      const s = serverSyncedRef.current;
      if (s.settings && s.services && s.professionals && s.products && s.subscription) {
        setIsServerMirrorReady(true);
      }
      if (s.settings && s.appointments && s.blockedTimes && s.professionals && s.subscription) {
        setIsServerAvailabilityReady(true);
      }
      if (s.settings && s.professionals && s.subscription) {
        setIsServerStaffReady(true);
      }
    };

    let activeEffect = true;
    // Reconciliação completa apenas no primeiro acesso ou após 20 minutos (last_full_sync_<uid>)
    MarqeiService.fullReconcile(currentUid, { force: false }).then((res) => {
      if (!activeEffect || res.skipped || !res.data) return;
      setAppointments(res.data.appointments);
      setIsAppointmentsLoaded(true);
      setClients(res.data.clients);
      setServices(res.data.services);
      setIsServicesLoaded(true);
      setTransactions(res.data.transactions);
      setProducts(res.data.products);
      setBlockedTimes(res.data.blockedTimes);
      setIsBlockedTimesLoaded(true);
      setProfessionals(res.data.professionals);
      setIsProfessionalsLoaded(true);
      if (res.data.settings) {
        setSettings(res.data.settings);
        setIsSettingsLoaded(true);
        if (res.data.settings.businessName) {
          setProfile((p) => ({ ...p, displayName: res.data!.settings!.businessName }));
        }
        serverSyncedRef.current.settings = true;
      }
      serverSyncedRef.current.appointments = true;
      serverSyncedRef.current.services = true;
      serverSyncedRef.current.products = true;
      serverSyncedRef.current.blockedTimes = true;
      serverSyncedRef.current.professionals = true;
      checkMirrorServerReady();
    });

    // Garante criação/atualização do documento principal /users/{uid} (apenas se mudou)
    MarqeiService.syncUserProfile(
      currentUid,
      authMetaRef.current.email,
      authMetaRef.current.displayName,
      authMetaRef.current.photoUrl
    );

    const unsubApp = MarqeiService.subscribeToAppointments(
      currentUid,
      (list, meta) => {
        setAppointments(list);
        setIsAppointmentsLoaded(true);
        if (!meta?.fromCache) {
          serverSyncedRef.current.appointments = true;
          checkMirrorServerReady();
        }
      },
      () => setIsAppointmentsLoaded(true)
    );
    const unsubCli = MarqeiService.subscribeToClients(currentUid, setClients);
    const unsubSrv = MarqeiService.subscribeToServices(
      currentUid,
      (list, meta) => {
        setServices(list);
        setIsServicesLoaded(true);
        if (!meta?.fromCache) {
          serverSyncedRef.current.services = true;
          checkMirrorServerReady();
        }
      },
      () => setIsServicesLoaded(true)
    );
    const unsubTx = MarqeiService.subscribeToTransactions(currentUid, setTransactions);
    const unsubProd = MarqeiService.subscribeToProducts(currentUid, (list, meta) => {
      setProducts(list);
      if (!meta?.fromCache) {
        serverSyncedRef.current.products = true;
        checkMirrorServerReady();
      }
    });
    const unsubBlk = MarqeiService.subscribeToBlockedTimes(
      currentUid,
      (list, meta) => {
        setBlockedTimes(list);
        setIsBlockedTimesLoaded(true);
        if (!meta?.fromCache) {
          serverSyncedRef.current.blockedTimes = true;
          checkMirrorServerReady();
        }
      },
      () => setIsBlockedTimesLoaded(true)
    );
    const unsubProf = MarqeiService.subscribeToProfessionals(
      currentUid,
      (list, meta) => {
        setProfessionals(list);
        setIsProfessionalsLoaded(true);
        if (!meta?.fromCache) {
          serverSyncedRef.current.professionals = true;
          checkMirrorServerReady();
        }
      },
      () => setIsProfessionalsLoaded(true)
    );
    const unsubSet = MarqeiService.subscribeToSettings(
      currentUid,
      (data, meta) => {
        setSettings(data);
        if (data.businessName) {
          setProfile((p) => ({ ...p, displayName: data.businessName }));
        }
        if (!meta?.fromCache) {
          serverSyncedRef.current.settings = true;
          checkMirrorServerReady();
        }
      },
      () => {
        setIsSettingsLoaded(true);
      }
    );
    const unsubSub = MarqeiService.subscribeToSubscription(
      currentUid,
      (sub, meta) => {
        setSubscription(sub);
        setIsSubscriptionLoaded(true);
        if (!meta?.fromCache) {
          serverSyncedRef.current.subscription = true;
          checkMirrorServerReady();
        }
      },
      {
        email: authMetaRef.current.email,
        displayName: authMetaRef.current.displayName,
        trialDays: appConfigRef.current.trialDays
      },
      () => {
        setIsSubscriptionLoaded(true);
      }
    );
    const unsubCfg = MarqeiService.subscribeToAppConfig(setAppConfig, {
      authEmail: authMetaRef.current.email,
      isEmailVerified
    });

    return () => {
      activeEffect = false;
      unsubApp();
      unsubCli();
      unsubSrv();
      unsubTx();
      unsubProd();
      unsubBlk();
      unsubProf();
      unsubSet();
      unsubSub();
      unsubCfg();
    };
  }, [isFirebaseLive, currentUid]);

  // Listener de Solicitações Online (Plano Business + Slug válido)
  useEffect(() => {
    const clearRequestNotificationState = () => {
      pendingConfirmTimersRef.current.forEach((timer) => clearTimeout(timer));
      pendingConfirmTimersRef.current.clear();
      seenBookingReqStatusRef.current.clear();
      notifiedBookingKeysRef.current.clear();
      requestsListenerHydratedRef.current = false;
    };

    if (!isFirebaseLive || !currentUid || !businessAccess || !isValidSlug(settings.bookingSlug || '')) {
      clearRequestNotificationState();
      serverSyncedRef.current.requests = false;
      setIsServerRequestsReady(false);
      setOnlineBookingRequests([]);
      return;
    }

    const notifyBookingEvent = (title: string, body: string) => {
      showInfoToast(`${title}: ${body}`, 6500);
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body });
        } catch {
          // ignore notification API errors in restricted contexts
        }
      }
    };

    const activeSlug = settings.bookingSlug;
    const unsubReq = MarqeiService.subscribeToOnlineBookingRequests(
      currentUid,
      activeSlug,
      (remoteReqs, meta) => {
        if (!meta?.fromCache) {
          serverSyncedRef.current.requests = true;
          setIsServerRequestsReady(true);
        }
        const merged = remoteReqs.map((req) => {
          const decided = decidedRequestsRef.current.get(req.id);
          if (decided && req.status === 'pendente') {
            // Protege contra snapshot remoto desatualizado revertendo solicitação já decidida
            // (somente se não vier do cache e no máximo 1 tentativa por requestId na sessão)
            if (!meta?.fromCache && isSubscriptionLoaded && businessAccess) {
              if (!retriedRequestDecisionsRef.current.has(req.id)) {
                retriedRequestDecisionsRef.current.add(req.id);
                MarqeiService.pushBookingRequestDecision(
                  currentUid,
                  activeSlug || req.slug,
                  req.id,
                  {
                    status: decided.status,
                    appointmentId: decided.appointmentId,
                    clientId: decided.clientId,
                    rejectionReason: decided.rejectionReason,
                    stockDeducted: decided.stockDeducted
                  }
                ).catch(() => {});
              }
            } else {
              pendingRequestDecisionsRef.current.set(req.id, {
                slug: activeSlug || req.slug,
                status: decided.status,
                appointmentId: decided.appointmentId,
                clientId: decided.clientId,
                rejectionReason: decided.rejectionReason,
                stockDeducted: decided.stockDeducted
              });
            }
            return {
              ...req,
              status: decided.status,
              appointmentId: decided.appointmentId ?? req.appointmentId,
              clientId: decided.clientId ?? req.clientId,
              rejectionReason: decided.rejectionReason ?? req.rejectionReason,
              updatedAt: Math.max(req.updatedAt || 0, decided.updatedAt)
            };
          }
          if (req.status !== 'pendente') {
            decidedRequestsRef.current.delete(req.id);
          }
          return req;
        });

        latestOnlineBookingRequestsRef.current = merged;
        setOnlineBookingRequests(merged);

        if (!requestsListenerHydratedRef.current) {
          merged.forEach((req) => {
            seenBookingReqStatusRef.current.set(req.id, req.status);
          });
          requestsListenerHydratedRef.current = true;
          return;
        }

        const liveSettings = latestSettingsRef.current;
        const notifyAllowed =
          Boolean(liveSettings.notificationsEnabled) &&
          Boolean(liveSettings.notifyOnlineBookingRequest);

        for (const req of merged) {
          const prevStatus = seenBookingReqStatusRef.current.get(req.id);
          const isNew = prevStatus === undefined;
          const isAutoConfirmedReq =
            req.status === 'aprovado' &&
            (req.autoConfirmed === true || Boolean(req.appointmentId?.startsWith('auto_')));
          const becameAutoApproved = prevStatus === 'pendente' && isAutoConfirmedReq;

          seenBookingReqStatusRef.current.set(req.id, req.status);

          if (req.status !== 'pendente') {
            const pendingTimer = pendingConfirmTimersRef.current.get(req.id);
            if (pendingTimer) {
              clearTimeout(pendingTimer);
              pendingConfirmTimersRef.current.delete(req.id);
            }
          }

          const describeRequest = (targetReq: OnlineBookingRequest) =>
            targetReq.requestType === 'product_order'
              ? `${targetReq.clientName} • Pedido de produtos (${formatMoney(
                  targetReq.productsTotal || targetReq.servicePrice
                )})`
              : `${targetReq.clientName} • ${formatIsoDateShort(targetReq.date)} às ${
                  targetReq.time
                }`;

          if ((isNew || becameAutoApproved) && isAutoConfirmedReq) {
            const notifyKey = `${req.id}:auto_aprovado`;
            if (notifyAllowed && !notifiedBookingKeysRef.current.has(notifyKey)) {
              notifiedBookingKeysRef.current.add(notifyKey);
              notifyBookingEvent('Novo agendamento confirmado na agenda', describeRequest(req));
            }
          } else if (isNew && req.status === 'pendente') {
            if (liveSettings.autoConfirmOnlineBooking && req.requestType !== 'product_order') {
              if (!pendingConfirmTimersRef.current.has(req.id)) {
                const reqId = req.id;
                const timer = setTimeout(() => {
                  pendingConfirmTimersRef.current.delete(reqId);
                  const currentReq = latestOnlineBookingRequestsRef.current.find(
                    (item) => item.id === reqId
                  );
                  const curSettings = latestSettingsRef.current;
                  const canNotifyNow =
                    Boolean(curSettings.notificationsEnabled) &&
                    Boolean(curSettings.notifyOnlineBookingRequest);
                  const notifyKey = `${reqId}:pendente`;
                  if (
                    currentReq &&
                    currentReq.status === 'pendente' &&
                    canNotifyNow &&
                    !notifiedBookingKeysRef.current.has(notifyKey)
                  ) {
                    notifiedBookingKeysRef.current.add(notifyKey);
                    notifyBookingEvent(
                      'Solicitação online pendente',
                      describeRequest(currentReq)
                    );
                  }
                }, 4500);
                pendingConfirmTimersRef.current.set(req.id, timer);
              }
            } else if (notifyAllowed) {
              const notifyKey = `${req.id}:pendente`;
              if (!notifiedBookingKeysRef.current.has(notifyKey)) {
                notifiedBookingKeysRef.current.add(notifyKey);
                notifyBookingEvent(
                  req.requestType === 'product_order'
                    ? 'Novo pedido de produtos online'
                    : 'Nova solicitação online',
                  describeRequest(req)
                );
              }
            }
          }
        }
      }
    );
    return () => {
      unsubReq();
      clearRequestNotificationState();
    };
  }, [isFirebaseLive, currentUid, businessAccess, isSubscriptionLoaded, settings.bookingSlug]);

  // Listener Admin de todas as assinaturas (exclusivo da conta Admin)
  useEffect(() => {
    if (!isFirebaseLive || !currentUid || !isAdmin) {
      setAllSubscriptions([]);
      return;
    }
    const unsubAll = MarqeiService.subscribeToAllSubscriptions(setAllSubscriptions);
    return () => unsubAll();
  }, [isFirebaseLive, currentUid, isAdmin]);

  // Flush de decisões e sincronização do espelho quando plano Business for confirmado
  useEffect(() => {
    if (!isFirebaseLive || !currentUid || !isSubscriptionLoaded) return;
    if (!businessAccess) {
      pendingMirrorSyncRef.current = false;
      pendingRequestDecisionsRef.current.clear();
      return;
    }

    const queued = Array.from(pendingRequestDecisionsRef.current.entries());
    if (queued.length > 0) {
      pendingRequestDecisionsRef.current.clear();
      (async () => {
        for (const [reqId, dec] of queued) {
          try {
            await MarqeiService.pushBookingRequestDecision(
              currentUid,
              dec.slug || settings.bookingSlug,
              reqId,
              {
                status: dec.status,
                appointmentId: dec.appointmentId,
                clientId: dec.clientId,
                rejectionReason: dec.rejectionReason,
                stockDeducted: dec.stockDeducted
              }
            );
          } catch {
            // ignore transient failure
          }
        }
        if (isValidSlug(settings.bookingSlug || '')) {
          await MarqeiService.syncPublicBookingAvailability(
            currentUid,
            settings,
            appointments,
            blockedTimes,
            professionals,
            onlineBookingRequests
          );
        }
      })();
    }
  }, [isFirebaseLive, currentUid, isSubscriptionLoaded, businessAccess]);

  // Assinatura apenas dos campos de configuração que afetam o documento pesado /public_booking/{slug}
  const mirrorSettingsSig = useMemo(
    () => buildMirrorSettingsSig(settings),
    [
      settings.onlineBookingEnabled,
      settings.autoConfirmOnlineBooking,
      settings.bookingSlug,
      settings.businessName,
      settings.businessSubtitle,
      settings.businessLogoBase64,
      settings.coverPhotoBase64,
      settings.primaryColorHex,
      settings.secondaryColorHex,
      settings.backgroundColorHex,
      settings.businessAddress,
      settings.businessWhatsapp,
      settings.businessInstagram,
      settings.galleryPhotosJson,
      settings.bookingWorkingDays,
      settings.bookingStartHour,
      settings.bookingEndHour,
      settings.bookingDayHoursJson,
      settings.bookingSlotStepMinutes,
      settings.bookingMinAdvanceHours,
      settings.bookingMaxDaysAhead
    ]
  );

  // Assinatura do catálogo público (ignora produtos de uso interno e campos internos como comissão/telefone)
  const mirrorCatalogSig = useMemo(
    () =>
      JSON.stringify({
        services: services.map((s) => [
          s.id,
          s.name,
          s.price,
          s.durationMinutes,
          s.description || '',
          s.category || '',
          s.photoBase64 ? `${s.photoBase64.length}:${s.photoBase64.slice(-16)}` : ''
        ]),
        professionals: professionals.map((p) => [
          p.id,
          p.name,
          p.specialty,
          p.colorHex,
          Boolean(p.active),
          Boolean(p.availableOnline),
          p.photoBase64 ? `${p.photoBase64.length}:${p.photoBase64.slice(-16)}` : ''
        ]),
        products: products
          .filter((p) => p.forSale && p.showInBooking !== false)
          .map((p) => [
            p.id,
            p.name,
            p.price,
            p.qty,
            p.category || '',
            p.description || '',
            p.photoBase64 ? `${p.photoBase64.length}:${p.photoBase64.slice(-16)}` : ''
          ])
      }),
    [services, professionals, products]
  );

  // Sincronização automática do documento pesado /public_booking/{slug}
  // Roda APENAS quando o link está ativado e configurações da loja, horários, serviços, profissionais, produtos públicos, cores ou fotos realmente mudam.
  // Ignora snapshots do cache local, usa hash SHA-256 em localStorage e debounce de 1,2s.
  useEffect(() => {
    if (
      !isFirebaseLive ||
      !currentUid ||
      !isValidSlug(settings.bookingSlug || '') ||
      !settings.onlineBookingEnabled
    ) {
      return;
    }
    if (!isSubscriptionLoaded) {
      pendingMirrorSyncRef.current = true;
      return;
    }
    if (!businessAccess) {
      pendingMirrorSyncRef.current = false;
      return;
    }
    if (
      !isServerMirrorReady ||
      !isSettingsLoaded ||
      !isServicesLoaded ||
      !isProfessionalsLoaded
    ) {
      pendingMirrorSyncRef.current = true;
      return;
    }

    const triggerSig = `${mirrorSettingsSig}|${mirrorCatalogSig}`;

    // Não grava no primeiro carregamento de snapshots vindos do servidor
    if (!mirrorBaselineArmedRef.current) {
      mirrorBaselineArmedRef.current = true;
      lastMirrorTriggerSigRef.current = triggerSig;
      pendingMirrorSyncRef.current = false;
      return;
    }

    // Pula se nenhuma mudança real ocorreu desde o último envio (ex: gravação manual force=true)
    if (lastMirrorTriggerSigRef.current === triggerSig) {
      pendingMirrorSyncRef.current = false;
      return;
    }

    pendingMirrorSyncRef.current = false;
    const timer = setTimeout(() => {
      lastMirrorTriggerSigRef.current = triggerSig;
      MarqeiService.syncPublicBookingMirror(
        currentUid,
        settings,
        services,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { products, force: false, reason: 'auto-effect' }
      );
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    isFirebaseLive,
    currentUid,
    isServerMirrorReady,
    isSubscriptionLoaded,
    businessAccess,
    isSettingsLoaded,
    isServicesLoaded,
    isProfessionalsLoaded,
    settings.onlineBookingEnabled,
    settings.bookingSlug,
    mirrorSettingsSig,
    mirrorCatalogSig
  ]);

  // Sincronização automática do subdocumento leve /public_booking/{slug}/availability/current
  // Roda quando agendamentos, bloqueios, pedidos online ou disponibilidade mudam (debounce ~900ms + hash localStorage).
  useEffect(() => {
    if (!isFirebaseLive || !currentUid || !isValidSlug(settings.bookingSlug || '')) {
      return;
    }
    if (!isSubscriptionLoaded || !businessAccess) {
      return;
    }
    if (
      !isServerAvailabilityReady ||
      !isSettingsLoaded ||
      !isAppointmentsLoaded ||
      !isBlockedTimesLoaded ||
      !isProfessionalsLoaded ||
      (settings.onlineBookingEnabled && !isServerRequestsReady)
    ) {
      return;
    }

    // Não grava no primeiro carregamento de snapshots vindos do servidor
    if (!availabilityBaselineArmedRef.current) {
      availabilityBaselineArmedRef.current = true;
      return;
    }

    const timer = setTimeout(() => {
      MarqeiService.syncPublicBookingAvailability(
        currentUid,
        settings,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { force: false }
      );
    }, 900);
    return () => clearTimeout(timer);
  }, [
    isFirebaseLive,
    currentUid,
    isServerAvailabilityReady,
    isServerRequestsReady,
    isSubscriptionLoaded,
    businessAccess,
    isSettingsLoaded,
    isAppointmentsLoaded,
    isBlockedTimesLoaded,
    isProfessionalsLoaded,
    settings.bookingSlug,
    settings.onlineBookingEnabled,
    settings.bookingMaxDaysAhead,
    appointments,
    blockedTimes,
    professionals,
    onlineBookingRequests
  ]);

  // ==================== MODO EQUIPE (STAFF MODE) LISTENERS ====================
  useEffect(() => {
    if (!isFirebaseLive || !isAuthenticated || !currentUid || !profile.email) {
      setStaffWorkspaces([]);
      setActiveStaffWorkspace(null);
      setIsStaffInvitesLoaded(true);
      return;
    }

    setIsStaffInvitesLoaded(false);
    const unsubInvites = MarqeiService.subscribeToStaffInvites(
      profile.email,
      (links) => {
        setStaffWorkspaces(links);
        setActiveStaffWorkspace((prev) => {
          if (!prev) return null;
          const matched = links.find((l) => l.docId === prev.docId);
          if (!matched) {
            setStaffAppointments([]);
            setStaffBlockedTimes([]);
            setStaffSettings(null);
            setStaffProfessional(null);
            setStaffWorkspaceError(null);
            setStaffBannerNotice('Seu acesso à equipe deste salão foi desativado ou removido.');
            return null;
          }
          return matched;
        });
      },
      () => {
        setIsStaffInvitesLoaded(true);
      }
    );

    return () => unsubInvites();
  }, [isFirebaseLive, isAuthenticated, currentUid, profile.email]);

  // Auto-entrada ou restauração de preferência do Modo Equipe (espelha MainViewModel.kt)
  useEffect(() => {
    if (
      !isAuthenticated ||
      !currentUid ||
      !isSubscriptionLoaded ||
      !isSettingsLoaded ||
      !isStaffInvitesLoaded ||
      staffWorkspaces.length === 0
    ) {
      return;
    }
    if (activeStaffWorkspace) return;

    const prefKey = `marqei_staff_pref_${currentUid}`;
    const savedPref = localStorage.getItem(prefKey);

    if (savedPref === 'PERSONAL') {
      return;
    }

    if (savedPref) {
      const matched = staffWorkspaces.find((l) => l.docId === savedPref);
      if (matched) {
        setActiveStaffWorkspace(matched);
      }
      return;
    }

    const hasOwnData =
      appointments.length > 0 ||
      clients.length > 0 ||
      services.length > 0 ||
      transactions.length > 0 ||
      professionals.length > 0 ||
      Boolean(settings.onboardingWelcomeSeen) ||
      hasCustomizedBusinessInfo(settings);

    if (
      staffWorkspaces.length === 1 &&
      !isSubscriptionActive(subscription) &&
      !isAdmin &&
      !hasOwnData
    ) {
      setActiveStaffWorkspace(staffWorkspaces[0]);
    }
  }, [
    isAuthenticated,
    currentUid,
    isSubscriptionLoaded,
    isSettingsLoaded,
    isStaffInvitesLoaded,
    staffWorkspaces,
    activeStaffWorkspace,
    subscription,
    isAdmin,
    appointments.length,
    clients.length,
    services.length,
    transactions.length,
    professionals.length,
    settings
  ]);

  // Sincronização em tempo real dos dados do salão para o profissional logado
  useEffect(() => {
    if (!isFirebaseLive || !isAuthenticated || !activeStaffWorkspace) {
      return;
    }

    setStaffAppointments([]);
    setStaffBlockedTimes([]);
    setStaffSettings(null);
    setStaffProfessional(null);
    setStaffWorkspaceError(null);

    const unsubWorkspace = MarqeiService.subscribeToStaffWorkspaceData(activeStaffWorkspace, {
      onAppointments: setStaffAppointments,
      onBlockedTimes: setStaffBlockedTimes,
      onSettings: setStaffSettings,
      onProfessional: (prof, deactivatedReason) => {
        if (!prof && deactivatedReason) {
          setActiveStaffWorkspace(null);
          setStaffAppointments([]);
          setStaffBlockedTimes([]);
          setStaffSettings(null);
          setStaffProfessional(null);
          setStaffBannerNotice(deactivatedReason);
        } else {
          setStaffProfessional(prof);
        }
      },
      onError: setStaffWorkspaceError,
      onSyncState: setIsStaffSyncing
    });

    return () => unsubWorkspace();
  }, [isFirebaseLive, isAuthenticated, activeStaffWorkspace]);

  // Sincroniza acesso de equipe no Firestore apenas quando plano Business, nome do salão ou profissionais mudarem após a carga do servidor
  useEffect(() => {
    if (
      !isFirebaseLive ||
      !currentUid ||
      !isSubscriptionLoaded ||
      !isServerStaffReady ||
      activeStaffWorkspace
    ) {
      return;
    }
    const resolvedBizName = settings.businessName || profile.displayName || 'Meu Negócio';
    const sig = JSON.stringify({
      uid: currentUid,
      biz: resolvedBizName,
      access: businessAccess,
      profs: professionals.map((p) => ({
        id: p.id,
        name: p.name,
        email: (p.email || '').trim().toLowerCase(),
        active: p.active,
        pct: p.commissionPercent,
        color: p.colorHex
      }))
    });

    // Na primeira carga vinda do servidor, apenas registra a assinatura base sem disparar gravação
    if (!staffBaselineArmedRef.current) {
      staffBaselineArmedRef.current = true;
      lastStaffSyncSigRef.current = sig;
      return;
    }

    if (sig === lastStaffSyncSigRef.current) return;

    const timer = setTimeout(() => {
      lastStaffSyncSigRef.current = sig;
      MarqeiService.syncAllStaffAccessForOwner(
        currentUid,
        professionals,
        resolvedBizName,
        businessAccess
      );
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    isFirebaseLive,
    currentUid,
    isSubscriptionLoaded,
    isServerStaffReady,
    activeStaffWorkspace,
    businessAccess,
    settings.businessName,
    profile.displayName,
    professionals
  ]);

  // Proteção automática de downgrade (Business -> Individual): desativa link público sem apagar dados cadastrados
  useEffect(() => {
    if (!isFirebaseLive || !currentUid || !isSubscriptionLoaded || !isSettingsLoaded || activeStaffWorkspace) {
      return;
    }
    if (businessAccess) return;

    if (isEquipeOpen) setIsEquipeOpen(false);
    if (isBookingLinkOpen) setIsBookingLinkOpen(false);
    if (isOnlineRequestsOpen) setIsOnlineRequestsOpen(false);

    if (
      isSubscriptionLoaded === true &&
      serverSyncedRef.current.settings === true &&
      settings.onlineBookingEnabled === true &&
      !businessAccess &&
      currentUid !== KAROL_PROTECTED_UID &&
      downgradeAttemptedUidRef.current !== currentUid
    ) {
      downgradeAttemptedUidRef.current = currentUid;
      setSettings((prev) => ({
        ...prev,
        onlineBookingEnabled: false,
        updatedAt: Date.now()
      }));
      MarqeiService.patchSettings(currentUid, { onlineBookingEnabled: false }, false, {
        previousSettings: settings,
        reason: 'auto-downgrade'
      }).catch(() => {});
    }
  }, [
    isFirebaseLive,
    currentUid,
    isSubscriptionLoaded,
    isSettingsLoaded,
    activeStaffWorkspace,
    businessAccess,
    settings.onlineBookingEnabled,
    isEquipeOpen,
    isBookingLinkOpen,
    isOnlineRequestsOpen
  ]);

  const handleLoginSuccess = (
    userEmail: string,
    userUid: string,
    displayName?: string,
    photoUrl?: string,
    emailVerified = true
  ) => {
    const resolvedName = (displayName || userEmail.split('@')[0] || 'Meu Negócio').trim();
    authMetaRef.current = {
      email: userEmail.trim(),
      displayName: resolvedName,
      photoUrl: (photoUrl || '').trim()
    };
    if (currentUid !== userUid) {
      setIsSubscriptionLoaded(false);
      setIsSettingsLoaded(false);
      setIsStaffInvitesLoaded(false);
    }
    setCurrentUid(userUid);
    setIsEmailVerified(emailVerified);
    setProfile((prev) => ({
      ...prev,
      id: userUid,
      email: userEmail,
      displayName: resolvedName,
      photoUrl: photoUrl || prev.photoUrl
    }));
    setCurrentRole('dono');
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await AuthService.logout();
    } catch (e) {
      console.warn('Erro ao deslogar:', e);
    }
    authMetaRef.current = { email: '', displayName: '', photoUrl: '' };
    setCurrentUid(null);
    setIsEmailVerified(false);
    setIsSubscriptionLoaded(false);
    setIsSettingsLoaded(false);
    setIsStaffInvitesLoaded(false);
    setProfile(INITIAL_USER_PROFILE);
    setSettings(INITIAL_SETTINGS);
    setSubscription(INITIAL_SUBSCRIPTION);
    setAppointments([]);
    setClients([]);
    setServices([]);
    setTransactions([]);
    setProducts([]);
    setBlockedTimes([]);
    setProfessionals([]);
    setOnlineBookingRequests([]);
    setAllSubscriptions([]);
    setStaffWorkspaces([]);
    setActiveStaffWorkspace(null);
    setStaffAppointments([]);
    setStaffBlockedTimes([]);
    setStaffSettings(null);
    setStaffProfessional(null);
    setIsStaffSyncing(false);
    setStaffWorkspaceError(null);
    setStaffBannerNotice('');
    setInfoNotice('');
    lastStaffSyncSigRef.current = '';
    mirrorBaselineArmedRef.current = false;
    lastMirrorTriggerSigRef.current = '';
    availabilityBaselineArmedRef.current = false;
    staffBaselineArmedRef.current = false;
    downgradeAttemptedUidRef.current = null;
    tourCompletionSentRef.current = false;
    retriedRequestDecisionsRef.current.clear();
    serverSyncedRef.current = {
      appointments: false,
      services: false,
      blockedTimes: false,
      professionals: false,
      settings: false,
      products: false,
      subscription: false,
      requests: false
    };
    setIsServerMirrorReady(false);
    setIsServerAvailabilityReady(false);
    setIsServerRequestsReady(false);
    setIsServerStaffReady(false);
    MarqeiService.clearSessionCaches();
    setSelectedAgendaProfId(null);
    setIsOwnerPanelOpen(false);
    setIsSyncModalOpen(false);
    setIsOnboardingWizardOpen(false);
    setOnboardingWizardStepIndex(0);
    setIsHelpCenterOpen(false);
    setIsTourActive(false);
    setTourStepIndex(0);
    setIsAuthenticated(false);
    setActiveTab('inicio');
  };

  const enterStaffWorkspace = (link: StaffWorkspaceLink) => {
    if (currentUid) {
      localStorage.setItem(`marqei_staff_pref_${currentUid}`, link.docId);
    }
    setStaffBannerNotice('');
    setActiveStaffWorkspace(link);
  };

  const exitStaffWorkspaceToPersonal = () => {
    if (currentUid) {
      localStorage.setItem(`marqei_staff_pref_${currentUid}`, 'PERSONAL');
    }
    setActiveStaffWorkspace(null);
    setStaffAppointments([]);
    setStaffBlockedTimes([]);
    setStaffSettings(null);
    setStaffProfessional(null);
    setStaffWorkspaceError(null);
  };

  const handleSaveApiKey = (key: string) => {
    localStorage.setItem('marqei_firebase_api_key', key);
    const { isConfigured } = initializeMarqeiFirebase();
    setIsFirebaseLive(isConfigured);
  };

  const handleToggleRole = () => {
    setCurrentRole((prev) => (prev === 'dono' ? 'profissional' : 'dono'));
  };

  // Helper central de ajuste de estoque por delta (+N = baixar, -N = devolver)
  const applyProductStockDeltas = async (
    targetUid: string,
    deductDeltas: Map<string, number>,
    strictCheck = true
  ): Promise<Product[]> => {
    if (deductDeltas.size === 0) return products;

    if (strictCheck) {
      for (const [productId, delta] of deductDeltas.entries()) {
        if (delta <= 0) continue;
        const catalogProd = products.find((p) => p.id === productId);
        if (!catalogProd) {
          throw new Error('Um dos produtos selecionados não está mais cadastrado no estoque.');
        }
        if (catalogProd.qty < delta) {
          throw new Error(
            `Estoque insuficiente para ${catalogProd.name}. Disponível: ${catalogProd.qty} un.`
          );
        }
      }
    }

    const now = Date.now();
    const changedProducts: Product[] = [];
    const nextProducts = products.map((prod) => {
      const delta = deductDeltas.get(prod.id) || 0;
      if (delta === 0) return prod;
      const updated: Product = {
        ...prod,
        qty: Math.max(0, prod.qty - delta),
        updatedAt: Math.max(now, (prod.updatedAt || 0) + 1)
      };
      changedProducts.push(updated);
      return updated;
    });

    if (changedProducts.length > 0) {
      setProducts(nextProducts);
      for (const updated of changedProducts) {
        await MarqeiService.updateProductQty(targetUid, updated.id, updated.qty, updated.updatedAt);
      }
    }
    return nextProducts;
  };

  // ==================== APPOINTMENTS HANDLERS ====================
  const handleSaveAppointment = async (data: {
    id?: string;
    clientId: string;
    clientName?: string;
    clientPhone?: string;
    service: string;
    servicesJson?: string;
    productsJson?: string;
    productsTotal?: number;
    stockDeducted?: boolean;
    date: string;
    time: string;
    duration: number;
    value: number;
    status: AppointmentStatus;
    notes?: string;
    repeat?: boolean;
    repeatFreqDays?: number;
    repeatCount?: number;
    professionalId?: string | null;
    professionalNameSnapshot?: string;
    commissionPercent?: number | null;
  }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const client = clients.find((c) => c.id === data.clientId);
    const resolvedName = resolveClientName(client, data.clientName, undefined);
    const resolvedPhone = data.clientPhone || client?.phone || '';

    const desiredProducts = decodeAppointmentProducts(data.productsJson);
    const normalizedProductsJson = encodeAppointmentProducts(desiredProducts);
    const normalizedProductsTotal = resolveAppointmentProductsTotal({
      productsJson: normalizedProductsJson,
      productsTotal: data.productsTotal
    });

    if (data.id) {
      const existing = appointments.find((a) => a.id === data.id);
      const deltas = new Map<string, number>();

      if (existing?.stockDeducted && existing.status !== 'cancelado') {
        for (const oldItem of decodeAppointmentProducts(existing.productsJson)) {
          if (oldItem.productId) {
            deltas.set(oldItem.productId, (deltas.get(oldItem.productId) || 0) - oldItem.qty);
          }
        }
      }
      if (data.status !== 'cancelado') {
        for (const newItem of desiredProducts) {
          if (newItem.productId) {
            deltas.set(newItem.productId, (deltas.get(newItem.productId) || 0) + newItem.qty);
          }
        }
      }

      if (deltas.size > 0) {
        await applyProductStockDeltas(targetUid, deltas, true);
      }

      const updated = await MarqeiService.saveAppointment(targetUid, {
        ...existing,
        id: data.id,
        clientId: data.clientId,
        clientNameSnapshot: resolvedName,
        clientName: resolvedName,
        clientPhone: resolvedPhone,
        service: data.service,
        servicesJson: data.servicesJson || '',
        productsJson: normalizedProductsJson,
        productsTotal: normalizedProductsTotal,
        stockDeducted: Boolean(desiredProducts.length > 0 && data.status !== 'cancelado'),
        date: data.date,
        time: data.time,
        duration: data.duration,
        value: data.value,
        status: data.status,
        paymentStatus: existing?.paymentStatus || 'pendente',
        paidValue: existing?.paidValue || 0,
        paidAt: existing?.paidAt || 0,
        notes: data.notes || '',
        professionalId: data.professionalId ?? null,
        professionalNameSnapshot: data.professionalNameSnapshot || '',
        commissionPercent: data.commissionPercent ?? null,
        createdAt: existing?.createdAt || Date.now()
      });
      setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      return;
    }

    const totalSessions = data.repeat ? Math.max(2, Math.min(24, data.repeatCount || 4)) : 1;
    const freqDays = Math.max(1, data.repeatFreqDays || 7);

    if (desiredProducts.length > 0) {
      const creationDeltas = new Map<string, number>();
      for (const item of desiredProducts) {
        if (item.productId) {
          creationDeltas.set(
            item.productId,
            (creationDeltas.get(item.productId) || 0) + item.qty * totalSessions
          );
        }
      }
      await applyProductStockDeltas(targetUid, creationDeltas, true);
    }

    let parentId = '';

    for (let i = 0; i < totalSessions; i++) {
      const sessionDate = i === 0 ? data.date : addDaysToIsoDate(data.date, i * freqDays);
      const saved = await MarqeiService.saveAppointment(targetUid, {
        clientId: data.clientId,
        clientNameSnapshot: resolvedName,
        clientName: resolvedName,
        clientPhone: resolvedPhone,
        service: data.service,
        servicesJson: data.servicesJson || '',
        productsJson: normalizedProductsJson,
        productsTotal: normalizedProductsTotal,
        stockDeducted: desiredProducts.length > 0,
        date: sessionDate,
        time: data.time,
        duration: data.duration,
        value: data.value,
        status: 'agendado',
        paymentStatus: 'pendente',
        paidValue: 0,
        paidAt: 0,
        transId: '',
        recurringFrom: i === 0 ? '' : parentId,
        notes: data.notes || '',
        professionalId: data.professionalId ?? null,
        professionalNameSnapshot: data.professionalNameSnapshot || '',
        commissionPercent: data.commissionPercent ?? null
      });
      if (i === 0) parentId = saved.id;
      setAppointments((prev) => (prev.some((a) => a.id === saved.id) ? prev : [saved, ...prev]));
    }
  };

  const handleFinalizeOnly = async (appointmentId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const updates: Partial<Appointment> = { status: 'concluido' };
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates, updatedAt: Date.now() } : a))
    );
    setSelectedAppointment((prev) =>
      prev && prev.id === appointmentId ? { ...prev, ...updates, updatedAt: Date.now() } : prev
    );
    await MarqeiService.updateAppointment(targetUid, appointmentId, updates);
  };

  const handleReopenAppointment = async (appointmentId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const updates: Partial<Appointment> = { status: 'agendado' };
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates, updatedAt: Date.now() } : a))
    );
    setSelectedAppointment((prev) =>
      prev && prev.id === appointmentId ? { ...prev, ...updates, updatedAt: Date.now() } : prev
    );
    await MarqeiService.updateAppointment(targetUid, appointmentId, updates);
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const existing = appointments.find((a) => a.id === appointmentId);
    const shouldRestoreStock = Boolean(existing?.stockDeducted && existing.status !== 'cancelado');
    if (shouldRestoreStock && existing) {
      const restoreDeltas = new Map<string, number>();
      for (const item of decodeAppointmentProducts(existing.productsJson)) {
        if (item.productId) {
          restoreDeltas.set(item.productId, (restoreDeltas.get(item.productId) || 0) - item.qty);
        }
      }
      if (restoreDeltas.size > 0) {
        await applyProductStockDeltas(targetUid, restoreDeltas, false);
      }
    }

    const updates: Partial<Appointment> = shouldRestoreStock
      ? { status: 'cancelado', stockDeducted: false }
      : { status: 'cancelado' };
    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates, updatedAt: Date.now() } : a))
    );
    await MarqeiService.updateAppointment(targetUid, appointmentId, updates);
  };

  // Fechar conta idêntico ao MainViewModel.closeAccount do Android:
  // Agrupa todos os agendamentos do cliente no mesmo dia, cria 1 Transaction real e marca como concluído/pago
  const handleCloseAccount = async (appointmentId: string, paymentMethod: PaymentMethod) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const target = appointments.find((a) => a.id === appointmentId);
    if (!target) return;

    const sameDayAppts = appointments.filter(
      (a) => a.clientId === target.clientId && a.date === target.date && a.status !== 'cancelado'
    );
    const total = sameDayAppts.reduce((s, a) => s + (a.value || 0), 0);
    const alreadyPaid = sameDayAppts.reduce((s, a) => s + (a.paidValue || 0), 0);
    const due = Math.max(0, total - alreadyPaid);
    if (due <= 0.009) return;

    // Baixa estoque caso algum agendamento tenha produtos vinculados sem baixa prévia
    const pendingStockDeduct = new Map<string, number>();
    for (const item of sameDayAppts) {
      if (!item.stockDeducted) {
        for (const prodItem of decodeAppointmentProducts(item.productsJson)) {
          if (prodItem.productId) {
            pendingStockDeduct.set(
              prodItem.productId,
              (pendingStockDeduct.get(prodItem.productId) || 0) + prodItem.qty
            );
          }
        }
      }
    }
    if (pendingStockDeduct.size > 0) {
      await applyProductStockDeltas(targetUid, pendingStockDeduct, false);
    }

    const client = clients.find((c) => c.id === target.clientId);
    const clientSnapshot = resolveClientName(client, target.clientNameSnapshot, target.clientName);
    const todayIso = getTodayIsoDate();
    const paidNow = Date.now();

    const savedTx = await MarqeiService.saveTransaction(targetUid, {
      type: 'entrada',
      desc: `Conta fechada — ${target.service}`,
      value: due,
      date: todayIso,
      clientId: target.clientId || null,
      paymentMethod,
      appointmentId: target.id,
      auto: true,
      createdAt: paidNow,
      clientNameSnapshot: clientSnapshot
    });

    setTransactions((prev) => (prev.some((t) => t.id === savedTx.id) ? prev : [savedTx, ...prev]));

    const sameDayIds = new Set(sameDayAppts.map((item) => item.id));
    setAppointments((prev) =>
      prev.map((item) => {
        if (!sameDayIds.has(item.id)) return item;
        const hasAttachedProducts = decodeAppointmentProducts(item.productsJson).length > 0;
        return {
          ...item,
          paidValue: item.value,
          paymentStatus: 'pago',
          status: 'concluido',
          paymentMethod,
          transId: savedTx.id,
          paidAt: paidNow,
          clientNameSnapshot: clientSnapshot,
          stockDeducted: hasAttachedProducts ? true : item.stockDeducted,
          updatedAt: paidNow
        };
      })
    );

    for (const item of sameDayAppts) {
      const hasAttachedProducts = decodeAppointmentProducts(item.productsJson).length > 0;
      await MarqeiService.updateAppointment(targetUid, item.id, {
        paidValue: item.value,
        paymentStatus: 'pago',
        status: 'concluido',
        paymentMethod,
        transId: savedTx.id,
        paidAt: paidNow,
        clientNameSnapshot: clientSnapshot,
        ...(hasAttachedProducts && !item.stockDeducted ? { stockDeducted: true } : {})
      });
    }
  };

  // Pagamento parcial idêntico ao MainViewModel.registerPartialPayment do Android
  const handleRegisterPartialPayment = async (
    appointmentId: string,
    amount: number,
    paymentMethod: PaymentMethod
  ) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const target = appointments.find((a) => a.id === appointmentId);
    if (!target) return;

    const due = Math.max(0, (target.value || 0) - (target.paidValue || 0));
    const applied = Math.min(amount, due);
    if (applied <= 0) return;

    const client = clients.find((c) => c.id === target.clientId);
    const clientSnapshot = resolveClientName(client, target.clientNameSnapshot, target.clientName);
    const todayIso = getTodayIsoDate();
    const now = Date.now();

    const savedTx = await MarqeiService.saveTransaction(targetUid, {
      type: 'entrada',
      desc: `Pagamento parcial — ${target.service}`,
      value: applied,
      date: todayIso,
      clientId: target.clientId || null,
      paymentMethod,
      appointmentId: target.id,
      auto: true,
      createdAt: now,
      clientNameSnapshot: clientSnapshot
    });

    setTransactions((prev) => (prev.some((t) => t.id === savedTx.id) ? prev : [savedTx, ...prev]));

    const newPaidValue = Math.min(target.value, (target.paidValue || 0) + applied);
    const newPaymentStatus = newPaidValue >= target.value - 0.01 ? 'pago' : 'parcial';
    const newStatus = newPaymentStatus === 'pago' ? 'concluido' : target.status;

    const updates: Partial<Appointment> = {
      paidValue: newPaidValue,
      paymentStatus: newPaymentStatus,
      status: newStatus,
      paymentMethod,
      paidAt: newPaymentStatus === 'pago' ? now : target.paidAt,
      clientNameSnapshot: clientSnapshot
    };

    setAppointments((prev) =>
      prev.map((a) => (a.id === appointmentId ? { ...a, ...updates, updatedAt: now } : a))
    );
    setSelectedAppointment((prev) =>
      prev && prev.id === appointmentId ? { ...prev, ...updates, updatedAt: now } : prev
    );

    await MarqeiService.updateAppointment(targetUid, appointmentId, updates);
  };

  // ==================== TRANSACTIONS HANDLERS ====================
  const handleSaveTransaction = async (txData: Omit<Transaction, 'id'> & { id?: string }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const saved = await MarqeiService.saveTransaction(targetUid, txData);
    setTransactions((prev) => {
      if (txData.id) {
        return prev.map((t) => (t.id === saved.id ? saved : t));
      }
      return prev.some((t) => t.id === saved.id) ? prev : [saved, ...prev];
    });
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setTransactions((prev) => prev.filter((t) => t.id !== txId));
    await MarqeiService.deleteTransaction(targetUid, txId);
  };

  // ==================== CLIENTS HANDLERS ====================
  const handleSaveClient = async (clientData: {
    id?: string;
    name: string;
    phone: string;
    birthday?: string;
    type: ClientType;
    notes?: string;
    customSince?: string;
    customLastVisit?: string;
  }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const existing = clientData.id ? clients.find((c) => c.id === clientData.id) : undefined;
    const saved = await MarqeiService.saveClient(targetUid, {
      ...clientData,
      previousName: existing?.name
    });
    setClients((prev) => {
      if (clientData.id) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return prev.some((c) => c.id === saved.id) ? prev : [saved, ...prev];
    });
    if (selectedClientDetail?.id === saved.id) {
      setSelectedClientDetail(saved);
    }
  };

  const handleArchiveClient = async (clientId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, archived: true, archivedAt: Date.now() } : c))
    );
    await MarqeiService.archiveClient(targetUid, clientId, true);
  };

  const handleRestoreClient = async (clientId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, archived: false, archivedAt: null } : c))
    );
    await MarqeiService.archiveClient(targetUid, clientId, false);
  };

  const handleDeleteClient = async (clientId: string, clientName: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setClients((prev) => prev.filter((c) => c.id !== clientId));
    await MarqeiService.deleteClient(targetUid, clientId, clientName);
  };

  // ==================== SERVICES HANDLERS ====================
  const handleSaveService = async (srvData: {
    id?: string;
    name: string;
    price: number;
    durationMinutes: number;
    description?: string;
    category?: string;
    photoBase64?: string;
  }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const existing = srvData.id ? services.find((s) => s.id === srvData.id) : undefined;
    const saved = await MarqeiService.saveService(targetUid, {
      ...srvData,
      previousPhotoBase64: existing?.photoBase64
    });
    setServices((prev) => {
      if (srvData.id) {
        return prev.map((s) => (s.id === saved.id ? saved : s));
      }
      return prev.some((s) => s.id === saved.id) ? prev : [...prev, saved];
    });
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setServices((prev) => prev.filter((s) => s.id !== serviceId));
    await MarqeiService.deleteService(targetUid, serviceId);
  };

  // ==================== INVENTORY (PRODUCTS) HANDLERS ====================
  const handleSaveProduct = async (prodData: Omit<Product, 'id'> & { id?: string }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const existing = prodData.id ? products.find((p) => p.id === prodData.id) : undefined;
    const saved = await MarqeiService.saveProduct(targetUid, {
      ...prodData,
      previousPhotoBase64: existing?.photoBase64
    });
    setProducts((prev) => {
      if (prodData.id) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return prev.some((p) => p.id === saved.id) ? prev : [...prev, saved];
    });
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    await MarqeiService.deleteProduct(targetUid, productId);
  };

  const handleRegisterProductUse = async (productId: string, quantity: number) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const prod = products.find((p) => p.id === productId);
    if (!prod || quantity <= 0 || quantity > prod.qty) return;
    const updated: Product = {
      ...prod,
      qty: prod.qty - quantity,
      updatedAt: Math.max(Date.now(), (prod.updatedAt || 0) + 1)
    };
    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    await MarqeiService.updateProductQty(targetUid, updated.id, updated.qty, updated.updatedAt);
  };

  const handleQuickProductSale = async (
    items: Array<{ productId: string; qty: number }>,
    paymentMethod: PaymentMethod,
    clientId?: string | null
  ) => {
    if (!currentUid || items.length === 0) return;
    const targetUid = currentUid;

    const deductMap = new Map<string, number>();
    let totalSaleValue = 0;
    const labelParts: string[] = [];

    for (const entry of items) {
      if (entry.qty <= 0) continue;
      const prod = products.find((p) => p.id === entry.productId);
      if (!prod) {
        throw new Error('Produto não encontrado no estoque.');
      }
      if (entry.qty > prod.qty) {
        throw new Error(`Estoque insuficiente para ${prod.name}. Disponível: ${prod.qty} un.`);
      }
      deductMap.set(prod.id, (deductMap.get(prod.id) || 0) + entry.qty);
      totalSaleValue += (prod.price || 0) * entry.qty;
      labelParts.push(entry.qty > 1 ? `${entry.qty}x ${prod.name}` : prod.name);
    }

    if (deductMap.size === 0 || totalSaleValue <= 0) {
      throw new Error('Selecione ao menos 1 produto com valor válido.');
    }

    await applyProductStockDeltas(targetUid, deductMap, true);

    const linkedClient = clientId ? clients.find((c) => c.id === clientId) : undefined;
    const savedTx = await MarqeiService.saveTransaction(targetUid, {
      type: 'entrada',
      desc: `Venda de produtos — ${labelParts.join(', ')}`,
      value: totalSaleValue,
      date: getTodayIsoDate(),
      clientId: linkedClient?.id || null,
      paymentMethod,
      auto: true,
      createdAt: Date.now(),
      clientNameSnapshot: linkedClient?.name || ''
    });

    setTransactions((prev) => (prev.some((t) => t.id === savedTx.id) ? prev : [savedTx, ...prev]));
  };

  // ==================== BLOCKED TIMES HANDLERS ====================
  const handleSaveBlockedTime = async (data: {
    date: string;
    startTime: string;
    endTime: string;
    reason: string;
  }) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const saved = await MarqeiService.saveBlockedTime(targetUid, data);
    setBlockedTimes((prev) => (prev.some((b) => b.id === saved.id) ? prev : [...prev, saved]));
    setSelectedDate(data.date);
  };

  const handleDeleteBlockedTime = async (blockedId: string) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    setBlockedTimes((prev) => prev.filter((b) => b.id !== blockedId));
    await MarqeiService.deleteBlockedTime(targetUid, blockedId);
  };

  // ==================== SETTINGS HANDLERS ====================
  const showInfoToast = (message: string, durationMs = 4200) => {
    if (infoNoticeTimerRef.current) {
      clearTimeout(infoNoticeTimerRef.current);
      infoNoticeTimerRef.current = null;
    }
    setInfoNotice(message);
    if (durationMs > 0) {
      infoNoticeTimerRef.current = setTimeout(() => {
        setInfoNotice('');
      }, durationMs);
    }
  };

  const handleManualSync = async () => {
    if (!currentUid || isManualSyncing) return;
    setIsManualSyncing(true);
    try {
      const res = await MarqeiService.fullReconcile(currentUid, { force: true });
      if (res.data) {
        setAppointments(res.data.appointments);
        setIsAppointmentsLoaded(true);
        setClients(res.data.clients);
        setServices(res.data.services);
        setIsServicesLoaded(true);
        setTransactions(res.data.transactions);
        setProducts(res.data.products);
        setBlockedTimes(res.data.blockedTimes);
        setIsBlockedTimesLoaded(true);
        setProfessionals(res.data.professionals);
        setIsProfessionalsLoaded(true);
        if (res.data.settings) {
          setSettings(res.data.settings);
          setIsSettingsLoaded(true);
          if (res.data.settings.businessName) {
            setProfile((p) => ({ ...p, displayName: res.data!.settings!.businessName }));
          }
          serverSyncedRef.current.settings = true;
        }
        serverSyncedRef.current.appointments = true;
        serverSyncedRef.current.services = true;
        serverSyncedRef.current.products = true;
        serverSyncedRef.current.blockedTimes = true;
        serverSyncedRef.current.professionals = true;
      }
      showInfoToast('Dados sincronizados com o servidor!');
    } catch (err: any) {
      setStaffBannerNotice(err?.message || 'Não foi possível sincronizar agora.');
    } finally {
      setIsManualSyncing(false);
    }
  };

  const handleUpdateSettings = async (updates: Partial<BusinessSettings>) => {
    if (!currentUid) return;
    const targetUid = currentUid;
    const prevSettings = settings;
    const prevProfile = profile;

    const changedUpdates: Partial<BusinessSettings> = {};
    for (const [k, v] of Object.entries(updates)) {
      if (v === undefined) continue;
      const key = k as keyof BusinessSettings;
      const effectiveVal = key === 'onlineBookingEnabled' && !businessAccess ? false : v;
      if (!Object.is(prevSettings[key], effectiveVal)) {
        (changedUpdates as Record<string, any>)[key] = effectiveVal;
      }
    }
    if (
      !businessAccess &&
      prevSettings.onlineBookingEnabled &&
      !('onlineBookingEnabled' in changedUpdates)
    ) {
      changedUpdates.onlineBookingEnabled = false;
    }

    // Nada realmente mudou — evita gravação desnecessária no Firestore
    if (Object.keys(changedUpdates).length === 0) return;

    const next: BusinessSettings = {
      ...prevSettings,
      ...changedUpdates,
      onlineBookingEnabled: businessAccess
        ? changedUpdates.onlineBookingEnabled ?? prevSettings.onlineBookingEnabled
        : false,
      updatedAt: Date.now()
    };
    setSettings(next);
    if (changedUpdates.businessName) {
      setProfile((prev) => ({ ...prev, displayName: changedUpdates.businessName! }));
    }
    try {
      await MarqeiService.patchSettings(targetUid, changedUpdates, businessAccess, {
        previousSettings: prevSettings,
        reason: 'handleUpdateSettings'
      });
    } catch (err) {
      setSettings(prevSettings);
      if (changedUpdates.businessName) {
        setProfile(prevProfile);
      }
      throw err;
    }

    const touchedVitrine =
      'businessName' in changedUpdates ||
      'businessSubtitle' in changedUpdates ||
      'businessLogoBase64' in changedUpdates ||
      'coverPhotoBase64' in changedUpdates ||
      'primaryColorHex' in changedUpdates ||
      'secondaryColorHex' in changedUpdates ||
      'backgroundColorHex' in changedUpdates ||
      'businessAddress' in changedUpdates ||
      'businessWhatsapp' in changedUpdates ||
      'businessInstagram' in changedUpdates ||
      'galleryPhotosJson' in changedUpdates;

    const toggledEnabled = 'onlineBookingEnabled' in changedUpdates;
    const touchedMaxDays = 'bookingMaxDaysAhead' in changedUpdates;

    if (
      (touchedVitrine || toggledEnabled) &&
      businessAccess &&
      (next.onlineBookingEnabled || toggledEnabled) &&
      isValidSlug(next.bookingSlug || '')
    ) {
      lastMirrorTriggerSigRef.current = `${buildMirrorSettingsSig(next)}|${mirrorCatalogSig}`;
      const syncMode = await MarqeiService.syncPublicBookingMirror(
        targetUid,
        next,
        services,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { products, force: true, reason: toggledEnabled ? 'toggle-online' : 'edit-vitrine' }
      );
      if (toggledEnabled || touchedMaxDays) {
        await MarqeiService.syncPublicBookingAvailability(
          targetUid,
          next,
          appointments,
          blockedTimes,
          professionals,
          onlineBookingRequests,
          { force: toggledEnabled }
        );
      }
      if (touchedVitrine && next.onlineBookingEnabled) {
        if (syncMode === 'legacy-minimal') {
          showInfoToast(
            'Salvo no painel! O link público atualizou os dados básicos, mas o servidor recusou a vitrine (cores/foto).',
            0
          );
        } else if (syncMode === 'colors-no-images') {
          showInfoToast(
            'Salvo e cores aplicadas no link público! Apenas as fotos da vitrine não puderam ser enviadas.',
            0
          );
        } else {
          showInfoToast('Perfil e página pública atualizados!');
        }
      }
    }
  };

  // ==================== ONBOARDING, CHECKLIST & TOUR HANDLERS ====================
  const onboardingSteps = useMemo(
    () => getOnboardingStepsForPlan(businessAccess),
    [businessAccess]
  );

  const checklistState = useMemo(
    () =>
      computeDashboardChecklist(
        settings,
        services,
        professionals,
        onlineBookingRequests,
        businessAccess
      ),
    [settings, services, professionals, onlineBookingRequests, businessAccess]
  );

  const isChecklistVisible = currentRole === 'dono' && !checklistState.dismissed;
  const tourSteps = useMemo(
    () => getTourStepsForPlan(businessAccess, isChecklistVisible),
    [businessAccess, isChecklistVisible]
  );

  const openTeamSafely = (
    mode: 'list' | 'create' | 'edit' = 'list',
    prof: Professional | null = null
  ) => {
    if (!businessAccess) {
      setBusinessUpgradeFeature('Equipe e Comissões');
      return;
    }
    setEquipeInitialMode(mode);
    setEquipeInitialProf(prof);
    setIsEquipeOpen(true);
  };

  const openBookingLinkSafely = () => {
    if (!businessAccess) {
      setBusinessUpgradeFeature('Agendamento por Link');
      return;
    }
    setIsBookingLinkOpen(true);
  };

  const openOnlineRequestsSafely = () => {
    if (!businessAccess) {
      setBusinessUpgradeFeature('Solicitações Online');
      return;
    }
    setIsOnlineRequestsOpen(true);
  };

  const startOnboardingFromWelcome = async () => {
    setOnboardingWizardStepIndex(0);
    setIsOnboardingWizardOpen(true);
    await handleUpdateSettings({
      onboardingWelcomeSeen: true,
      onboardingStatus: 'in_progress',
      onboardingStep: 0
    });
  };

  const deferOnboardingFromWelcome = async () => {
    setIsOnboardingWizardOpen(false);
    await handleUpdateSettings({
      onboardingWelcomeSeen: true,
      onboardingStatus: 'deferred',
      onboardingStep: 0
    });
  };

  const openOnboardingWizard = async (targetStepId?: OnboardingStepId) => {
    let idx = Math.max(0, Math.min(onboardingSteps.length - 1, settings.onboardingStep || 0));
    if (targetStepId) {
      const matchedIdx = onboardingSteps.indexOf(targetStepId);
      if (matchedIdx >= 0) idx = matchedIdx;
    } else if (settings.onboardingStatus === 'completed') {
      idx = 0;
    }
    setOnboardingWizardStepIndex(idx);
    setIsOnboardingWizardOpen(true);
    await handleUpdateSettings({
      onboardingWelcomeSeen: true,
      onboardingStatus: settings.onboardingStatus === 'completed' ? 'completed' : 'in_progress',
      onboardingStep: idx
    });
  };

  const handleWizardStepChange = async (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(onboardingSteps.length - 1, nextIndex));
    setOnboardingWizardStepIndex(clamped);
    await handleUpdateSettings({
      onboardingStep: clamped
    });
  };

  const deferOnboardingFromWizard = async () => {
    setIsOnboardingWizardOpen(false);
    await handleUpdateSettings({
      onboardingWelcomeSeen: true,
      onboardingStatus: 'deferred',
      onboardingStep: onboardingWizardStepIndex
    });
  };

  const readLocalTourState = (uid: string | null) => {
    if (!uid) return null;
    try {
      const raw = localStorage.getItem(`marqei_tour_state_${uid}`);
      return raw
        ? (JSON.parse(raw) as {
            tourStatus?: 'not_started' | 'in_progress' | 'skipped' | 'completed';
            tourStepIndex?: number;
            tourCompleted?: boolean;
          })
        : null;
    } catch {
      return null;
    }
  };

  const writeLocalTourState = (
    uid: string | null,
    state: {
      tourStatus: 'in_progress' | 'skipped' | 'completed';
      tourStepIndex: number;
      tourCompleted?: boolean;
    }
  ) => {
    if (!uid) return;
    try {
      localStorage.setItem(`marqei_tour_state_${uid}`, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  };

  const persistTourCompletedOnce = async (
    nextStatus: 'skipped' | 'completed',
    stepIndex: number
  ) => {
    writeLocalTourState(currentUid, {
      tourStatus: nextStatus,
      tourStepIndex: stepIndex,
      tourCompleted: true
    });
    const alreadyDone =
      Boolean(settings.tourCompleted) ||
      settings.tourStatus === 'completed' ||
      settings.tourStatus === 'skipped' ||
      tourCompletionSentRef.current;

    setSettings((prev) => ({
      ...prev,
      tourStatus: nextStatus,
      tourStepIndex: stepIndex,
      tourCompleted: true
    }));

    if (!currentUid || alreadyDone) return;
    tourCompletionSentRef.current = true;
    try {
      await MarqeiService.patchSettings(currentUid, { tourCompleted: true }, businessAccess, {
        previousSettings: settings,
        reason: nextStatus === 'completed' ? 'tour-complete' : 'tour-skip'
      });
    } catch (err) {
      tourCompletionSentRef.current = false;
      console.warn('Não foi possível salvar conclusão do tour:', err);
    }
  };

  const startInteractiveTour = async () => {
    const steps = getTourStepsForPlan(businessAccess, isChecklistVisible);
    if (steps.length === 0) return;
    setIsHelpCenterOpen(false);
    setIsOnboardingWizardOpen(false);
    setTourStepIndex(0);
    setIsTourActive(true);
    setActiveTab(steps[0].requiredTab);
    writeLocalTourState(currentUid, {
      tourStatus: 'in_progress',
      tourStepIndex: 0
    });
    setSettings((prev) => ({
      ...prev,
      tourStatus: 'in_progress',
      tourStepIndex: 0
    }));
  };

  const completeOnboardingWizard = async () => {
    const lastIdx = Math.max(0, onboardingSteps.length - 1);
    const localTour = readLocalTourState(currentUid);
    const shouldAutoStartTour =
      !settings.tourCompleted &&
      !localTour?.tourCompleted &&
      settings.tourStatus === 'not_started' &&
      localTour?.tourStatus !== 'completed' &&
      localTour?.tourStatus !== 'skipped';
    setIsOnboardingWizardOpen(false);
    await handleUpdateSettings({
      onboardingWelcomeSeen: true,
      onboardingStatus: 'completed',
      onboardingStep: lastIdx
    });
    if (shouldAutoStartTour) {
      await startInteractiveTour();
    }
  };

  const markBookingLinkShared = async () => {
    if (!settings.bookingLinkShared) {
      await handleUpdateSettings({ bookingLinkShared: true });
    }
  };

  const handleShareBookingLinkAction = async () => {
    if (!businessAccess) {
      setBusinessUpgradeFeature('Agendamento por Link');
      return;
    }
    if (!settings.onlineBookingEnabled || !isValidSlug(settings.bookingSlug || '')) {
      openBookingLinkSafely();
      return;
    }
    const shareUrl = buildBookingUrl(settings.bookingSlug || '', settings.bookingBaseUrl || '');
    if (shareUrl && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showInfoToast('Link de agendamento copiado!');
      } catch {
        // Fallback opens modal
        openBookingLinkSafely();
      }
    }
    await markBookingLinkShared();
  };

  const handleChecklistItemClick = (itemId: ChecklistItemId) => {
    switch (itemId) {
      case 'SERVICES':
        if (services.length === 0) {
          setEditingServiceForModal(null);
          setIsServiceModalOpen(true);
        } else {
          setActiveTab('servicos');
        }
        break;
      case 'PROFESSIONALS':
        openTeamSafely(professionals.length === 0 ? 'create' : 'list', null);
        break;
      case 'BOOKING_LINK_AND_HOURS':
        openBookingLinkSafely();
        break;
      case 'BUSINESS_INFO':
        setIsEditBusinessOpen(true);
        break;
      case 'SHARE_BOOKING_LINK':
        handleShareBookingLinkAction();
        break;
    }
  };

  const handleNextTourStep = () => {
    const nextIdx = tourStepIndex + 1;
    if (nextIdx >= tourSteps.length) {
      void completeInteractiveTour();
      return;
    }
    setTourStepIndex(nextIdx);
    setActiveTab(tourSteps[nextIdx].requiredTab);
    writeLocalTourState(currentUid, {
      tourStatus: 'in_progress',
      tourStepIndex: nextIdx
    });
    setSettings((prev) => ({
      ...prev,
      tourStatus: 'in_progress',
      tourStepIndex: nextIdx
    }));
  };

  const handlePreviousTourStep = () => {
    const prevIdx = Math.max(0, tourStepIndex - 1);
    setTourStepIndex(prevIdx);
    if (tourSteps[prevIdx]) {
      setActiveTab(tourSteps[prevIdx].requiredTab);
    }
    writeLocalTourState(currentUid, {
      tourStatus: 'in_progress',
      tourStepIndex: prevIdx
    });
    setSettings((prev) => ({
      ...prev,
      tourStatus: 'in_progress',
      tourStepIndex: prevIdx
    }));
  };

  const skipInteractiveTour = async () => {
    setIsTourActive(false);
    await persistTourCompletedOnce('skipped', tourStepIndex);
  };

  const completeInteractiveTour = async () => {
    const lastIdx = Math.max(0, tourSteps.length - 1);
    setIsTourActive(false);
    setActiveTab('inicio');
    await persistTourCompletedOnce('completed', lastIdx);
    showInfoToast('Guia concluído! Use o ícone de Ajuda (?) no topo quando quiser rever.');
  };

  const handleReportPixPayment = async () => {
    if (!currentUid) return;
    setSubscription((prev) => ({
      ...prev,
      paymentReported: true,
      paymentReportedAt: Date.now(),
      updatedAt: Date.now()
    }));
    await MarqeiService.reportPixPayment(currentUid);
  };

  // ==================== BUSINESS PLAN HANDLERS ====================
  const handleSaveProfessional = async (profData: {
    id?: string;
    name: string;
    specialty: string;
    phone: string;
    email: string;
    colorHex: string;
    commissionPercent: number;
    active: boolean;
    availableOnline: boolean;
    photoBase64?: string;
  }) => {
    if (!currentUid || !businessAccess) return;
    const targetUid = currentUid;
    const existing = profData.id ? professionals.find((p) => p.id === profData.id) : undefined;
    const saved = await MarqeiService.saveProfessional(
      targetUid,
      {
        ...profData,
        createdAt: existing?.createdAt,
        previousPhotoBase64: existing?.photoBase64
      },
      {
        businessName: settings.businessName || profile.displayName || 'Meu Negócio',
        hasBusinessAccess: businessAccess,
        oldEmail: existing?.email
      }
    );
    setProfessionals((prev) => {
      const next = profData.id
        ? prev.map((p) => (p.id === saved.id ? saved : p))
        : prev.some((p) => p.id === saved.id)
        ? prev
        : [...prev, saved];
      return [...next].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
    });
  };

  const handleDeleteProfessional = async (professionalId: string) => {
    if (!currentUid || !businessAccess) return;
    const targetUid = currentUid;
    const existing = professionals.find((p) => p.id === professionalId);
    setProfessionals((prev) => prev.filter((p) => p.id !== professionalId));
    if (selectedAgendaProfId === professionalId) {
      setSelectedAgendaProfId(null);
    }
    await MarqeiService.deleteProfessional(targetUid, professionalId, existing?.email);
  };

  const handleSaveOnlineBookingConfig = async (config: {
    enabled: boolean;
    autoConfirmOnlineBooking: boolean;
    slug: string;
    workingDays: number[];
    startHour: string;
    endHour: string;
    dayHoursJson?: string;
    slotStepMinutes: number;
    minAdvanceHours: number;
    maxDaysAhead: number;
    baseUrl: string;
  }) => {
    if (!currentUid) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    const targetUid = currentUid;
    let resolvedAccess = businessAccess;
    if (!isSubscriptionLoaded || !resolvedAccess) {
      const resolved = await MarqeiService.resolveBusinessAccessFromServer(targetUid, isAdmin);
      if (resolved.subscription) {
        setSubscription(resolved.subscription);
      }
      setIsSubscriptionLoaded(true);
      resolvedAccess = resolved.hasAccess;
    }
    if (!resolvedAccess) {
      setBusinessUpgradeFeature('Agendamento por Link');
      throw new Error(
        'Seu Plano Business ainda não foi confirmado no servidor. Tente novamente em instantes.'
      );
    }

    const oldSlug = settings.bookingSlug || '';
    const bookingPatch: Partial<BusinessSettings> = {
      onlineBookingEnabled: config.enabled,
      autoConfirmOnlineBooking: config.autoConfirmOnlineBooking,
      bookingSlug: config.slug,
      bookingWorkingDays: formatWorkingDays(config.workingDays),
      bookingStartHour: config.startHour,
      bookingEndHour: config.endHour,
      bookingDayHoursJson:
        config.dayHoursJson !== undefined
          ? config.dayHoursJson
          : settings.bookingDayHoursJson || '',
      bookingSlotStepMinutes: config.slotStepMinutes,
      bookingMinAdvanceHours: config.minAdvanceHours,
      bookingMaxDaysAhead: config.maxDaysAhead,
      bookingBaseUrl: config.baseUrl.trim()
    };
    const changedBookingPatch: Partial<BusinessSettings> = {};
    for (const [k, v] of Object.entries(bookingPatch)) {
      const key = k as keyof BusinessSettings;
      if (!Object.is(settings[key], v)) {
        (changedBookingPatch as Record<string, any>)[key] = v;
      }
    }
    const nextSettings: BusinessSettings = {
      ...settings,
      ...bookingPatch,
      updatedAt: Date.now()
    };

    if (Object.keys(changedBookingPatch).length > 0) {
      await MarqeiService.patchSettings(targetUid, changedBookingPatch, true, {
        previousSettings: settings,
        reason: 'save-booking-config'
      });
    }
    lastMirrorTriggerSigRef.current = `${buildMirrorSettingsSig(nextSettings)}|${mirrorCatalogSig}`;
    let syncMode: 'full' | 'no-day-hours' | 'colors-no-images' | 'legacy-minimal' | 'skipped' = 'full';
    if (oldSlug && oldSlug !== config.slug) {
      syncMode = await MarqeiService.rotatePublicBookingSlug(
        targetUid,
        oldSlug,
        nextSettings,
        services,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { throwOnError: true, products, force: true }
      );
    } else {
      syncMode = await MarqeiService.syncPublicBookingMirror(
        targetUid,
        nextSettings,
        services,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { throwOnError: true, products, force: true, reason: 'save-booking-config' }
      );
      await MarqeiService.syncPublicBookingAvailability(
        targetUid,
        nextSettings,
        appointments,
        blockedTimes,
        professionals,
        onlineBookingRequests,
        { throwOnError: false, force: true }
      );
    }

    setSettings(nextSettings);
    if (!config.enabled) {
      showInfoToast('Configurações salvas. Link desativado.');
    } else if (syncMode === 'legacy-minimal') {
      showInfoToast(
        'Link publicado! Dados básicos atualizados, mas foto e cores foram recusadas pelo servidor.'
      );
    } else if (syncMode === 'colors-no-images') {
      showInfoToast(
        'Link publicado com cores! Apenas as fotos da vitrine não puderam ser enviadas.'
      );
    } else if (syncMode === 'no-day-hours') {
      showInfoToast('Link de agendamento publicado!');
    } else {
      showInfoToast('Link de agendamento ativado e publicado!');
    }
  };

  const handleRotateBookingSlug = async (newSlug: string) => {
    if (!currentUid) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    const targetUid = currentUid;
    let resolvedAccess = businessAccess;
    if (!isSubscriptionLoaded || !resolvedAccess) {
      const resolved = await MarqeiService.resolveBusinessAccessFromServer(targetUid, isAdmin);
      if (resolved.subscription) {
        setSubscription(resolved.subscription);
      }
      setIsSubscriptionLoaded(true);
      resolvedAccess = resolved.hasAccess;
    }
    if (!resolvedAccess) {
      setBusinessUpgradeFeature('Agendamento por Link');
      throw new Error(
        'Seu Plano Business ainda não foi confirmado no servidor. Tente novamente em instantes.'
      );
    }

    const oldSlug = settings.bookingSlug || '';
    const nextSettings: BusinessSettings = {
      ...settings,
      bookingSlug: newSlug,
      updatedAt: Date.now()
    };
    await MarqeiService.patchSettings(targetUid, { bookingSlug: newSlug }, true, {
      previousSettings: settings,
      reason: 'rotate-slug'
    });
    lastMirrorTriggerSigRef.current = `${buildMirrorSettingsSig(nextSettings)}|${mirrorCatalogSig}`;
    const syncMode = await MarqeiService.rotatePublicBookingSlug(
      targetUid,
      oldSlug,
      nextSettings,
      services,
      appointments,
      blockedTimes,
      professionals,
      onlineBookingRequests,
      { throwOnError: true, products, force: true }
    );
    setSettings(nextSettings);
    if (syncMode === 'legacy-minimal') {
      showInfoToast('Novo código publicado com dados básicos!');
    } else if (syncMode === 'colors-no-images') {
      showInfoToast('Novo código publicado com cores!');
    } else {
      showInfoToast('Novo código do link gerado e publicado!');
    }
  };

  const handleApproveBookingRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; message: string }> => {
    const req = onlineBookingRequests.find((r) => r.id === requestId);
    if (!req) return { ok: false, message: 'Solicitação não encontrada.' };
    if (req.status !== 'pendente') {
      return { ok: false, message: 'Esta solicitação já foi processada.' };
    }
    if (!currentUid) return { ok: false, message: 'Usuário não autenticado.' };
    const targetUid = currentUid;

    const isProductOrder = req.requestType === 'product_order';
    const reqProducts = Array.isArray(req.products) ? req.products : [];

    if (!isProductOrder) {
      const conflict = checkAppointmentConflict(
        req.date,
        req.time,
        req.durationMinutes || 30,
        appointments,
        blockedTimes,
        clients,
        undefined,
        req.professionalId
      );
      if (conflict) {
        return { ok: false, message: `Conflito na agenda: ${conflict}` };
      }
    } else if (reqProducts.length === 0) {
      return { ok: false, message: 'Pedido sem produtos vinculados.' };
    }

    let nextProductsState = products;
    const deductMap = new Map<string, number>();
    for (const item of reqProducts) {
      if (item.productId && item.qty > 0) {
        deductMap.set(item.productId, (deductMap.get(item.productId) || 0) + item.qty);
      }
    }
    if (deductMap.size > 0) {
      try {
        nextProductsState = await applyProductStockDeltas(targetUid, deductMap, true);
      } catch (stockErr: any) {
        return {
          ok: false,
          message: stockErr?.message || 'Estoque insuficiente para aprovar esta solicitação.'
        };
      }
    }

    const reqDigits = normalizePhoneForWhatsApp(req.clientPhone);
    const reqNameLower = (req.clientName || '').trim().toLowerCase();

    let matchedClient = clients.find((c) => {
      if (c.archived) return false;
      if (reqDigits && normalizePhoneForWhatsApp(c.phone) === reqDigits) return true;
      return reqNameLower && c.name.trim().toLowerCase() === reqNameLower;
    });

    if (!matchedClient) {
      matchedClient = await MarqeiService.saveClient(targetUid, {
        name: req.clientName.trim() || 'Cliente Online',
        phone: req.clientPhone.trim(),
        type: 'novo',
        notes: isProductOrder
          ? 'Cadastrado via pedido de produto online'
          : 'Cadastrado via agendamento online'
      });
      setClients((prev) =>
        prev.some((c) => c.id === matchedClient!.id) ? prev : [matchedClient!, ...prev]
      );
    }

    const now = Date.now();
    const requestSlug = settings.bookingSlug || req.slug;

    if (isProductOrder) {
      const orderTxId = `order_${req.id}`;
      const orderTotal =
        Number(req.productsTotal) > 0
          ? Number(req.productsTotal)
          : reqProducts.reduce(
              (sum, item) => sum + (Number(item.unitPrice) || 0) * Math.max(1, item.qty || 1),
              0
            ) || Number(req.servicePrice) || 0;
      const orderDescLabels =
        joinAppointmentProductLabels(reqProducts) || req.serviceName || 'Produtos';

      const savedTx = await MarqeiService.saveTransaction(targetUid, {
        id: orderTxId,
        type: 'entrada',
        desc: `Pedido online (${matchedClient.name}) — ${orderDescLabels}`,
        value: orderTotal,
        date: req.date || getTodayIsoDate(),
        clientId: matchedClient.id,
        paymentMethod: 'Online / Retirada',
        appointmentId: orderTxId,
        auto: true,
        createdAt: now,
        clientNameSnapshot: matchedClient.name
      });

      setTransactions((prev) =>
        prev.some((t) => t.id === savedTx.id)
          ? prev.map((t) => (t.id === savedTx.id ? savedTx : t))
          : [savedTx, ...prev]
      );

      const nextRequests = onlineBookingRequests.map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: 'aprovado' as const,
              appointmentId: orderTxId,
              clientId: matchedClient!.id,
              stockDeducted: true,
              updatedAt: now
            }
          : item
      );

      decidedRequestsRef.current.set(req.id, {
        status: 'aprovado',
        appointmentId: orderTxId,
        clientId: matchedClient.id,
        stockDeducted: true,
        updatedAt: now
      });

      setOnlineBookingRequests(nextRequests);

      if (!isSubscriptionLoaded) {
        pendingRequestDecisionsRef.current.set(req.id, {
          slug: requestSlug,
          status: 'aprovado',
          appointmentId: orderTxId,
          clientId: matchedClient.id,
          stockDeducted: true
        });
        pendingMirrorSyncRef.current = true;
      } else if (businessAccess) {
        try {
          await MarqeiService.pushBookingRequestDecision(
            targetUid,
            requestSlug,
            req.id,
            {
              status: 'aprovado',
              appointmentId: orderTxId,
              clientId: matchedClient.id,
              stockDeducted: true
            }
          );
        } finally {
          if (settings.onlineBookingEnabled && nextProductsState !== products) {
            await MarqeiService.syncPublicBookingMirror(
              targetUid,
              settings,
              services,
              appointments,
              blockedTimes,
              professionals,
              nextRequests,
              { products: nextProductsState, reason: 'product-order-stock' }
            );
          }
        }
      }

      return {
        ok: true,
        message: 'Pedido aprovado, estoque atualizado e receita lançada no financeiro!'
      };
    }

    const matchedProf = req.professionalId
      ? professionals.find((p) => p.id === req.professionalId)
      : undefined;

    const servicesJson = encodeAppointmentServices([
      {
        serviceId: req.serviceId || '',
        name: req.serviceName || 'Serviço',
        price: Number(req.servicePrice) || 0,
        durationMinutes: Math.max(5, Number(req.durationMinutes) || 30)
      }
    ]);
    const productsJson = encodeAppointmentProducts(reqProducts);
    const productsTotal =
      Number(req.productsTotal) > 0
        ? Number(req.productsTotal)
        : reqProducts.reduce(
            (sum, item) => sum + (Number(item.unitPrice) || 0) * Math.max(1, item.qty || 1),
            0
          );
    const totalApptValue = (Number(req.servicePrice) || 0) + productsTotal;
    const hasAttachedProducts = reqProducts.length > 0;

    const savedAppt = await MarqeiService.saveAppointment(targetUid, {
      clientId: matchedClient.id,
      clientNameSnapshot: matchedClient.name,
      clientName: matchedClient.name,
      clientPhone: matchedClient.phone || req.clientPhone,
      service: req.serviceName || 'Serviço',
      servicesJson,
      productsJson,
      productsTotal,
      stockDeducted: hasAttachedProducts,
      date: req.date,
      time: req.time,
      duration: Math.max(5, Number(req.durationMinutes) || 30),
      value: totalApptValue,
      status: 'agendado',
      paymentStatus: 'pendente',
      paidValue: 0,
      paidAt: 0,
      notes: req.notes || 'Agendado pelo link público',
      professionalId: matchedProf?.id || req.professionalId || null,
      professionalNameSnapshot: matchedProf?.name || req.professionalName || '',
      commissionPercent: matchedProf ? matchedProf.commissionPercent : null
    });

    const nextAppointments = appointments.some((a) => a.id === savedAppt.id)
      ? appointments
      : [savedAppt, ...appointments];
    const nextRequests = onlineBookingRequests.map((item) =>
      item.id === req.id
        ? {
            ...item,
            status: 'aprovado' as const,
            appointmentId: savedAppt.id,
            clientId: matchedClient!.id,
            stockDeducted: hasAttachedProducts,
            updatedAt: now
          }
        : item
    );

    decidedRequestsRef.current.set(req.id, {
      status: 'aprovado',
      appointmentId: savedAppt.id,
      clientId: matchedClient.id,
      stockDeducted: hasAttachedProducts,
      updatedAt: now
    });

    setAppointments(nextAppointments);
    setOnlineBookingRequests(nextRequests);

    if (!isSubscriptionLoaded) {
      pendingRequestDecisionsRef.current.set(req.id, {
        slug: requestSlug,
        status: 'aprovado',
        appointmentId: savedAppt.id,
        clientId: matchedClient.id,
        stockDeducted: hasAttachedProducts
      });
      pendingMirrorSyncRef.current = true;
    } else if (businessAccess) {
      try {
        await MarqeiService.pushBookingRequestDecision(
          targetUid,
          requestSlug,
          req.id,
          {
            status: 'aprovado',
            appointmentId: savedAppt.id,
            clientId: matchedClient.id,
            ...(hasAttachedProducts ? { stockDeducted: true } : {})
          }
        );
      } finally {
        await MarqeiService.syncPublicBookingAvailability(
          targetUid,
          settings,
          nextAppointments,
          blockedTimes,
          professionals,
          nextRequests
        );
      }
    }

    return {
      ok: true,
      message: hasAttachedProducts
        ? 'Agendamento aprovado com produtos e adicionado na agenda!'
        : 'Agendamento aprovado e adicionado na agenda!'
    };
  };

  const handleRejectBookingRequest = async (requestId: string, reason?: string) => {
    const req = onlineBookingRequests.find((r) => r.id === requestId);
    if (!req) return;
    if (!currentUid) return;
    const targetUid = currentUid;
    const now = Date.now();
    const nextRequests = onlineBookingRequests.map((item) =>
      item.id === req.id
        ? {
            ...item,
            status: 'recusado' as const,
            rejectionReason: reason || null,
            updatedAt: now
          }
        : item
    );

    decidedRequestsRef.current.set(req.id, {
      status: 'recusado',
      rejectionReason: reason || null,
      updatedAt: now
    });

    setOnlineBookingRequests(nextRequests);

    const requestSlug = settings.bookingSlug || req.slug;
    if (!isSubscriptionLoaded) {
      pendingRequestDecisionsRef.current.set(req.id, {
        slug: requestSlug,
        status: 'recusado',
        rejectionReason: reason || null
      });
      pendingMirrorSyncRef.current = true;
    } else if (businessAccess) {
      try {
        await MarqeiService.pushBookingRequestDecision(
          targetUid,
          requestSlug,
          req.id,
          {
            status: 'recusado',
            rejectionReason: reason || null
          }
        );
      } finally {
        await MarqeiService.syncPublicBookingAvailability(
          targetUid,
          settings,
          appointments,
          blockedTimes,
          professionals,
          nextRequests
        );
      }
    }
  };

  const handleAdminGrantPlanAccess = async (
    targetUserId: string,
    params: {
      tier: 'individual' | 'business';
      isTrial: boolean;
      days: number | null;
      isLifetime: boolean;
      notes?: string;
    }
  ) => {
    await MarqeiService.adminGrantPlanAccess(targetUserId, params);
  };

  const handleAdminSuspendSubscription = async (targetUserId: string, notes?: string) => {
    await MarqeiService.adminSuspendSubscription(targetUserId, notes);
  };

  const handleAdminUpdateSubscriptionNotes = async (targetUserId: string, notes: string) => {
    await MarqeiService.adminUpdateSubscriptionNotes(targetUserId, notes);
  };

  const handleAdminDeleteSubscriptionRecord = async (targetUserId: string) => {
    await MarqeiService.adminDeleteSubscriptionRecord(targetUserId);
  };

  const handleRefreshAccess = async () => {
    if (!currentUid) return;
    const latest = await MarqeiService.getSubscriptionOnce(currentUid);
    if (latest) {
      setSubscription(latest);
    }
  };

  const handleUpdateAppConfig = async (config: AppConfigPayment) => {
    setAppConfig(config);
    await MarqeiService.updateAppConfig(config);
  };

  if (publicBookingSlug) {
    return <PublicBookingView slug={publicBookingSlug} />;
  }

  if (isAuthLoading || (isAuthenticated && currentUid && isFirebaseLive && !isSubscriptionLoaded && !isAdmin)) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] flex flex-col items-center justify-center p-6">
        <div className="w-10 h-10 rounded-full border-3 border-[#FFEAD5] border-t-[#FF6B00] animate-spin" />
        <p className="text-xs font-medium text-[#4A4A56] mt-3">Carregando MARQEI...</p>
      </div>
    );
  }

  if (!isAuthenticated || !currentUid) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  if (activeStaffWorkspace) {
    return (
      <>
        <StaffModeView
          activeWorkspace={activeStaffWorkspace}
          allWorkspaces={staffWorkspaces}
          appointments={staffAppointments}
          blockedTimes={staffBlockedTimes}
          settings={staffSettings}
          professional={staffProfessional}
          userEmail={profile.email}
          isSyncing={isStaffSyncing}
          workspaceError={staffWorkspaceError}
          onSelectWorkspace={enterStaffWorkspace}
          onExitToPersonalAccount={exitStaffWorkspaceToPersonal}
          onSignOut={handleLogout}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!isSubscriptionAccessAllowed(subscription, isAdmin)) {
    return (
      <>
        <ErrorPopupToast
          message={staffBannerNotice}
          onClose={() => setStaffBannerNotice('')}
        />
        <BlockedAccessView
          subscription={subscription}
          appConfig={appConfig}
          userEmail={profile.email}
          staffWorkspaces={staffWorkspaces}
          onEnterStaffWorkspace={enterStaffWorkspace}
          onReportPayment={handleReportPixPayment}
          onRefreshAccess={handleRefreshAccess}
          onLogout={handleLogout}
        />
      </>
    );
  }

  const canToggleRole = isAdmin;
  const pendingOnlineRequestsCount = businessAccess
    ? onlineBookingRequests.filter((r) => r.status === 'pendente').length
    : 0;
  const isBusinessTrial = isBusinessTrialActive(subscription);
  const trialDaysRemaining = isTrialActive(subscription)
    ? getRemainingTrialDays(subscription)
    : null;

  const staffPrefKey = currentUid ? `marqei_staff_pref_${currentUid}` : '';
  const savedStaffPref = staffPrefKey ? localStorage.getItem(staffPrefKey) : null;
  const willAutoRestoreStaff = Boolean(
    savedStaffPref &&
      savedStaffPref !== 'PERSONAL' &&
      staffWorkspaces.some((l) => l.docId === savedStaffPref)
  );
  const hasOwnOwnerData =
    appointments.length > 0 ||
    clients.length > 0 ||
    services.length > 0 ||
    transactions.length > 0 ||
    professionals.length > 0 ||
    Boolean(settings.onboardingWelcomeSeen) ||
    hasCustomizedBusinessInfo(settings);
  const willAutoEnterStaff =
    staffWorkspaces.length === 1 &&
    !savedStaffPref &&
    !isSubscriptionActive(subscription) &&
    !isAdmin &&
    !hasOwnOwnerData;

  const initialSyncReady = !isFirebaseLive || (isSettingsLoaded && isStaffInvitesLoaded);
  const shouldShowWelcomeScreen =
    initialSyncReady &&
    !activeStaffWorkspace &&
    !willAutoRestoreStaff &&
    !willAutoEnterStaff &&
    !settings.onboardingWelcomeSeen &&
    !isOnboardingWizardOpen;

  const welcomePlanBadgeText =
    isBusinessTrial && trialDaysRemaining !== null
      ? `Teste Business • ${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'dia' : 'dias'}`
      : businessAccess
      ? 'Plano Business Ativo'
      : subscription.status === 'trial' && trialDaysRemaining !== null
      ? `Plano Individual • ${trialDaysRemaining} ${trialDaysRemaining === 1 ? 'dia' : 'dias'} de teste`
      : 'Plano Individual';

  return (
    <div className="min-h-screen bg-[#F6F6F8] text-[#0F0F12] flex flex-col selection:bg-[#FF7A1A] selection:text-white">
      <ErrorPopupToast
        message={staffBannerNotice}
        onClose={() => setStaffBannerNotice('')}
      />

      {infoNotice && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-md pointer-events-auto">
          <div className="bg-[#0F0F12] text-white rounded-2xl px-4 py-3 shadow-xl border border-white/10 flex items-center justify-between gap-3 text-xs font-semibold">
            <span>{infoNotice}</span>
            <button
              type="button"
              onClick={() => setInfoNotice('')}
              className="text-white/70 hover:text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      <MobileHeader
        profile={profile}
        subtitle={settings.businessSubtitle}
        businessLogoBase64={settings.businessLogoBase64}
        notificationsEnabled={settings.notificationsEnabled}
        currentRole={currentRole}
        canToggleRole={canToggleRole}
        isAdmin={isAdmin}
        trialDaysRemaining={trialDaysRemaining}
        isBusinessTrial={isBusinessTrial}
        pendingOnlineRequestsCount={pendingOnlineRequestsCount}
        staffWorkspaceCount={staffWorkspaces.length}
        onSwitchToStaffMode={() => {
          if (staffWorkspaces[0]) enterStaffWorkspace(staffWorkspaces[0]);
        }}
        onEditBusiness={() => setIsEditBusinessOpen(true)}
        onOpenOwnerPanel={() => {
          if (isAdmin) setIsOwnerPanelOpen(true);
        }}
        onOpenPix={() => {
          setPixInitialTier('individual');
          setIsPixModalOpen(true);
        }}
        onOpenOnlineRequests={openOnlineRequestsSafely}
        onOpenHelpCenter={() => setIsHelpCenterOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onManualSync={isFirebaseLive && currentUid ? handleManualSync : undefined}
        isManualSyncing={isManualSyncing}
        onOpenSyncModal={isAdmin ? () => setIsSyncModalOpen(true) : undefined}
        onToggleRole={handleToggleRole}
        onLogout={handleLogout}
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-4 sm:py-6">
        {activeTab === 'inicio' && (
          <HomeDashboardView
            currentRole={currentRole}
            appointments={appointments}
            clients={clients}
            transactions={transactions}
            pendingOnlineRequestsCount={pendingOnlineRequestsCount}
            onOpenOnlineBookingRequests={openOnlineRequestsSafely}
            checklistState={checklistState}
            onChecklistItemClick={handleChecklistItemClick}
            onResumeOnboardingWizard={() => openOnboardingWizard()}
            onDismissChecklist={() => handleUpdateSettings({ checklistDismissed: true })}
            onOpenBusinessUpgrade={() => setBusinessUpgradeFeature('Agendamento por Link e Equipe')}
            onNavigateToTab={setActiveTab}
            onOpenActions={() => setIsActionsModalOpen(true)}
            onOpenNewTransaction={() => {
              setEditingTransaction(null);
              setIsNewTxModalOpen(true);
            }}
            onOpenServiceStats={() => setIsServiceStatsOpen(true)}
            onSelectAppointment={(app) => {
              setSelectedAppointment(app);
              setIsDetailModalOpen(true);
            }}
            onSelectClient={(client) => {
              setSelectedClientDetail(client);
              setIsClientDetailOpen(true);
            }}
          />
        )}

        {activeTab === 'agenda' && (
          <MobileAgendaView
            appointments={appointments}
            blockedTimes={blockedTimes}
            clients={clients}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            hasBusinessAccess={businessAccess}
            professionals={professionals}
            selectedProfessionalId={selectedAgendaProfId}
            onSelectProfessional={setSelectedAgendaProfId}
            pendingOnlineRequestsCount={pendingOnlineRequestsCount}
            onOpenOnlineBookingRequests={openOnlineRequestsSafely}
            onOpenNewAppointment={(initialHour) => {
              setEditingAppointment(null);
              setPreselectedClientId(undefined);
              setInitialAppointmentTime(initialHour);
              setIsAppointmentModalOpen(true);
            }}
            onOpenBlockModal={() => setIsBlockModalOpen(true)}
            onSelectAppointment={(app) => {
              setSelectedAppointment(app);
              setIsDetailModalOpen(true);
            }}
            onDeleteBlockedTime={handleDeleteBlockedTime}
          />
        )}

        {activeTab === 'financeiro' && (
          <MobileFinancialView
            currentRole={currentRole}
            transactions={transactions}
            clients={clients}
            hasBusinessAccess={businessAccess}
            appointments={appointments}
            professionals={professionals}
            onOpenNewTransaction={() => {
              setEditingTransaction(null);
              setIsNewTxModalOpen(true);
            }}
            onSelectTransaction={(tx) => {
              setEditingTransaction(tx);
              setIsNewTxModalOpen(true);
            }}
          />
        )}

        {activeTab === 'clientes' && (
          <MobileClientsView
            clients={clients}
            appointments={appointments}
            onOpenNewClient={() => {
              setEditingClient(null);
              setPrefillContact(null);
              setIsClientModalOpen(true);
            }}
            onSelectClient={(client) => {
              setSelectedClientDetail(client);
              setIsClientDetailOpen(true);
            }}
            onRestoreClient={handleRestoreClient}
            onImportContact={(name, phone) => {
              setEditingClient(null);
              setPrefillContact({ name, phone });
              setIsClientModalOpen(true);
            }}
          />
        )}

        {activeTab === 'servicos' && (
          <ServicesView
            services={services}
            onSaveService={handleSaveService}
            onDeleteService={handleDeleteService}
            onOpenStats={() => setIsServiceStatsOpen(true)}
            onBack={() => setActiveTab('inicio')}
          />
        )}
      </main>

      <BottomNavBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenActions={() => setIsActionsModalOpen(true)}
        currentRole={currentRole}
      />

      <ActionsModal
        isOpen={isActionsModalOpen}
        onClose={() => setIsActionsModalOpen(false)}
        currentRole={currentRole}
        hasBusinessAccess={businessAccess}
        onlineBookingEnabled={settings.onlineBookingEnabled}
        pendingOnlineRequestsCount={pendingOnlineRequestsCount}
        isAdmin={isAdmin}
        onOpenNewAppointment={() => {
          setEditingAppointment(null);
          setPreselectedClientId(undefined);
          setInitialAppointmentTime(undefined);
          setIsAppointmentModalOpen(true);
        }}
        onOpenNewClient={() => {
          setEditingClient(null);
          setPrefillContact(null);
          setIsClientModalOpen(true);
        }}
        onOpenNewTransaction={() => {
          setEditingTransaction(null);
          setIsNewTxModalOpen(true);
        }}
        onOpenServices={() => setActiveTab('servicos')}
        onOpenBlockTime={() => setIsBlockModalOpen(true)}
        onOpenInventory={() => setIsInventoryOpen(true)}
        onOpenClients={() => setActiveTab('clientes')}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenBookingLink={openBookingLinkSafely}
        onOpenOnlineBookingRequests={openOnlineRequestsSafely}
        onOpenTeam={() => openTeamSafely('list', null)}
        onOpenPixSubscription={() => {
          setPixInitialTier('individual');
          setIsPixModalOpen(true);
        }}
        onRequireBusinessUpgrade={(featureName) => setBusinessUpgradeFeature(featureName)}
        onOpenOwnerPanel={() => {
          if (isAdmin) setIsOwnerPanelOpen(true);
        }}
      />

      {isAdmin && (
        <OwnerPanelModal
          isOpen={isOwnerPanelOpen}
          onClose={() => setIsOwnerPanelOpen(false)}
          currentRole={currentRole}
          isAdmin={isAdmin}
          settings={settings}
          subscription={subscription}
          appConfig={appConfig}
          allSubscriptions={allSubscriptions}
          onUpdateSettings={handleUpdateSettings}
          onReportPayment={handleReportPixPayment}
          onAdminGrantPlanAccess={handleAdminGrantPlanAccess}
          onAdminSuspendSubscription={handleAdminSuspendSubscription}
          onAdminUpdateSubscriptionNotes={handleAdminUpdateSubscriptionNotes}
          onAdminDeleteSubscriptionRecord={handleAdminDeleteSubscriptionRecord}
          onUpdateAppConfig={handleUpdateAppConfig}
          onToggleRole={handleToggleRole}
        />
      )}

      <AppointmentModal
        isOpen={isAppointmentModalOpen}
        onClose={() => {
          setIsAppointmentModalOpen(false);
          setEditingAppointment(null);
        }}
        clients={clients}
        services={services}
        products={products}
        appointments={appointments}
        blockedTimes={blockedTimes}
        selectedDate={selectedDate}
        initialTime={initialAppointmentTime}
        preselectedClientId={preselectedClientId}
        editingAppointment={editingAppointment}
        hasBusinessAccess={businessAccess}
        professionals={professionals}
        onSave={handleSaveAppointment}
        onOpenNewClient={() => {
          setEditingClient(null);
          setPrefillContact(null);
          setIsClientModalOpen(true);
        }}
        onOpenManageServices={() => setActiveTab('servicos')}
      />

      <AppointmentDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        appointment={selectedAppointment}
        allAppointments={appointments}
        client={clients.find(
          (c) =>
            c.id === selectedAppointment?.clientId ||
            (selectedAppointment?.clientNameSnapshot &&
              c.name.toLowerCase() === selectedAppointment.clientNameSnapshot.toLowerCase())
        )}
        staffName={settings.businessName || profile.displayName}
        products={products}
        professionals={professionals}
        hasBusinessAccess={businessAccess}
        onEditAppointment={(appt) => {
          setEditingAppointment(appt);
          setIsAppointmentModalOpen(true);
        }}
        onFinalizeOnly={handleFinalizeOnly}
        onReopenAppointment={handleReopenAppointment}
        onCancelAppointment={handleCancelAppointment}
        onCloseAccount={handleCloseAccount}
        onRegisterPartialPayment={handleRegisterPartialPayment}
        onRegisterProductUse={handleRegisterProductUse}
        onViewClient={(clientObj) => {
          setSelectedClientDetail(clientObj);
          setIsClientDetailOpen(true);
        }}
      />

      <ClientModal
        isOpen={isClientModalOpen}
        onClose={() => {
          setIsClientModalOpen(false);
          setEditingClient(null);
          setPrefillContact(null);
        }}
        editingClient={editingClient}
        prefillContact={prefillContact}
        onSave={handleSaveClient}
      />

      <ClientDetailSheet
        isOpen={isClientDetailOpen}
        onClose={() => setIsClientDetailOpen(false)}
        client={selectedClientDetail}
        appointments={appointments}
        transactions={transactions}
        onEditClient={(clientObj) => {
          setIsClientDetailOpen(false);
          setEditingClient(clientObj);
          setIsClientModalOpen(true);
        }}
        onNewAppointmentForClient={(clientObj) => {
          setIsClientDetailOpen(false);
          setEditingAppointment(null);
          setPreselectedClientId(clientObj.id);
          setIsAppointmentModalOpen(true);
        }}
        onSelectAppointment={(appt) => {
          setIsClientDetailOpen(false);
          setSelectedAppointment(appt);
          setIsDetailModalOpen(true);
        }}
        onArchiveClient={handleArchiveClient}
        onRestoreClient={handleRestoreClient}
        onDeleteClient={handleDeleteClient}
      />

      <NewTransactionModal
        isOpen={isNewTxModalOpen}
        onClose={() => {
          setIsNewTxModalOpen(false);
          setEditingTransaction(null);
        }}
        clients={clients}
        editingTransaction={editingTransaction}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      <InventoryModal
        isOpen={isInventoryOpen}
        onClose={() => setIsInventoryOpen(false)}
        products={products}
        clients={clients}
        onSaveProduct={handleSaveProduct}
        onDeleteProduct={handleDeleteProduct}
        onQuickProductSale={handleQuickProductSale}
      />

      <BlockTimeModal
        isOpen={isBlockModalOpen}
        onClose={() => setIsBlockModalOpen(false)}
        initialDate={selectedDate}
        blockedTimes={blockedTimes}
        onSaveBlock={handleSaveBlockedTime}
        onDeleteBlock={handleDeleteBlockedTime}
      />

      <ServiceStatsModal
        isOpen={isServiceStatsOpen}
        onClose={() => setIsServiceStatsOpen(false)}
        appointments={appointments}
      />

      <NotificationSettingsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        settings={settings}
        onSaveSettings={handleUpdateSettings}
      />

      <EditBusinessModal
        isOpen={isEditBusinessOpen}
        onClose={() => setIsEditBusinessOpen(false)}
        settings={settings}
        onSave={handleUpdateSettings}
      />

      {isAdmin && (
        <FirebaseSyncModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          isFirebaseLive={isFirebaseLive}
          onSaveApiKey={handleSaveApiKey}
        />
      )}

      <EquipeModal
        isOpen={isEquipeOpen && businessAccess}
        onClose={() => {
          setIsEquipeOpen(false);
          setEquipeInitialMode('list');
          setEquipeInitialProf(null);
        }}
        professionals={professionals}
        initialFormMode={equipeInitialMode}
        initialProfessional={equipeInitialProf}
        onSaveProfessional={handleSaveProfessional}
        onDeleteProfessional={handleDeleteProfessional}
      />

      <BookingLinkModal
        isOpen={isBookingLinkOpen && businessAccess}
        onClose={() => setIsBookingLinkOpen(false)}
        settings={settings}
        userUid={currentUid}
        pendingRequestsCount={pendingOnlineRequestsCount}
        onOpenRequests={openOnlineRequestsSafely}
        onSaveConfig={handleSaveOnlineBookingConfig}
        onRotateSlug={handleRotateBookingSlug}
        onLinkShared={markBookingLinkShared}
        onOpenEditBusiness={() => setIsEditBusinessOpen(true)}
      />

      <OnlineBookingRequestsModal
        isOpen={isOnlineRequestsOpen && businessAccess}
        onClose={() => setIsOnlineRequestsOpen(false)}
        requests={onlineBookingRequests}
        businessName={settings.businessName || profile.displayName}
        onlineBookingEnabled={settings.onlineBookingEnabled}
        autoConfirmOnlineBooking={Boolean(settings.autoConfirmOnlineBooking)}
        appointments={appointments}
        blockedTimes={blockedTimes}
        clients={clients}
        professionals={professionals}
        products={products}
        onOpenLinkSettings={openBookingLinkSafely}
        onApproveRequest={handleApproveBookingRequest}
        onRejectRequest={handleRejectBookingRequest}
      />

      <PixSubscriptionModal
        isOpen={isPixModalOpen}
        onClose={() => setIsPixModalOpen(false)}
        subscription={subscription}
        appConfig={appConfig}
        userEmail={profile.email}
        initialTier={pixInitialTier}
        onReportPayment={handleReportPixPayment}
      />

      <BusinessUpgradeModal
        isOpen={Boolean(businessUpgradeFeature)}
        featureName={businessUpgradeFeature || 'Recurso Business'}
        onClose={() => setBusinessUpgradeFeature(null)}
        onOpenBusinessPix={() => {
          setBusinessUpgradeFeature(null);
          setPixInitialTier('business');
          setIsPixModalOpen(true);
        }}
      />

      {shouldShowWelcomeScreen && (
        <OnboardingWelcomeView
          userDisplayName={profile.displayName || settings.businessName}
          hasBusinessAccess={businessAccess}
          planBadgeText={welcomePlanBadgeText}
          onStartConfiguration={startOnboardingFromWelcome}
          onDeferConfiguration={deferOnboardingFromWelcome}
        />
      )}

      <OnboardingWizardModal
        isOpen={isOnboardingWizardOpen}
        hasBusinessAccess={businessAccess}
        steps={onboardingSteps}
        currentStepIndex={onboardingWizardStepIndex}
        settings={settings}
        services={services}
        professionals={professionals}
        onStepChange={handleWizardStepChange}
        onAddOrEditService={(srv) => {
          setEditingServiceForModal(srv);
          setIsServiceModalOpen(true);
        }}
        onAddOrEditProfessional={(prof) =>
          openTeamSafely(prof ? 'edit' : 'create', prof)
        }
        onOpenBusinessProfileEditor={() => setIsEditBusinessOpen(true)}
        onOpenBookingLinkConfigurator={openBookingLinkSafely}
        onShareBookingLink={handleShareBookingLinkAction}
        onOpenBusinessUpgrade={(featureName) => setBusinessUpgradeFeature(featureName)}
        onDefer={deferOnboardingFromWizard}
        onComplete={completeOnboardingWizard}
      />

      <ServiceModal
        isOpen={isServiceModalOpen}
        editingService={editingServiceForModal}
        onClose={() => {
          setIsServiceModalOpen(false);
          setEditingServiceForModal(null);
        }}
        onSaveService={handleSaveService}
      />

      <HelpCenterModal
        isOpen={isHelpCenterOpen}
        hasBusinessAccess={businessAccess}
        isBusinessTrial={isBusinessTrial}
        remainingTrialDays={trialDaysRemaining}
        checklistState={checklistState}
        onClose={() => setIsHelpCenterOpen(false)}
        onStartTour={startInteractiveTour}
        onOpenOnboardingWizard={() => {
          setIsHelpCenterOpen(false);
          openOnboardingWizard();
        }}
        onOpenBusinessUpgrade={(featureName) => setBusinessUpgradeFeature(featureName)}
      />

      <ProductTourOverlay
        isActive={isTourActive}
        steps={tourSteps}
        currentStepIndex={tourStepIndex}
        onNext={handleNextTourStep}
        onPrevious={handlePreviousTourStep}
        onSkip={skipInteractiveTour}
        onComplete={completeInteractiveTour}
      />

      <OfflineIndicator />
    </div>
  );
}
