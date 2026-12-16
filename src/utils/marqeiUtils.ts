import {
  Appointment,
  AppointmentProductEntry,
  AppointmentServiceEntry,
  BlockedTime,
  Client,
  ClientProfileStats,
  DayScheduleWindow,
  OnlineBookingRequest,
  Professional,
  ProfessionalCommissionSummary,
  PublicBusySlot,
  SubscriptionData,
  Transaction
} from '../types/marqei';

export const DEFAULT_BOOKING_HOSTING_BASE_URL = 'https://marqeiagendamento.vercel.app';

export const STOREFRONT_BRAND_PALETTE = [
  '#FF7A1A',
  '#18181D',
  '#0F766E',
  '#1D4ED8',
  '#7C3AED',
  '#BE185D',
  '#B45309',
  '#15803D'
];

export const STOREFRONT_BG_PALETTE = [
  '#F6F6F9',
  '#FAF6F0',
  '#FDF2F4',
  '#F0F8F5',
  '#F5F3FF',
  '#121218',
  '#0F172A',
  '#1F1218'
];

export const IMAGE_LIMITS = {
  LOGO_MAX_SIZE: 224,
  LOGO_MAX_BYTES: 28_000,
  COVER_MAX_SIZE: 680,
  COVER_MAX_BYTES: 48_000,
  GALLERY_MAX_SIZE: 480,
  GALLERY_MAX_BYTES: 36_000,
  THUMBNAIL_MAX_SIZE: 480,
  THUMBNAIL_MAX_BYTES: 34_000,
  SERVICE_PHOTO_MAX_WIDTH: 640,
  SERVICE_PHOTO_MAX_HEIGHT: 480,
  PRODUCT_PHOTO_MAX_WIDTH: 640,
  PRODUCT_PHOTO_MAX_HEIGHT: 480,
  STAFF_PHOTO_SIZE: 320,
  MAX_GALLERY_PHOTOS: 4
} as const;

export const PROFESSIONAL_PALETTE_HEX = [
  '#FF6B00',
  '#0284C7',
  '#059669',
  '#7C3AED',
  '#DB2777',
  '#D97706',
  '#0D9488',
  '#4F46E5'
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return getTodayIsoDate();
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatMoney(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

export function formatDateDisplay(isoDate?: string | null): string {
  if (!isoDate) return '';
  const trimmed = isoDate.trim();
  const parts = trimmed.split('-');
  if (parts.length !== 3) return trimmed;
  const day = parts[2].padStart(2, '0');
  const monthIdx = parseInt(parts[1], 10) - 1;
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const monthLabel = months[monthIdx];
  if (!monthLabel) return trimmed;
  return `${day} de ${monthLabel}`;
}

export function formatIsoDateShort(isoDate?: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.trim().split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatClientMetaDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.trim().split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const monthLabel = months[parseInt(parts[1], 10) - 1];
  if (!monthLabel) return isoDate;
  return `${parts[2]} ${monthLabel} ${parts[0]}`;
}

export function formatDateFullPt(isoDate: string): { dateTitle: string; dayOfWeek: string } {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return { dateTitle: isoDate, dayOfWeek: 'Hoje' };
  }
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const months = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
  const weekDays = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  return {
    dateTitle: `${String(d).padStart(2, '0')} de ${months[m - 1] || ''}, ${y}`,
    dayOfWeek: weekDays[dt.getDay()] || ''
  };
}

export function parseTimeMinutes(time?: string | null): number {
  if (!time) return 0;
  const parts = time.trim().split(':');
  const h = Math.min(23, Math.max(0, parseInt(parts[0] || '0', 10) || 0));
  const m = Math.min(59, Math.max(0, parseInt(parts[1] || '0', 10) || 0));
  return h * 60 + m;
}

export function rangesOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

export function isFinalizedAppointment(appointment: Appointment): boolean {
  return (appointment.status || '').trim().toLowerCase() === 'concluido';
}

export function isFutureAppointment(appointment: Appointment, referenceDate = getTodayIsoDate()): boolean {
  if ((appointment.status || '').trim().toLowerCase() === 'cancelado') return false;
  return Boolean(appointment.date && appointment.date > referenceDate);
}

export function decodeAppointmentServices(servicesJson?: string | null): AppointmentServiceEntry[] {
  if (!servicesJson || !servicesJson.trim()) return [];
  try {
    const parsed = JSON.parse(servicesJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
      .map((item) => ({
        serviceId: String(item.serviceId || item.id || ''),
        name: String(item.name).trim(),
        price: Number(item.price) || 0,
        durationMinutes: Math.max(5, Number(item.durationMinutes ?? item.duration ?? 30) || 30)
      }));
  } catch {
    return [];
  }
}

export function encodeAppointmentServices(entries: AppointmentServiceEntry[]): string {
  const cleaned = entries.filter((e) => e.name.trim().length > 0);
  if (cleaned.length === 0) return '';
  try {
    return JSON.stringify(cleaned);
  } catch {
    return '';
  }
}

export function resolveAppointmentServices(appointment: Appointment): AppointmentServiceEntry[] {
  const decoded = decodeAppointmentServices(appointment.servicesJson);
  if (decoded.length > 0) return decoded;
  const name = (appointment.service || '').trim();
  if (!name) return [];
  return [
    {
      serviceId: '',
      name,
      price: getAppointmentServicesOnlyValue(appointment),
      durationMinutes: Math.max(5, Number(appointment.duration) || 30)
    }
  ];
}

export function decodeAppointmentProducts(productsJson?: string | null): AppointmentProductEntry[] {
  if (!productsJson || !productsJson.trim()) return [];
  try {
    const parsed = JSON.parse(productsJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.name === 'string' && item.name.trim().length > 0)
      .map((item) => ({
        productId: String(item.productId || item.id || ''),
        name: String(item.name).trim(),
        unitPrice: Math.max(0, Number(item.unitPrice ?? item.price ?? 0) || 0),
        qty: Math.max(1, Math.round(Number(item.qty ?? 1) || 1))
      }));
  } catch {
    return [];
  }
}

export function encodeAppointmentProducts(entries: AppointmentProductEntry[]): string {
  const cleaned = entries
    .filter((e) => e.name.trim().length > 0 && Number(e.qty) > 0)
    .map((e) => ({
      productId: String(e.productId || ''),
      name: e.name.trim(),
      unitPrice: Math.max(0, Number(e.unitPrice) || 0),
      qty: Math.max(1, Math.round(Number(e.qty) || 1))
    }));
  if (cleaned.length === 0) return '';
  try {
    return JSON.stringify(cleaned);
  } catch {
    return '';
  }
}

export function resolveAppointmentProductsTotal(
  appointment: Pick<Appointment, 'productsJson' | 'productsTotal'> & {
    products?: AppointmentProductEntry[];
  }
): number {
  const list =
    Array.isArray(appointment.products) && appointment.products.length > 0
      ? appointment.products
      : decodeAppointmentProducts(appointment.productsJson);
  if (list.length > 0) {
    return list.reduce(
      (sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.qty) || 1),
      0
    );
  }
  const rawTotal = Number(appointment.productsTotal);
  return Number.isFinite(rawTotal) ? Math.max(0, rawTotal) : 0;
}

export function getAppointmentServicesOnlyValue(
  appointment: Pick<Appointment, 'value' | 'productsJson' | 'productsTotal'>
): number {
  const total = Number.isFinite(appointment.value) ? Math.max(0, appointment.value) : 0;
  const productsPart = resolveAppointmentProductsTotal(appointment);
  return Math.max(0, total - productsPart);
}

export function joinAppointmentProductLabels(entries: AppointmentProductEntry[]): string {
  return entries
    .filter((e) => e.name.trim().length > 0 && Number(e.qty) > 0)
    .map((e) => `${Math.max(1, Math.round(Number(e.qty) || 1))}x ${e.name.trim()}`)
    .join(', ');
}

export function calculateLastVisitDate(
  clientId: string,
  appointments: Appointment[],
  referenceDate = getTodayIsoDate()
): string | null {
  if (!clientId) return null;
  const seen = new Set<string>();
  const finalized = appointments.filter((a) => {
    if (a.clientId !== clientId || seen.has(a.id)) return false;
    seen.add(a.id);
    return isFinalizedAppointment(a) && Boolean(a.date) && a.date <= referenceDate;
  });

  if (finalized.length === 0) return null;
  finalized.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return parseTimeMinutes(b.time) - parseTimeMinutes(a.time);
  });
  return finalized[0].date;
}

