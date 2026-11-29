import {
  UserBusinessProfile,
  Client,
  Appointment,
  ServiceItem,
  BusinessSettings,
  SubscriptionData,
  AppConfigPayment,
  Transaction,
  Product,
  BlockedTime,
  Professional,
  OnlineBookingRequest
} from '../types/marqei';

export type { Transaction };

export const INITIAL_USER_PROFILE: UserBusinessProfile = {
  id: 'demo-owner-uid',
  displayName: 'Meu Negócio',
  email: 'demo@marqei.com',
  role: 'dono',
  photoUrl: '',
  updatedAt: 1793978164209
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
  updatedAt: 0,
  onlineBookingEnabled: false,
  bookingSlug: '',
  bookingWorkingDays: '1,2,3,4,5,6',
  bookingStartHour: '08:00',
  bookingEndHour: '19:00',
  bookingSlotStepMinutes: 30,
  bookingMinAdvanceHours: 2,
  bookingMaxDaysAhead: 30,
  bookingBaseUrl: ''
};

export const INITIAL_APP_CONFIG: AppConfigPayment = {
  monthlyPrice: 29.9,
  yearlyPrice: 197.0,
  businessMonthlyPrice: 49.9,
  businessYearlyPrice: 397.0,
  trialDays: 7,
  pixKey: 'becca2julia@gmail.com',
  pixKeyType: 'E-mail',
  beneficiaryName: 'MARQEI',
  beneficiaryCity: 'SAO PAULO',
  supportWhatsApp: '5511999999999',
  instructions:
    'Após fazer a transferência Pix pelo app do seu banco, envie o comprovante no WhatsApp para ativação rápida do seu acesso.',
  updatedAt: 1793635956798
};

export const INITIAL_SUBSCRIPTION: SubscriptionData = {
  userId: 'demo-owner-uid',
  userEmail: 'demo@marqei.com',
  userName: 'Meu Negócio',
  status: 'active',
  planType: 'business_mensal',
  trialStartDate: Date.now() - 5 * 86400000,
  trialEndDate: Date.now() + 2 * 86400000,
  validUntil: Date.now() + 25 * 86400000,
  paymentReported: false,
  notes: 'Modo Demonstração (Business)',
  updatedAt: Date.now()
};

export const DEMO_SERVICES: ServiceItem[] = [
  { id: 'srv_manicure', name: 'Manicure', price: 35, durationMinutes: 40, duration: 40, updatedAt: Date.now() },
  { id: 'srv_pedicure', name: 'Pedicure', price: 35, durationMinutes: 40, duration: 40, updatedAt: Date.now() },
  { id: 'srv_manicure_pedicure', name: 'Manicure + Pedicure', price: 55, durationMinutes: 75, duration: 75, updatedAt: Date.now() },
  { id: 'srv_alongamento_gel', name: 'Alongamento em Gel', price: 120, durationMinutes: 120, duration: 120, updatedAt: Date.now() }
];

export const DEMO_CLIENTS: Client[] = [
  {
    id: 'c-elaine',
    name: 'Elaine',
    phone: '+55 31 99876-5432',
    birthday: '14/08',
    type: 'recorrente',
    customSince: '2026-09-01',
    customLastVisit: '2026-10-17',
    notes: 'Cliente fiel. Faz manutenção de gel e pedicure.',
    archived: false,
    createdAt: 1791000000000,
    updatedAt: 1793750904809
  },
  {
    id: 'c-cristina',
    name: 'Cristina',
    phone: '+55 31 98765-1122',
    birthday: '22/03',
    type: 'recorrente',
    customSince: '2026-09-10',
    customLastVisit: '2026-10-16',
    notes: 'Pedicure quinzenal.',
    archived: false,
    createdAt: 1791200000000,
    updatedAt: 1793750485329
  },
  {
    id: 'c-valeria',
    name: 'Valéria',
    phone: '+55 31 97654-3344',
    birthday: '09/11',
    type: 'novo',
    customSince: '2026-08-15',
    customLastVisit: '2026-10-16',
    notes: 'Prefere pagar em dinheiro.',
    archived: false,
    createdAt: 1791100000000,
    updatedAt: 1793700000000
  }
];

export const DEMO_TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-saida-descartaveis',
    type: 'saida',
    desc: 'Compra de esmaltes e descartáveis',
    value: 70,
    date: new Date().toISOString().split('T')[0],
    clientId: null,
    paymentMethod: 'Pix',
    appointmentId: null,
    auto: false,
    createdAt: Date.now(),
    clientNameSnapshot: 'Fornecedor'
  }
];

export const DEMO_PRODUCTS: Product[] = [
  { id: 'prod-1', name: 'Esmalte em Gel Nude', qty: 4, minQty: 2, cost: 18.5, price: 0 },
  { id: 'prod-2', name: 'Lixa Descartável (Pct 50)', qty: 1, minQty: 2, cost: 12.0, price: 0 }
];

export const DEMO_PROFESSIONALS: Professional[] = [
  {
    id: 'prof-demo-1',
    name: 'Ana Paula',
    specialty: 'Nail Designer',
    phone: '31 99988-1122',
    colorHex: '#FF6B00',
    commissionPercent: 40,
    active: true,
    availableOnline: true,
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now()
  }
];

export const DEMO_BOOKING_REQUESTS: OnlineBookingRequest[] = [];
export const DEMO_BLOCKED_TIMES: BlockedTime[] = [];
export const INITIAL_SERVICES: ServiceItem[] = [];
export const INITIAL_CLIENTS: Client[] = [];
export const INITIAL_TRANSACTIONS: Transaction[] = [];
export const INITIAL_APPOINTMENTS: Appointment[] = [];
