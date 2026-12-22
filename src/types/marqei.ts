/**
 * Tipos e Modelos de Dados Oficiais do MARQEI
 * 100% compatíveis com o Cloud Firestore do aplicativo Android (Elglg/painel-MARQEI).
 */

export type UserRole = 'dono' | 'profissional';

export interface UserBusinessProfile {
  id?: string;
  displayName: string;
  email: string;
  role: UserRole;
  photoUrl?: string;
  updatedAt: number;
}

export type AppointmentStatus = 'agendado' | 'confirmado' | 'pendente' | 'concluido' | 'cancelado';
export type PaymentStatus = 'pendente' | 'pago' | 'parcial';

export interface AppointmentServiceEntry {
  serviceId: string;
  name: string;
  price: number;
  durationMinutes: number;
}

export interface AppointmentProductEntry {
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
}

export interface Appointment {
  id: string;
  clientId: string;
  clientName?: string;
  clientNameSnapshot?: string;
  clientPhone?: string;
  service: string;
  servicesJson?: string;
  productsJson?: string;
  productsTotal?: number;
  stockDeducted?: boolean;
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:mm"
  duration: number; // minutos
  value: number;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  paidValue: number;
  paidAt: number;
  paymentMethod?: 'Pix' | 'Dinheiro' | 'Cartão' | 'Boleto';
  transId?: string;
  recurringFrom?: string;
  notes?: string;
  ownerUid?: string;
  createdAt: number;
  updatedAt: number;
  // Plano Business (Equipe & Comissões)
  professionalId?: string | null;
  professionalNameSnapshot?: string;
  commissionPercent?: number | null;
}

export type ClientType = 'novo' | 'recorrente' | 'frequente' | 'inativo';

export interface Client {
  id: string;
  name: string;
  phone: string;
  birthday?: string; // "YYYY-MM-DD" ou "DD/MM"
  type: ClientType;
  customSince?: string; // "YYYY-MM-DD"
  customLastVisit?: string; // "YYYY-MM-DD"
  notes?: string;
  archived?: boolean;
  archivedAt?: number | null;
  ownerUid?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  duration?: number; // Compatibilidade legada Web
  description?: string;
  category?: string;
  photoBase64?: string;
  ownerUid?: string;
  updatedAt?: number;
}

export type PaymentMethod = 'Pix' | 'Dinheiro' | 'Cartão' | 'Boleto';

export interface Transaction {
  id: string;
  type: 'entrada' | 'saida';
  desc: string;
  value: number;
  date: string; // "YYYY-MM-DD"
  clientId?: string | null;
  paymentMethod?: PaymentMethod | 'Online / Retirada' | null;
  appointmentId?: string | null;
  auto?: boolean;
  createdAt?: number;
  ownerUid?: string;
  clientNameSnapshot?: string;
  // Campos legados opcionais para leitura retrocompatível
  title?: string;
  clientName?: string;
  dateStr?: string;
}

export interface Product {
  id: string;
  name: string;
  qty: number;
  minQty: number;
  cost: number;
  price: number;
  forSale?: boolean;
  category?: string;
  description?: string;
  showInBooking?: boolean;
  photoBase64?: string;
  updatedAt?: number;
  ownerUid?: string;
}

export interface BlockedTime {
  id: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  reason: string;
  createdAt: number;
  updatedAt: number;
  ownerUid?: string;
}

export interface Professional {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  email?: string;
  colorHex: string;
  commissionPercent: number;
  active: boolean;
  availableOnline: boolean;
  photoBase64?: string;
  createdAt: number;
  updatedAt: number;
  ownerUid?: string;
}

export interface StaffWorkspaceLink {
  docId: string;
  ownerUid: string;
  professionalId: string;
  professionalName: string;
  businessName: string;
  staffEmail: string;
  colorHex: string;
  commissionPercent: number;
  active: boolean;
  updatedAt: number;
}

export type OnlineBookingStatus = 'pendente' | 'aprovado' | 'recusado';

export type OnlineBookingRequestType = 'service_booking' | 'product_order';

export interface OnlineBookingRequest {
  id: string;
  slug: string;
  ownerUid: string;
  clientName: string;
  clientPhone: string;
  serviceId: string;
  serviceName: string;
  servicePrice: number;
  durationMinutes: number;
  date: string; // "YYYY-MM-DD"
  time: string; // "HH:mm"
  notes: string;
  status: OnlineBookingStatus;
  autoConfirmed?: boolean;
  requestType?: OnlineBookingRequestType;
  products?: AppointmentProductEntry[];
  productsTotal?: number;
  stockDeducted?: boolean;
  appointmentId?: string | null;
  clientId?: string | null;
  rejectionReason?: string | null;
  source: string;
  createdAt: number;
  updatedAt: number;
  professionalId?: string | null;
  professionalName: string;
}

export interface PublicBusySlot {
  date: string;
  startTime: string;
  durationMinutes: number;
  professionalId: string;
}