export function calculateClientProfileStats(
  clientId: string,
  appointments: Appointment[],
  referenceDate = getTodayIsoDate()
): ClientProfileStats {
  if (!clientId) {
    return { finalizedCount: 0, totalSpent: 0, averageTicket: 0, lastVisitIsoDate: null };
  }
  const seen = new Set<string>();
  const clientAppts = appointments.filter((a) => {
    if (a.clientId !== clientId || seen.has(a.id)) return false;
    seen.add(a.id);
    return true;
  });
  const finalized = clientAppts.filter(isFinalizedAppointment);
  const finalizedCount = finalized.length;
  const totalSpent = finalized.reduce(
    (sum, a) => sum + (Number.isFinite(a.value) ? Math.max(0, a.value) : 0),
    0
  );
  const averageTicket = finalizedCount > 0 ? totalSpent / finalizedCount : 0;
  const lastVisitIsoDate = calculateLastVisitDate(clientId, clientAppts, referenceDate);
  return { finalizedCount, totalSpent, averageTicket, lastVisitIsoDate };
}

export function resolveClientClassificationType(
  client: Client | string,
  appointments?: Appointment[] | null
): 'novo' | 'recorrente' {
  const clientId = typeof client === 'string' ? client : client.id;
  if (appointments) {
    const { finalizedCount } = calculateClientProfileStats(clientId, appointments);
    return finalizedCount >= 2 ? 'recorrente' : 'novo';
  }
  if (typeof client !== 'string' && (client.type === 'recorrente' || client.type === 'frequente')) {
    return 'recorrente';
  }
  return 'novo';
}

export function resolveClientSinceDate(client?: Client | null): string | null {
  if (!client) return null;
  if (client.customSince && client.customSince.trim()) {
    return client.customSince.trim();
  }
  if (client.createdAt && client.createdAt > 0) {
    const d = new Date(client.createdAt);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return null;
}

export function resolveClientName(
  client?: Client | null,
  fallbackSnapshot?: string | null,
  fallbackLegacy?: string | null
): string {
  const candidates = [client?.name, fallbackSnapshot, fallbackLegacy];
  for (const c of candidates) {
    if (c && c.trim().length > 0) return c.trim();
  }
  return 'Cliente';
}

export function resolveTransactionClientName(
  tx: Transaction,
  clientMap: Map<string, Client>
): string {
  const linked = tx.clientId ? clientMap.get(tx.clientId) : undefined;
  return resolveClientName(linked, tx.clientNameSnapshot, tx.clientName);
}

export function inPeriod(dateStr: string, period: 'month' | 'week' | 'all'): boolean {
  if (period === 'all') return true;
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === 'week') {
    const diffDays = Math.round((today.getTime() - target.getTime()) / 86400000);
    return diffDays >= 0 && diffDays <= 7;
  }
  return y === now.getFullYear() && m === now.getMonth() + 1;
}

export function isBirthdayToday(birthday?: string | null): boolean {
  if (!birthday) return false;
  const clean = birthday.trim();
  if (!clean) return false;
  const now = new Date();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [, m, d] = clean.split('-').map(Number);
    return m === todayMonth && d === todayDay;
  }
  if (/^\d{2}\/\d{2}(\/\d{4})?$/.test(clean)) {
    const [d, m] = clean.split('/').map(Number);
    return m === todayMonth && d === todayDay;
  }
  return false;
}

export function calculateAge(birthday?: string | null): number | null {
  if (!birthday) return null;
  const clean = birthday.trim();
  let birthYear: number | null = null;
  let birthMonth = 0;
  let birthDay = 0;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    birthYear = y;
    birthMonth = m;
    birthDay = d;
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    const [d, m, y] = clean.split('/').map(Number);
    birthYear = y;
    birthMonth = m;
    birthDay = d;
  }
  if (!birthYear || birthYear < 1900) return null;
  const now = new Date();
  let age = now.getFullYear() - birthYear;
  if (
    now.getMonth() + 1 < birthMonth ||
    (now.getMonth() + 1 === birthMonth && now.getDate() < birthDay)
  ) {
    age--;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export function daysBetweenIso(fromIso: string, toIso = getTodayIsoDate()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) return null;
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const dt1 = new Date(y1, m1 - 1, d1);
  const dt2 = new Date(y2, m2 - 1, d2);
  return Math.round((dt2.getTime() - dt1.getTime()) / 86400000);
}

/**
 * Detecção de conflito idêntica ao AppRepository.checkConflict (com suporte a múltiplos profissionais).
 * Dois agendamentos só conflitam se estiverem na mesma "faixa" (mesmo profissional ou sem profissional).
 */
