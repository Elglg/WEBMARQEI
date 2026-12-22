import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  where,
  serverTimestamp,
  Timestamp,
  DocumentSnapshot
} from 'firebase/firestore';
import { initializeMarqeiFirebase } from '../firebase/config';
import { INITIAL_APP_CONFIG } from '../data/initialData';
import {
  Appointment,
  AppointmentProductEntry,
  BlockedTime,
  BusinessSettings,
  Client,
  DayScheduleWindow,
  OnlineBookingRequest,
  Product,
  Professional,
  PublicBookingProfile,
  ServiceItem,
  StaffWorkspaceLink,
  SubscriptionData,
  SyncTombstone,
  Transaction,
  AppConfigPayment
} from '../types/marqei';
import {
  buildPublicDayHoursPayload,
  compressDataUrlToMaxChars,
  computeFutureBusySlots,
  decodeAppointmentProducts,
  decodeGalleryJson,
  encodeAppointmentProducts,
  encodeAppointmentServices,
  encodeDayHoursJson,
  fitPublicBookingPayloadToBudget,
  hasBusinessAccess,
  IMAGE_LIMITS,
  isValidHourMinute,
  isValidSlug,
  normalizeInstagramHandleOrUrl,
  normalizeOptionalHexColor,
  parseDayHoursJson,
  parseTimeMinutes,
  parseWorkingDays,
  resolveAppointmentProductsTotal,
  resolveAppointmentServices,
  sanitizeSlug,
  toJpegDataUrl
} from '../utils/marqeiUtils';

const ADMIN_EMAIL = 'becca2julia@gmail.com';
const FULL_SYNC_INTERVAL_MS = 20 * 60 * 1000;

export interface SnapshotMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface FullReconcileResult {
  skipped: boolean;
  lastFullSyncAt: number;
  data?: {
    appointments: Appointment[];
    clients: Client[];
    services: ServiceItem[];
    transactions: Transaction[];
    products: Product[];
    blockedTimes: BlockedTime[];
    professionals: Professional[];
    settings: BusinessSettings | null;
  };
}

export function isQuotaExceededError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota exceeded') ||
    msg.includes('quota_exceeded') ||
    msg.includes('limite diário')
  );
}

export function isPermissionDeniedError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('permission-denied') ||
    msg.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions')
  );
}

export function isNetworkOrTimeoutError(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('tempo limite') ||
    msg.includes('timeout') ||
    msg.includes('failed to fetch')
  );
}

export function friendlyFirestoreError(err: unknown, contextLabel = 'salvar os dados'): string {
  if (isQuotaExceededError(err)) {
    return 'O limite diário do banco de dados foi atingido. Aguarde a renovação da cota para continuar salvando.';
  }
  if (isPermissionDeniedError(err)) {
    return `Permissão negada ao ${contextLabel}. Verifique seu plano e as regras de acesso.`;
  }
  if (isNetworkOrTimeoutError(err)) {
    return `Tempo limite ou falha de conexão ao ${contextLabel}. Verifique sua internet e tente novamente. Se usar bloqueador de anúncios ou escudos do navegador (ex.: Brave), libere firestore.googleapis.com.`;
  }
  if ((err as any)?.message && typeof (err as any).message === 'string' && (err as any).message.trim()) {
    return (err as any).message;
  }
  return `Não foi possível ${contextLabel} no momento. Tente novamente.`;
}

export function friendlyFirestorePublishError(err: unknown): string {
  if (isQuotaExceededError(err)) {
    return 'O limite diário do banco de dados foi atingido. Aguarde a renovação da cota para publicar o link.';
  }
  if (isPermissionDeniedError(err)) {
    return 'Permissão negada ao publicar link. Confirme se seu Plano Business está ativo e verifique as regras de acesso.';
  }
  if (isNetworkOrTimeoutError(err)) {
    return 'Tempo limite ou falha de conexão ao publicar o link. Verifique sua internet e tente novamente. Se usar bloqueador de anúncios ou escudos do navegador (ex.: Brave), libere firestore.googleapis.com.';
  }
  if ((err as any)?.message && typeof (err as any).message === 'string' && (err as any).message.trim()) {
    return (err as any).message;
  }
  return 'Não foi possível salvar e publicar o link no momento.';
}

const HASH_IGNORED_FIELDS = new Set([
  'updatedAt',
  'updatedAtMs',
  'tourStep',
  'tourStepIndex',
  'tourStatus',
  'tourCompleted',
  'onboardingStep',
  'onboardingStatus',
  'onboardingWelcomeSeen',
  'checklistDismissed',
  'bookingLinkShared'
]);

function canonicalizeForHash(val: unknown): unknown {
  if (val === null || val === undefined) return null;
  if (Array.isArray(val)) {
    return val.map((item) => canonicalizeForHash(item));
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    const keys = Object.keys(val as Record<string, unknown>).sort();
    for (const k of keys) {
      if (HASH_IGNORED_FIELDS.has(k)) continue;
      const v = (val as Record<string, unknown>)[k];
      if (v === undefined) continue;
      out[k] = canonicalizeForHash(v);
    }
    return out;
  }
  return val;
}

function estimatePayloadKb(payload: unknown): string {
  try {
    const json = JSON.stringify(payload);
    const bytes =
      typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(json).length : json.length;
    return (bytes / 1024).toFixed(2);
  } catch {
    return '?';
  }
}

