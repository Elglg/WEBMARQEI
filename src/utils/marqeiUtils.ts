import {
  Appointment,
  AppointmentServiceEntry,
  BlockedTime,
  Client,
  ClientProfileStats,
  OnlineBookingRequest,
  Professional,
  ProfessionalCommissionSummary,
  PublicBusySlot,
  SubscriptionData,
  Transaction
} from '../types/marqei';

export const DEFAULT_BOOKING_HOSTING_BASE_URL = 'https://marqeiagendamento.netlify.app';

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
      price: Number(appointment.value) || 0,
      durationMinutes: Math.max(5, Number(appointment.duration) || 30)
    }
  ];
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

export function isValidHourMinute(value: string): boolean {
  return HOUR_MINUTE_REGEX.test(value.trim());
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
  maxDaysAhead = 30
): PublicBusySlot[] {
  const clampedDays = Math.min(90, Math.max(1, maxDaysAhead));
  const startDate = getTodayIsoDate();
  const endDate = addDaysToIsoDate(startDate, clampedDays);
  const slots: PublicBusySlot[] = [];

  const seenAppts = new Set<string>();
  for (const appt of appointments) {
    if (seenAppts.has(appt.id)) continue;
    seenAppts.add(appt.id);
    if (appt.status === 'cancelado') continue;
    if (!appt.date || appt.date < startDate || appt.date > endDate) continue;
    if (!isValidHourMinute(appt.time || '')) continue;
    slots.push({
      date: appt.date,
      startTime: appt.time.trim().slice(0, 5),
      durationMinutes: Math.min(720, Math.max(5, Number(appt.duration) || 30)),
      professionalId: (appt.professionalId || '').trim()
    });
  }

  const seenBlocks = new Set<string>();
  for (const blk of blockedTimes) {
    if (seenBlocks.has(blk.id)) continue;
    seenBlocks.add(blk.id);
    if (!blk.date || blk.date < startDate || blk.date > endDate) continue;
    if (!isValidHourMinute(blk.startTime || '') || !isValidHourMinute(blk.endTime || '')) continue;
    const startMins = parseTimeMinutes(blk.startTime);
    const endMins = parseTimeMinutes(blk.endTime);
    if (endMins <= startMins) continue;
    slots.push({
      date: blk.date,
      startTime: blk.startTime.trim().slice(0, 5),
      durationMinutes: Math.min(720, Math.max(5, endMins - startMins)),
      professionalId: ''
    });
  }

  return slots
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
    .slice(0, 400);
}

export function buildApprovalWhatsAppUrl(
  request: OnlineBookingRequest,
  businessName: string
): string | null {
  const waDigits = normalizePhoneForWhatsApp(request.clientPhone);
  if (waDigits.length < 10) return null;
  const displayDate = formatIsoDateShort(request.date);
  const profLine = request.professionalName?.trim()
    ? `\n• Profissional: ${request.professionalName.trim()}`
    : '';
  const msg = `Olá, ${request.clientName}! 😊 Seu agendamento em ${businessName} foi *confirmado*!\n\n• Serviço: ${request.serviceName}${profLine}\n• Data: ${displayDate} às ${request.time}\n\nTe esperamos!`;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`;
}

export function buildRejectionWhatsAppUrl(
  request: OnlineBookingRequest,
  businessName: string,
  reason?: string | null
): string | null {
  const waDigits = normalizePhoneForWhatsApp(request.clientPhone);
  if (waDigits.length < 10) return null;
  const displayDate = formatIsoDateShort(request.date);
  const reasonPart = reason?.trim() ? `\nMotivo: ${reason.trim()}` : '';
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
  const gross = Number.isFinite(appointment.value) ? Math.max(0, appointment.value) : 0;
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
  return (sub?.planType || '').trim().toLowerCase().startsWith('business');
}

export function isSubscriptionActive(sub?: SubscriptionData | null): boolean {
  if (!sub) return false;
  if (sub.status !== 'active') return false;
  return !sub.validUntil || sub.validUntil <= 0 || Date.now() <= sub.validUntil;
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
  if (s === 'trial') return (sub.trialEndDate || 0) > 0 && now > (sub.trialEndDate || 0);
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
  if (s === 'trial') {
    return (sub.trialEndDate || 0) > 0 && now <= (sub.trialEndDate || 0);
  }
  return false;
}

export function hasBusinessAccess(
  sub?: SubscriptionData | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  return isSubscriptionActive(sub) && isBusinessPlan(sub);
}

export function formatPlanName(planType?: string): string {
  switch ((planType || '').trim().toLowerCase()) {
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
      return 'Teste Grátis';
    default:
      return planType?.trim() || 'Individual';
  }
}

export function getRemainingTrialDays(sub?: SubscriptionData | null): number {
  if (!sub || sub.status !== 'trial') return 0;
  const diff = (sub.trialEndDate || 0) - Date.now();
  if (diff <= 0) return 0;
  return Math.ceil(diff / 86400000);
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

export async function compressImageFileToBase64(
  file: File,
  maxSize = 320,
  quality = 0.8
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

        const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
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

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const rawBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        resolve(rawBase64);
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