export function checkAppointmentConflict(
  date: string,
  time: string,
  duration: number,
  appointments: Appointment[],
  blockedTimes: BlockedTime[],
  clients: Client[],
  ignoreAppointmentId?: string | null,
  professionalId?: string | null
): string | null {
  const start = parseTimeMinutes(time);
  const end = start + Math.max(5, duration);
  const targetProfId = (professionalId || '').trim();

  for (const b of blockedTimes) {
    if (b.date !== date) continue;
    const bStart = parseTimeMinutes(b.startTime);
    const bEnd = parseTimeMinutes(b.endTime);
    if (rangesOverlap(start, end, bStart, bEnd)) {
      return `Horário bloqueado (${b.startTime} - ${b.endTime}): ${b.reason || 'Indisponível'}`;
    }
  }

  for (const a of appointments) {
    if (a.date !== date || a.status === 'cancelado' || a.id === ignoreAppointmentId) continue;
    const existingProfId = (a.professionalId || '').trim();
    const sameLane = !targetProfId || !existingProfId || existingProfId === targetProfId;
    if (!sameLane) continue;

    const aStart = parseTimeMinutes(a.time);
    const aEnd = aStart + (a.duration || 30);
    if (rangesOverlap(start, end, aStart, aEnd)) {
      const client = clients.find((c) => c.id === a.clientId);
      const clientName = resolveClientName(client, a.clientNameSnapshot, a.clientName);
      const profSuffix = a.professionalNameSnapshot ? ` com ${a.professionalNameSnapshot}` : '';
      return `Agendamento de ${clientName}${profSuffix} às ${a.time} (${a.service})`;
    }
  }
  return null;
}

export function normalizePhoneForWhatsApp(phone?: string | null): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return `55${digits}`;
}

// ==================== BOOKING LINK UTILS (BookingLinkUtils.kt) ====================
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{2,38}[a-z0-9]$/;
const HOUR_MINUTE_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

export function isValidSlug(slug: string): boolean {
  const trimmed = slug.trim();
  return trimmed.length >= 4 && trimmed.length <= 40 && SLUG_REGEX.test(trimmed);
}

export function generateDefaultSlug(businessName: string, ownerUid: string): string {
  const base =
    sanitizeSlug(businessName).slice(0, 28).replace(/-+$/, '') || 'agenda';
  const uidChars = ownerUid.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const suffix =
    uidChars.slice(-6) || Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6) || 'marqei';
  const combined = sanitizeSlug(`${base}-${suffix}`);
  return isValidSlug(combined) ? combined : `agenda-${suffix}`.slice(0, 40).replace(/-+$/, '');
}

export function generateRandomSlug(businessName: string): string {
  const base = sanitizeSlug(businessName).slice(0, 28).replace(/-+$/, '') || 'agenda';
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const combined = sanitizeSlug(`${base}-${suffix}`);
  return isValidSlug(combined) ? combined : `agenda-${suffix}`;
}

export function parseWorkingDays(raw: string, fallback: number[] = [1, 2, 3, 4, 5, 6]): number[] {
  if (!raw || !raw.trim()) return fallback;
  const parsed = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7)
    )
  ).sort((a, b) => a - b);
  return parsed.length > 0 ? parsed : fallback;
}

export function formatWorkingDays(days: number[]): string {
  return Array.from(new Set(days.filter((d) => d >= 1 && d <= 7)))
    .sort((a, b) => a - b)
    .join(',');
}

export function normalizeHourMinute(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = /^([0-9]{1,2}):([0-9]{2})(?::[0-9]{2})?$/.exec(trimmed);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseDateIsoOrBr(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
    return null;
  }
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const d = parseInt(brMatch[1], 10);
    const m = parseInt(brMatch[2], 10);
    const y = parseInt(brMatch[3], 10);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
    }
    return null;
  }
  return null;
}

export function isValidHourMinute(value: string): boolean {
  return HOUR_MINUTE_REGEX.test(value.trim());
}

export function weekdayNamePt(day: number): string {
  switch (day) {
    case 1:
      return 'Segunda';
    case 2:
      return 'Terça';
    case 3:
      return 'Quarta';
    case 4:
      return 'Quinta';
    case 5:
      return 'Sexta';
    case 6:
      return 'Sábado';
    case 7:
      return 'Domingo';
    default:
      return '';
  }
}

export function weekdayShortPt(day: number): string {
  switch (day) {
    case 1:
      return 'Seg';
    case 2:
      return 'Ter';
    case 3:
      return 'Qua';
    case 4:
      return 'Qui';
    case 5:
      return 'Sex';
    case 6:
      return 'Sáb';
    case 7:
      return 'Dom';
    default:
      return '';
  }
}