function computeContentHash(payload: Record<string, any>): string {
  const canonical = JSON.stringify(canonicalizeForHash(payload));
  // Dual 32-bit FNV-1a style hash + length fallback when Web Crypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i++) {
    const c = canonical.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((i & 0xff) << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv:${canonical.length}:${(h1 >>> 0).toString(16)}:${(h2 >>> 0).toString(16)}`;
}

async function computeContentHashSha256(payload: Record<string, any>): Promise<string> {
  const canonical = JSON.stringify(canonicalizeForHash(payload));
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(canonical);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    }
  } catch {
    // Fallback below if crypto.subtle is blocked/unavailable
  }
  return computeContentHash(payload);
}

function safeReadLocalStorage(key: string): string {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) || '' : '';
  } catch {
    return '';
  }
}

function safeWriteLocalStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore storage errors
  }
}

function safeRemoveLocalStorage(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function parseFirestoreMillis(val: unknown): number {
  if (val === null || val === undefined) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof (val as any)?.toMillis === 'function') {
    const ms = Number((val as any).toMillis());
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const n = Number(trimmed);
      return Number.isFinite(n) ? n : 0;
    }
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage = 'Tempo limite excedido na conexão.'): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timerId = setTimeout(() => reject(new Error(timeoutMessage)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== null) clearTimeout(timerId);
  });
}

function parsePublicDayHoursMap(raw: unknown): Record<string, DayScheduleWindow> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, DayScheduleWindow> = {};
  let hasAny = false;
  for (let day = 1; day <= 7; day++) {
    const entry = (raw as Record<string, any>)[String(day)];
    if (!entry || typeof entry !== 'object') continue;
    const s = String(entry.startHour || '').trim();
    const e = String(entry.endHour || '').trim();
    if (isValidHourMinute(s) && isValidHourMinute(e) && parseTimeMinutes(e) > parseTimeMinutes(s)) {
      out[String(day)] = { startHour: s, endHour: e };
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export const KAROL_PROTECTED_UID = 'm2w9OYKAH9VrWJnHeDxtGQYSLal2';

function extractServicesJsonFromDoc(raw: Record<string, any>): string {
  if (typeof raw.servicesJson === 'string' && raw.servicesJson.trim().length > 0) {
    return raw.servicesJson;
  }
  if (Array.isArray(raw.services)) {
    const mapped = raw.services
      .filter((item: any) => item && typeof item.name === 'string' && item.name.trim())
      .map((item: any) => ({
        serviceId: String(item.serviceId || item.id || ''),
        name: String(item.name).trim(),
        price: Number(item.price) || 0,
        durationMinutes: Math.max(5, Number(item.durationMinutes ?? item.duration ?? 30) || 30)
      }));
    return encodeAppointmentServices(mapped);
  }
  return '';
}

function extractProductsArrayFromDoc(raw: Record<string, any>): AppointmentProductEntry[] {
  if (Array.isArray(raw.products)) {
    const mapped = raw.products
      .filter((item: any) => item && typeof item.name === 'string' && item.name.trim())
      .map((item: any) => ({
        productId: String(item.productId || item.id || ''),
        name: String(item.name).trim(),
        unitPrice: Math.max(0, Number(item.unitPrice ?? item.price ?? 0) || 0),
        qty: Math.max(1, Math.round(Number(item.qty ?? 1) || 1))
      }));
    if (mapped.length > 0) return mapped;
  }
  if (typeof raw.productsJson === 'string' && raw.productsJson.trim().length > 0) {
    return decodeAppointmentProducts(raw.productsJson);
  }
  return [];
}

function extractProductsJsonFromDoc(raw: Record<string, any>): string {
  if (typeof raw.productsJson === 'string' && raw.productsJson.trim().length > 0) {
    return raw.productsJson;
  }
  const arr = extractProductsArrayFromDoc(raw);
  return encodeAppointmentProducts(arr);
}

function normalizeDateIso(rawDate: any, fallbackTimestamp?: number): string {
  if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate.trim())) {
    return rawDate.trim().slice(0, 10);
  }
  if (fallbackTimestamp && Number.isFinite(fallbackTimestamp) && fallbackTimestamp > 0) {
    const d = new Date(fallbackTimestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export type PublicMirrorSyncResult =
  | 'full'
  | 'no-day-hours'
  | 'colors-no-images'
  | 'legacy-minimal'
  | 'skipped';

export class MarqeiService {
  private static mirrorSyncChains = new Map<string, Promise<unknown>>();
  private static mirrorHashCache = new Map<string, string>();
  private static availabilityHashCache = new Map<string, string>();
  private static profileSigCache = new Map<string, string>();
  private static serverTombstoneIdsByUser = new Map<string, Set<string>>();
  private static serverTombstonesLoadedUsers = new Set<string>();
  private static tombstonesLoadInFlight = new Map<string, Promise<void>>();
  private static subscriptionEnsureInFlight = new Map<string, Promise<SubscriptionData | null>>();
  private static subscriptionEnsuredUsers = new Set<string>();
  private static fullReconcileInFlight = new Map<string, Promise<FullReconcileResult>>();
  private static appConfigSeedAttempted = false;

  public static clearSessionCaches(userId?: string): void {
    if (userId) {
      this.profileSigCache.delete(userId);
      this.serverTombstoneIdsByUser.delete(userId);
      this.serverTombstonesLoadedUsers.delete(userId);
      this.tombstonesLoadInFlight.delete(userId);
      this.subscriptionEnsureInFlight.delete(userId);
      this.subscriptionEnsuredUsers.delete(userId);
      this.fullReconcileInFlight.delete(userId);
      for (const k of Array.from(this.mirrorHashCache.keys())) {
        if (k.startsWith(`${userId}:`)) {
          this.mirrorHashCache.delete(k);
        }
      }
      for (const k of Array.from(this.availabilityHashCache.keys())) {
        if (k.startsWith(`${userId}:`)) {
          this.availabilityHashCache.delete(k);
        }
      }
      return;
    }
    this.mirrorHashCache.clear();
    this.availabilityHashCache.clear();
    this.profileSigCache.clear();
    this.serverTombstoneIdsByUser.clear();
    this.serverTombstonesLoadedUsers.clear();
    this.tombstonesLoadInFlight.clear();
    this.subscriptionEnsureInFlight.clear();
    this.subscriptionEnsuredUsers.clear();
    this.fullReconcileInFlight.clear();
    this.appConfigSeedAttempted = false;
  }

  private static getLastFullSyncStorageKey(userId: string): string {
    return `last_full_sync_${userId}`;
  }

  private static getMirrorKeyStorageKey(userId: string): string {
    return `mirror_key_${userId}`;
  }

  private static getMirrorHashStorageKey(userId: string, slug?: string): string {
    return slug ? `mirror_hash_${userId}:${slug}` : `mirror_hash_${userId}`;
  }

  private static getAvailabilityHashStorageKey(userId: string, slug: string): string {
    return `avail_hash_${userId}:${slug}`;
  }

  private static getStaffMemberStorageKey(userId: string, email: string): string {
    return `staff_member_${userId}_${email.trim().toLowerCase()}`;
  }

  private static listStoredStaffMemberEmails(userId: string): string[] {
    const prefix = `staff_member_${userId}_`;
    const emails: string[] = [];
    try {
      if (typeof localStorage === 'undefined') return emails;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          emails.push(key.slice(prefix.length));
        }
      }
    } catch {
      // ignore storage errors
    }
    return emails;
  }

  private static clearMirrorHashCache(userId: string, slug?: string): void {
    if (slug) {
      this.mirrorHashCache.delete(`${userId}:${slug}`);
      safeRemoveLocalStorage(this.getMirrorHashStorageKey(userId, slug));
    } else {
      for (const k of Array.from(this.mirrorHashCache.keys())) {
        if (k.startsWith(`${userId}:`)) {
          this.mirrorHashCache.delete(k);
        }
      }
    }
    safeRemoveLocalStorage(this.getMirrorKeyStorageKey(userId));
    safeRemoveLocalStorage(this.getMirrorHashStorageKey(userId));
  }

  private static clearAvailabilityHashCache(userId: string, slug?: string): void {
    if (slug) {
      this.availabilityHashCache.delete(`${userId}:${slug}`);
      safeRemoveLocalStorage(this.getAvailabilityHashStorageKey(userId, slug));
    } else {
      for (const k of Array.from(this.availabilityHashCache.keys())) {
        if (k.startsWith(`${userId}:`)) {
          this.availabilityHashCache.delete(k);
        }
      }
    }
  }

  public static async fullReconcile(
    userId: string,
    options?: { force?: boolean }
  ): Promise<FullReconcileResult> {
    if (!userId || userId === KAROL_PROTECTED_UID) {
      return { skipped: true, lastFullSyncAt: 0 };
    }
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      return { skipped: true, lastFullSyncAt: 0 };
    }

    const force = Boolean(options?.force);
    const storageKey = this.getLastFullSyncStorageKey(userId);
    const lastFull = Number(safeReadLocalStorage(storageKey)) || 0;
    const now = Date.now();

    if (!force && lastFull > 0 && now - lastFull < FULL_SYNC_INTERVAL_MS) {
      return { skipped: true, lastFullSyncAt: lastFull };
    }

    const existing = this.fullReconcileInFlight.get(userId);
    if (existing && !force) {
      return existing;
    }

    const run = (async (): Promise<FullReconcileResult> => {
      try {
        const [
          apptsSnap,
          clientsSnap,
          servicesSnap,
          txSnap,
          productsSnap,
          blockedSnap,
          profsSnap,
          tombstonesSnap,
          settingsSnap1
        ] = await withTimeout(
          Promise.all([
            getDocsFromServer(collection(db, 'users', userId, 'appointments')),
            getDocsFromServer(collection(db, 'users', userId, 'clients')),
            getDocsFromServer(collection(db, 'users', userId, 'services')),
            getDocsFromServer(collection(db, 'users', userId, 'transactions')),
            getDocsFromServer(collection(db, 'users', userId, 'products')),
            getDocsFromServer(collection(db, 'users', userId, 'blocked_times')),
            getDocsFromServer(collection(db, 'users', userId, 'professionals')),
            getDocsFromServer(collection(db, 'users', userId, 'tombstones')),
            getDocFromServer(doc(db, 'users', userId, 'settings', '1'))
          ]),
          15000,
          'Tempo limite excedido ao sincronizar dados com o servidor.'
        );

        let rawSettings: Record<string, any> | null = settingsSnap1.exists()
          ? (settingsSnap1.data() as Record<string, any>)
          : null;
        if (!rawSettings) {
          try {
            const legacySnap = await withTimeout(
              getDocFromServer(doc(db, 'users', userId, 'settings', 'business')),
              8000,
              ''
            );
            if (legacySnap.exists()) {
              rawSettings = legacySnap.data() as Record<string, any>;
            }
          } catch {
            // ignore missing legacy doc
          }
        }

        const tombstoneIds = new Set<string>();
        tombstonesSnap.forEach((d) => tombstoneIds.add(d.id));
        this.serverTombstoneIdsByUser.set(userId, tombstoneIds);
        this.serverTombstonesLoadedUsers.add(userId);

        const appointments: Appointment[] = [];
        apptsSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
          const updatedAt = parseFirestoreMillis(raw.updatedAt) || createdAt;
          const servicesJson = extractServicesJsonFromDoc(raw);
          const productsJson = extractProductsJsonFromDoc(raw);
          const productsTotal =
            raw.productsTotal !== undefined && raw.productsTotal !== null
              ? Math.max(0, Number(raw.productsTotal) || 0)
              : resolveAppointmentProductsTotal({ productsJson });
          appointments.push({
            id: docSnap.id,
            clientId: String(raw.clientId || ''),
            clientNameSnapshot: String(raw.clientNameSnapshot || raw.clientName || ''),
            clientName: String(raw.clientName || raw.clientNameSnapshot || ''),
            clientPhone: String(raw.clientPhone || ''),
            service: String(raw.service || raw.serviceName || ''),
            servicesJson,
            productsJson,
            productsTotal,
            stockDeducted: Boolean(raw.stockDeducted),
            date: String(raw.date || ''),
            time: String(raw.time || '09:00'),
            duration: Number(raw.duration ?? raw.durationMinutes ?? 30) || 30,
            value: Number(raw.value ?? raw.price ?? 0) || 0,
            paidValue: Number(raw.paidValue ?? 0) || 0,
            status: (raw.status as Appointment['status']) || 'agendado',
            paymentStatus: (raw.paymentStatus as Appointment['paymentStatus']) || 'pendente',
            notes: String(raw.notes || ''),
            transId: raw.transId ? String(raw.transId) : '',
            paidAt: parseFirestoreMillis(raw.paidAt),
            paymentMethod: raw.paymentMethod || undefined,
            recurringFrom: raw.recurringFrom ? String(raw.recurringFrom) : '',
            ownerUid: String(raw.ownerUid || userId),
            createdAt,
            updatedAt,
            professionalId: raw.professionalId ? String(raw.professionalId) : null,
            professionalNameSnapshot: String(raw.professionalNameSnapshot || ''),
            commissionPercent:
              raw.commissionPercent !== undefined && raw.commissionPercent !== null
                ? Number(raw.commissionPercent)
                : null
          });
        });
        appointments.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

        const clients: Client[] = [];
        clientsSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
          const archivedAtMs = parseFirestoreMillis(raw.archivedAt);
          clients.push({
            id: docSnap.id,
            name: String(raw.name || ''),
            phone: String(raw.phone || ''),
            type: (raw.type as Client['type']) || 'novo',
            notes: String(raw.notes || ''),
            customSince: raw.customSince ? String(raw.customSince) : undefined,
            customLastVisit: raw.customLastVisit ? String(raw.customLastVisit) : undefined,
            birthday: raw.birthday ? String(raw.birthday) : undefined,
            archived: Boolean(raw.archived),
            archivedAt: archivedAtMs > 0 ? archivedAtMs : null,
            ownerUid: String(raw.ownerUid || userId),
            createdAt,
            updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt
          });
        });
        clients.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));

        const services: ServiceItem[] = [];
        servicesSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const dur = Number(raw.durationMinutes ?? raw.duration ?? 30) || 30;
          services.push({
            id: docSnap.id,
            name: String(raw.name || ''),
            price: Number(raw.price) || 0,
            durationMinutes: dur,
            duration: dur,
            description: String(raw.description || ''),
            category: String(raw.category || ''),
            photoBase64: String(raw.photoBase64 || ''),
            ownerUid: String(raw.ownerUid || userId),
            updatedAt: parseFirestoreMillis(raw.updatedAt)
          });
        });
        services.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));

        const transactions: Transaction[] = [];
        txSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
          const isoDate = normalizeDateIso(raw.date, createdAt);
          const desc = String(raw.desc || raw.title || (raw.type === 'saida' ? 'Saída' : 'Entrada'));
          const snapshotName = String(raw.clientNameSnapshot || raw.clientName || '');
          transactions.push({
            id: docSnap.id,
            type: raw.type === 'saida' ? 'saida' : 'entrada',
            desc,
            value: Number(raw.value) || 0,
            date: isoDate,
            clientId: raw.clientId ? String(raw.clientId) : null,
            paymentMethod: raw.paymentMethod || null,
            appointmentId: raw.appointmentId ? String(raw.appointmentId) : null,
            auto: Boolean(raw.auto),
            createdAt,
            ownerUid: String(raw.ownerUid || userId),
            clientNameSnapshot: snapshotName,
            title: raw.title,
            clientName: raw.clientName,
            dateStr: raw.dateStr
          });
        });
        transactions.sort((a, b) => {
          const dCmp = (b.date || '').localeCompare(a.date || '');
          if (dCmp !== 0) return dCmp;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });

        const products: Product[] = [];
        productsSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          products.push({
            id: docSnap.id,
            name: String(raw.name || ''),
            qty: Number(raw.qty) || 0,
            minQty: Number(raw.minQty ?? 1) || 0,
            cost: Number(raw.cost) || 0,
            price: Number(raw.price) || 0,
            forSale: Boolean(raw.forSale),
            category: String(raw.category || ''),
            description: String(raw.description || ''),
            showInBooking: raw.showInBooking !== undefined ? Boolean(raw.showInBooking) : true,
            photoBase64: String(raw.photoBase64 || ''),
            updatedAt: parseFirestoreMillis(raw.updatedAt),
            ownerUid: String(raw.ownerUid || userId)
          });
        });
        products.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));

        const blockedTimes: BlockedTime[] = [];
        blockedSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
          blockedTimes.push({
            id: docSnap.id,
            date: String(raw.date || ''),
            startTime: String(raw.startTime || raw.start || '12:00'),
            endTime: String(raw.endTime || raw.end || '13:00'),
            reason: String(raw.reason || 'Horário bloqueado'),
            createdAt,
            updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt,
            ownerUid: String(raw.ownerUid || userId)
          });
        });

        const professionals: Professional[] = [];
        profsSnap.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
          professionals.push({
            id: docSnap.id,
            name: String(raw.name || ''),
            specialty: String(raw.specialty || ''),
            phone: String(raw.phone || ''),
            email: String(raw.email || '').trim().toLowerCase(),
            colorHex: String(raw.colorHex || '#FF6B00'),
            commissionPercent: Math.min(100, Math.max(0, Number(raw.commissionPercent) || 0)),
            active: raw.active !== undefined ? Boolean(raw.active) : true,
            availableOnline: raw.availableOnline !== undefined ? Boolean(raw.availableOnline) : true,
            photoBase64: String(raw.photoBase64 || ''),
            createdAt,
            updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt,
            ownerUid: String(raw.ownerUid || userId)
          });
        });
        professionals.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));

        const settings: BusinessSettings | null = rawSettings
          ? {
              id: 1,
              businessName: String(rawSettings.businessName || rawSettings.companyName || 'Meu Negócio'),
              businessSubtitle: String(rawSettings.businessSubtitle || rawSettings.subtitle || 'Você está no seu painel de clientes'),
              notificationsEnabled: rawSettings.notificationsEnabled ?? true,
              reminderMinutesBefore: Number(rawSettings.reminderMinutesBefore ?? 30) || 30,
              notifyUpcomingReminder: rawSettings.notifyUpcomingReminder ?? true,
              notifyCancelledAppointments: rawSettings.notifyCancelledAppointments ?? true,
              notifyClientArrived: rawSettings.notifyClientArrived ?? true,
              notifyClientBirthday: rawSettings.notifyClientBirthday ?? true,
              notifyNewClient: rawSettings.notifyNewClient ?? true,
              notifyOnlineBookingRequest: rawSettings.notifyOnlineBookingRequest ?? true,
              businessLogoBase64: String(rawSettings.businessLogoBase64 || ''),
              primaryColorHex: normalizeOptionalHexColor(rawSettings.primaryColorHex),
              secondaryColorHex: normalizeOptionalHexColor(rawSettings.secondaryColorHex),
              backgroundColorHex: normalizeOptionalHexColor(rawSettings.backgroundColorHex),
              coverPhotoBase64: String(rawSettings.coverPhotoBase64 || ''),
              businessAddress: String(rawSettings.businessAddress || ''),
              businessWhatsapp: String(rawSettings.businessWhatsapp || ''),
              businessInstagram: String(rawSettings.businessInstagram || ''),
              galleryPhotosJson: String(rawSettings.galleryPhotosJson || ''),
              ownerUid: String(rawSettings.ownerUid || userId),
              updatedAt: parseFirestoreMillis(rawSettings.updatedAt),
              onlineBookingEnabled: Boolean(rawSettings.onlineBookingEnabled),
              autoConfirmOnlineBooking: Boolean(rawSettings.autoConfirmOnlineBooking),
              bookingSlug: String(rawSettings.bookingSlug || ''),
              bookingWorkingDays: String(rawSettings.bookingWorkingDays || '1,2,3,4,5,6'),
              bookingStartHour: String(rawSettings.bookingStartHour || '08:00'),
              bookingEndHour: String(rawSettings.bookingEndHour || '19:00'),
              bookingDayHoursJson: String(rawSettings.bookingDayHoursJson || ''),
              bookingSlotStepMinutes: Math.min(120, Math.max(15, Number(rawSettings.bookingSlotStepMinutes ?? 30) || 30)),
              bookingMinAdvanceHours: Math.min(168, Math.max(0, Number(rawSettings.bookingMinAdvanceHours ?? 2) || 2)),
              bookingMaxDaysAhead: Math.min(90, Math.max(1, Number(rawSettings.bookingMaxDaysAhead ?? 30) || 30)),
              bookingBaseUrl: String(rawSettings.bookingBaseUrl || ''),
              onboardingWelcomeSeen: Boolean(rawSettings.onboardingWelcomeSeen),
              onboardingStatus:
                rawSettings.onboardingStatus === 'in_progress' ||
                rawSettings.onboardingStatus === 'deferred' ||
                rawSettings.onboardingStatus === 'completed'
                  ? rawSettings.onboardingStatus
                  : 'not_started',
              onboardingStep: Math.max(0, Number(rawSettings.onboardingStep ?? 0) || 0),
              bookingLinkShared: Boolean(rawSettings.bookingLinkShared),
              tourStatus:
                rawSettings.tourStatus === 'in_progress' ||
                rawSettings.tourStatus === 'skipped' ||
                rawSettings.tourStatus === 'completed'
                  ? rawSettings.tourStatus
                  : 'not_started',
              tourStepIndex: Math.max(0, Number(rawSettings.tourStepIndex ?? 0) || 0),
              tourCompleted: Boolean(
                rawSettings.tourCompleted ??
                  (rawSettings.tourStatus === 'completed' || rawSettings.tourStatus === 'skipped')
              ),
              checklistDismissed: Boolean(rawSettings.checklistDismissed)
            }
          : null;

        const completedAt = Date.now();
        safeWriteLocalStorage(storageKey, String(completedAt));
        return {
          skipped: false,
          lastFullSyncAt: completedAt,
          data: {
            appointments,
            clients,
            services,
            transactions,
            products,
            blockedTimes,
            professionals,
            settings
          }
        };
      } catch (e) {
        if (force) {
          throw new Error(friendlyFirestoreError(e, 'sincronizar os dados com o servidor'));
        }
        console.warn('Reconciliação completa falhou (mantendo listeners em tempo real):', e);
        return { skipped: true, lastFullSyncAt: lastFull };
      } finally {
        this.fullReconcileInFlight.delete(userId);
      }
    })();

    if (!force) {
      this.fullReconcileInFlight.set(userId, run);
    }
    return run;
  }

  private static enqueueMirrorSync<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
    const prev = this.mirrorSyncChains.get(lockKey) ?? Promise.resolve();
    const next = prev.catch(() => {}).then(task);
    const cleanup = next.then(
      () => {
        if (this.mirrorSyncChains.get(lockKey) === cleanup) {
          this.mirrorSyncChains.delete(lockKey);
        }
      },
      () => {
        if (this.mirrorSyncChains.get(lockKey) === cleanup) {
          this.mirrorSyncChains.delete(lockKey);
        }
      }
    );
    this.mirrorSyncChains.set(lockKey, cleanup);
    return next;
  }

  private static getDb() {
    const { db, auth, isConfigured } = initializeMarqeiFirebase();
    return { db, auth, isConfigured };
  }

  private static async diagnosePublishPermissionDenied(
    userId: string,
    cleanSlug: string,
    stage: 'settings' | 'public_booking'
  ): Promise<string> {
    const { db, auth, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      return 'Permissão negada ao publicar link. Conexão indisponível.';
    }

    const authUid = auth?.currentUser?.uid || '';
    if (authUid && authUid !== userId) {
      return 'Sessão divergente no navegador. Saia e entre novamente na sua conta para publicar o link.';
    }

    if (stage === 'public_booking' && isValidSlug(cleanSlug)) {
      try {
        const slugSnap = await withTimeout(
          getDocFromServer(doc(db, 'public_booking', cleanSlug)),
          6000,
          ''
        );
        if (slugSnap.exists()) {
          const existingOwner = String(slugSnap.data()?.ownerUid || '');
          if (existingOwner && existingOwner !== userId) {
            return `O endereço "?p=${cleanSlug}" já está reservado por outro estabelecimento. Clique em "Novo código" ou escolha outro identificador.`;
          }
        }
      } catch (slugErr) {
        if (isPermissionDeniedError(slugErr)) {
          return `O endereço "?p=${cleanSlug}" já pertence a outra conta no servidor. Clique em "Novo código" ou escolha outro identificador.`;
        }
      }
    }

    try {
      const subRef = doc(db, 'subscriptions', userId);
      const subSnap = await withTimeout(getDocFromServer(subRef), 6000, '').catch(() =>
        getDoc(subRef)
      );
      if (!subSnap.exists()) {
        return `Permissão negada no servidor: assinatura não encontrada em subscriptions/${userId}. Peça ao suporte para liberar o Plano Business neste UID.`;
      }
      const raw = subSnap.data() as Record<string, any>;
      const rawStatus = raw.status;
      const rawPlanType = raw.planType;
      if (rawStatus !== 'active' && rawStatus !== 'trial_business') {
        return `Permissão negada no servidor: o status da assinatura neste UID (${userId}) está como "${String(rawStatus ?? 'vazio')}" (precisa estar "active" com Plano Business ou "trial_business").`;
      }
      if (rawStatus === 'active') {
        if (typeof rawPlanType !== 'string' || !/^business/i.test(rawPlanType.trim())) {
          return `Permissão negada no servidor: o plano registrado neste UID (${userId}) é "${String(rawPlanType ?? 'vazio')}" (não é Business).`;
        }
        if ('validUntil' in raw && raw.validUntil !== null && typeof raw.validUntil !== 'number') {
          return `Permissão negada no servidor: a validade (validUntil) no banco está em formato inválido. Reaplique o Plano Business no Painel do Dono.`;
        }
        if (typeof raw.validUntil === 'number' && raw.validUntil > 0 && Date.now() > raw.validUntil) {
          return `Permissão negada no servidor: o Plano Business deste UID expirou em ${new Date(raw.validUntil).toLocaleDateString('pt-BR')}.`;
        }
      } else {
        if (typeof raw.trialEndDate !== 'number' || Date.now() > raw.trialEndDate) {
          return `Permissão negada no servidor: o Teste Business deste UID expirou ou está sem data válida.`;
        }
      }

      const legacyFormatHint =
        rawStatus === 'active' && !/^business_/.test(String(rawPlanType || ''))
          ? ` (planType="${String(rawPlanType)}" exige regras atualizadas ou formato "business_mensal")`
          : rawStatus === 'trial_business' && rawPlanType !== 'business_trial'
          ? ` (planType="${String(rawPlanType)}" exige regras atualizadas ou formato "business_trial")`
          : '';

      const targetLabel =
        stage === 'settings' ? `users/${userId}/settings/1` : `public_booking/${cleanSlug}`;
      return `Permissão negada pelo Firestore ao gravar em ${targetLabel}, mesmo com Plano Business ativo (${String(rawPlanType)} / ${String(rawStatus)}) no UID ${userId}${legacyFormatHint}. Verifique se o firestore.rules atualizado foi publicado no Firebase.`;
    } catch {
      return friendlyFirestorePublishError({ code: 'permission-denied' });
    }
  }

  public static generateUUID(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  public static generateServiceId(name: string): string {
    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `srv_${slug || 'servico'}_${Date.now().toString(36).slice(-4)}`;
  }

  // ==================== APPOINTMENTS ====================
  public static subscribeToAppointments(
    userId: string,
    onData: (appointments: Appointment[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'appointments');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: Appointment[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            const updatedAt = parseFirestoreMillis(raw.updatedAt) || createdAt;
            const servicesJson = extractServicesJsonFromDoc(raw);
            const productsJson = extractProductsJsonFromDoc(raw);
            const productsTotal =
              raw.productsTotal !== undefined && raw.productsTotal !== null
                ? Math.max(0, Number(raw.productsTotal) || 0)
                : resolveAppointmentProductsTotal({ productsJson });
            const appt: Appointment = {
              id: docSnap.id,
              clientId: String(raw.clientId || ''),
              clientNameSnapshot: String(raw.clientNameSnapshot || raw.clientName || ''),
              clientName: String(raw.clientName || raw.clientNameSnapshot || ''),
              clientPhone: String(raw.clientPhone || ''),
              service: String(raw.service || raw.serviceName || ''),
              servicesJson,
              productsJson,
              productsTotal,
              stockDeducted: Boolean(raw.stockDeducted),
              date: String(raw.date || ''),
              time: String(raw.time || '09:00'),
              duration: Number(raw.duration ?? raw.durationMinutes ?? 30) || 30,
              value: Number(raw.value ?? raw.price ?? 0) || 0,
              paidValue: Number(raw.paidValue ?? 0) || 0,
              status: (raw.status as Appointment['status']) || 'agendado',
              paymentStatus: (raw.paymentStatus as Appointment['paymentStatus']) || 'pendente',
              notes: String(raw.notes || ''),
              transId: raw.transId ? String(raw.transId) : '',
              paidAt: parseFirestoreMillis(raw.paidAt),
              paymentMethod: raw.paymentMethod || undefined,
              recurringFrom: raw.recurringFrom ? String(raw.recurringFrom) : '',
              ownerUid: String(raw.ownerUid || userId),
              createdAt,
              updatedAt,
              professionalId: raw.professionalId ? String(raw.professionalId) : null,
              professionalNameSnapshot: String(raw.professionalNameSnapshot || ''),
              commissionPercent:
                raw.commissionPercent !== undefined && raw.commissionPercent !== null
                  ? Number(raw.commissionPercent)
                  : null
            };
            list.push(appt);
          });
          list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar agendamentos:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveAppointment(
    userId: string,
    appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: number }
  ): Promise<Appointment> {
    const now = Date.now();
    const id = appointmentData.id || this.generateUUID();
    const services = resolveAppointmentServices({
      ...appointmentData,
      id,
      createdAt: appointmentData.createdAt || now,
      updatedAt: now
    });
    const servicesJson = appointmentData.servicesJson || encodeAppointmentServices(services);
    const productsJson = appointmentData.productsJson || '';
    const productsTotal = resolveAppointmentProductsTotal({
      productsJson,
      productsTotal: appointmentData.productsTotal
    });
    const stockDeducted = Boolean(appointmentData.stockDeducted);
    const snapshotName = (appointmentData.clientNameSnapshot || appointmentData.clientName || '').trim();

    const record: Appointment = {
      id,
      clientId: appointmentData.clientId,
      clientNameSnapshot: snapshotName,
      clientName: snapshotName,
      clientPhone: appointmentData.clientPhone || '',
      service: appointmentData.service,
      servicesJson,
      productsJson,
      productsTotal,
      stockDeducted,
      date: appointmentData.date,
      time: appointmentData.time,
      duration: Math.max(5, Number(appointmentData.duration) || 30),
      value: Number(appointmentData.value) || 0,
      paidValue: Number(appointmentData.paidValue) || 0,
      status: appointmentData.status || 'agendado',
      paymentStatus: appointmentData.paymentStatus || 'pendente',
      paidAt: Number(appointmentData.paidAt) || 0,
      paymentMethod: appointmentData.paymentMethod,
      transId: appointmentData.transId || '',
      recurringFrom: appointmentData.recurringFrom || '',
      notes: appointmentData.notes || '',
      ownerUid: userId,
      createdAt: appointmentData.createdAt || now,
      updatedAt: now,
      professionalId: appointmentData.professionalId || null,
      professionalNameSnapshot: (appointmentData.professionalNameSnapshot || '').trim(),
      commissionPercent:
        appointmentData.commissionPercent !== undefined && appointmentData.commissionPercent !== null
          ? Number(appointmentData.commissionPercent)
          : null
    };

    if (!userId || userId === KAROL_PROTECTED_UID) {
      if (userId === KAROL_PROTECTED_UID) console.warn('Operação protegida.');
      return record;
    }

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const firestorePayload: Record<string, any> = {
        id: record.id,
        clientId: record.clientId,
        service: record.service,
        date: record.date,
        time: record.time,
        duration: record.duration,
        value: record.value,
        paidValue: record.paidValue,
        status: record.status,
        paymentStatus: record.paymentStatus,
        notes: record.notes || '',
        transId: record.transId || null,
        paidAt: record.paidAt || null,
        recurringFrom: record.recurringFrom || null,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        ownerUid: userId,
        servicesJson: record.servicesJson || '',
        productsJson: record.productsJson || '',
        productsTotal: record.productsTotal || 0,
        stockDeducted: Boolean(record.stockDeducted),
        clientNameSnapshot: snapshotName,
        professionalId: record.professionalId || null,
        professionalNameSnapshot: record.professionalNameSnapshot || '',
        commissionPercent: record.commissionPercent ?? null
      };
      if (record.paymentMethod) {
        firestorePayload.paymentMethod = record.paymentMethod;
      }
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'appointments', id), firestorePayload, { merge: true }),
          15000,
          'Tempo limite excedido ao salvar agendamento.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o agendamento'));
      }
      await this.clearTombstone(userId, id);
    }

    return record;
  }

  public static async createAppointment(
    userId: string,
    appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Appointment> {
    return this.saveAppointment(userId, appointmentData);
  }

  public static async updateAppointment(
    userId: string,
    appointmentId: string,
    updates: Partial<Appointment>
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) {
      if (userId === KAROL_PROTECTED_UID) console.warn('Operação protegida.');
      return;
    }

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const payload: Record<string, any> = {
        ...updates,
        ownerUid: userId,
        updatedAt: Date.now()
      };
      if (updates.clientName && !updates.clientNameSnapshot) {
        payload.clientNameSnapshot = updates.clientName;
      }
      Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
      });
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'appointments', appointmentId), payload, { merge: true }),
          15000,
          'Tempo limite excedido ao atualizar agendamento.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'atualizar o agendamento'));
      }
    }
  }

  public static async deleteAppointment(userId: string, appointmentId: string): Promise<void> {
    return this.deleteEntity(userId, appointmentId, 'appointment', 'appointments');
  }

  // ==================== CLIENTS ====================
  public static subscribeToClients(
    userId: string,
    onData: (clients: Client[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'clients');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: Client[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            const archivedAtMs = parseFirestoreMillis(raw.archivedAt);
            list.push({
              id: docSnap.id,
              name: String(raw.name || ''),
              phone: String(raw.phone || ''),
              type: (raw.type as Client['type']) || 'novo',
              notes: String(raw.notes || ''),
              customSince: raw.customSince ? String(raw.customSince) : undefined,
              customLastVisit: raw.customLastVisit ? String(raw.customLastVisit) : undefined,
              birthday: raw.birthday ? String(raw.birthday) : undefined,
              archived: Boolean(raw.archived),
              archivedAt: archivedAtMs > 0 ? archivedAtMs : null,
              ownerUid: String(raw.ownerUid || userId),
              createdAt,
              updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt
            });
          });
          list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar clientes:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveClient(
    userId: string,
    clientData: Omit<Client, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
      previousName?: string;
    }
  ): Promise<Client> {
    const now = Date.now();
    const id = clientData.id || this.generateUUID();
    const client: Client = {
      id,
      name: clientData.name.trim(),
      phone: (clientData.phone || '').trim(),
      type: clientData.type || 'novo',
      notes: (clientData.notes || '').trim(),
      customSince: clientData.customSince || undefined,
      customLastVisit: clientData.customLastVisit || undefined,
      birthday: clientData.birthday || undefined,
      archived: Boolean(clientData.archived),
      archivedAt: clientData.archivedAt ?? null,
      ownerUid: userId,
      createdAt: clientData.createdAt || now,
      updatedAt: now
    };

    if (!userId || userId === KAROL_PROTECTED_UID) {
      if (userId === KAROL_PROTECTED_UID) console.warn('Operação protegida.');
      return client;
    }

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const payload: Record<string, any> = {
        id: client.id,
        name: client.name,
        phone: client.phone,
        type: client.type,
        notes: client.notes || '',
        customSince: client.customSince || null,
        customLastVisit: client.customLastVisit || null,
        birthday: client.birthday || null,
        archived: client.archived,
        archivedAt: client.archivedAt,
        createdAt: client.createdAt,
        updatedAt: client.updatedAt,
        ownerUid: userId
      };
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'clients', id), payload, { merge: true }),
          15000,
          'Tempo limite excedido ao salvar cliente.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o cliente'));
      }
      await this.clearTombstone(userId, id);
      const prevNameTrimmed = (clientData.previousName ?? '').trim();
      const shouldPropagate =
        Boolean(clientData.id) &&
        Boolean(client.name) &&
        clientData.previousName !== undefined &&
        prevNameTrimmed !== client.name;
      if (shouldPropagate) {
        await this.propagateClientNameSnapshot(userId, id, client.name);
      }
    }

    return client;
  }

  public static async createClient(
    userId: string,
    clientData: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<Client> {
    return this.saveClient(userId, clientData);
  }

  public static async archiveClient(userId: string, clientId: string, archived: boolean): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const now = Date.now();
      try {
        await withTimeout(
          updateDoc(doc(db, 'users', userId, 'clients', clientId), {
            archived,
            archivedAt: archived ? now : null,
            updatedAt: now,
            ownerUid: userId
          }),
          15000,
          'Tempo limite excedido ao atualizar cliente.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'atualizar o cliente'));
      }
    }
  }

  public static async propagateClientNameSnapshot(
    userId: string,
    clientId: string,
    clientName: string
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID || !clientId || !clientName) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    try {
      const apptsSnap = await getDocs(
        query(collection(db, 'users', userId, 'appointments'), where('clientId', '==', clientId))
      );
      for (const d of apptsSnap.docs) {
        if (d.data().clientNameSnapshot !== clientName) {
          await updateDoc(d.ref, { clientNameSnapshot: clientName, ownerUid: userId });
        }
      }
      const txSnap = await getDocs(
        query(collection(db, 'users', userId, 'transactions'), where('clientId', '==', clientId))
      );
      for (const d of txSnap.docs) {
        if (d.data().clientNameSnapshot !== clientName) {
          await updateDoc(d.ref, { clientNameSnapshot: clientName, ownerUid: userId });
        }
      }
    } catch (e) {
      console.warn('Erro ao propagar nome do cliente:', e);
    }
  }

  public static async deleteClient(
    userId: string,
    clientId: string,
    clientNameSnapshot?: string
  ): Promise<void> {
    if (userId === KAROL_PROTECTED_UID) return;
    if (clientNameSnapshot) {
      await this.propagateClientNameSnapshot(userId, clientId, clientNameSnapshot);
    }
    await this.deleteEntity(userId, clientId, 'client', 'clients');
  }

  // ==================== SERVICES ====================
  public static subscribeToServices(
    userId: string,
    onData: (services: ServiceItem[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'services');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: ServiceItem[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const dur = Number(raw.durationMinutes ?? raw.duration ?? 30) || 30;
            list.push({
              id: docSnap.id,
              name: String(raw.name || ''),
              price: Number(raw.price) || 0,
              durationMinutes: dur,
              duration: dur,
              description: String(raw.description || ''),
              category: String(raw.category || ''),
              photoBase64: String(raw.photoBase64 || ''),
              ownerUid: String(raw.ownerUid || userId),
              updatedAt: parseFirestoreMillis(raw.updatedAt)
            });
          });
          list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar serviços:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar serviços:', e);
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveService(
    userId: string,
    serviceData: {
      id?: string;
      name: string;
      price: number;
      durationMinutes?: number;
      description?: string;
      category?: string;
      photoBase64?: string;
      previousPhotoBase64?: string;
    }
  ): Promise<ServiceItem> {
    const isEdit = Boolean(serviceData.id);
    const id = serviceData.id || this.generateUUID();
    const dur = Math.max(5, Math.min(720, Number(serviceData.durationMinutes) || 30));
    const now = Date.now();
    const nextPhoto = (serviceData.photoBase64 || '').trim();
    const prevPhoto =
      serviceData.previousPhotoBase64 !== undefined
        ? (serviceData.previousPhotoBase64 || '').trim()
        : undefined;
    const item: ServiceItem = {
      id,
      name: serviceData.name.trim(),
      price: Number(serviceData.price) || 0,
      durationMinutes: dur,
      duration: dur,
      description: (serviceData.description || '').trim().slice(0, 240),
      category: (serviceData.category || '').trim().slice(0, 40),
      photoBase64: nextPhoto,
      ownerUid: userId,
      updatedAt: now
    };

    if (!userId || userId === KAROL_PROTECTED_UID) return item;

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const payload: Record<string, any> = {
        id: item.id,
        name: item.name,
        price: item.price,
        durationMinutes: item.durationMinutes,
        description: item.description || '',
        category: item.category || '',
        ownerUid: userId,
        updatedAt: now
      };
      // Só envia photoBase64 se for criação ou se a foto foi informada e realmente mudou (poupa ~35-80 KiB/write)
      if (
        !isEdit ||
        (serviceData.photoBase64 !== undefined &&
          (prevPhoto === undefined || prevPhoto !== nextPhoto))
      ) {
        payload.photoBase64 = nextPhoto;
      }
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'services', id), payload, { merge: true }),
          15000,
          'Tempo limite excedido ao salvar serviço.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o serviço'));
      }
      await this.clearTombstone(userId, id);
    }

    return item;
  }

  public static async createService(
    userId: string,
    name: string,
    price: number,
    duration = 30
  ): Promise<ServiceItem> {
    return this.saveService(userId, { name, price, durationMinutes: duration });
  }

  public static async deleteService(userId: string, serviceId: string): Promise<void> {
    return this.deleteEntity(userId, serviceId, 'service', 'services');
  }

  // ==================== TRANSACTIONS ====================
  public static subscribeToTransactions(
    userId: string,
    onData: (transactions: Transaction[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'transactions');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: Transaction[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            const isoDate = normalizeDateIso(raw.date, createdAt);
            const desc = String(raw.desc || raw.title || (raw.type === 'saida' ? 'Saída' : 'Entrada'));
            const snapshotName = String(raw.clientNameSnapshot || raw.clientName || '');
            list.push({
              id: docSnap.id,
              type: raw.type === 'saida' ? 'saida' : 'entrada',
              desc,
              value: Number(raw.value) || 0,
              date: isoDate,
              clientId: raw.clientId ? String(raw.clientId) : null,
              paymentMethod: raw.paymentMethod || null,
              appointmentId: raw.appointmentId ? String(raw.appointmentId) : null,
              auto: Boolean(raw.auto),
              createdAt,
              ownerUid: String(raw.ownerUid || userId),
              clientNameSnapshot: snapshotName,
              title: raw.title,
              clientName: raw.clientName,
              dateStr: raw.dateStr
            });
          });
          list.sort((a, b) => {
            const dCmp = (b.date || '').localeCompare(a.date || '');
            if (dCmp !== 0) return dCmp;
            return (b.createdAt || 0) - (a.createdAt || 0);
          });
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar transações financeiras:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveTransaction(
    userId: string,
    txData: Omit<Transaction, 'id'> & { id?: string }
  ): Promise<Transaction> {
    const id = txData.id || this.generateUUID();
    const createdAt = txData.createdAt || Date.now();
    const record: Transaction = {
      id,
      type: txData.type || 'entrada',
      desc: (txData.desc || txData.title || '').trim(),
      value: Number(txData.value) || 0,
      date: normalizeDateIso(txData.date, createdAt),
      clientId: txData.clientId || null,
      paymentMethod: txData.paymentMethod || null,
      appointmentId: txData.appointmentId || null,
      auto: Boolean(txData.auto),
      createdAt,
      ownerUid: userId,
      clientNameSnapshot: (txData.clientNameSnapshot || txData.clientName || '').trim()
    };

    if (!userId || userId === KAROL_PROTECTED_UID) return record;

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      try {
        await withTimeout(
          setDoc(
            doc(db, 'users', userId, 'transactions', id),
            {
              id: record.id,
              type: record.type,
              desc: record.desc,
              value: record.value,
              date: record.date,
              clientId: record.clientId,
              paymentMethod: record.paymentMethod,
              appointmentId: record.appointmentId,
              auto: record.auto,
              createdAt: record.createdAt,
              ownerUid: userId,
              clientNameSnapshot: record.clientNameSnapshot
            },
            { merge: true }
          ),
          15000,
          'Tempo limite excedido ao salvar lançamento.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o lançamento'));
      }
      await this.clearTombstone(userId, id);
    }

    return record;
  }

  public static async createTransaction(
    userId: string,
    txData: Omit<Transaction, 'id'>
  ): Promise<Transaction> {
    return this.saveTransaction(userId, txData);
  }

  public static async deleteTransaction(userId: string, txId: string): Promise<void> {
    return this.deleteEntity(userId, txId, 'transaction', 'transactions');
  }

  // ==================== PRODUCTS (ESTOQUE & VITRINE) ====================
  public static subscribeToProducts(
    userId: string,
    onData: (products: Product[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'products');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: Product[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            list.push({
              id: docSnap.id,
              name: String(raw.name || ''),
              qty: Number(raw.qty) || 0,
              minQty: Number(raw.minQty ?? 1) || 0,
              cost: Number(raw.cost) || 0,
              price: Number(raw.price) || 0,
              forSale: Boolean(raw.forSale),
              category: String(raw.category || ''),
              description: String(raw.description || ''),
              showInBooking: raw.showInBooking !== undefined ? Boolean(raw.showInBooking) : true,
              photoBase64: String(raw.photoBase64 || ''),
              updatedAt: parseFirestoreMillis(raw.updatedAt),
              ownerUid: String(raw.ownerUid || userId)
            });
          });
          list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar produtos:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar produtos:', e);
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveProduct(
    userId: string,
    productData: Omit<Product, 'id'> & { id?: string; previousPhotoBase64?: string }
  ): Promise<Product> {
    const isEdit = Boolean(productData.id);
    const id = productData.id || this.generateUUID();
    const now = Date.now();
    const nextPhoto = (productData.photoBase64 || '').trim();
    const prevPhoto =
      productData.previousPhotoBase64 !== undefined
        ? (productData.previousPhotoBase64 || '').trim()
        : undefined;
    const record: Product = {
      id,
      name: productData.name.trim(),
      qty: Math.max(0, Math.round(Number(productData.qty) || 0)),
      minQty: Math.max(0, Math.round(Number(productData.minQty) || 0)),
      cost: Math.max(0, Number(productData.cost) || 0),
      price: Math.max(0, Number(productData.price) || 0),
      forSale: Boolean(productData.forSale),
      category: (productData.category || '').trim().slice(0, 40),
      description: (productData.description || '').trim().slice(0, 240),
      showInBooking: productData.showInBooking !== undefined ? Boolean(productData.showInBooking) : true,
      photoBase64: nextPhoto,
      updatedAt: Math.max(now, Number(productData.updatedAt) || 0),
      ownerUid: userId
    };

    if (!userId || userId === KAROL_PROTECTED_UID) return record;

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const payload: Record<string, any> = {
        id: record.id,
        name: record.name,
        qty: record.qty,
        minQty: record.minQty,
        cost: record.cost,
        price: record.price,
        forSale: record.forSale,
        category: record.category,
        description: record.description,
        showInBooking: record.showInBooking,
        updatedAt: record.updatedAt,
        ownerUid: userId
      };
      // Só envia photoBase64 se for criação ou se a foto foi informada e realmente mudou (poupa ~35 KiB/write)
      if (
        !isEdit ||
        (productData.photoBase64 !== undefined &&
          (prevPhoto === undefined || prevPhoto !== nextPhoto))
      ) {
        payload.photoBase64 = nextPhoto;
      }
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'products', id), payload, { merge: true }),
          15000,
          'Tempo limite excedido ao salvar produto.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o produto'));
      }
      await this.clearTombstone(userId, id);
    }

    return record;
  }

  /**
   * Atualiza APENAS o estoque (qty) e updatedAt do produto sem reenviar foto Base64.
   * Reduz cada baixa de estoque de ~35 KiB para ~60 bytes (1 write unit no Enterprise).
   */
  public static async updateProductQty(
    userId: string,
    productId: string,
    qty: number,
    updatedAt?: number
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID || !productId) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const safeQty = Math.max(0, Math.round(Number(qty) || 0));
    const ts = Math.max(Date.now(), Number(updatedAt) || 0);
    try {
      await withTimeout(
        setDoc(
          doc(db, 'users', userId, 'products', productId),
          { qty: safeQty, updatedAt: ts, ownerUid: userId },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao atualizar estoque.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'atualizar o estoque'));
    }
  }

  public static async deleteProduct(userId: string, productId: string): Promise<void> {
    return this.deleteEntity(userId, productId, 'product', 'products');
  }

  // ==================== BLOCKED TIMES ====================
  public static subscribeToBlockedTimes(
    userId: string,
    onData: (blockedTimes: BlockedTime[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'blocked_times');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: BlockedTime[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            list.push({
              id: docSnap.id,
              date: String(raw.date || ''),
              startTime: String(raw.startTime || raw.start || '12:00'),
              endTime: String(raw.endTime || raw.end || '13:00'),
              reason: String(raw.reason || 'Horário bloqueado'),
              createdAt,
              updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt,
              ownerUid: String(raw.ownerUid || userId)
            });
          });
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar bloqueios:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar bloqueios:', e);
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveBlockedTime(
    userId: string,
    data: Omit<BlockedTime, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<BlockedTime> {
    const now = Date.now();
    const id = data.id || this.generateUUID();
    const record: BlockedTime = {
      id,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      reason: data.reason.trim() || 'Horário bloqueado',
      createdAt: now,
      updatedAt: now,
      ownerUid: userId
    };

    if (!userId || userId === KAROL_PROTECTED_UID) return record;

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'blocked_times', id), record, { merge: true }),
          15000,
          'Tempo limite excedido ao bloquear horário.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'bloquear o horário'));
      }
      await this.clearTombstone(userId, id);
    }

    return record;
  }

  public static async deleteBlockedTime(userId: string, blockedId: string): Promise<void> {
    return this.deleteEntity(userId, blockedId, 'blocked_time', 'blocked_times');
  }

  // ==================== SETTINGS (Mobile usa /settings/1) ====================
  public static subscribeToSettings(
    userId: string,
    onData: (settings: BusinessSettings, meta?: SnapshotMeta) => void,
    onInitialLoaded?: () => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      onInitialLoaded?.();
      return () => {};
    }

    try {
      let hasPrimary = false;
      let resolvedPrimary = false;
      let resolvedLegacy = false;
      const notifyLoaded = () => {
        if (resolvedPrimary && resolvedLegacy) {
          onInitialLoaded?.();
        }
      };

      const doc1 = doc(db, 'users', userId, 'settings', '1');
      const docLegacy = doc(db, 'users', userId, 'settings', 'business');

      const normalizeOnboardingStatus = (val: unknown): BusinessSettings['onboardingStatus'] => {
        if (val === 'in_progress' || val === 'deferred' || val === 'completed') return val;
        return 'not_started';
      };

      const normalizeTourStatus = (val: unknown): BusinessSettings['tourStatus'] => {
        if (val === 'in_progress' || val === 'skipped' || val === 'completed') return val;
        return 'not_started';
      };

      const mapSettings = (raw: Record<string, any>): BusinessSettings => ({
        id: 1,
        businessName: String(raw.businessName || raw.companyName || 'Meu Negócio'),
        businessSubtitle: String(raw.businessSubtitle || raw.subtitle || 'Você está no seu painel de clientes'),
        notificationsEnabled: raw.notificationsEnabled ?? true,
        reminderMinutesBefore: Number(raw.reminderMinutesBefore ?? 30) || 30,
        notifyUpcomingReminder: raw.notifyUpcomingReminder ?? true,
        notifyCancelledAppointments: raw.notifyCancelledAppointments ?? true,
        notifyClientArrived: raw.notifyClientArrived ?? true,
        notifyClientBirthday: raw.notifyClientBirthday ?? true,
        notifyNewClient: raw.notifyNewClient ?? true,
        notifyOnlineBookingRequest: raw.notifyOnlineBookingRequest ?? true,
        businessLogoBase64: String(raw.businessLogoBase64 || ''),
        primaryColorHex: normalizeOptionalHexColor(raw.primaryColorHex),
        secondaryColorHex: normalizeOptionalHexColor(raw.secondaryColorHex),
        backgroundColorHex: normalizeOptionalHexColor(raw.backgroundColorHex),
        coverPhotoBase64: String(raw.coverPhotoBase64 || ''),
        businessAddress: String(raw.businessAddress || ''),
        businessWhatsapp: String(raw.businessWhatsapp || ''),
        businessInstagram: String(raw.businessInstagram || ''),
        galleryPhotosJson: String(raw.galleryPhotosJson || ''),
        ownerUid: String(raw.ownerUid || userId),
        updatedAt: parseFirestoreMillis(raw.updatedAt),
        onlineBookingEnabled: Boolean(raw.onlineBookingEnabled),
        autoConfirmOnlineBooking: Boolean(raw.autoConfirmOnlineBooking),
        bookingSlug: String(raw.bookingSlug || ''),
        bookingWorkingDays: String(raw.bookingWorkingDays || '1,2,3,4,5,6'),
        bookingStartHour: String(raw.bookingStartHour || '08:00'),
        bookingEndHour: String(raw.bookingEndHour || '19:00'),
        bookingDayHoursJson: String(raw.bookingDayHoursJson || ''),
        bookingSlotStepMinutes: Math.min(120, Math.max(15, Number(raw.bookingSlotStepMinutes ?? 30) || 30)),
        bookingMinAdvanceHours: Math.min(168, Math.max(0, Number(raw.bookingMinAdvanceHours ?? 2) || 2)),
        bookingMaxDaysAhead: Math.min(90, Math.max(1, Number(raw.bookingMaxDaysAhead ?? 30) || 30)),
        bookingBaseUrl: String(raw.bookingBaseUrl || ''),
        onboardingWelcomeSeen: Boolean(raw.onboardingWelcomeSeen),
        onboardingStatus: normalizeOnboardingStatus(raw.onboardingStatus),
        onboardingStep: Math.max(0, Number(raw.onboardingStep ?? 0) || 0),
        bookingLinkShared: Boolean(raw.bookingLinkShared),
        tourStatus: normalizeTourStatus(raw.tourStatus),
        tourStepIndex: Math.max(0, Number(raw.tourStepIndex ?? 0) || 0),
        tourCompleted: Boolean(
          raw.tourCompleted ??
            (raw.tourStatus === 'completed' || raw.tourStatus === 'skipped')
        ),
        checklistDismissed: Boolean(raw.checklistDismissed)
      });

      const unsub1 = onSnapshot(
        doc1,
        (snap) => {
          resolvedPrimary = true;
          if (snap.exists()) {
            hasPrimary = true;
            onData(mapSettings(snap.data() as Record<string, any>), {
              fromCache: Boolean(snap.metadata?.fromCache),
              hasPendingWrites: Boolean(snap.metadata?.hasPendingWrites)
            });
            onInitialLoaded?.();
          } else {
            notifyLoaded();
          }
        },
        () => {
          resolvedPrimary = true;
          notifyLoaded();
        }
      );

      const unsubLegacy = onSnapshot(
        docLegacy,
        (snap) => {
          resolvedLegacy = true;
          if (!hasPrimary && snap.exists()) {
            onData(mapSettings(snap.data() as Record<string, any>), {
              fromCache: Boolean(snap.metadata?.fromCache),
              hasPendingWrites: Boolean(snap.metadata?.hasPendingWrites)
            });
            onInitialLoaded?.();
          } else {
            notifyLoaded();
          }
        },
        () => {
          resolvedLegacy = true;
          notifyLoaded();
        }
      );

      return () => {
        unsub1();
        unsubLegacy();
      };
    } catch (e) {
      console.warn('Erro ao escutar configurações:', e);
      onInitialLoaded?.();
      return () => {};
    }
  }

  /**
   * Grava APENAS os campos alterados em users/{uid}/settings/1 (merge: true),
   * evitando reenviar businessLogoBase64, coverPhotoBase64 e galleryPhotosJson
   * em cliques de onboarding, tutorial, notificações, downgrade ou configuração de link.
   */
  public static async patchSettings(
    userId: string,
    updates: Partial<BusinessSettings>,
    hasBusinessAccess?: boolean,
    options?: { previousSettings?: Partial<BusinessSettings>; reason?: string }
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const prev = options?.previousSettings;
    const payload: Record<string, any> = {
      id: 1,
      ownerUid: userId,
      updatedAt: Date.now()
    };

    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || key === 'id' || key === 'ownerUid' || key === 'updatedAt') {
        continue;
      }
      let nextVal: any = value;
      if (key === 'primaryColorHex' || key === 'secondaryColorHex' || key === 'backgroundColorHex') {
        nextVal = normalizeOptionalHexColor(typeof value === 'string' ? value : '');
      } else if (key === 'businessAddress') {
        nextVal = String(value || '').trim().slice(0, 160);
      } else if (key === 'businessWhatsapp') {
        nextVal = String(value || '').trim().slice(0, 32);
      } else if (key === 'businessInstagram') {
        nextVal = normalizeInstagramHandleOrUrl(value as string);
      } else if (key === 'bookingDayHoursJson') {
        nextVal = encodeDayHoursJson(parseDayHoursJson(value as string));
      } else if (key === 'onlineBookingEnabled') {
        nextVal = hasBusinessAccess === false ? false : Boolean(value);
      } else if (key === 'autoConfirmOnlineBooking' || key === 'tourCompleted') {
        nextVal = Boolean(value);
      }

      if (prev && key in prev) {
        const prevVal = (prev as Record<string, any>)[key];
        if (
          key === 'businessLogoBase64' ||
          key === 'coverPhotoBase64' ||
          key === 'galleryPhotosJson'
        ) {
          if (String(prevVal || '') === String(nextVal || '')) continue;
        } else if (Object.is(prevVal, nextVal)) {
          continue;
        }
      }

      payload[key] = nextVal;
    }

    const changedKeys = Object.keys(payload).filter(
      (k) => k !== 'id' && k !== 'ownerUid' && k !== 'updatedAt'
    );
    // Se só sobraram id, ownerUid e updatedAt, não há nada real para gravar
    if (changedKeys.length === 0) return;

    console.info(
      `[MARQEI write] patchSettings ~${estimatePayloadKb(payload)} KB | reason=${options?.reason || 'settings'} | keys=${changedKeys.join(',')}`
    );

    try {
      await withTimeout(
        setDoc(doc(db, 'users', userId, 'settings', '1'), payload, { merge: true }),
        15000,
        'Tempo limite excedido ao salvar configurações.'
      );
    } catch (e) {
      if (isQuotaExceededError(e)) {
        throw new Error(friendlyFirestoreError(e, 'salvar as configurações'));
      }
      if (isPermissionDeniedError(e)) {
        const detail = await this.diagnosePublishPermissionDenied(
          userId,
          sanitizeSlug(updates.bookingSlug || ''),
          'settings'
        );
        throw new Error(detail);
      }
      throw new Error(friendlyFirestoreError(e, 'salvar as configurações'));
    }
  }

  public static async updateSettings(
    userId: string,
    settings: BusinessSettings,
    hasBusinessAccess?: boolean,
    previousSettings?: Partial<BusinessSettings>
  ): Promise<void> {
    return this.patchSettings(userId, settings, hasBusinessAccess, {
      previousSettings,
      reason: 'updateSettings'
    });
  }

  // ==================== PROFESSIONALS (EQUIPE) & STAFF ACCESS ====================
  public static subscribeToProfessionals(
    userId: string,
    onData: (professionals: Professional[], meta?: SnapshotMeta) => void,
    onError?: (error: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const collRef = collection(db, 'users', userId, 'professionals');
      return onSnapshot(
        collRef,
        (snapshot) => {
          const list: Professional[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            list.push({
              id: docSnap.id,
              name: String(raw.name || ''),
              specialty: String(raw.specialty || ''),
              phone: String(raw.phone || ''),
              email: String(raw.email || '').trim().toLowerCase(),
              colorHex: String(raw.colorHex || '#FF6B00'),
              commissionPercent: Math.min(100, Math.max(0, Number(raw.commissionPercent) || 0)),
              active: raw.active !== undefined ? Boolean(raw.active) : true,
              availableOnline: raw.availableOnline !== undefined ? Boolean(raw.availableOnline) : true,
              photoBase64: String(raw.photoBase64 || ''),
              createdAt,
              updatedAt: parseFirestoreMillis(raw.updatedAt) || createdAt,
              ownerUid: String(raw.ownerUid || userId)
            });
          });
          list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar profissionais:', err);
          if (onError) onError(err);
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar profissionais:', e);
      if (onError) onError(e);
      return () => {};
    }
  }

  public static async saveProfessional(
    userId: string,
    profData: Omit<Professional, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
      previousPhotoBase64?: string;
    },
    syncOptions?: {
      businessName?: string;
      hasBusinessAccess?: boolean;
      oldEmail?: string;
    }
  ): Promise<Professional> {
    const isEdit = Boolean(profData.id);
    const now = Date.now();
    const id = profData.id || this.generateUUID();
    const cleanEmail = (profData.email || '').trim().toLowerCase();
    const nextPhoto = (profData.photoBase64 || '').trim();
    const prevPhoto =
      profData.previousPhotoBase64 !== undefined
        ? (profData.previousPhotoBase64 || '').trim()
        : undefined;
    const record: Professional = {
      id,
      name: profData.name.trim(),
      specialty: (profData.specialty || '').trim(),
      phone: (profData.phone || '').trim(),
      email: cleanEmail,
      colorHex: (profData.colorHex || '#FF6B00').trim() || '#FF6B00',
      commissionPercent: Math.min(100, Math.max(0, Number(profData.commissionPercent) || 0)),
      active: profData.active !== undefined ? Boolean(profData.active) : true,
      availableOnline: profData.availableOnline !== undefined ? Boolean(profData.availableOnline) : true,
      photoBase64: nextPhoto,
      createdAt: profData.createdAt || now,
      updatedAt: now,
      ownerUid: userId
    };

    if (!userId || userId === KAROL_PROTECTED_UID) return record;

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const payload: Record<string, any> = {
        id: record.id,
        name: record.name,
        specialty: record.specialty,
        phone: record.phone,
        email: record.email,
        colorHex: record.colorHex,
        commissionPercent: record.commissionPercent,
        active: record.active,
        availableOnline: record.availableOnline,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        ownerUid: userId
      };
      // Só envia photoBase64 se for criação ou se a foto foi informada e realmente mudou
      if (
        !isEdit ||
        (profData.photoBase64 !== undefined &&
          (prevPhoto === undefined || prevPhoto !== nextPhoto))
      ) {
        payload.photoBase64 = nextPhoto;
      }
      try {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'professionals', id), payload, { merge: true }),
          15000,
          'Tempo limite excedido ao salvar profissional.'
        );
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'salvar o profissional'));
      }
      await this.clearTombstone(userId, id);
      await this.syncStaffAccessForProfessional(
        userId,
        record,
        syncOptions?.businessName || 'Meu Negócio',
        Boolean(syncOptions?.hasBusinessAccess),
        syncOptions?.oldEmail
      );
    }

    return record;
  }

  public static async deleteProfessional(
    userId: string,
    professionalId: string,
    knownEmail?: string
  ): Promise<void> {
    await this.deleteEntity(userId, professionalId, 'professional', 'professionals');
    await this.cleanupStaffAccessForProfessional(userId, professionalId, knownEmail);
  }

  public static async syncStaffAccessForProfessional(
    userId: string,
    prof: Professional,
    businessName: string,
    hasBusinessAccess: boolean,
    oldEmail?: string,
    prefetched?: {
      accessDocs?: Map<string, DocumentSnapshot>;
      memberDocs?: Map<string, DocumentSnapshot>;
    }
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const accessDocId = `${userId}__${prof.id}`;
    const cleanNewEmail = (prof.email || '').trim().toLowerCase();
    const cleanOldEmail = (oldEmail || '').trim().toLowerCase();

    try {
      const isLinkActive = Boolean(prof.active) && hasBusinessAccess;
      const resolvedBiz = (businessName || 'Meu Negócio').trim().slice(0, 100) || 'Meu Negócio';
      const resolvedProfName = (prof.name || 'Profissional').trim().slice(0, 100) || 'Profissional';
      const resolvedEmail = cleanNewEmail.slice(0, 160);
      const resolvedColor = (prof.colorHex || '#FF6B00').trim().slice(0, 20) || '#FF6B00';
      const resolvedCommission = Math.min(100, Math.max(0, Number(prof.commissionPercent) || 0));

      const desiredStateJson = resolvedEmail
        ? JSON.stringify({
            ownerUid: userId,
            professionalId: prof.id,
            professionalName: resolvedProfName,
            businessName: resolvedBiz,
            staffEmail: resolvedEmail,
            colorHex: resolvedColor,
            commissionPercent: resolvedCommission,
            active: isLinkActive
          })
        : '';

      if (cleanOldEmail && cleanOldEmail !== cleanNewEmail) {
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, cleanOldEmail));
      }

      // Se não há prefetched, não mudou o e-mail e o estado desejado é idêntico ao salvo localmente, evita leitura/gravação
      if (
        resolvedEmail &&
        !prefetched &&
        (!cleanOldEmail || cleanOldEmail === cleanNewEmail) &&
        safeReadLocalStorage(this.getStaffMemberStorageKey(userId, resolvedEmail)) === desiredStateJson
      ) {
        return;
      }

      let existingAccessSnap: DocumentSnapshot | null =
        prefetched?.accessDocs?.get(accessDocId) || null;
      if (!existingAccessSnap && !prefetched?.accessDocs) {
        try {
          existingAccessSnap = await getDoc(doc(db, 'staff_access', accessDocId));
        } catch {
          existingAccessSnap = null;
        }
      }
      const existingAccessData = existingAccessSnap?.exists()
        ? (existingAccessSnap.data() as Record<string, any>)
        : null;
      const remoteOldEmail = existingAccessData
        ? String(existingAccessData.staffEmail || '').trim().toLowerCase()
        : '';

      if (cleanOldEmail && cleanOldEmail !== cleanNewEmail) {
        const shouldDelOld =
          !prefetched?.memberDocs || prefetched.memberDocs.has(cleanOldEmail);
        if (shouldDelOld) {
          try {
            await deleteDoc(doc(db, 'users', userId, 'staff_members', cleanOldEmail));
          } catch {
            // ignore
          }
        }
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, cleanOldEmail));
      }
      if (remoteOldEmail && remoteOldEmail !== cleanNewEmail) {
        const shouldDelRemote =
          !prefetched?.memberDocs || prefetched.memberDocs.has(remoteOldEmail);
        if (shouldDelRemote) {
          try {
            await deleteDoc(doc(db, 'users', userId, 'staff_members', remoteOldEmail));
          } catch {
            // ignore
          }
        }
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, remoteOldEmail));
      }

      if (!cleanNewEmail) {
        if (existingAccessData) {
          try {
            await deleteDoc(doc(db, 'staff_access', accessDocId));
          } catch {
            // ignore
          }
        }
        return;
      }

      const now = Date.now();
      const accessChanged =
        !existingAccessData ||
        String(existingAccessData.ownerUid || '') !== userId ||
        String(existingAccessData.professionalId || '') !== prof.id ||
        String(existingAccessData.professionalName || '') !== resolvedProfName ||
        String(existingAccessData.businessName || '') !== resolvedBiz ||
        String(existingAccessData.staffEmail || '').trim().toLowerCase() !== resolvedEmail ||
        String(existingAccessData.colorHex || '') !== resolvedColor ||
        Number(existingAccessData.commissionPercent ?? -1) !== resolvedCommission ||
        Boolean(existingAccessData.active) !== isLinkActive;

      if (accessChanged) {
        await withTimeout(
          setDoc(doc(db, 'staff_access', accessDocId), {
            ownerUid: userId,
            professionalId: prof.id,
            professionalName: resolvedProfName,
            businessName: resolvedBiz,
            staffEmail: resolvedEmail,
            colorHex: resolvedColor,
            commissionPercent: resolvedCommission,
            active: isLinkActive,
            updatedAt: now
          }),
          15000,
          'Tempo limite excedido ao sincronizar acesso da equipe.'
        );
      }

      let existingMemberSnap: DocumentSnapshot | null =
        prefetched?.memberDocs?.get(cleanNewEmail) || null;
      if (!existingMemberSnap && !prefetched?.memberDocs) {
        try {
          existingMemberSnap = await getDoc(doc(db, 'users', userId, 'staff_members', cleanNewEmail));
        } catch {
          existingMemberSnap = null;
        }
      }
      const existingMemberData = existingMemberSnap?.exists()
        ? (existingMemberSnap.data() as Record<string, any>)
        : null;

      const memberChanged =
        !existingMemberData ||
        String(existingMemberData.professionalId || '') !== prof.id ||
        String(existingMemberData.staffEmail || '').trim().toLowerCase() !== resolvedEmail ||
        Boolean(existingMemberData.active) !== isLinkActive;

      if (memberChanged) {
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'staff_members', cleanNewEmail), {
            professionalId: prof.id,
            staffEmail: resolvedEmail,
            active: isLinkActive,
            updatedAt: now
          }),
          15000,
          'Tempo limite excedido ao sincronizar membro da equipe.'
        );
      }

      safeWriteLocalStorage(this.getStaffMemberStorageKey(userId, resolvedEmail), desiredStateJson);
    } catch (e) {
      if (cleanNewEmail) {
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, cleanNewEmail));
      }
      console.warn('Erro ao sincronizar acesso da equipe:', e);
    }
  }

  public static async syncAllStaffAccessForOwner(
    userId: string,
    professionals: Professional[],
    businessName: string,
    hasBusinessAccess: boolean,
    options?: { force?: boolean }
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    try {
      const validEmails = new Set(
        professionals
          .map((p) => (p.email || '').trim().toLowerCase())
          .filter(Boolean)
      );
      const validProfIdsWithEmail = new Set(
        professionals
          .filter((p) => Boolean((p.email || '').trim()))
          .map((p) => p.id)
      );
      const resolvedBiz = (businessName || 'Meu Negócio').trim().slice(0, 100) || 'Meu Negócio';
      const storedEmails = this.listStoredStaffMemberEmails(userId);
      const hasStaleStoredEmail = storedEmails.some((em) => !validEmails.has(em));

      if (!options?.force && !hasStaleStoredEmail) {
        let allMatchCache = true;
        for (const prof of professionals) {
          const cleanEmail = (prof.email || '').trim().toLowerCase().slice(0, 160);
          if (!cleanEmail) continue;
          const desiredStateJson = JSON.stringify({
            ownerUid: userId,
            professionalId: prof.id,
            professionalName: (prof.name || 'Profissional').trim().slice(0, 100) || 'Profissional',
            businessName: resolvedBiz,
            staffEmail: cleanEmail,
            colorHex: (prof.colorHex || '#FF6B00').trim().slice(0, 20) || '#FF6B00',
            commissionPercent: Math.min(100, Math.max(0, Number(prof.commissionPercent) || 0)),
            active: Boolean(prof.active) && hasBusinessAccess
          });
          if (safeReadLocalStorage(this.getStaffMemberStorageKey(userId, cleanEmail)) !== desiredStateJson) {
            allMatchCache = false;
            break;
          }
        }
        if (allMatchCache) {
          return;
        }
      }

      const [existingMembers, existingAccess] = await Promise.all([
        getDocs(collection(db, 'users', userId, 'staff_members')),
        getDocs(query(collection(db, 'staff_access'), where('ownerUid', '==', userId)))
      ]);

      const memberDocs = new Map<string, DocumentSnapshot>();
      existingMembers.docs.forEach((d) => memberDocs.set(d.id, d));

      const accessDocs = new Map<string, DocumentSnapshot>();
      existingAccess.docs.forEach((d) => accessDocs.set(d.id, d));

      for (const prof of professionals) {
        await this.syncStaffAccessForProfessional(
          userId,
          prof,
          businessName,
          hasBusinessAccess,
          undefined,
          { accessDocs, memberDocs }
        );
      }

      for (const d of existingMembers.docs) {
        if (!validEmails.has(d.id)) {
          try {
            await deleteDoc(d.ref);
          } catch {
            // ignore
          }
          safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, d.id));
        }
      }

      for (const em of storedEmails) {
        if (!validEmails.has(em)) {
          safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, em));
        }
      }

      for (const d of existingAccess.docs) {
        const pid = String(d.data()?.professionalId || '');
        if (!validProfIdsWithEmail.has(pid)) {
          try {
            await deleteDoc(d.ref);
          } catch {
            // ignore
          }
          const staleEmail = String(d.data()?.staffEmail || '').trim().toLowerCase();
          if (staleEmail) {
            safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, staleEmail));
          }
        }
      }
    } catch (e) {
      console.warn('Erro ao sincronizar lista de acessos da equipe:', e);
    }
  }

  private static async cleanupStaffAccessForProfessional(
    userId: string,
    professionalId: string,
    knownEmail?: string
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const accessDocId = `${userId}__${professionalId}`;
    try {
      let remoteEmail = '';
      try {
        const existingSnap = await getDoc(doc(db, 'staff_access', accessDocId));
        if (existingSnap.exists()) {
          remoteEmail = String(existingSnap.data()?.staffEmail || '').trim().toLowerCase();
        }
      } catch {
        // ignore
      }
      try {
        await deleteDoc(doc(db, 'staff_access', accessDocId));
      } catch {
        // ignore
      }
      if (remoteEmail) {
        try {
          await deleteDoc(doc(db, 'users', userId, 'staff_members', remoteEmail));
        } catch {
          // ignore
        }
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, remoteEmail));
      }
      const cleanKnown = (knownEmail || '').trim().toLowerCase();
      if (cleanKnown) {
        if (cleanKnown !== remoteEmail) {
          try {
            await deleteDoc(doc(db, 'users', userId, 'staff_members', cleanKnown));
          } catch {
            // ignore
          }
        }
        safeRemoveLocalStorage(this.getStaffMemberStorageKey(userId, cleanKnown));
      }
    } catch (e) {
      console.warn('Erro ao limpar acesso de profissional:', e);
    }
  }

  public static subscribeToStaffInvites(
    staffEmail: string,
    onData: (links: StaffWorkspaceLink[]) => void,
    onInitialLoaded?: () => void
  ) {
    const normalized = (staffEmail || '').trim().toLowerCase();
    if (!normalized) {
      onData([]);
      onInitialLoaded?.();
      return () => {};
    }
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      onInitialLoaded?.();
      return () => {};
    }

    try {
      const q = query(collection(db, 'staff_access'), where('staffEmail', '==', normalized));
      return onSnapshot(
        q,
        (snapshot) => {
          const links: StaffWorkspaceLink[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const ownerUid = String(raw.ownerUid || '').trim();
            const professionalId = String(raw.professionalId || '').trim();
            const email = String(raw.staffEmail || '').trim().toLowerCase();
            const active = Boolean(raw.active);
            if (!ownerUid || !professionalId || !email || !active) return;
            links.push({
              docId: `${ownerUid}__${professionalId}`,
              ownerUid,
              professionalId,
              professionalName: String(raw.professionalName || 'Profissional'),
              businessName: String(raw.businessName || 'Salão Parceiro'),
              staffEmail: email,
              colorHex: String(raw.colorHex || '#FF6B00'),
              commissionPercent: Math.min(100, Math.max(0, Number(raw.commissionPercent) || 0)),
              active,
              updatedAt: Number(raw.updatedAt) || 0
            });
          });
          links.sort((a, b) => {
            const byBiz = a.businessName.localeCompare(b.businessName, 'pt-BR', { sensitivity: 'base' });
            if (byBiz !== 0) return byBiz;
            return a.professionalName.localeCompare(b.professionalName, 'pt-BR', { sensitivity: 'base' });
          });
          onData(links);
          onInitialLoaded?.();
        },
        (err) => {
          console.warn('Erro ao buscar acessos de equipe:', err);
          onData([]);
          onInitialLoaded?.();
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar acessos de equipe:', e);
      onInitialLoaded?.();
      return () => {};
    }
  }

  public static subscribeToStaffWorkspaceData(
    link: StaffWorkspaceLink,
    callbacks: {
      onAppointments: (appointments: Appointment[]) => void;
      onBlockedTimes: (blocks: BlockedTime[]) => void;
      onSettings: (settings: Partial<BusinessSettings>) => void;
      onProfessional: (prof: Professional | null, deactivatedReason?: string) => void;
      onError?: (msg: string) => void;
      onSyncState?: (syncing: boolean) => void;
    }
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db || !link.ownerUid || !link.professionalId) {
      callbacks.onError?.('Conexão indisponível no momento.');
      return () => {};
    }

    callbacks.onSyncState?.(true);

    const apptsQuery = query(
      collection(db, 'users', link.ownerUid, 'appointments'),
      where('professionalId', '==', link.professionalId)
    );
    const unsubAppts = onSnapshot(
      apptsQuery,
      (snapshot) => {
        const list: Appointment[] = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          const createdAt = parseFirestoreMillis(raw.createdAt);
          const updatedAt = parseFirestoreMillis(raw.updatedAt) || createdAt;
          const productsJson = extractProductsJsonFromDoc(raw);
          const productsTotal =
            raw.productsTotal !== undefined && raw.productsTotal !== null
              ? Math.max(0, Number(raw.productsTotal) || 0)
              : resolveAppointmentProductsTotal({ productsJson });
          list.push({
            id: docSnap.id,
            clientId: String(raw.clientId || ''),
            clientNameSnapshot: String(raw.clientNameSnapshot || raw.clientName || ''),
            clientName: String(raw.clientNameSnapshot || raw.clientName || ''),
            clientPhone: String(raw.clientPhone || ''),
            service: String(raw.service || raw.serviceName || ''),
            servicesJson: extractServicesJsonFromDoc(raw),
            productsJson,
            productsTotal,
            stockDeducted: Boolean(raw.stockDeducted),
            date: String(raw.date || ''),
            time: String(raw.time || '09:00'),
            duration: Number(raw.duration ?? raw.durationMinutes ?? 30) || 30,
            value: Number(raw.value ?? raw.price ?? 0) || 0,
            paidValue: Number(raw.paidValue ?? 0) || 0,
            status: (raw.status as Appointment['status']) || 'agendado',
            paymentStatus: (raw.paymentStatus as Appointment['paymentStatus']) || 'pendente',
            notes: String(raw.notes || ''),
            transId: '',
            paidAt: parseFirestoreMillis(raw.paidAt),
            paymentMethod: raw.paymentMethod || undefined,
            recurringFrom: raw.recurringFrom ? String(raw.recurringFrom) : '',
            ownerUid: link.ownerUid,
            createdAt,
            updatedAt,
            professionalId: raw.professionalId ? String(raw.professionalId) : null,
            professionalNameSnapshot: String(raw.professionalNameSnapshot || ''),
            commissionPercent:
              raw.commissionPercent !== undefined && raw.commissionPercent !== null
                ? Number(raw.commissionPercent)
                : null
          });
        });
        list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
        callbacks.onAppointments(list);
        callbacks.onSyncState?.(false);
      },
      (err) => {
        console.warn('Erro ao carregar agenda da profissional:', err);
        callbacks.onError?.('Sem permissão ou conexão instável ao carregar agenda.');
        callbacks.onSyncState?.(false);
      }
    );

    const unsubBlocks = onSnapshot(
      collection(db, 'users', link.ownerUid, 'blocked_times'),
      (snapshot) => {
        const blocks: BlockedTime[] = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data() as Record<string, any>;
          blocks.push({
            id: docSnap.id,
            date: String(raw.date || ''),
            startTime: String(raw.startTime || ''),
            endTime: String(raw.endTime || ''),
            reason: String(raw.reason || ''),
            createdAt: Number(raw.createdAt) || 0,
            updatedAt: Number(raw.updatedAt) || 0,
            ownerUid: link.ownerUid
          });
        });
        callbacks.onBlockedTimes(blocks);
      },
      (err) => {
        console.warn('Erro ao carregar bloqueios do salão:', err);
      }
    );

    const unsubSettings = onSnapshot(
      doc(db, 'users', link.ownerUid, 'settings', '1'),
      (docSnap) => {
        if (docSnap.exists()) {
          const raw = docSnap.data() as Record<string, any>;
          callbacks.onSettings({
            businessName: String(raw.businessName || raw.companyName || link.businessName || 'Salão'),
            businessSubtitle: String(
              raw.businessSubtitle || raw.subtitle || `Modo Equipe · ${link.professionalName}`
            ),
            businessLogoBase64: String(raw.businessLogoBase64 || '')
          });
        }
      },
      () => {
        // ignore optional read issue
      }
    );

    const unsubProf = onSnapshot(
      doc(db, 'users', link.ownerUid, 'professionals', link.professionalId),
      (docSnap) => {
        if (docSnap.exists()) {
          const raw = docSnap.data() as Record<string, any>;
          const active = raw.active !== undefined ? Boolean(raw.active) : true;
          if (!active) {
            callbacks.onProfessional(null, 'Seu perfil foi desativado na equipe.');
            return;
          }
          callbacks.onProfessional({
            id: docSnap.id,
            name: String(raw.name || link.professionalName),
            specialty: String(raw.specialty || ''),
            phone: String(raw.phone || ''),
            email: String(raw.email || link.staffEmail).trim().toLowerCase(),
            colorHex: String(raw.colorHex || link.colorHex),
            commissionPercent: Math.min(100, Math.max(0, Number(raw.commissionPercent ?? link.commissionPercent) || 0)),
            active,
            availableOnline: raw.availableOnline !== undefined ? Boolean(raw.availableOnline) : true,
            photoBase64: String(raw.photoBase64 || ''),
            createdAt: Number(raw.createdAt) || 0,
            updatedAt: Number(raw.updatedAt) || 0,
            ownerUid: link.ownerUid
          });
        }
      },
      () => {
        // ignore optional read issue
      }
    );

    return () => {
      unsubAppts();
      unsubBlocks();
      unsubSettings();
      unsubProf();
    };
  }

  // ==================== PUBLIC BOOKING & ONLINE REQUESTS ====================
  public static async syncPublicBookingMirror(
    userId: string,
    settings: BusinessSettings,
    services: ServiceItem[],
    appointments: Appointment[],
    blockedTimes: BlockedTime[],
    professionals: Professional[],
    pendingRequests: OnlineBookingRequest[] = [],
    options?: { throwOnError?: boolean; products?: Product[]; force?: boolean; reason?: string }
  ): Promise<PublicMirrorSyncResult> {
    if (!userId || userId === KAROL_PROTECTED_UID) return 'skipped';
    const cleanSlug = sanitizeSlug(settings.bookingSlug || '');
    if (!isValidSlug(cleanSlug)) {
      if (options?.throwOnError) {
        throw new Error('Endereço do link inválido.');
      }
      return 'skipped';
    }

    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      if (options?.throwOnError) {
        throw new Error('Conexão com o servidor indisponível.');
      }
      return 'skipped';
    }

    const products = options?.products || [];

    return this.enqueueMirrorSync<PublicMirrorSyncResult>(userId, async () => {
      const enabled = Boolean(settings.onlineBookingEnabled);
      const servicesPayload = enabled
        ? services
            .filter((s) => s.name.trim().length > 0)
            .slice(0, 50)
            .map((s) => {
              const safePrice = Number(s.price);
              const entry: Record<string, any> = {
                id: String(s.id || ''),
                name: s.name.trim().slice(0, 100),
                price: Number.isFinite(safePrice) ? Math.max(0, safePrice) : 0,
                durationMinutes: Math.round(
                  Math.min(720, Math.max(5, Number(s.durationMinutes || s.duration) || 30))
                )
              };
              const desc = (s.description || '').trim().slice(0, 240);
              if (desc) entry.description = desc;
              const cat = (s.category || '').trim().slice(0, 40);
              if (cat) entry.category = cat;
              const photoUrl = toJpegDataUrl(s.photoBase64, 80_000);
              if (photoUrl) entry.photoDataUrl = photoUrl;
              return entry;
            })
        : [];

      const productsPayload = enabled
        ? products
            .filter(
              (p) =>
                Boolean(p.forSale) &&
                p.showInBooking !== false &&
                Number(p.price) > 0 &&
                Number(p.qty) > 0 &&
                p.name.trim().length > 0
            )
            .slice(0, 80)
            .map((p) => {
              const entry: Record<string, any> = {
                id: String(p.id || ''),
                name: p.name.trim().slice(0, 80),
                price: Math.max(0, Number(p.price) || 0),
                qty: Math.max(1, Math.round(Number(p.qty) || 0))
              };
              const desc = (p.description || '').trim().slice(0, 240);
              if (desc) entry.description = desc;
              const cat = (p.category || '').trim().slice(0, 40);
              if (cat) entry.category = cat;
              const photoUrl = toJpegDataUrl(p.photoBase64, 80_000);
              if (photoUrl) entry.photoDataUrl = photoUrl;
              return entry;
            })
        : [];

      const professionalsPayload = enabled
        ? professionals
            .filter((p) => p.active && p.availableOnline)
            .slice(0, 50)
            .map((p) => {
              const entry: Record<string, any> = {
                id: p.id,
                name: p.name.trim().slice(0, 80),
                specialty: p.specialty.trim().slice(0, 80),
                colorHex: (p.colorHex || '#FF6B00').trim().slice(0, 16)
              };
              const photoUrl = toJpegDataUrl(p.photoBase64, 80_000);
              if (photoUrl) entry.photoDataUrl = photoUrl;
              return entry;
            })
        : [];

      let startHour = isValidHourMinute(settings.bookingStartHour || '')
        ? settings.bookingStartHour.trim()
        : '08:00';
      let endHour = isValidHourMinute(settings.bookingEndHour || '')
        ? settings.bookingEndHour.trim()
        : '19:00';
      if (parseTimeMinutes(endHour) <= parseTimeMinutes(startHour)) {
        startHour = '08:00';
        endHour = '19:00';
      }
      const workingDays = parseWorkingDays(settings.bookingWorkingDays || '1,2,3,4,5,6');
      const dayHoursPayload = buildPublicDayHoursPayload(
        workingDays,
        startHour,
        endHour,
        settings.bookingDayHoursJson
      );

      const rawGallery = enabled
        ? decodeGalleryJson(settings.galleryPhotosJson).slice(0, IMAGE_LIMITS.MAX_GALLERY_PHOTOS)
        : [];
      const galleryDataUrls = (
        await Promise.all(rawGallery.map((raw) => compressDataUrlToMaxChars(raw, 36_000, 480)))
      ).filter(Boolean);

      const safeLogoDataUrl = enabled
        ? await compressDataUrlToMaxChars(settings.businessLogoBase64, 28_000, 224)
        : '';
      const safeCoverDataUrl = enabled
        ? await compressDataUrlToMaxChars(settings.coverPhotoBase64, 48_000, 640)
        : '';

      const rawStep = Number(settings.bookingSlotStepMinutes);
      const safeSlotStep = Number.isFinite(rawStep)
        ? Math.round(Math.min(120, Math.max(15, rawStep || 30)))
        : 30;
      const rawMinAdvance = Number(settings.bookingMinAdvanceHours);
      const safeMinAdvance =
        settings.bookingMinAdvanceHours !== undefined &&
        settings.bookingMinAdvanceHours !== null &&
        Number.isFinite(rawMinAdvance)
          ? Math.round(Math.min(168, Math.max(0, rawMinAdvance)))
          : 2;
      const rawMaxDays = Number(settings.bookingMaxDaysAhead);
      const safeMaxDays = Number.isFinite(rawMaxDays)
        ? Math.round(Math.min(90, Math.max(1, rawMaxDays || 30)))
        : 30;

      const payload: Record<string, any> = {
        slug: cleanSlug,
        ownerUid: userId,
        enabled,
        autoConfirmOnlineBooking: Boolean(enabled && settings.autoConfirmOnlineBooking),
        businessName: (settings.businessName || 'Meu Negócio').trim().slice(0, 80) || 'Meu Negócio',
        businessSubtitle: (settings.businessSubtitle || '').trim().slice(0, 500),
        workingDays,
        startHour,
        endHour,
        dayHours: dayHoursPayload,
        slotStepMinutes: safeSlotStep,
        minAdvanceHours: safeMinAdvance,
        maxDaysAhead: safeMaxDays,
        services: servicesPayload,
        products: productsPayload,
        professionals: professionalsPayload,
        primaryColorHex: normalizeOptionalHexColor(settings.primaryColorHex),
        secondaryColorHex: normalizeOptionalHexColor(settings.secondaryColorHex),
        backgroundColorHex: normalizeOptionalHexColor(settings.backgroundColorHex),
        address: enabled ? (settings.businessAddress || '').trim().slice(0, 160) : '',
        whatsapp: enabled ? (settings.businessWhatsapp || '').trim().slice(0, 32) : '',
        instagram: enabled ? normalizeInstagramHandleOrUrl(settings.businessInstagram) : '',
        updatedAt: serverTimestamp()
      };
      if (safeLogoDataUrl) payload.logoDataUrl = safeLogoDataUrl;
      if (safeCoverDataUrl) payload.coverPhotoDataUrl = safeCoverDataUrl;
      if (galleryDataUrls.length > 0) payload.galleryPhotos = galleryDataUrls;

      fitPublicBookingPayloadToBudget(payload);

      const contentHash = await computeContentHashSha256(payload);
      const cacheKey = `${userId}:${cleanSlug}`;
      const mirrorKeyStorageKey = this.getMirrorKeyStorageKey(userId);
      const mirrorSlugHashKey = this.getMirrorHashStorageKey(userId, cleanSlug);
      const savedMirrorKey = safeReadLocalStorage(mirrorKeyStorageKey);
      const savedMirrorHash = safeReadLocalStorage(mirrorSlugHashKey);
      if (savedMirrorKey && savedMirrorKey !== cleanSlug) {
        this.mirrorHashCache.delete(`${userId}:${savedMirrorKey}`);
      }
      const lastHash = this.mirrorHashCache.get(cacheKey) || savedMirrorHash;

      if (!options?.force && lastHash && lastHash === contentHash) {
        this.mirrorHashCache.set(cacheKey, contentHash);
        return 'skipped';
      }

      const rememberHash = () => {
        this.mirrorHashCache.set(cacheKey, contentHash);
        safeWriteLocalStorage(mirrorKeyStorageKey, cleanSlug);
        safeWriteLocalStorage(mirrorSlugHashKey, contentHash);
      };

      const mirrorReason = options?.reason || (options?.force ? 'manual-force' : 'auto');
      console.info(
        `[MARQEI write] syncPublicBookingMirror(tier1) ~${estimatePayloadKb(payload)} KB | slug=${cleanSlug} | reason=${mirrorReason}`
      );
      try {
        await withTimeout(
          setDoc(doc(db, 'public_booking', cleanSlug), payload),
          15000,
          'Tempo limite excedido ao publicar o link.'
        );
        rememberHash();
        return 'full';
      } catch (e) {
        console.warn(
          '[MARQEI] syncPublicBookingMirror Tier 1 falhou:',
          (e as any)?.code || '',
          (e as any)?.message || e
        );
        let finalError: unknown = e;
        if (isPermissionDeniedError(e)) {
          // Fallback 1: regras intermediárias (c1eafa4) sem campo dayHours
          if ('dayHours' in payload) {
            try {
              const { dayHours: _omitDayHours, ...legacyPayload } = payload;
              console.info(
                `[MARQEI write] syncPublicBookingMirror(no-day-hours) ~${estimatePayloadKb(legacyPayload)} KB | slug=${cleanSlug} | reason=${mirrorReason}`
              );
              await withTimeout(
                setDoc(doc(db, 'public_booking', cleanSlug), legacyPayload),
                15000,
                'Tempo limite excedido ao publicar o link.'
              );
              return 'no-day-hours';
            } catch (retryErr) {
              finalError = retryErr;
            }
          }

          // Fallback 1b: Vitrine compacta (cores + contatos + logo ultracompacta, omitindo capa/galeria)
          if (isPermissionDeniedError(finalError)) {
            try {
              const {
                dayHours: _omitDayHours2,
                coverPhotoDataUrl: _omitCover2,
                galleryPhotos: _omitGallery2,
                ...legacyBase
              } = payload;
              const compactLogo = enabled
                ? await compressDataUrlToMaxChars(settings.businessLogoBase64, 12_000, 150)
                : '';
              const compactVitrinePayload: Record<string, any> = {
                ...legacyBase
              };
              if (compactLogo) {
                compactVitrinePayload.logoDataUrl = compactLogo;
              } else {
                delete compactVitrinePayload.logoDataUrl;
              }
              console.info(
                `[MARQEI write] syncPublicBookingMirror(compact-vitrine) ~${estimatePayloadKb(compactVitrinePayload)} KB | slug=${cleanSlug} | reason=${mirrorReason}`
              );
              await withTimeout(
                setDoc(doc(db, 'public_booking', cleanSlug), compactVitrinePayload),
                15000,
                'Tempo limite excedido ao publicar o link.'
              );
              rememberHash();
              return 'no-day-hours';
            } catch (compactErr) {
              finalError = compactErr;
            }
          }

          // Fallback 1c: Vitrine sem imagens (mantém cores e contatos omitindo campos de imagem)
          if (isPermissionDeniedError(finalError)) {
            try {
              const {
                dayHours: _omitDayHours3,
                logoDataUrl: _omitLogo3,
                coverPhotoDataUrl: _omitCover3,
                galleryPhotos: _omitGallery3,
                ...vitrineNoImagesPayload
              } = payload;
              if (Array.isArray(vitrineNoImagesPayload.products)) {
                vitrineNoImagesPayload.products = vitrineNoImagesPayload.products.map(
                  ({ photoDataUrl: _omitProdPhoto, ...rest }: Record<string, any>) => rest
                );
              }
              if (Array.isArray(vitrineNoImagesPayload.services)) {
                vitrineNoImagesPayload.services = vitrineNoImagesPayload.services.map(
                  ({ photoDataUrl: _omitSrvPhoto, ...rest }: Record<string, any>) => rest
                );
              }
              if (Array.isArray(vitrineNoImagesPayload.professionals)) {
                vitrineNoImagesPayload.professionals = vitrineNoImagesPayload.professionals.map(
                  ({ photoDataUrl: _omitProfPhoto, ...rest }: Record<string, any>) => rest
                );
              }
              console.info(
                `[MARQEI write] syncPublicBookingMirror(colors-no-images) ~${estimatePayloadKb(vitrineNoImagesPayload)} KB | slug=${cleanSlug} | reason=${mirrorReason}`
              );
              await withTimeout(
                setDoc(doc(db, 'public_booking', cleanSlug), vitrineNoImagesPayload),
                15000,
                'Tempo limite excedido ao publicar o link.'
              );
              rememberHash();
              return 'colors-no-images';
            } catch (noImgErr) {
              finalError = noImgErr;
            }
          }

          // Fallback 2: regras iniciais (07ee944/9225c35) apenas com os 15 campos base
          if (isPermissionDeniedError(finalError)) {
            try {
              const coreLegacyPayload: Record<string, any> = {
                slug: payload.slug,
                ownerUid: payload.ownerUid,
                enabled: payload.enabled,
                businessName: payload.businessName,
                businessSubtitle: String(payload.businessSubtitle || '').slice(0, 140),
                workingDays: payload.workingDays,
                startHour: payload.startHour,
                endHour: payload.endHour,
                slotStepMinutes: payload.slotStepMinutes,
                minAdvanceHours: payload.minAdvanceHours,
                maxDaysAhead: payload.maxDaysAhead,
                services: payload.services,
                professionals: payload.professionals,
                updatedAt: serverTimestamp()
              };
              console.info(
                `[MARQEI write] syncPublicBookingMirror(legacy-minimal) ~${estimatePayloadKb(coreLegacyPayload)} KB | slug=${cleanSlug} | reason=${mirrorReason}`
              );
              await withTimeout(
                setDoc(doc(db, 'public_booking', cleanSlug), coreLegacyPayload),
                15000,
                'Tempo limite excedido ao publicar o link.'
              );
              rememberHash();
              return 'legacy-minimal';
            } catch (coreRetryErr) {
              finalError = coreRetryErr;
            }
          }
        }
        this.clearMirrorHashCache(userId, cleanSlug);
        console.warn('Erro ao sincronizar espelho público de agendamento:', finalError);
        if (options?.throwOnError) {
          if (isQuotaExceededError(finalError)) {
            throw new Error(friendlyFirestorePublishError(finalError));
          }
          if (isPermissionDeniedError(finalError)) {
            const detail = await this.diagnosePublishPermissionDenied(
              userId,
              cleanSlug,
              'public_booking'
            );
            throw new Error(detail);
          }
          throw new Error(friendlyFirestorePublishError(finalError));
        }
        return 'skipped';
      }
    });
  }

  /**
   * Atualiza APENAS o subdocumento leve public_booking/{slug}/availability/current
   * com os campos exatos permitidos pelas regras do Firestore (sem fotos/vitrine).
   * Ideal para Firestore Enterprise (1 write unit = 1 KiB).
   */
  public static async syncPublicBookingAvailability(
    userId: string,
    settings: BusinessSettings,
    appointments: Appointment[],
    blockedTimes: BlockedTime[],
    professionals: Professional[],
    pendingRequests: OnlineBookingRequest[] = [],
    options?: { throwOnError?: boolean; force?: boolean }
  ): Promise<'updated' | 'skipped'> {
    if (!userId || userId === KAROL_PROTECTED_UID) return 'skipped';
    const cleanSlug = sanitizeSlug(settings.bookingSlug || '');
    if (!isValidSlug(cleanSlug)) return 'skipped';

    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return 'skipped';

    return this.enqueueMirrorSync(userId, async () => {
      const enabled = Boolean(settings.onlineBookingEnabled);
      const busySlotsPayload = enabled
        ? computeFutureBusySlots(
            appointments,
            blockedTimes,
            settings.bookingMaxDaysAhead || 30,
            pendingRequests,
            professionals
          ).map((slot) => ({
            date: String(slot.date),
            startTime: String(slot.startTime),
            durationMinutes: Math.round(Math.max(5, Number(slot.durationMinutes) || 30)),
            professionalId: String(slot.professionalId || '')
          }))
        : [];

      const hashTarget: Record<string, any> = {
        slug: cleanSlug,
        ownerUid: userId,
        enabled,
        busySlots: busySlotsPayload
      };

      const contentHash = await computeContentHashSha256(hashTarget);
      const cacheKey = `${userId}:${cleanSlug}`;
      const storageKey = this.getAvailabilityHashStorageKey(userId, cleanSlug);
      const lastHash =
        this.availabilityHashCache.get(cacheKey) || safeReadLocalStorage(storageKey);

      if (!options?.force && lastHash && lastHash === contentHash) {
        this.availabilityHashCache.set(cacheKey, contentHash);
        return 'skipped';
      }

      const payload: Record<string, any> = {
        slug: cleanSlug,
        ownerUid: userId,
        enabled,
        busySlots: busySlotsPayload,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now()
      };

      try {
        await withTimeout(
          setDoc(doc(db, 'public_booking', cleanSlug, 'availability', 'current'), payload),
          15000,
          'Tempo limite excedido ao atualizar disponibilidade do link.'
        );
        this.availabilityHashCache.set(cacheKey, contentHash);
        safeWriteLocalStorage(storageKey, contentHash);
        return 'updated';
      } catch (e) {
        this.clearAvailabilityHashCache(userId, cleanSlug);
        console.warn('Erro ao atualizar disponibilidade leve (availability/current):', e);
        if (options?.throwOnError) {
          throw new Error(friendlyFirestorePublishError(e));
        }
        return 'skipped';
      }
    });
  }

  public static async rotatePublicBookingSlug(
    userId: string,
    oldSlug: string,
    newSettings: BusinessSettings,
    services: ServiceItem[],
    appointments: Appointment[],
    blockedTimes: BlockedTime[],
    professionals: Professional[],
    pendingRequests: OnlineBookingRequest[] = [],
    options?: { throwOnError?: boolean; products?: Product[]; force?: boolean }
  ): Promise<PublicMirrorSyncResult> {
    if (!userId || userId === KAROL_PROTECTED_UID) return 'skipped';
    const syncMode = await this.syncPublicBookingMirror(
      userId,
      newSettings,
      services,
      appointments,
      blockedTimes,
      professionals,
      pendingRequests,
      {
        throwOnError: options?.throwOnError ?? true,
        products: options?.products,
        force: options?.force ?? true,
        reason: 'rotate-slug'
      }
    );
    await this.syncPublicBookingAvailability(
      userId,
      newSettings,
      appointments,
      blockedTimes,
      professionals,
      pendingRequests,
      {
        throwOnError: options?.throwOnError ?? false,
        force: options?.force ?? true
      }
    );
    const cleanOld = sanitizeSlug(oldSlug);
    const cleanNew = sanitizeSlug(newSettings.bookingSlug || '');
    if (cleanOld && cleanOld !== cleanNew && isValidSlug(cleanOld)) {
      this.clearMirrorHashCache(userId, cleanOld);
      this.clearAvailabilityHashCache(userId, cleanOld);
      const { db, isConfigured } = this.getDb();
      if (isConfigured && db) {
        await this.enqueueMirrorSync(userId, async () => {
          // Sempre apague public_booking/{oldSlug}/availability/current ANTES de apagar public_booking/{oldSlug}
          try {
            await withTimeout(
              deleteDoc(doc(db, 'public_booking', cleanOld, 'availability', 'current')),
              15000,
              'Tempo limite excedido ao remover disponibilidade antiga.'
            );
          } catch (e) {
            console.warn('Não foi possível remover availability/current anterior:', e);
          }
          try {
            await withTimeout(
              deleteDoc(doc(db, 'public_booking', cleanOld)),
              15000,
              'Tempo limite excedido ao remover link antigo.'
            );
          } catch (e) {
            console.warn('Não foi possível remover slug anterior:', e);
          }
        });
      }
    }
    return syncMode;
  }

  public static subscribeToPublicBookingBySlug(
    slug: string,
    callbacks: {
      onData: (profile: PublicBookingProfile | null, reason?: 'missing' | 'disabled') => void;
      onError?: (err: unknown, reason?: 'permission-denied' | 'error') => void;
    }
  ) {
    const cleanSlug = sanitizeSlug(slug || '');
    if (!isValidSlug(cleanSlug)) {
      callbacks.onData(null, 'missing');
      return () => {};
    }
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      callbacks.onError?.(new Error('Firebase não configurado.'));
      return () => {};
    }

    const docRef = doc(db, 'public_booking', cleanSlug);
    const availRef = doc(db, 'public_booking', cleanSlug, 'availability', 'current');
    let latestProfile: PublicBookingProfile | null = null;
    let latestAvail: { busySlots: any[]; enabled?: boolean } | null = null;
    let disposed = false;

    const parseDoc = (raw: Record<string, any> | undefined): PublicBookingProfile | null => {
      if (!raw) return null;
      return {
        slug: String(raw.slug || cleanSlug),
        ownerUid: String(raw.ownerUid || ''),
        enabled: Boolean(raw.enabled),
        autoConfirmOnlineBooking: Boolean(raw.autoConfirmOnlineBooking),
        businessName: String(raw.businessName || 'Estabelecimento'),
        businessSubtitle: String(raw.businessSubtitle || ''),
        workingDays: Array.isArray(raw.workingDays) ? raw.workingDays.map(Number) : [1, 2, 3, 4, 5, 6],
        startHour: String(raw.startHour || '08:00'),
        endHour: String(raw.endHour || '19:00'),
        dayHours: parsePublicDayHoursMap(raw.dayHours),
        slotStepMinutes: Number(raw.slotStepMinutes) || 30,
        minAdvanceHours: raw.minAdvanceHours !== undefined ? Number(raw.minAdvanceHours) : 2,
        maxDaysAhead: Number(raw.maxDaysAhead) || 30,
        services: Array.isArray(raw.services) ? raw.services : [],
        products: Array.isArray(raw.products) ? raw.products : [],
        busySlots: Array.isArray(raw.busySlots) ? raw.busySlots : [],
        professionals: Array.isArray(raw.professionals) ? raw.professionals : [],
        primaryColorHex: String(raw.primaryColorHex || ''),
        secondaryColorHex: String(raw.secondaryColorHex || ''),
        backgroundColorHex: String(raw.backgroundColorHex || ''),
        logoDataUrl: String(raw.logoDataUrl || ''),
        coverPhotoDataUrl: String(raw.coverPhotoDataUrl || ''),
        address: String(raw.address || ''),
        whatsapp: String(raw.whatsapp || ''),
        instagram: String(raw.instagram || ''),
        galleryPhotos: Array.isArray(raw.galleryPhotos) ? raw.galleryPhotos : [],
        updatedAt: parseFirestoreMillis(raw.updatedAt) || Date.now()
      };
    };

    const emitMerged = () => {
      if (disposed || !latestProfile) return;
      const merged: PublicBookingProfile = latestAvail
        ? {
            ...latestProfile,
            busySlots: latestAvail.busySlots,
            enabled:
              latestAvail.enabled !== undefined ? latestAvail.enabled : latestProfile.enabled
          }
        : latestProfile;
      if (!merged.enabled) {
        callbacks.onData(merged, 'disabled');
        return;
      }
      callbacks.onData(merged);
    };

    Promise.all([
      getDocFromServer(docRef),
      getDocFromServer(availRef).catch(() => null)
    ])
      .then(([snap, availSnap]) => {
        if (disposed) return;
        if (availSnap && availSnap.exists()) {
          const av = availSnap.data() as Record<string, any>;
          latestAvail = {
            busySlots: Array.isArray(av.busySlots) ? av.busySlots : [],
            enabled: typeof av.enabled === 'boolean' ? av.enabled : undefined
          };
        }
        if (!snap.exists()) {
          latestProfile = null;
          callbacks.onData(null, 'missing');
          return;
        }
        latestProfile = parseDoc(snap.data() as Record<string, any>);
        emitMerged();
      })
      .catch(() => {
        // Fallback to realtime listeners below
      });

    const unsubProfile = onSnapshot(
      docRef,
      (snap) => {
        if (disposed) return;
        if (!snap.exists()) {
          latestProfile = null;
          callbacks.onData(null, 'missing');
          return;
        }
        latestProfile = parseDoc(snap.data() as Record<string, any>);
        emitMerged();
      },
      (err: any) => {
        if (disposed) return;
        const code = String(err?.code || '').toLowerCase();
        const msg = String(err?.message || '').toLowerCase();
        const isPerm =
          code.includes('permission-denied') ||
          msg.includes('permission-denied') ||
          msg.includes('insufficient permissions');
        callbacks.onError?.(err, isPerm ? 'permission-denied' : 'error');
      }
    );

    const unsubAvail = onSnapshot(
      availRef,
      (snap) => {
        if (disposed) return;
        if (snap.exists()) {
          const av = snap.data() as Record<string, any>;
          latestAvail = {
            busySlots: Array.isArray(av.busySlots) ? av.busySlots : [],
            enabled: typeof av.enabled === 'boolean' ? av.enabled : undefined
          };
          emitMerged();
        }
      },
      () => {
        // Fallback silencioso para busySlots legado do documento principal
      }
    );

    return () => {
      disposed = true;
      unsubProfile();
      unsubAvail();
    };
  }

  public static async getPublicBookingOnceFromServer(slug: string): Promise<PublicBookingProfile | null> {
    const cleanSlug = sanitizeSlug(slug || '');
    if (!isValidSlug(cleanSlug)) return null;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return null;

    const docRef = doc(db, 'public_booking', cleanSlug);
    const availRef = doc(db, 'public_booking', cleanSlug, 'availability', 'current');
    const [snap, availSnap] = await Promise.all([
      withTimeout(
        getDocFromServer(docRef),
        10000,
        'Tempo limite excedido ao validar disponibilidade.'
      ).catch(() =>
        withTimeout(getDoc(docRef), 5000, 'Tempo limite excedido ao ler agenda.')
      ),
      withTimeout(getDocFromServer(availRef), 8000, '').catch(() => null)
    ]);
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, any>;
    const availRaw =
      availSnap && availSnap.exists() ? (availSnap.data() as Record<string, any>) : null;
    return {
      slug: String(raw.slug || cleanSlug),
      ownerUid: String(raw.ownerUid || ''),
      enabled:
        availRaw && typeof availRaw.enabled === 'boolean'
          ? availRaw.enabled
          : Boolean(raw.enabled),
      autoConfirmOnlineBooking: Boolean(raw.autoConfirmOnlineBooking),
      businessName: String(raw.businessName || 'Estabelecimento'),
      businessSubtitle: String(raw.businessSubtitle || ''),
      workingDays: Array.isArray(raw.workingDays) ? raw.workingDays.map(Number) : [1, 2, 3, 4, 5, 6],
      startHour: String(raw.startHour || '08:00'),
      endHour: String(raw.endHour || '19:00'),
      dayHours: parsePublicDayHoursMap(raw.dayHours),
      slotStepMinutes: Number(raw.slotStepMinutes) || 30,
      minAdvanceHours: raw.minAdvanceHours !== undefined ? Number(raw.minAdvanceHours) : 2,
      maxDaysAhead: Number(raw.maxDaysAhead) || 30,
      services: Array.isArray(raw.services) ? raw.services : [],
      products: Array.isArray(raw.products) ? raw.products : [],
      busySlots:
        availRaw && Array.isArray(availRaw.busySlots)
          ? availRaw.busySlots
          : Array.isArray(raw.busySlots)
            ? raw.busySlots
            : [],
      professionals: Array.isArray(raw.professionals) ? raw.professionals : [],
      primaryColorHex: String(raw.primaryColorHex || ''),
      secondaryColorHex: String(raw.secondaryColorHex || ''),
      backgroundColorHex: String(raw.backgroundColorHex || ''),
      logoDataUrl: String(raw.logoDataUrl || ''),
      coverPhotoDataUrl: String(raw.coverPhotoDataUrl || ''),
      address: String(raw.address || ''),
      whatsapp: String(raw.whatsapp || ''),
      instagram: String(raw.instagram || ''),
      galleryPhotos: Array.isArray(raw.galleryPhotos) ? raw.galleryPhotos : [],
      updatedAt: parseFirestoreMillis(raw.updatedAt) || Date.now()
    };
  }

  public static async submitPublicBookingRequest(
    slug: string,
    payload: {
      slug: string;
      ownerUid: string;
      clientName: string;
      clientPhone: string;
      serviceId: string;
      serviceName: string;
      servicePrice: number;
      durationMinutes: number;
      services: Array<{ serviceId: string; name: string; price: number; durationMinutes: number }>;
      date: string;
      time: string;
      notes: string;
      status: 'pendente';
      source: 'web_link';
      professionalId?: string;
      professionalName?: string;
    }
  ): Promise<string> {
    const cleanSlug = sanitizeSlug(slug || '');
    if (!isValidSlug(cleanSlug)) {
      throw new Error('Link de agendamento inválido.');
    }
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) {
      throw new Error('Conexão indisponível no momento.');
    }

    const body: Record<string, any> = {
      ...payload,
      clientName: String(payload.clientName || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      clientPhone: String(payload.clientPhone || '').replace(/\s+/g, ' ').trim().slice(0, 20),
      slug: cleanSlug,
      status: 'pendente',
      source: 'web_link',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (!body.professionalId) {
      delete body.professionalId;
      delete body.professionalName;
    }

    const requestDocRef = doc(collection(db, 'public_booking', cleanSlug, 'requests'));
    await withTimeout(
      setDoc(requestDocRef, body),
      15000,
      'Tempo limite excedido ao enviar solicitação.'
    );
    return requestDocRef.id;
  }

  public static subscribeToOnlineBookingRequests(
    userId: string,
    slug: string,
    onData: (requests: OnlineBookingRequest[], meta?: SnapshotMeta) => void
  ) {
    const cleanSlug = sanitizeSlug(slug || '');
    if (!isValidSlug(cleanSlug)) {
      onData([]);
      return () => {};
    }

    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const q = query(
        collection(db, 'public_booking', cleanSlug, 'requests'),
        where('ownerUid', '==', userId)
      );
      return onSnapshot(
        q,
        (snapshot) => {
          const list: OnlineBookingRequest[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            const createdAt = parseFirestoreMillis(raw.createdAt) || Date.now();
            const updatedAt = parseFirestoreMillis(raw.updatedAt) || createdAt;
            const parsedProducts = extractProductsArrayFromDoc(raw);
            const resolvedProductsTotal =
              raw.productsTotal !== undefined && raw.productsTotal !== null
                ? Math.max(0, Number(raw.productsTotal) || 0)
                : resolveAppointmentProductsTotal({ products: parsedProducts });
            const reqType =
              raw.requestType === 'product_order' ? 'product_order' : 'service_booking';
            list.push({
              id: docSnap.id,
              slug: String(raw.slug || cleanSlug),
              ownerUid: String(raw.ownerUid || userId),
              clientName: String(raw.clientName || ''),
              clientPhone: String(raw.clientPhone || ''),
              serviceId: String(raw.serviceId || ''),
              serviceName: String(raw.serviceName || ''),
              servicePrice: Number(raw.servicePrice) || 0,
              durationMinutes:
                reqType === 'product_order'
                  ? 0
                  : Math.min(720, Math.max(5, Number(raw.durationMinutes) || 30)),
              date: String(raw.date || ''),
              time: String(raw.time || ''),
              notes: String(raw.notes || ''),
              status: (raw.status as OnlineBookingRequest['status']) || 'pendente',
              autoConfirmed: Boolean(raw.autoConfirmed),
              requestType: reqType,
              products: parsedProducts,
              productsTotal: resolvedProductsTotal,
              stockDeducted: Boolean(raw.stockDeducted),
              appointmentId: raw.appointmentId ? String(raw.appointmentId) : null,
              clientId: raw.clientId ? String(raw.clientId) : null,
              rejectionReason: raw.rejectionReason ? String(raw.rejectionReason) : null,
              source: String(raw.source || 'web_link'),
              createdAt,
              updatedAt,
              professionalId: raw.professionalId ? String(raw.professionalId) : null,
              professionalName: String(raw.professionalName || '')
            });
          });
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          onData(list, {
            fromCache: Boolean(snapshot.metadata?.fromCache),
            hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites)
          });
        },
        (err) => {
          console.warn('Erro ao escutar solicitações online:', err);
        }
      );
    } catch (e) {
      console.warn('Erro ao iniciar listener de solicitações online:', e);
      return () => {};
    }
  }

  public static async pushBookingRequestDecision(
    userId: string,
    slug: string,
    requestId: string,
    decision: {
      status: 'aprovado' | 'recusado';
      appointmentId?: string | null;
      clientId?: string | null;
      rejectionReason?: string | null;
      stockDeducted?: boolean;
    }
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const cleanSlug = sanitizeSlug(slug);
    if (!isValidSlug(cleanSlug) || !requestId) return;

    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const updates: Record<string, any> = {
      status: decision.status,
      updatedAt: serverTimestamp()
    };
    if (decision.appointmentId) updates.appointmentId = decision.appointmentId;
    if (decision.clientId) updates.clientId = decision.clientId;
    if (decision.rejectionReason && decision.rejectionReason.trim()) {
      updates.rejectionReason = decision.rejectionReason.trim().slice(0, 240);
    }
    if (decision.stockDeducted !== undefined) {
      updates.stockDeducted = Boolean(decision.stockDeducted);
    }

    try {
      await withTimeout(
        updateDoc(doc(db, 'public_booking', cleanSlug, 'requests', requestId), updates),
        15000,
        'Tempo limite excedido ao atualizar solicitação.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'atualizar a solicitação online'));
    }
  }

  // ==================== USER PROFILE & SUBSCRIPTION, ADMIN & APP CONFIG ====================
  public static async syncUserProfile(
    userId: string,
    email: string,
    displayName: string,
    photoUrl: string
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const resolvedName = (displayName || email.split('@')[0] || 'Usuário').trim();
    const resolvedEmail = (email || '').trim();
    const resolvedPhoto = (photoUrl || '').trim();
    const sig = JSON.stringify({ d: resolvedName, e: resolvedEmail, p: resolvedPhoto });
    const storageKey = `marqei_user_profile_sig_${userId}`;
    const lastSig = this.profileSigCache.get(userId) || safeReadLocalStorage(storageKey);
    if (lastSig === sig) {
      this.profileSigCache.set(userId, sig);
      return;
    }

    try {
      const userRef = doc(db, 'users', userId);
      const existingSnap = await withTimeout(
        getDocFromServer(userRef),
        10000,
        ''
      ).catch(() => null);
      if (existingSnap && existingSnap.exists()) {
        const raw = existingSnap.data() as Record<string, any>;
        if (
          String(raw.displayName || '').trim() === resolvedName &&
          String(raw.email || '').trim() === resolvedEmail &&
          String(raw.photoUrl || '').trim() === resolvedPhoto
        ) {
          this.profileSigCache.set(userId, sig);
          safeWriteLocalStorage(storageKey, sig);
          return;
        }
      }

      await withTimeout(
        setDoc(
          userRef,
          {
            displayName: resolvedName,
            email: resolvedEmail,
            photoUrl: resolvedPhoto,
            updatedAt: Date.now()
          },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao sincronizar perfil.'
      );
      this.profileSigCache.set(userId, sig);
      safeWriteLocalStorage(storageKey, sig);
    } catch (e) {
      console.warn('Erro ao sincronizar perfil do usuário:', e);
    }
  }

  private static mapSubscriptionDoc(
    userId: string,
    raw: Record<string, any>,
    userMeta?: { email?: string; displayName?: string }
  ): SubscriptionData {
    const parsedTrialStart = parseFirestoreMillis(raw.trialStartDate);
    const trialStartDate = parsedTrialStart > 0 ? parsedTrialStart : Date.now();
    const parsedTrialEnd = parseFirestoreMillis(raw.trialEndDate);
    const trialEndDate =
      parsedTrialEnd > 0 ? parsedTrialEnd : trialStartDate + 7 * 86400000;
    return {
      userId: String(raw.userId || userId),
      userEmail: String(raw.userEmail || userMeta?.email || ''),
      userName: String(raw.userName || userMeta?.displayName || ''),
      status: (raw.status as SubscriptionData['status']) || 'trial',
      planType: String(raw.planType || 'trial'),
      trialStartDate,
      trialEndDate,
      validUntil: parseFirestoreMillis(raw.validUntil),
      paymentReported: Boolean(raw.paymentReported),
      paymentReportedAt: parseFirestoreMillis(raw.paymentReportedAt),
      notes: String(raw.notes || ''),
      updatedAt: parseFirestoreMillis(raw.updatedAt) || Date.now()
    };
  }

  public static async ensureSubscriptionOnServer(
    userId: string,
    userMeta?: { email?: string; displayName?: string }
  ): Promise<SubscriptionData | null> {
    if (!userId || userId === KAROL_PROTECTED_UID) return null;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return null;

    const existingFlight = this.subscriptionEnsureInFlight.get(userId);
    if (existingFlight) return existingFlight;

    const run = (async (): Promise<SubscriptionData | null> => {
      const docRef = doc(db, 'subscriptions', userId);
      const cleanEmail = (userMeta?.email || '').trim();
      const cleanName = (userMeta?.displayName || '').trim();
      try {
        const serverSnap = await withTimeout(
          getDocFromServer(docRef),
          15000,
          'Tempo limite excedido ao verificar assinatura no servidor.'
        );
        if (serverSnap.exists()) {
          this.subscriptionEnsuredUsers.add(userId);
          const raw = serverSnap.data() as Record<string, any>;
          const mapped = this.mapSubscriptionDoc(userId, raw, userMeta);
          // Não sobrescreve status, planType, validUntil nem trialEndDate se já existir.
          // Apenas preenche e-mail/nome ausentes caso estejam vazios no documento.
          const missingEmail = !String(raw.userEmail || '').trim() && Boolean(cleanEmail);
          const missingName = !String(raw.userName || '').trim() && Boolean(cleanName);
          if (missingEmail || missingName) {
            const patch: Record<string, any> = { updatedAt: Date.now() };
            if (missingEmail) patch.userEmail = cleanEmail;
            if (missingName) patch.userName = cleanName;
            await withTimeout(setDoc(docRef, patch, { merge: true }), 15000, '').catch(() => {});
          }
          return mapped;
        }

        const now = Date.now();
        const initialSub: SubscriptionData = {
          userId,
          userEmail: cleanEmail,
          userName: cleanName,
          status: 'trial',
          planType: 'trial',
          trialStartDate: now,
          trialEndDate: now + 7 * 86400000,
          validUntil: 0,
          paymentReported: false,
          notes: 'Período de teste inicial de 7 dias',
          updatedAt: now
        };
        await withTimeout(
          setDoc(docRef, initialSub, { merge: true }),
          15000,
          'Tempo limite excedido ao criar período de teste.'
        );
        this.subscriptionEnsuredUsers.add(userId);
        return initialSub;
      } catch (e) {
        console.warn('Erro ao garantir documento subscriptions/{uid} no servidor:', e);
        return null;
      } finally {
        this.subscriptionEnsureInFlight.delete(userId);
      }
    })();

    this.subscriptionEnsureInFlight.set(userId, run);
    return run;
  }

  public static subscribeToSubscription(
    userId: string,
    onData: (sub: SubscriptionData, meta?: SnapshotMeta) => void,
    userMeta?: { email?: string; displayName?: string; trialDays?: number },
    onError?: (err: unknown) => void
  ) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    let disposed = false;

    // Verifica no servidor no máximo 1x por uid na sessão (evita getDocFromServer duplicado)
    if (userId !== KAROL_PROTECTED_UID && !this.subscriptionEnsuredUsers.has(userId)) {
      this.ensureSubscriptionOnServer(userId, userMeta)
        .then((ensured) => {
          if (!disposed && ensured) {
            onData(ensured, { fromCache: false, hasPendingWrites: false });
          }
        })
        .catch(() => {});
    }

    try {
      const docRef = doc(db, 'subscriptions', userId);
      const unsub = onSnapshot(
        docRef,
        (docSnap) => {
          const fromCache = Boolean(docSnap.metadata?.fromCache);
          if (docSnap.exists()) {
            this.subscriptionEnsuredUsers.add(userId);
            const sub = this.mapSubscriptionDoc(
              userId,
              docSnap.data() as Record<string, any>,
              userMeta
            );
            onData(sub, {
              fromCache,
              hasPendingWrites: Boolean(docSnap.metadata?.hasPendingWrites)
            });
            return;
          }

          // Ignora snapshot vazio vindo somente do cache local
          if (fromCache) return;

          if (userId !== KAROL_PROTECTED_UID) {
            if (this.subscriptionEnsuredUsers.has(userId)) {
              return;
            }
            this.ensureSubscriptionOnServer(userId, userMeta)
              .then((ensured) => {
                if (!disposed && ensured) {
                  onData(ensured, { fromCache: false, hasPendingWrites: false });
                } else if (!disposed) {
                  onError?.(new Error('Não foi possível criar assinatura inicial.'));
                }
              })
              .catch((err) => {
                if (!disposed) onError?.(err);
              });
          } else {
            onError?.(new Error('Assinatura protegida não encontrada.'));
          }
        },
        (err) => {
          console.warn('Erro ao escutar assinatura:', err);
          onError?.(err);
        }
      );
      return () => {
        disposed = true;
        unsub();
      };
    } catch (e) {
      disposed = true;
      console.warn('Erro ao iniciar listener de assinatura:', e);
      onError?.(e);
      return () => {};
    }
  }

  public static subscribeToAllSubscriptions(onData: (subs: SubscriptionData[]) => void) {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      return onSnapshot(
        collection(db, 'subscriptions'),
        (snapshot) => {
          const list: SubscriptionData[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Record<string, any>;
            list.push({
              userId: String(raw.userId || docSnap.id),
              userEmail: String(raw.userEmail || ''),
              userName: String(raw.userName || ''),
              status: (raw.status as SubscriptionData['status']) || 'trial',
              planType: String(raw.planType || 'trial'),
              trialStartDate: Number(raw.trialStartDate) || 0,
              trialEndDate: Number(raw.trialEndDate) || 0,
              validUntil: Number(raw.validUntil) || 0,
              paymentReported: Boolean(raw.paymentReported),
              paymentReportedAt: Number(raw.paymentReportedAt) || 0,
              notes: String(raw.notes || ''),
              updatedAt: Number(raw.updatedAt) || 0
            });
          });
          list.sort((a, b) => {
            if (Boolean(a.paymentReported) !== Boolean(b.paymentReported)) {
              return a.paymentReported ? -1 : 1;
            }
            return (b.updatedAt || 0) - (a.updatedAt || 0);
          });
          onData(list);
        },
        (err) => console.warn('Erro ao listar assinaturas (Admin):', err)
      );
    } catch (e) {
      console.warn('Erro ao escutar todas assinaturas:', e);
      return () => {};
    }
  }

  public static async getSubscriptionOnce(userId: string): Promise<SubscriptionData | null> {
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db || !userId) return null;
    try {
      const docSnap = await getDoc(doc(db, 'subscriptions', userId));
      if (!docSnap.exists()) return null;
      const raw = docSnap.data() as Record<string, any>;
      return {
        userId: String(raw.userId || userId),
        userEmail: String(raw.userEmail || ''),
        userName: String(raw.userName || ''),
        status: (raw.status as SubscriptionData['status']) || 'trial',
        planType: String(raw.planType || 'trial'),
        trialStartDate: Number(raw.trialStartDate) || 0,
        trialEndDate: Number(raw.trialEndDate) || 0,
        validUntil: Number(raw.validUntil) || 0,
        paymentReported: Boolean(raw.paymentReported),
        paymentReportedAt: Number(raw.paymentReportedAt) || 0,
        notes: String(raw.notes || ''),
        updatedAt: Number(raw.updatedAt) || Date.now()
      };
    } catch (e) {
      console.warn('Erro ao consultar assinatura:', e);
      return null;
    }
  }

  public static async resolveBusinessAccessFromServer(
    userId: string,
    isAdmin = false
  ): Promise<{ hasAccess: boolean; subscription: SubscriptionData | null }> {
    if (isAdmin) {
      const sub = await this.getSubscriptionOnce(userId);
      return { hasAccess: true, subscription: sub };
    }
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db || !userId) {
      return { hasAccess: false, subscription: null };
    }
    try {
      const ref = doc(db, 'subscriptions', userId);
      const snap = await withTimeout(
        getDocFromServer(ref),
        10000,
        'Tempo limite excedido ao validar Plano Business.'
      ).catch(() =>
        withTimeout(getDoc(ref), 5000, 'Tempo limite excedido ao validar Plano Business.')
      );
      if (!snap.exists()) {
        return { hasAccess: false, subscription: null };
      }
      const raw = snap.data() as Record<string, any>;
      const sub: SubscriptionData = {
        userId: String(raw.userId || userId),
        userEmail: String(raw.userEmail || ''),
        userName: String(raw.userName || ''),
        status: (raw.status as SubscriptionData['status']) || 'trial',
        planType: String(raw.planType || 'trial'),
        trialStartDate: parseFirestoreMillis(raw.trialStartDate),
        trialEndDate: parseFirestoreMillis(raw.trialEndDate),
        validUntil: parseFirestoreMillis(raw.validUntil),
        paymentReported: Boolean(raw.paymentReported),
        paymentReportedAt: parseFirestoreMillis(raw.paymentReportedAt),
        notes: String(raw.notes || ''),
        updatedAt: parseFirestoreMillis(raw.updatedAt) || Date.now()
      };
      return { hasAccess: hasBusinessAccess(sub, isAdmin), subscription: sub };
    } catch (e) {
      throw new Error(friendlyFirestorePublishError(e));
    }
  }

  public static async adminUpdateSubscription(
    targetUserId: string,
    updates: {
      status: SubscriptionData['status'];
      validUntil: number;
      trialEndDate?: number;
      planType: string;
      notes: string;
    }
  ): Promise<void> {
    if (!targetUserId || targetUserId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const payload: Record<string, any> = {
      status: updates.status,
      validUntil: updates.validUntil,
      planType: updates.planType,
      notes: updates.notes,
      paymentReported: false,
      updatedAt: Date.now()
    };
    if (updates.trialEndDate !== undefined) {
      payload.trialEndDate = updates.trialEndDate;
    }

    try {
      await withTimeout(
        setDoc(doc(db, 'subscriptions', targetUserId), payload, { merge: true }),
        15000,
        'Tempo limite excedido ao atualizar assinatura.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'atualizar a assinatura'));
    }
  }

  public static async adminGrantPlanAccess(
    targetUserId: string,
    params: {
      tier: 'individual' | 'business';
      isTrial: boolean;
      days: number | null;
      isLifetime: boolean;
      notes?: string;
    }
  ): Promise<void> {
    if (!targetUserId || targetUserId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const now = Date.now();
    const cleanTier = params.tier === 'business' ? 'business' : 'individual';
    const cleanNotes = (params.notes || '').trim();

    let payload: Record<string, any>;
    if (params.isTrial) {
      const clampedDays = Math.min(3650, Math.max(1, Math.round(Number(params.days) || 7)));
      const isBusiness = cleanTier === 'business';
      const status: SubscriptionData['status'] = isBusiness ? 'trial_business' : 'trial';
      const planType = isBusiness ? 'business_trial' : 'trial';
      const defaultNote = `${isBusiness ? 'Teste Business' : 'Teste Individual'} (${clampedDays}d) liberado pelo Dono`;
      payload = {
        userId: targetUserId,
        status,
        planType,
        trialStartDate: now,
        trialEndDate: now + clampedDays * 86400000,
        validUntil: 0,
        paymentReported: false,
        notes: cleanNotes || defaultNote,
        updatedAt: now
      };
    } else if (params.isLifetime) {
      const planType = cleanTier === 'business' ? 'business_vitalicio' : 'vitalicio';
      payload = {
        userId: targetUserId,
        status: 'active',
        planType,
        validUntil: 0,
        trialEndDate: 0,
        paymentReported: false,
        notes:
          cleanNotes ||
          `Plano ${cleanTier === 'business' ? 'Business' : 'Individual'} Vitalício liberado pelo Dono`,
        updatedAt: now
      };
    } else {
      const clampedDays = Math.min(3650, Math.max(1, Math.round(Number(params.days) || 30)));
      const planType =
        cleanTier === 'business'
          ? clampedDays >= 365
            ? 'business_anual'
            : 'business_mensal'
          : clampedDays >= 365
          ? 'anual'
          : 'mensal';

      payload = {
        userId: targetUserId,
        status: 'active',
        planType,
        validUntil: now + clampedDays * 86400000,
        trialEndDate: 0,
        paymentReported: false,
        notes:
          cleanNotes ||
          `Plano ${cleanTier === 'business' ? 'Business' : 'Individual'} (${clampedDays}d) liberado pelo Dono`,
        updatedAt: now
      };
    }

    try {
      await withTimeout(
        setDoc(doc(db, 'subscriptions', targetUserId), payload, { merge: true }),
        15000,
        'Tempo limite excedido ao liberar plano.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'liberar o plano'));
    }
  }

  public static async adminSuspendSubscription(
    targetUserId: string,
    notes = 'Acesso suspenso pelo administrador'
  ): Promise<void> {
    if (!targetUserId || targetUserId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    try {
      await withTimeout(
        setDoc(
          doc(db, 'subscriptions', targetUserId),
          {
            status: 'suspended',
            validUntil: 0,
            trialEndDate: 0,
            paymentReported: false,
            notes: notes.trim() || 'Acesso suspenso pelo administrador',
            updatedAt: Date.now()
          },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao suspender assinatura.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'suspender a assinatura'));
    }
  }

  public static async adminUpdateSubscriptionNotes(
    targetUserId: string,
    notes: string
  ): Promise<void> {
    if (!targetUserId || targetUserId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    try {
      await withTimeout(
        setDoc(
          doc(db, 'subscriptions', targetUserId),
          {
            notes: notes.trim(),
            updatedAt: Date.now()
          },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao salvar observação.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'salvar a observação'));
    }
  }

  public static async adminDeleteSubscriptionRecord(targetUserId: string): Promise<void> {
    if (!targetUserId || targetUserId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    try {
      await withTimeout(
        deleteDoc(doc(db, 'subscriptions', targetUserId)),
        15000,
        'Tempo limite excedido ao remover registro.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'remover o registro'));
    }
  }

  public static subscribeToAppConfig(
    onData: (config: AppConfigPayment) => void,
    options?: { authEmail?: string; isEmailVerified?: boolean }
  ) {
    const { db, auth, isConfigured } = this.getDb();
    if (!isConfigured || !db) return () => {};

    try {
      const docRef = doc(db, 'app_config', 'payment');
      return onSnapshot(
        docRef,
        (docSnap) => {
          if (docSnap.exists()) {
            onData(docSnap.data() as AppConfigPayment);
            return;
          }
          // Restringe criação/seed inicial de app_config/payment exclusivamente à conta admin
          // e apenas quando a resposta vier do servidor (nunca do cache local).
          if (docSnap.metadata?.fromCache || this.appConfigSeedAttempted) {
            return;
          }
          const resolvedEmail = (
            auth?.currentUser?.email ||
            options?.authEmail ||
            ''
          )
            .trim()
            .toLowerCase();
          const verified = auth?.currentUser
            ? Boolean(auth.currentUser.emailVerified)
            : Boolean(options?.isEmailVerified);

          if (resolvedEmail === ADMIN_EMAIL && verified) {
            this.appConfigSeedAttempted = true;
            setDoc(
              docRef,
              { ...INITIAL_APP_CONFIG, updatedAt: Date.now() },
              { merge: true }
            ).catch((seedErr) => {
              this.appConfigSeedAttempted = false;
              console.warn('Erro ao criar configuração inicial de pagamento:', seedErr);
            });
          }
        },
        (err) => {
          console.warn('Erro ao escutar app_config:', err);
        }
      );
    } catch (e) {
      console.warn('Erro ao escutar app_config:', e);
      return () => {};
    }
  }

  public static async updateAppConfig(config: AppConfigPayment): Promise<void> {
    const { db, auth, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;
    const currentEmail = (auth?.currentUser?.email || '').trim().toLowerCase();
    if (currentEmail !== ADMIN_EMAIL) {
      throw new Error('Permissão negada: apenas o administrador pode alterar configurações de pagamento.');
    }
    try {
      await withTimeout(
        setDoc(
          doc(db, 'app_config', 'payment'),
          { ...config, updatedAt: Date.now() },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao salvar configurações de pagamento.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'salvar as configurações de pagamento'));
    }
  }

  public static async reportPixPayment(userId: string): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;
    try {
      await withTimeout(
        setDoc(
          doc(db, 'subscriptions', userId),
          { paymentReported: true, paymentReportedAt: Date.now(), updatedAt: Date.now() },
          { merge: true }
        ),
        15000,
        'Tempo limite excedido ao informar pagamento.'
      );
    } catch (e) {
      throw new Error(friendlyFirestoreError(e, 'informar o pagamento'));
    }
  }

  // ==================== TOMBSTONES & SAFE DELETION ====================
  public static async loadServerTombstones(userId: string): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    const existing = this.tombstonesLoadInFlight.get(userId);
    if (existing) return existing;

    const run = (async () => {
      try {
        const snap = await withTimeout(
          getDocsFromServer(collection(db, 'users', userId, 'tombstones')),
          10000,
          ''
        );
        const ids = new Set<string>();
        snap.forEach((d) => ids.add(d.id));
        this.serverTombstoneIdsByUser.set(userId, ids);
        this.serverTombstonesLoadedUsers.add(userId);
      } catch (e) {
        console.warn('Não foi possível carregar tombstones do servidor:', e);
      } finally {
        this.tombstonesLoadInFlight.delete(userId);
      }
    })();

    this.tombstonesLoadInFlight.set(userId, run);
    return run;
  }

  private static async clearTombstone(userId: string, entityId: string): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID || !entityId) return;
    const { db, isConfigured } = this.getDb();
    if (!isConfigured || !db) return;

    // Se já carregamos tombstones do servidor e este ID não está lá, não dispara deleteDoc à toa
    if (this.serverTombstonesLoadedUsers.has(userId)) {
      const known = this.serverTombstoneIdsByUser.get(userId);
      if (!known || !known.has(entityId)) return;
    } else {
      // Se ainda não carregou, checa pontualmente no servidor antes de tentar deletar
      try {
        const checkSnap = await withTimeout(
          getDocFromServer(doc(db, 'users', userId, 'tombstones', entityId)),
          6000,
          ''
        );
        if (!checkSnap.exists()) return;
      } catch {
        // Sem resposta do servidor: evita deleteDoc cego para poupar cota
        return;
      }
    }

    try {
      await withTimeout(
        deleteDoc(doc(db, 'users', userId, 'tombstones', entityId)),
        10000,
        ''
      );
      this.serverTombstoneIdsByUser.get(userId)?.delete(entityId);
    } catch {
      // ignore if not present
    }
  }

  private static async deleteEntity(
    userId: string,
    entityId: string,
    entityType: SyncTombstone['entityType'],
    collectionName: string
  ): Promise<void> {
    if (!userId || userId === KAROL_PROTECTED_UID) {
      if (userId === KAROL_PROTECTED_UID) console.warn('Operação protegida.');
      return;
    }

    const { db, isConfigured } = this.getDb();
    if (isConfigured && db) {
      const now = Date.now();
      try {
        await withTimeout(
          deleteDoc(doc(db, 'users', userId, collectionName, entityId)),
          15000,
          'Tempo limite excedido ao excluir registro.'
        );
        await withTimeout(
          setDoc(doc(db, 'users', userId, 'tombstones', entityId), {
            entityType,
            deletedAt: now
          }),
          15000,
          'Tempo limite excedido ao registrar exclusão.'
        );
        let known = this.serverTombstoneIdsByUser.get(userId);
        if (!known) {
          known = new Set<string>();
          this.serverTombstoneIdsByUser.set(userId, known);
        }
        known.add(entityId);
      } catch (e) {
        throw new Error(friendlyFirestoreError(e, 'excluir o registro'));
      }
    }
  }
}
