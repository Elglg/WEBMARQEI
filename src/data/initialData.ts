import {
  UserBusinessProfile,
  BusinessSettings,
  SubscriptionData,
  AppConfigPayment,
  Transaction
} from '../types/marqei';

export type { Transaction };

export const INITIAL_USER_PROFILE: UserBusinessProfile = {
  id: '',
  displayName: 'Meu Negócio',
  email: '',
  role: 'dono',
  photoUrl: '',
  updatedAt: 0
};

export const INITIAL_SETTINGS: BusinessSettings = {
  id: 1,
  businessName: 'Meu Negócio',
  businessSubtitle: 'Você está no seu painel de clientes',
  notificationsEnabled: true,
  reminderMinutesBefore: 30,
  notifyUpcomingReminder: true,
  notifyCancelledAppointments: true,
  notifyClientArrived: true,
  notifyClientBirthday: true,
  notifyNewClient: true,
  notifyOnlineBookingRequest: true,
  businessLogoBase64: '',
  primaryColorHex: '',
  secondaryColorHex: '',
  backgroundColorHex: '',
  coverPhotoBase64: '',
  businessAddress: '',
  businessWhatsapp: '',
  businessInstagram: '',
  galleryPhotosJson: '',
  updatedAt: 0,
  onlineBookingEnabled: false,
  autoConfirmOnlineBooking: false,
  bookingSlug: '',
  bookingWorkingDays: '1,2,3,4,5,6',
  bookingStartHour: '08:00',
  bookingEndHour: '19:00',
  bookingDayHoursJson: '',
  bookingSlotStepMinutes: 30,
  bookingMinAdvanceHours: 2,
  bookingMaxDaysAhead: 30,
  bookingBaseUrl: '',
  onboardingWelcomeSeen: false,
  onboardingStatus: 'not_started',
  onboardingStep: 0,
  bookingLinkShared: false,
  tourStatus: 'not_started',
  tourStepIndex: 0,
  checklistDismissed: false
};

export const INITIAL_APP_CONFIG: AppConfigPayment = {
  monthlyPrice: 29.9,
  yearlyPrice: 197.0,
  businessMonthlyPrice: 49.9,
  businessYearlyPrice: 397.0,
  trialDays: 7,
  pixKey: '',
  pixKeyType: 'Pix',
  beneficiaryName: 'MARQEI',
  beneficiaryCity: 'SAO PAULO',
  supportWhatsApp: '',
  instructions:
    'Após fazer a transferência Pix pelo app do seu banco, envie o comprovante para ativação rápida do seu acesso.',
  updatedAt: 0
};

export const INITIAL_SUBSCRIPTION: SubscriptionData = {
  userId: '',
  userEmail: '',
  userName: 'Meu Negócio',
  status: 'trial',
  planType: 'trial',
  trialStartDate: 0,
  trialEndDate: 0,
  validUntil: 0,
  paymentReported: false,
  notes: '',
  updatedAt: 0
};