export function parseDayHoursJson(rawJson?: string | null): Record<number, DayScheduleWindow> {
  if (!rawJson || !rawJson.trim()) return {};
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<number, DayScheduleWindow> = {};
    for (let day = 1; day <= 7; day++) {
      const entry = (parsed as Record<string, any>)[String(day)];
      if (!entry || typeof entry !== 'object') continue;
      const rawStart = String(entry.startHour || entry.start || '').trim();
      const rawEnd = String(entry.endHour || entry.end || '').trim();
      if (
        isValidHourMinute(rawStart) &&
        isValidHourMinute(rawEnd) &&
        parseTimeMinutes(rawEnd) > parseTimeMinutes(rawStart)
      ) {
        out[day] = { startHour: rawStart, endHour: rawEnd };
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function encodeDayHoursJson(dayHours: Record<number, DayScheduleWindow>): string {
  const root: Record<string, DayScheduleWindow> = {};
  let count = 0;
  for (let day = 1; day <= 7; day++) {
    const win = dayHours[day];
    if (!win) continue;
    const s = (win.startHour || '').trim();
    const e = (win.endHour || '').trim();
    if (isValidHourMinute(s) && isValidHourMinute(e) && parseTimeMinutes(e) > parseTimeMinutes(s)) {
      root[String(day)] = { startHour: s, endHour: e };
      count++;
    }
  }
  return count > 0 ? JSON.stringify(root) : '';
}

export function resolveWeeklySchedule(
  workingDays: number[],
  defaultStartHour: string,
  defaultEndHour: string,
  rawDayHoursJson?: string | null
): Record<number, DayScheduleWindow> {
  const safeStart = isValidHourMinute(defaultStartHour || '') ? defaultStartHour.trim() : '08:00';
  const safeEnd =
    isValidHourMinute(defaultEndHour || '') &&
    parseTimeMinutes(defaultEndHour) > parseTimeMinutes(safeStart)
      ? defaultEndHour.trim()
      : '19:00';
  const custom = parseDayHoursJson(rawDayHoursJson);
  const days = Array.from(new Set(workingDays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))).sort(
    (a, b) => a - b
  );
  const out: Record<number, DayScheduleWindow> = {};
  for (const day of days) {
    out[day] = custom[day] || { startHour: safeStart, endHour: safeEnd };
  }
  return out;
}

export function buildPublicDayHoursPayload(
  workingDays: number[],
  defaultStartHour: string,
  defaultEndHour: string,
  rawDayHoursJson?: string | null
): Record<string, DayScheduleWindow> {
  const resolved = resolveWeeklySchedule(workingDays, defaultStartHour, defaultEndHour, rawDayHoursJson);
  const out: Record<string, DayScheduleWindow> = {};
  for (let day = 1; day <= 7; day++) {
    if (resolved[day]) {
      out[String(day)] = {
        startHour: resolved[day].startHour,
        endHour: resolved[day].endHour
      };
    }
  }
  return out;
}

export function formatWeeklyScheduleSummary(
  workingDays: number[],
  defaultStartHour: string,
  defaultEndHour: string,
  rawDayHoursJson?: string | null
): string {
  const resolved = resolveWeeklySchedule(workingDays, defaultStartHour, defaultEndHour, rawDayHoursJson);
  const orderedDays = [1, 2, 3, 4, 5, 6, 7].filter((d) => Boolean(resolved[d]));
  if (orderedDays.length === 0) return 'Consulte os horários';

  const uniqueSigs = Array.from(
    new Set(orderedDays.map((d) => `${resolved[d].startHour}-${resolved[d].endHour}`))
  );
  if (uniqueSigs.length === 1) {
    const first = resolved[orderedDays[0]];
    const daysText =
      orderedDays.length === 7
        ? 'Todos os dias'
        : orderedDays.map((d) => weekdayShortPt(d)).join(', ');
    return `${daysText} · ${first.startHour} às ${first.endHour}`;
  }

  const segments: string[] = [];
  let idx = 0;
  while (idx < orderedDays.length) {
    const startDay = orderedDays[idx];
    const win = resolved[startDay];
    let endIdx = idx;
    while (
      endIdx + 1 < orderedDays.length &&
      orderedDays[endIdx + 1] === orderedDays[endIdx] + 1 &&
      resolved[orderedDays[endIdx + 1]].startHour === win.startHour &&
      resolved[orderedDays[endIdx + 1]].endHour === win.endHour
    ) {
      endIdx++;
    }
    const endDay = orderedDays[endIdx];
    const daySpan =
      startDay === endDay
        ? weekdayShortPt(startDay)
        : endDay === startDay + 1
        ? `${weekdayShortPt(startDay)}, ${weekdayShortPt(endDay)}`
        : `${weekdayShortPt(startDay)}–${weekdayShortPt(endDay)}`;
    segments.push(`${daySpan} ${win.startHour}–${win.endHour}`);
    idx = endIdx + 1;
  }
  return segments.join(' · ');
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme =
    /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '');
}

export function buildBookingUrl(slug: string, customBaseUrl = ''): string {
  const cleanSlug = sanitizeSlug(slug);
  if (!isValidSlug(cleanSlug)) return '';
  const base = normalizeBaseUrl(customBaseUrl) || DEFAULT_BOOKING_HOSTING_BASE_URL;
  return base.includes('?') ? `${base}&p=${cleanSlug}` : `${base}/?p=${cleanSlug}`;
}

export function computeFutureBusySlots(
  appointments: Appointment[],
  blockedTimes: BlockedTime[],
  maxDaysAhead = 30,
  pendingRequests: OnlineBookingRequest[] = [],
  professionals: Professional[] = []
): PublicBusySlot[] {
  const clampedDays = Math.min(90, Math.max(1, maxDaysAhead));
  const startDate = getTodayIsoDate();
  const endDate = addDaysToIsoDate(startDate, clampedDays);
  const slots: PublicBusySlot[] = [];

  const uniqueAppointments: Appointment[] = [];
  const seenAppts = new Set<string>();
  for (const appt of appointments) {
    if (!appt?.id || seenAppts.has(appt.id)) continue;
    seenAppts.add(appt.id);
    uniqueAppointments.push(appt);
  }

  // Todos os IDs conhecidos (inclusive cancelados) para evitar que pedido já convertido volte a travar horário
  const knownAppointmentIds = seenAppts;

  const hasKnownProfs = professionals.length > 0;
  const activeProfIds = new Set(
    professionals
      .filter((p) => p.active)
      .map((p) => (p.id || '').trim())
      .filter(Boolean)
  );

  const resolvePublicProfId = (rawProfId?: string | null): string => {
    const clean = (rawProfId || '').trim();
    if (!clean) return '';
    if (hasKnownProfs && !activeProfIds.has(clean)) {
      // Profissional desativado ou excluído continua bloqueando a agenda geral do espaço
      return '';
    }
    return clean;
  };

  for (const appt of uniqueAppointments) {
    if ((appt.status || '').trim().toLowerCase() === 'cancelado') continue;
    const normalizedDate = parseDateIsoOrBr(appt.date);
    if (!normalizedDate || normalizedDate < startDate || normalizedDate > endDate) continue;
    const normalizedTime = normalizeHourMinute(appt.time);
    if (!normalizedTime) continue;
    slots.push({
      date: normalizedDate,
      startTime: normalizedTime,
      durationMinutes: Math.min(720, Math.max(5, Number(appt.duration) || 30)),
      professionalId: resolvePublicProfId(appt.professionalId)
    });
  }

  const seenBlocks = new Set<string>();
  for (const blk of blockedTimes) {
    if (!blk?.id || seenBlocks.has(blk.id)) continue;
    seenBlocks.add(blk.id);
    const normalizedDate = parseDateIsoOrBr(blk.date);
    if (!normalizedDate || normalizedDate < startDate || normalizedDate > endDate) continue;
    const normStart = normalizeHourMinute(blk.startTime);
    const normEnd = normalizeHourMinute(blk.endTime);
    if (!normStart || !normEnd) continue;
    const startMins = parseTimeMinutes(normStart);
    const endMins = parseTimeMinutes(normEnd);
    if (endMins <= startMins) continue;
    slots.push({
      date: normalizedDate,
      startTime: normStart,
      durationMinutes: Math.min(1440, Math.max(5, endMins - startMins)),
      professionalId: ''
    });
  }

  const seenReqs = new Set<string>();
  for (const req of pendingRequests) {
    if (!req?.id || seenReqs.has(req.id) || req.status !== 'pendente') continue;
    if (req.requestType === 'product_order') continue;
    seenReqs.add(req.id);
    const linkedApptId = (req.appointmentId || '').trim();
    if (linkedApptId && knownAppointmentIds.has(linkedApptId)) {
      continue;
    }
    const normalizedDate = parseDateIsoOrBr(req.date);
    if (!normalizedDate || normalizedDate < startDate || normalizedDate > endDate) continue;
    const normalizedTime = normalizeHourMinute(req.time);
    if (!normalizedTime) continue;
    slots.push({
      date: normalizedDate,
      startTime: normalizedTime,
      durationMinutes: Math.min(720, Math.max(5, Number(req.durationMinutes) || 30)),
      professionalId: resolvePublicProfId(req.professionalId)
    });
  }

  return slots
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
    .slice(0, 400);
}

export function normalizeOptionalHexColor(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(withHash) ? withHash.toUpperCase() : '';
}

export function normalizeInstagramHandleOrUrl(raw?: string | null): string {
  const trimmed = (raw || '').trim().slice(0, 80);
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const handle = trimmed.replace(/^@+/, '').replace(/\s+/g, '');
  return handle ? `@${handle}` : '';
}

function estimateUtf8Bytes(value: unknown): number {
  if (value === null || value === undefined) return 4;
  if (typeof value === 'string') {
    return typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(value).length + 2
      : value.length * 2 + 2;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return 8;
  if (Array.isArray(value)) {
    return value.reduce((sum, item) => sum + estimateUtf8Bytes(item) + 8, 0);
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).reduce(
      (sum, [k, v]) => sum + k.length + estimateUtf8Bytes(v) + 16,
      0
    );
  }
  return 32;
}

export function fitPublicBookingPayloadToBudget<T extends Record<string, any>>(
  payload: T,
  maxBytes = 820_000
): T {
  if (estimateUtf8Bytes(payload) <= maxBytes) return payload;

  if (Array.isArray(payload.services)) {
    (payload as Record<string, any>).services = payload.services.map((svc: any) => {
      if (!svc || typeof svc !== 'object') return svc;
      const copy = { ...svc };
      delete copy.photoDataUrl;
      delete copy.imageDataUrl;
      return copy;
    });
    if (estimateUtf8Bytes(payload) <= maxBytes) return payload;
  }

  if (Array.isArray(payload.professionals)) {
    (payload as Record<string, any>).professionals = payload.professionals.map((prof: any) => {
      if (!prof || typeof prof !== 'object') return prof;
      const copy = { ...prof };
      delete copy.photoDataUrl;
      return copy;
    });
    if (estimateUtf8Bytes(payload) <= maxBytes) return payload;
  }

  if (Array.isArray(payload.products)) {
    (payload as Record<string, any>).products = payload.products.map((prod: any) => {
      if (!prod || typeof prod !== 'object') return prod;
      const copy = { ...prod };
      delete copy.photoDataUrl;
      return copy;
    });
    if (estimateUtf8Bytes(payload) <= maxBytes) return payload;
  }

  if (Array.isArray(payload.galleryPhotos)) {
    const gallery = [...payload.galleryPhotos];
    while (gallery.length > 0 && estimateUtf8Bytes({ ...payload, galleryPhotos: gallery }) > maxBytes) {
      gallery.pop();
    }
    (payload as Record<string, any>).galleryPhotos = gallery;
    if (estimateUtf8Bytes(payload) <= maxBytes) return payload;
  }

  if (estimateUtf8Bytes(payload) > maxBytes) {
    (payload as Record<string, any>).coverPhotoDataUrl = '';
  }
  if (estimateUtf8Bytes(payload) > maxBytes) {
    (payload as Record<string, any>).logoDataUrl = '';
  }

  return payload;
}

export function buildApprovalWhatsAppUrl(
  request: OnlineBookingRequest,
  businessName: string
): string | null {
  const waDigits = normalizePhoneForWhatsApp(request.clientPhone);
  if (waDigits.length < 10) return null;

  const products = request.products || [];
  const productLabels = joinAppointmentProductLabels(products);

  if (request.requestType === 'product_order') {
    const total = resolveAppointmentProductsTotal({
      products,
      productsTotal: request.productsTotal
    });
    const itemsLine = productLabels ? `\n• Itens: ${productLabels}` : '';
    const msg = `Olá, ${request.clientName}! 😊 Seu pedido de produtos em ${businessName} foi *confirmado*!${itemsLine}\n• Total: ${formatMoney(total)}\n\nJá está separado para retirada no local!`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
  }

  const displayDate = formatIsoDateShort(request.date);
  const profLine = request.professionalName?.trim()
    ? `\n• Profissional: ${request.professionalName.trim()}`
    : '';
  const prodLine = productLabels ? `\n• Produtos: ${productLabels}` : '';
  const msg = `Olá, ${request.clientName}! 😊 Seu agendamento em ${businessName} foi *confirmado*!\n\n• Serviço: ${request.serviceName}${prodLine}${profLine}\n• Data: ${displayDate} às ${request.time}\n\nTe esperamos!`;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
}

export function buildRejectionWhatsAppUrl(
  request: OnlineBookingRequest,
  businessName: string,
  reason?: string | null
): string | null {
  const waDigits = normalizePhoneForWhatsApp(request.clientPhone);
  if (waDigits.length < 10) return null;
  const reasonPart = reason?.trim() ? `\nMotivo: ${reason.trim()}` : '';
  if (request.requestType === 'product_order') {
    const productLabels = joinAppointmentProductLabels(request.products || []) || 'produtos';
    const msg = `Olá, ${request.clientName}! Sobre seu pedido em ${businessName} (${productLabels}), no momento não conseguimos confirmar.${reasonPart}\n\nPosso te ajudar com outro item?`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
  }
  const displayDate = formatIsoDateShort(request.date);
  const msg = `Olá, ${request.clientName}! Sobre sua solicitação em ${businessName} para ${request.serviceName} (${displayDate} às ${request.time}), infelizmente esse horário não está disponível.${reasonPart}\n\nPodemos escolher outro horário?`;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
}

// ==================== BUSINESS STATS & COMMISSIONS (BusinessStatsUtils.kt) ====================
export function effectiveCommissionPercent(
  appointment: Appointment,
  professional?: Professional | null
): number {
  const raw =
    appointment.commissionPercent !== null && appointment.commissionPercent !== undefined
      ? appointment.commissionPercent
      : professional?.commissionPercent ?? 0;
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, raw));
}