export interface PublicBookingService {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  description?: string;
  category?: string;
  photoDataUrl?: string;
  imageDataUrl?: string;
}

export interface PublicBookingProduct {
  id: string;
  name: string;
  price: number;
  qty: number;
  description?: string;
  category?: string;
  photoDataUrl?: string;
}

export interface PublicBookingProfessional {
  id: string;
  name: string;
  specialty?: string;
  colorHex?: string;
  photoDataUrl?: string;
}

export interface DayScheduleWindow {
  startHour: string;
  endHour: string;
}

export interface PublicBookingProfile {
  slug: string;
  ownerUid: string;
  enabled: boolean;
  autoConfirmOnlineBooking?: boolean;
  businessName: string;
  businessSubtitle: string;
  workingDays: number[];
  startHour: string;
  endHour: string;
  dayHours?: Record<string, DayScheduleWindow>;
  slotStepMinutes: number;
  minAdvanceHours: number;
  maxDaysAhead: number;
  services: PublicBookingService[];
  products?: PublicBookingProduct[];
  busySlots: PublicBusySlot[];
  professionals: PublicBookingProfessional[];
  primaryColorHex?: string;
  secondaryColorHex?: string;
  backgroundColorHex?: string;
  logoDataUrl?: string;
  coverPhotoDataUrl?: string;
  address?: string;
  whatsapp?: string;
  instagram?: string;
  galleryPhotos?: string[];
  updatedAt?: number;
}

export interface ProfessionalCommissionSummary {
  professionalId: string;
  professionalName: string;
  colorHex: string;
  isDeletedSnapshot: boolean;
  finalizedCount: number;
  grossRevenue: number;
  commissionDue: number;
  salonNet: number;
}

export type OnboardingStatus = 'not_started' | 'in_progress' | 'deferred' | 'completed';
export type TourStatus = 'not_started' | 'in_progress' | 'skipped' | 'completed';

export interface BusinessSettings {
  id?: number;
  businessName: string;
  businessSubtitle: string;
  notificationsEnabled: boolean;
  reminderMinutesBefore: number;
  notifyUpcomingReminder: boolean;
  notifyCancelledAppointments: boolean;
  notifyClientArrived: boolean;
  notifyClientBirthday: boolean;
  notifyNewClient: boolean;
  notifyOnlineBookingRequest: boolean;
  businessLogoBase64?: string;
  // Vitrine / Agendamento Público 2.0
  primaryColorHex?: string;
  secondaryColorHex?: string;
  backgroundColorHex?: string;
  coverPhotoBase64?: string;
  businessAddress?: string;
  businessWhatsapp?: string;
  businessInstagram?: string;
  galleryPhotosJson?: string;
  ownerUid?: string;
  updatedAt: number;
  // Agendamento por link (Plano Business)
  onlineBookingEnabled: boolean;
  autoConfirmOnlineBooking: boolean;
  bookingSlug: string;
  bookingWorkingDays: string;
  bookingStartHour: string;
  bookingEndHour: string;
  bookingDayHoursJson?: string;
  bookingSlotStepMinutes: number;
  bookingMinAdvanceHours: number;
  bookingMaxDaysAhead: number;
  bookingBaseUrl: string;
  // Onboarding inteligente, checklist e tour interativo
  onboardingWelcomeSeen: boolean;
  onboardingStatus: OnboardingStatus;
  onboardingStep: number;
  bookingLinkShared: boolean;
  tourStatus: TourStatus;
  tourStepIndex: number;
  tourCompleted?: boolean;
  checklistDismissed: boolean;
}

export type SubscriptionPlanType =
  | 'trial'
  | 'business_trial'
  | 'mensal'
  | 'anual'
  | 'vitalicio'
  | 'business_mensal'
  | 'business_anual'
  | 'business_vitalicio';

export interface SubscriptionData {
  userId: string;
  userEmail: string;
  userName: string;
  status: 'active' | 'trial' | 'trial_business' | 'expired' | 'pending' | 'suspended' | 'blocked';
  planType: SubscriptionPlanType | string;
  trialStartDate: number;
  trialEndDate: number;
  validUntil: number;
  paymentReported: boolean;
  paymentReportedAt?: number;
  notes?: string;
  updatedAt: number;
}

export interface AppConfigPayment {
  monthlyPrice: number;
  yearlyPrice: number;
  businessMonthlyPrice?: number;
  businessYearlyPrice?: number;
  trialDays: number;
  pixKey: string;
  pixKeyType: string;
  beneficiaryName: string;
  beneficiaryCity: string;
  supportWhatsApp: string;
  instructions: string;
  updatedAt: number;
}

export interface SyncTombstone {
  entityId: string;
  entityType:
    | 'client'
    | 'service'
    | 'appointment'
    | 'blocked_time'
    | 'transaction'
    | 'product'
    | 'professional';
  deletedAt: number;
  ownerUid?: string;
}

export interface ClientProfileStats {
  finalizedCount: number;
  totalSpent: number;
  averageTicket: number;
  lastVisitIsoDate: string | null;
}