export function calculateCommissionAmount(
  appointment: Appointment,
  professional?: Professional | null
): number {
  const servicesGross = getAppointmentServicesOnlyValue(appointment);
  const gross = Number.isFinite(servicesGross) ? Math.max(0, servicesGross) : 0;
  const pct = effectiveCommissionPercent(appointment, professional);
  return (gross * pct) / 100;
}

export function summarizeByProfessional(
  appointments: Appointment[],
  professionals: Professional[],
  periodFilter: 'month' | 'all' = 'month'
): ProfessionalCommissionSummary[] {
  const profById = new Map<string, Professional>();
  professionals.forEach((p) => profById.set(p.id, p));
  const monthPrefix = getTodayIsoDate().slice(0, 7);

  const seen = new Set<string>();
  const finalized = appointments.filter((appt) => {
    if (seen.has(appt.id)) return false;
    seen.add(appt.id);
    if (!isFinalizedAppointment(appt)) return false;
    if (periodFilter === 'month' && !(appt.date || '').startsWith(monthPrefix)) return false;
    return Boolean((appt.professionalId || '').trim() || (appt.professionalNameSnapshot || '').trim());
  });

  if (finalized.length === 0) return [];

  const buckets = new Map<
    string,
    {
      id: string;
      name: string;
      colorHex: string;
      isDeleted: boolean;
      count: number;
      gross: number;
      commission: number;
    }
  >();

  for (const appt of finalized) {
    const profId = (appt.professionalId || '').trim();
    const prof = profId ? profById.get(profId) : undefined;
    const bucketKey = profId || `snapshot:${(appt.professionalNameSnapshot || '').trim()}`;
    const resolvedName =
      prof?.name?.trim() || appt.professionalNameSnapshot?.trim() || 'Profissional';
    const resolvedColor = prof?.colorHex?.trim() || '#64748B';

    let acc = buckets.get(bucketKey);
    if (!acc) {
      acc = {
        id: profId || bucketKey,
        name: resolvedName,
        colorHex: resolvedColor,
        isDeleted: !prof,
        count: 0,
        gross: 0,
        commission: 0
      };
      buckets.set(bucketKey, acc);
    }

    const gross = Number.isFinite(appt.value) ? Math.max(0, appt.value) : 0;
    const commission = calculateCommissionAmount(appt, prof);
    acc.count += 1;
    acc.gross += gross;
    acc.commission += commission;
  }

  return Array.from(buckets.values())
    .map((acc) => ({
      professionalId: acc.id,
      professionalName: acc.name,
      colorHex: acc.colorHex,
      isDeletedSnapshot: acc.isDeleted,
      finalizedCount: acc.count,
      grossRevenue: acc.gross,
      commissionDue: acc.commission,
      salonNet: Math.max(0, acc.gross - acc.commission)
    }))
    .sort((a, b) => b.grossRevenue - a.grossRevenue);
}

// ==================== SUBSCRIPTION / PLAN UTILS ====================
export function isBusinessPlan(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  const plan = (sub.planType || '').trim().toLowerCase();
  const status = (sub.status || '').trim().toLowerCase();
  return /^business/.test(plan) || status === 'trial_business';
}

export function isSubscriptionActive(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  if ((sub.status || '').trim().toLowerCase() !== 'active') return false;
  return !sub.validUntil || sub.validUntil <= 0 || Date.now() <= sub.validUntil;
}

export function isBusinessTrialActive(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  const s = (sub.status || '').trim().toLowerCase();
  return s === 'trial_business' && (sub.trialEndDate || 0) > 0 && Date.now() <= (sub.trialEndDate || 0);
}

export function isStandardTrialActive(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  const s = (sub.status || '').trim().toLowerCase();
  return s === 'trial' && (sub.trialEndDate || 0) > 0 && Date.now() <= (sub.trialEndDate || 0);
}

export function isTrialActive(sub?: SubscriptionData | null): boolean {
  return isStandardTrialActive(sub) || isBusinessTrialActive(sub);
}

export function isSubscriptionSuspended(sub?: SubscriptionData | null): boolean {
  const s = (sub?.status || '').trim().toLowerCase();
  return s === 'suspended' || s === 'blocked';
}

export function isSubscriptionExpired(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  const s = (sub.status || '').trim().toLowerCase();
  const now = Date.now();
  if (s === 'expired') return true;
  if (s === 'trial' || s === 'trial_business') {
    return (sub.trialEndDate || 0) > 0 && now > (sub.trialEndDate || 0);
  }
  if (s === 'active') return (sub.validUntil || 0) > 0 && now > (sub.validUntil || 0);
  return false;
}

export function isSubscriptionAccessAllowed(
  sub?: SubscriptionData | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  if (!sub) return false;
  const s = (sub.status || '').trim().toLowerCase();
  const now = Date.now();
  if (s === 'active') {
    return !sub.validUntil || sub.validUntil <= 0 || now <= sub.validUntil;
  }
  if (s === 'trial' || s === 'trial_business') {
    return (sub.trialEndDate || 0) > 0 && now <= (sub.trialEndDate || 0);
  }
  return false;
}

export function hasBusinessAccess(
  sub?: SubscriptionData | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  return (isSubscriptionActive(sub) && isBusinessPlan(sub)) || isBusinessTrialActive(sub);
}

export function formatPlanName(planType?: string, status?: string): string {
  const cleanPlan = (planType || '').trim().toLowerCase();
  const cleanStatus = (status || '').trim().toLowerCase();
  if (cleanStatus === 'trial_business' && (cleanPlan === 'trial' || cleanPlan === 'business_trial' || !cleanPlan)) {
    return 'Teste Business';
  }
  switch (cleanPlan) {
    case 'business_trial':
      return 'Teste Business';
    case 'business_mensal':
      return 'Business Mensal';
    case 'business_anual':
      return 'Business Anual';
    case 'business_vitalicio':
      return 'Business Vitalício';
    case 'mensal':
      return 'Individual Mensal';
    case 'anual':
      return 'Individual Anual';
    case 'vitalicio':
      return 'Individual Vitalício';
    case 'trial':
      return 'Teste Individual';
    default:
      return planType?.trim() || 'Individual';
  }
}

export function getRemainingTrialDays(sub?: SubscriptionData | null): number {
  if (!sub) return 0;
  const s = (sub.status || '').trim().toLowerCase();
  if (s !== 'trial' && s !== 'trial_business') return 0;
  const diff = (sub.trialEndDate || 0) - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 86400000);
}

export function getRemainingActiveDays(sub?: SubscriptionData | null): number {
  if (!sub) return 0;
  if (!sub.validUntil || sub.validUntil <= 0) return 9999;
  const diff = sub.validUntil - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 86400000);
}

export function getRemainingDays(sub?: SubscriptionData | null): number {
  if (!sub) return 0;
  if (isSubscriptionActive(sub)) return getRemainingActiveDays(sub);
  if (isTrialActive(sub)) return getRemainingTrialDays(sub);
  return 0;
}

export function isSubscriptionExpiringSoon(sub?: SubscriptionData | null, withinDays = 3): boolean {
  if (!sub || isSubscriptionSuspended(sub) || isSubscriptionExpired(sub)) return false;
  if (isSubscriptionActive(sub) && (!sub.validUntil || sub.validUntil <= 0)) return false;
  const days = getRemainingDays(sub);
  return days >= 1 && days <= withinDays;
}

// ==================== PIX EMV BR CODE GENERATOR (PixPayloadGenerator.kt) ====================
function normalizeEmvText(text: string, maxLen: number): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, maxLen);
}

function emvField(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    const code = payload.charCodeAt(i) & 0xff;
    for (let bit = 0; bit < 8; bit++) {
      const bitVal = ((code >> (7 - bit)) & 1) === 1;
      const c15 = ((crc >> 15) & 1) === 1;
      crc = (crc << 1) & 0xffff;
      if (c15 !== bitVal) {
        crc = (crc ^ 0x1021) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generatePixPayload(
  key: string,
  name: string,
  city: string,
  amount?: number | null,
  txId = 'ASSINA'
): string {
  const sanitizedKey = key.trim();
  if (!sanitizedKey) return '';
  const sanitizedName = normalizeEmvText(name, 25) || 'RECEBEDOR';
  const sanitizedCity = normalizeEmvText(city, 15) || 'SAO PAULO';
  const sanitizedTxId = txId.replace(/[^a-zA-Z0-9*]/g, '').slice(0, 25) || '***';

  const mai = `${emvField('00', 'br.gov.bcb.pix')}${emvField('01', sanitizedKey)}`;
  let payload =
    emvField('00', '01') +
    emvField('26', mai) +
    emvField('52', '0000') +
    emvField('53', '986');

  if (amount && Number.isFinite(amount) && amount > 0) {
    payload += emvField('54', amount.toFixed(2));
  }

  payload +=
    emvField('58', 'BR') +
    emvField('59', sanitizedName) +
    emvField('60', sanitizedCity) +
    emvField('62', emvField('05', sanitizedTxId)) +
    '6304';

  return `${payload}${crc16Ccitt(payload)}`;
}

// ==================== BUSINESS LOGO / IMAGE UTILS (BusinessLogoUtils.kt) ====================
export function resolveBusinessLogoSrc(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  return `data:image/jpeg;base64,${trimmed}`;
}

export function toJpegDataUrl(rawOrDataUrl?: string | null, maxChars = 150_000): string {
  const trimmed = (rawOrDataUrl || '').trim();
  if (!trimmed) return '';
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed.length <= maxChars ? trimmed : '';
  }
  let normalized = '';
  const dataMatch = /^data\s*:\s*image\/(jpeg|jpg|png|webp)\s*;\s*base64\s*,\s*(.*)$/is.exec(trimmed);
  if (dataMatch) {
    const mimeSub = dataMatch[1].toLowerCase();
    const b64Body = dataMatch[2].replace(/\s+/g, '');
    normalized = b64Body ? `data:image/${mimeSub};base64,${b64Body}` : '';
  } else if (/^data:/i.test(trimmed)) {
    return '';
  } else {
    const b64Body = trimmed.replace(/\s+/g, '');
    normalized = b64Body ? `data:image/jpeg;base64,${b64Body}` : '';
  }
  if (!normalized || normalized.length > maxChars) return '';
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(normalized)
    ? normalized
    : '';
}

export async function compressDataUrlToMaxChars(
  rawOrDataUrl?: string | null,
  maxChars = 28_000,
  maxDim = 224
): Promise<string> {
  const trimmed = (rawOrDataUrl || '').trim();
  if (!trimmed) return '';
  if (/^https:\/\//i.test(trimmed)) {
    return trimmed.length <= maxChars ? trimmed : '';
  }

  const normalized = toJpegDataUrl(trimmed, 2_000_000);
  if (normalized && normalized.length <= maxChars) {
    return normalized;
  }

  const src = normalized || resolveBusinessLogoSrc(trimmed);
  if (!src || typeof document === 'undefined') {
    return toJpegDataUrl(trimmed, maxChars);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          resolve(toJpegDataUrl(trimmed, maxChars));
          return;
        }

        const dimSteps = Array.from(
          new Set([maxDim, Math.round(maxDim * 0.78), 180, 140, 108].filter((d) => d >= 64))
        );
        const qualitySteps = [0.82, 0.72, 0.6, 0.48, 0.36, 0.26];
        let smallest = '';

        for (const dim of dimSteps) {
          const scale = Math.min(1, dim / Math.max(srcW, srcH));
          const dstW = Math.max(1, Math.round(srcW * scale));
          const dstH = Math.max(1, Math.round(srcH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = dstW;
          canvas.height = dstH;
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, dstW, dstH);
          ctx.drawImage(img, 0, 0, dstW, dstH);

          for (const q of qualitySteps) {
            const candidate = canvas.toDataURL('image/jpeg', q);
            if (!smallest || candidate.length < smallest.length) {
              smallest = candidate;
            }
            if (candidate.length <= maxChars) {
              resolve(candidate);
              return;
            }
          }
        }

        resolve(smallest && smallest.length <= maxChars ? smallest : '');
      } catch {
        resolve(toJpegDataUrl(trimmed, maxChars));
      }
    };
    img.onerror = () => {
      resolve(toJpegDataUrl(trimmed, maxChars));
    };
    img.src = src;
  });
}

export function decodeGalleryJson(rawJson?: string | null): string[] {
  if (!rawJson || !rawJson.trim()) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const list: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim()) {
        list.push(item.trim());
        if (list.length >= IMAGE_LIMITS.MAX_GALLERY_PHOTOS) break;
      }
    }
    return list;
  } catch {
    return [];
  }
}

export function encodeGalleryJson(photos: string[]): string {
  const clean = photos
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, IMAGE_LIMITS.MAX_GALLERY_PHOTOS);
  if (clean.length === 0) return '';
  return JSON.stringify(clean);
}

export async function compressImageFileToBase64(
  file: File,
  maxSize = 320,
  quality = 0.8,
  maxEncodedBytes = 90_000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          throw new Error('Não foi possível ler as dimensões da imagem.');
        }

        let currentMax = maxSize;
        let resultBase64 = '';
        const qualitySteps = Array.from(new Set([quality, 0.72, 0.6, 0.48, 0.36]));

        for (let dimTry = 0; dimTry < 3; dimTry++) {
          const scale = Math.min(1, currentMax / Math.max(srcW, srcH));
          const dstW = Math.max(1, Math.round(srcW * scale));
          const dstH = Math.max(1, Math.round(srcH * scale));

          const canvas = document.createElement('canvas');
          canvas.width = dstW;
          canvas.height = dstH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Falha ao processar imagem no navegador.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, dstW, dstH);
          ctx.drawImage(img, 0, 0, dstW, dstH);

          for (const q of qualitySteps) {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            const commaIdx = dataUrl.indexOf(',');
            const rawBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
            resultBase64 = rawBase64;
            if (rawBase64.length <= maxEncodedBytes) {
              resolve(rawBase64);
              return;
            }
          }
          currentMax = Math.max(160, Math.round(currentMax * 0.78));
        }

        if (resultBase64.length > maxEncodedBytes) {
          throw new Error('Imagem muito pesada mesmo após compressão. Escolha outra menor.');
        }
        resolve(resultBase64);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível carregar a imagem selecionada.'));
    };

    img.src = objectUrl;
  });
}

export async function readImageFileAsEditableDataUrl(file: File, maxDimension = 1280): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
  }
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          throw new Error('Não foi possível ler as dimensões da imagem.');
        }
        const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
        const dstW = Math.max(1, Math.round(srcW * scale));
        const dstH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = dstW;
        canvas.height = dstH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Falha ao processar imagem no navegador.');
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, dstW, dstH);
        ctx.drawImage(img, 0, 0, dstW, dstH);
        resolve(canvas.toDataURL('image/jpeg', 0.92));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível carregar a imagem selecionada.'));
    };
    img.src = objectUrl;
  });
}

export async function cropImageSrcTo4x3Base64(
  imageSrc: string,
  options: {
    zoom?: number;
    panNormX?: number;
    panNormY?: number;
    targetWidth?: number;
    targetHeight?: number;
    maxEncodedBytes?: number;
  } = {}
): Promise<string> {
  const zoom = Math.min(4, Math.max(1, options.zoom ?? 1));
  const panNormX = Math.min(1, Math.max(-1, options.panNormX ?? 0));
  const panNormY = Math.min(1, Math.max(-1, options.panNormY ?? 0));
  const initialW = options.targetWidth ?? IMAGE_LIMITS.SERVICE_PHOTO_MAX_WIDTH;
  const initialH = options.targetHeight ?? IMAGE_LIMITS.SERVICE_PHOTO_MAX_HEIGHT;
  const maxEncodedBytes = options.maxEncodedBytes ?? IMAGE_LIMITS.THUMBNAIL_MAX_BYTES;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const targetAspect = 4 / 3;
        const srcAspect = srcW / srcH;

        const cropW = (srcAspect > targetAspect ? srcH * targetAspect : srcW) / zoom;
        const cropH = cropW / targetAspect;
        const availX = Math.max(0, srcW - cropW);
        const availY = Math.max(0, srcH - cropH);
        const left = (availX / 2) * (1 - panNormX);
        const top = (availY / 2) * (1 - panNormY);

        const sx = Math.max(0, Math.min(srcW - 1, Math.round(left)));
        const sy = Math.max(0, Math.min(srcH - 1, Math.round(top)));
        const sw = Math.max(1, Math.min(srcW - sx, Math.round(cropW)));
        const sh = Math.max(1, Math.min(srcH - sy, Math.round(cropH)));

        const qualitySteps = [0.85, 0.76, 0.66, 0.56, 0.45, 0.36];
        let curW = initialW;
        let curH = initialH;
        let resultBase64 = '';

        for (let dimTry = 0; dimTry < 3; dimTry++) {
          const canvas = document.createElement('canvas');
          canvas.width = curW;
          canvas.height = curH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Falha ao processar imagem no navegador.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, curW, curH);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, curW, curH);

          for (const q of qualitySteps) {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            const commaIdx = dataUrl.indexOf(',');
            const rawBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
            resultBase64 = rawBase64;
            if (rawBase64.length <= maxEncodedBytes) {
              resolve(rawBase64);
              return;
            }
          }
          curW = Math.max(320, Math.round(curW * 0.8));
          curH = Math.max(240, Math.round((curW * 3) / 4));
        }

        if (resultBase64.length > maxEncodedBytes) {
          throw new Error('Imagem muito pesada mesmo após recorte 4:3. Escolha outra imagem.');
        }
        resolve(resultBase64);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error('Não foi possível processar o recorte da imagem.'));
    };
    img.src = imageSrc;
  });
}

export async function cropImageSrcToSquareBase64(
  imageSrc: string,
  options: {
    zoom?: number;
    panNormX?: number;
    panNormY?: number;
    targetSize?: number;
    maxEncodedBytes?: number;
  } = {}
): Promise<string> {
  const zoom = Math.min(4, Math.max(1, options.zoom ?? 1));
  const panNormX = Math.min(1, Math.max(-1, options.panNormX ?? 0));
  const panNormY = Math.min(1, Math.max(-1, options.panNormY ?? 0));
  const initialSize = options.targetSize ?? IMAGE_LIMITS.STAFF_PHOTO_SIZE;
  const maxEncodedBytes = options.maxEncodedBytes ?? IMAGE_LIMITS.THUMBNAIL_MAX_BYTES;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const cropSide = Math.min(srcW, srcH) / zoom;
        const availX = Math.max(0, srcW - cropSide);
        const availY = Math.max(0, srcH - cropSide);
        const left = (availX / 2) * (1 - panNormX);
        const top = (availY / 2) * (1 - panNormY);

        const sx = Math.max(0, Math.min(srcW - 1, Math.round(left)));
        const sy = Math.max(0, Math.min(srcH - 1, Math.round(top)));
        const sw = Math.max(1, Math.min(srcW - sx, Math.round(cropSide)));
        const sh = Math.max(1, Math.min(srcH - sy, Math.round(cropSide)));

        const qualitySteps = [0.86, 0.76, 0.66, 0.56, 0.45, 0.36];
        let curSize = initialSize;
        let resultBase64 = '';

        for (let dimTry = 0; dimTry < 3; dimTry++) {
          const canvas = document.createElement('canvas');
          canvas.width = curSize;
          canvas.height = curSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Falha ao processar imagem no navegador.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, curSize, curSize);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, curSize, curSize);

          for (const q of qualitySteps) {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            const commaIdx = dataUrl.indexOf(',');
            const rawBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
            resultBase64 = rawBase64;
            if (rawBase64.length <= maxEncodedBytes) {
              resolve(rawBase64);
              return;
            }
          }
          curSize = Math.max(192, Math.round(curSize * 0.8));
        }

        if (resultBase64.length > maxEncodedBytes) {
          throw new Error('Imagem muito pesada mesmo após recorte circular. Escolha outra foto.');
        }
        resolve(resultBase64);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => {
      reject(new Error('Não foi possível processar o recorte da foto.'));
    };
    img.src = imageSrc;
  });
}

