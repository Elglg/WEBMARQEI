import {
  DayScheduleWindow,
  PublicBookingProfessional,
  PublicBookingProfile,
  PublicBookingService,
  PublicBusySlot
} from '../types/marqei';
import { isValidSlug, normalizeHourMinute, parseDateIsoOrBr, parseTimeMinutes } from './marqeiUtils';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface PublicThemeTokens {
  isDarkBg: boolean;
  bg: string;
  bgText: string;
  bgTextSoft: string;
  bgMuted: string;
  surface: string;
  surfaceSubtle: string;
  headerBg: string;
  headerBorder: string;
  mobileBarBg: string;
  border: string;
  borderStrong: string;
  dividerSubtle: string;
  text: string;
  textSoft: string;
  muted: string;
  busyBg: string;
  busyBorder: string;
  busyText: string;
  disabledDay: string;
  green: string;
  greenSoft: string;
  red: string;
  redSoft: string;
  waBg: string;
  waBorder: string;
  waFg: string;
  brand: string;
  brandFg: string;
  brandInk: string;
  brandInkBg: string;
  brandSoft: string;
  brandBorder: string;
  brandRing: string;
  accent2: string;
  accent2Fg: string;
}

export const WEEKDAY_NAMES_FULL = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado'
];

export const ISO_DAY_SHORT: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom'
};

export const ISO_DAY_FULL: Record<number, string> = {
  1: 'Segunda',
  2: 'Terça',
  3: 'Quarta',
  4: 'Quinta',
  5: 'Sexta',
  6: 'Sábado',
  7: 'Domingo'
};

export function sanitizeHexColor(hex?: string | null, fallback = '#FF7A1A'): string {
  if (typeof hex !== 'string') return fallback;
  const trimmed = hex.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function parseHexToRgb(hex: string): RgbColor {
  const clean = sanitizeHexColor(hex, '#FF7A1A').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

export function relativeLuminance(rgb: RgbColor): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

export function contrastRatio(rgbA: RgbColor, rgbB: RgbColor): number {
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function mixRgb(rgbA: RgbColor, rgbB: RgbColor, t: number): RgbColor {
  return {
    r: Math.round(rgbA.r * (1 - t) + rgbB.r * t),
    g: Math.round(rgbA.g * (1 - t) + rgbB.g * t),
    b: Math.round(rgbA.b * (1 - t) + rgbB.b * t)
  };
}

export function ensureMinContrast(
  fgRgb: RgbColor,
  bgRefRgb: RgbColor,
  preferLighter: boolean,
  targetContrast = 4.5
): RgbColor {
  const target = preferLighter ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
  let current = { ...fgRgb };
  for (let i = 0; i <= 32; i++) {
    if (contrastRatio(current, bgRefRgb) >= targetContrast) break;
    const step = Math.min(1, (i + 1) / 32);
    current = mixRgb(fgRgb, target, step);
  }
  return current;
}

export function rgbToHex(rgb: RgbColor): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`.toUpperCase();
}

export function computeThemeTokens(
  primaryHex?: string | null,
  secondaryHex?: string | null,
  backgroundHex?: string | null
): PublicThemeTokens {
  const brandHex = sanitizeHexColor(primaryHex, '#FF7A1A');
  const accentHex = sanitizeHexColor(secondaryHex, '#18181D');
  const bgHex = sanitizeHexColor(backgroundHex, '#F6F6F9');
  const brandRgb = parseHexToRgb(brandHex);
  const accentRgb = parseHexToRgb(accentHex);
  const bgRgb = parseHexToRgb(bgHex);
  const isDarkBg = relativeLuminance(bgRgb) < 0.25;
  const white: RgbColor = { r: 255, g: 255, b: 255 };
  const dark: RgbColor = { r: 17, g: 17, b: 22 };

  const brandFg =
    contrastRatio(brandRgb, white) >= contrastRatio(brandRgb, dark) ? '#FFFFFF' : '#111116';
  const accent2Fg =
    contrastRatio(accentRgb, white) >= contrastRatio(accentRgb, dark) ? '#FFFFFF' : '#111116';

  if (isDarkBg) {
    const surfaceRgb: RgbColor = {
      r: Math.min(44, bgRgb.r + 12),
      g: Math.min(44, bgRgb.g + 12),
      b: Math.min(54, bgRgb.b + 15)
    };
    const surfaceSubtleRgb = mixRgb(surfaceRgb, white, 0.05);
    const textRgb = ensureMinContrast({ r: 244, g: 244, b: 248 }, surfaceRgb, true, 7.0);
    const textSoftRgb = ensureMinContrast({ r: 197, g: 197, b: 210 }, surfaceRgb, true, 4.8);
    const mutedRgb = ensureMinContrast({ r: 170, g: 170, b: 186 }, surfaceRgb, true, 4.5);
    const bgTextRgb = ensureMinContrast({ r: 244, g: 244, b: 248 }, bgRgb, true, 7.0);
    const bgTextSoftRgb = ensureMinContrast({ r: 197, g: 197, b: 210 }, bgRgb, true, 4.8);
    const bgMutedRgb = ensureMinContrast({ r: 170, g: 170, b: 186 }, bgRgb, true, 4.5);
    const brandInk = rgbToHex(ensureMinContrast(brandRgb, surfaceRgb, true, 4.5));
    const brandInkBg = rgbToHex(ensureMinContrast(brandRgb, bgRgb, true, 4.5));

    return {
      isDarkBg: true,
      bg: bgHex,
      bgText: rgbToHex(bgTextRgb),
      bgTextSoft: rgbToHex(bgTextSoftRgb),
      bgMuted: rgbToHex(bgMutedRgb),
      surface: rgbToHex(surfaceRgb),
      surfaceSubtle: rgbToHex(surfaceSubtleRgb),
      headerBg: `rgba(${surfaceRgb.r}, ${surfaceRgb.g}, ${surfaceRgb.b}, 0.92)`,
      headerBorder: 'rgba(255, 255, 255, 0.12)',
      mobileBarBg: `rgba(${surfaceRgb.r}, ${surfaceRgb.g}, ${surfaceRgb.b}, 0.96)`,
      border: 'rgba(255, 255, 255, 0.13)',
      borderStrong: 'rgba(255, 255, 255, 0.25)',
      dividerSubtle: 'rgba(255, 255, 255, 0.09)',
      text: rgbToHex(textRgb),
      textSoft: rgbToHex(textSoftRgb),
      muted: rgbToHex(mutedRgb),
      busyBg: 'rgba(255, 255, 255, 0.05)',
      busyBorder: 'rgba(255, 255, 255, 0.11)',
      busyText: rgbToHex(mutedRgb),
      disabledDay: 'rgba(255, 255, 255, 0.28)',
      green: '#4ADE80',
      greenSoft: 'rgba(34, 197, 94, 0.16)',
      red: '#FCA5A5',
      redSoft: 'rgba(239, 68, 68, 0.18)',
      waBg: 'rgba(34, 197, 94, 0.16)',
      waBorder: 'rgba(74, 222, 128, 0.35)',
      waFg: '#86EFAC',
      brand: brandHex,
      brandFg,
      brandInk,
      brandInkBg,
      brandSoft: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.18)`,
      brandBorder: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.44)`,
      brandRing: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.28)`,
      accent2: accentHex,
      accent2Fg
    };
  }

  const surfaceRgb = white;
  const surfaceSubtleRgb =
    bgHex === '#FFFFFF' ? { r: 246, g: 246, b: 249 } : { r: 250, g: 250, b: 252 };
  const bgTextRgb = ensureMinContrast(dark, bgRgb, false, 7.0);
  const bgTextSoftRgb = ensureMinContrast({ r: 75, g: 75, b: 88 }, bgRgb, false, 4.6);
  const bgMutedRgb = ensureMinContrast({ r: 106, g: 106, b: 122 }, bgRgb, false, 4.5);
  const brandInk = rgbToHex(ensureMinContrast(brandRgb, surfaceRgb, false, 4.5));
  const brandInkBg = rgbToHex(ensureMinContrast(brandRgb, bgRgb, false, 4.5));

  return {
    isDarkBg: false,
    bg: bgHex,
    bgText: rgbToHex(bgTextRgb),
    bgTextSoft: rgbToHex(bgTextSoftRgb),
    bgMuted: rgbToHex(bgMutedRgb),
    surface: '#FFFFFF',
    surfaceSubtle: rgbToHex(surfaceSubtleRgb),
    headerBg: 'rgba(255, 255, 255, 0.90)',
    headerBorder: 'rgba(226, 226, 234, 0.9)',
    mobileBarBg: 'rgba(255, 255, 255, 0.96)',
    border: '#E2E2EA',
    borderStrong: '#CECEDB',
    dividerSubtle: '#F0F0F5',
    text: '#111116',
    textSoft: '#4B4B58',
    muted: '#6E6E7E',
    busyBg: '#F1F1F6',
    busyBorder: '#E4E4ED',
    busyText: '#6E6E7E',
    disabledDay: '#B8B8C6',
    green: '#0E7A3A',
    greenSoft: '#E6F7ED',
    red: '#C62828',
    redSoft: '#FEECEC',
    waBg: '#E8F8EE',
    waBorder: '#B4E6C6',
    waFg: '#0B6E34',
    brand: brandHex,
    brandFg,
    brandInk,
    brandInkBg,
    brandSoft: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.10)`,
    brandBorder: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.34)`,
    brandRing: `rgba(${brandRgb.r}, ${brandRgb.g}, ${brandRgb.b}, 0.22)`,
    accent2: accentHex,
    accent2Fg
  };
}

export function sanitizeImageSrc(val?: string | null): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function buildMapsHref(rawAddress?: string | null): string {
  if (typeof rawAddress !== 'string') return '';
  const clean = rawAddress.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean.length < 3) return '';
  if (/^(javascript|data|vbscript|file):/i.test(clean)) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean.slice(0, 160))}`;
}

export function buildWhatsappHref(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D+/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  const withCountry = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return `https://wa.me/${withCountry}`;
}

export function buildInstagramInfo(raw?: string | null): { label: string; href: string } | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https:\/\/(www\.)?instagram\.com\/[a-zA-Z0-9._]+\/?/i.test(trimmed)) {
    const cleanHandle = trimmed
      .replace(/^https:\/\/(www\.)?instagram\.com\//i, '')
      .replace(/\/.*$/, '');
    return cleanHandle ? { label: `@${cleanHandle}`, href: `https://instagram.com/${cleanHandle}` } : null;
  }
  const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  if (!handle) return null;
  return { label: `@${handle}`, href: `https://instagram.com/${handle}` };
}

function isValidHHmm(value: unknown): value is string {
  return typeof value === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value.trim());
}

function normalizeWorkingDaysList(workingDays?: number[]): number[] {
  return Array.isArray(workingDays)
    ? Array.from(new Set(workingDays.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))).sort(
        (a, b) => a - b
      )
    : [1, 2, 3, 4, 5, 6];
}

export function resolveDayWindowFromConfig(
  day: number,
  workingDays?: number[],
  startHour?: string,
  endHour?: string,
  dayHours?: Record<string, DayScheduleWindow> | null
): { open: boolean; startHour: string; endHour: string } {
  const days = normalizeWorkingDaysList(workingDays);
  const fallbackStart = isValidHHmm(startHour) ? startHour.trim() : '08:00';
  const fallbackEnd =
    isValidHHmm(endHour) && parseTimeMinutes(endHour) > parseTimeMinutes(fallbackStart)
      ? endHour.trim()
      : '19:00';
  if (!days.includes(day)) {
    return { open: false, startHour: fallbackStart, endHour: fallbackEnd };
  }
  const override = dayHours && typeof dayHours === 'object' ? dayHours[String(day)] : undefined;
  const ovStart = override && isValidHHmm(override.startHour) ? override.startHour.trim() : '';
  const ovEnd = override && isValidHHmm(override.endHour) ? override.endHour.trim() : '';
  if (ovStart && ovEnd && parseTimeMinutes(ovEnd) > parseTimeMinutes(ovStart)) {
    return { open: true, startHour: ovStart, endHour: ovEnd };
  }
  if (parseTimeMinutes(fallbackEnd) <= parseTimeMinutes(fallbackStart)) {
    return { open: false, startHour: fallbackStart, endHour: fallbackEnd };
  }
  return { open: true, startHour: fallbackStart, endHour: fallbackEnd };
}

export function getScheduleWindowForDate(
  profile: PublicBookingProfile,
  dateIso: string
): { open: boolean; startHour: string; endHour: string } {
  const norm = parseDateIsoOrBr(dateIso) || dateIso;
  if (!norm) return { open: false, startHour: '08:00', endHour: '19:00' };
  const [y, m, d] = norm.split('-').map(Number);
  if (!y || !m || !d) return { open: false, startHour: '08:00', endHour: '19:00' };
  const weekday = isoWeekday(new Date(y, m - 1, d));
  return resolveDayWindowFromConfig(
    weekday,
    profile.workingDays,
    profile.startHour,
    profile.endHour,
    profile.dayHours
  );
}

export interface WeeklyHoursRow {
  day: number;
  label: string;
  isClosed: boolean;
  startHour: string;
  endHour: string;
  rangeText: string;
  isToday: boolean;
}

export function getWeeklyHoursRows(
  workingDays?: number[],
  startHour?: string,
  endHour?: string,
  dayHours?: Record<string, DayScheduleWindow> | null,
  todayWeekday = isoWeekday(new Date())
): WeeklyHoursRow[] {
  return [7, 1, 2, 3, 4, 5, 6].map((day) => {
    const win = resolveDayWindowFromConfig(day, workingDays, startHour, endHour, dayHours);
    return {
      day,
      label: ISO_DAY_FULL[day],
      isClosed: !win.open,
      startHour: win.startHour,
      endHour: win.endHour,
      rangeText: win.open ? `${win.startHour} – ${win.endHour}` : 'Fechado',
      isToday: day === todayWeekday
    };
  });
}

export function formatWorkingSchedule(
  workingDays?: number[],
  startHour?: string,
  endHour?: string,
  dayHours?: Record<string, DayScheduleWindow> | null
): string {
  const days = normalizeWorkingDaysList(workingDays);
  if (days.length === 0) return 'Consulte os horários';
  const ordered = [1, 2, 3, 4, 5, 6, 7].filter((d) => days.includes(d));
  const windows = ordered.map((d) => ({
    day: d,
    ...resolveDayWindowFromConfig(d, days, startHour, endHour, dayHours)
  }));
  const uniqueSignatures = Array.from(new Set(windows.map((w) => `${w.startHour}-${w.endHour}`)));
  if (uniqueSignatures.length === 1) {
    const first = windows[0];
    const daysText =
      ordered.length === 7
        ? 'Todos os dias'
        : ordered.map((d) => ISO_DAY_SHORT[d]).join(', ');
    return `${daysText} · ${first.startHour} às ${first.endHour}`;
  }
  const segments: string[] = [];
  let idx = 0;
  while (idx < windows.length) {
    const cur = windows[idx];
    let endIdx = idx;
    while (
      endIdx + 1 < windows.length &&
      windows[endIdx + 1].day === windows[endIdx].day + 1 &&
      windows[endIdx + 1].startHour === cur.startHour &&
      windows[endIdx + 1].endHour === cur.endHour
    ) {
      endIdx++;
    }
    const firstDay = cur.day;
    const lastDay = windows[endIdx].day;
    const spanLabel =
      firstDay === lastDay
        ? ISO_DAY_SHORT[firstDay]
        : lastDay === firstDay + 1
        ? `${ISO_DAY_SHORT[firstDay]}, ${ISO_DAY_SHORT[lastDay]}`
        : `${ISO_DAY_SHORT[firstDay]}–${ISO_DAY_SHORT[lastDay]}`;
    segments.push(`${spanLabel} ${cur.startHour}–${cur.endHour}`);
    idx = endIdx + 1;
  }
  return segments.join(' · ');
}

const RESERVED_APP_ROUTES = new Set([
  'assets',
  'booking',
  'api',
  'static',
  'icons',
  'auth',
  'login',
  'admin',
  'privacy',
  'terms'
]);

export function resolvePublicBookingSlugFromLocation(search: string, pathname: string): string {
  const params = new URLSearchParams(search || '');
  const fromQuery = (params.get('p') || '').trim().toLowerCase();
  if (isValidSlug(fromQuery)) return fromQuery;

  const segments = String(pathname || '').split('/').filter(Boolean);
  if (segments.length >= 2 && segments[0].toLowerCase() === 'booking') {
    const candidate = segments[1].trim().toLowerCase();
    if (isValidSlug(candidate)) return candidate;
  }
  if (segments.length === 1) {
    const candidate = segments[0].trim().toLowerCase();
    if (!candidate.includes('.') && !RESERVED_APP_ROUTES.has(candidate) && isValidSlug(candidate)) {
      return candidate;
    }
  }
  return '';
}

export function getOnlineProfessionals(profile?: PublicBookingProfile | null): PublicBookingProfessional[] {
  return Array.isArray(profile?.professionals) ? profile!.professionals : [];
}

export function extractCategories(services: PublicBookingService[]): string[] {
  const cats: string[] = [];
  const seen = new Set<string>();
  services.forEach((s) => {
    const c = typeof s?.category === 'string' ? s.category.trim() : '';
    if (c && !seen.has(c.toLowerCase())) {
      seen.add(c.toLowerCase());
      cats.push(c);
    }
  });
  return cats;
}

export function groupServicesByCategory(
  services: PublicBookingService[],
  activeCategory = 'ALL'
): Array<{ category: string; items: PublicBookingService[] }> {
  const filtered =
    activeCategory === 'ALL'
      ? services
      : services.filter(
          (s) => (s.category || '').trim().toLowerCase() === activeCategory.toLowerCase()
        );
  const groups = new Map<string, { category: string; items: PublicBookingService[] }>();
  filtered.forEach((svc) => {
    const cat = (svc.category || '').trim();
    const key = cat || '__UNCATEGORIZED__';
    if (!groups.has(key)) groups.set(key, { category: cat, items: [] });
    groups.get(key)!.items.push(svc);
  });
  return Array.from(groups.values());
}

export function getServiceTotals(selectedServices: PublicBookingService[]): {
  count: number;
  totalDuration: number;
  totalPrice: number;
} {
  const count = selectedServices.length;
  const totalDuration = selectedServices.reduce(
    (acc, svc) => acc + Math.max(5, Math.min(720, Math.round(Number(svc.durationMinutes || 30)))),
    0
  );
  const totalPrice = selectedServices.reduce((acc, svc) => acc + Math.max(0, Number(svc.price || 0)), 0);
  return { count, totalDuration: Math.min(720, totalDuration), totalPrice };
}

function isoWeekday(dateObj: Date): number {
  const jsDay = dateObj.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function toIsoDateLocal(dateObj: Date): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function minutesToTime(totalMins: number): string {
  const h = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const m = String(totalMins % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function getDateBounds(profile: PublicBookingProfile, nowDate = new Date()) {
  const today = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const maxDays = Math.min(90, Math.max(1, Number(profile.maxDaysAhead || 30)));
  const maxDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + maxDays);
  const allowedWeekdays = new Set(
    Array.isArray(profile.workingDays) && profile.workingDays.length > 0
      ? profile.workingDays
      : [1, 2, 3, 4, 5, 6]
  );
  return { today, maxDate, allowedWeekdays };
}

export function isDaySelectable(
  dateObj: Date,
  bounds: { today: Date; maxDate: Date; allowedWeekdays: Set<number> }
): boolean {
  if (dateObj < bounds.today || dateObj > bounds.maxDate) return false;
  return bounds.allowedWeekdays.has(isoWeekday(dateObj));
}

export interface PublicSlotState {
  time: string;
  busy: boolean;
}

export interface OptimisticBusySlot extends PublicBusySlot {
  seenOnServer: boolean;
  createdAtMs: number;
}

export function normalizeSlotTime(timeStr?: string | null): string {
  return normalizeHourMinute(timeStr) || minutesToTime(parseTimeMinutes(timeStr));
}

export function matchesBusySlotEntry(
  opt: Pick<PublicBusySlot, 'date' | 'startTime' | 'professionalId'>,
  srv: Pick<PublicBusySlot, 'date' | 'startTime' | 'professionalId'>
): boolean {
  if (!opt || !srv) return false;
  const optDate = parseDateIsoOrBr(opt.date) || opt.date;
  const srvDate = parseDateIsoOrBr(srv.date) || srv.date;
  if (optDate !== srvDate) return false;
  if (normalizeSlotTime(opt.startTime) !== normalizeSlotTime(srv.startTime)) return false;
  const optProf = (opt.professionalId || '').trim();
  const srvProf = (srv.professionalId || '').trim();
  return optProf === srvProf || srvProf === '';
}

export function reconcileLocalOptimisticBusy(
  optimisticList: OptimisticBusySlot[],
  serverBusySlots: PublicBusySlot[] = [],
  nowEpochMs = Date.now()
): OptimisticBusySlot[] {
  const maxUnseenAgeMs = 5 * 60 * 1000;
  const next: OptimisticBusySlot[] = [];
  for (const item of optimisticList) {
    if (!item) continue;
    const isOnServer = serverBusySlots.some((srv) => matchesBusySlotEntry(item, srv));
    if (isOnServer) {
      next.push({ ...item, seenOnServer: true });
    } else if (item.seenOnServer) {
      continue;
    } else {
      const age = nowEpochMs - Number(item.createdAtMs || 0);
      if (age >= 0 && age <= maxUnseenAgeMs) {
        next.push(item);
      }
    }
  }
  return next;
}

export function computeSlotStatesForDate(
  profile: PublicBookingProfile,
  duration: number,
  targetProf: PublicBookingProfessional | null,
  dateIso: string,
  localOptimisticBusy: PublicBusySlot[] = [],
  nowEpochMs = Date.now()
): PublicSlotState[] {
  const normDateIso = parseDateIsoOrBr(dateIso) || dateIso;
  if (!normDateIso || !duration || duration <= 0) return [];
  const dayWindow = getScheduleWindowForDate(profile, normDateIso);
  if (!dayWindow.open) return [];
  const startMins = parseTimeMinutes(dayWindow.startHour);
  const endMins = parseTimeMinutes(dayWindow.endHour);
  if (endMins <= startMins) return [];
  const step = Math.max(15, Number(profile.slotStepMinutes || 30));
  const rawMinAdvance =
    profile.minAdvanceHours !== undefined && profile.minAdvanceHours !== null
      ? Number(profile.minAdvanceHours)
      : 2;
  const minAdvanceMs = Math.max(0, Number.isNaN(rawMinAdvance) ? 2 : rawMinAdvance) * 3600 * 1000;
  const earliestEpoch = nowEpochMs + minAdvanceMs;

  const busyToday = [...(profile.busySlots || []), ...localOptimisticBusy]
    .filter((b) => b && (parseDateIsoOrBr(b.date) || b.date) === normDateIso)
    .map((b) => {
      const s = parseTimeMinutes(normalizeSlotTime(b.startTime));
      return {
        start: s,
        end: s + Math.max(5, Number(b.durationMinutes || 30)),
        professionalId: (b.professionalId || '').trim()
      };
    });

  const onlineProfs = getOnlineProfessionals(profile);
  const [y, m, d] = normDateIso.split('-').map(Number);
  const slots: PublicSlotState[] = [];

  for (let t = startMins; t + duration <= endMins; t += step) {
    const slotDateObj = new Date(y, m - 1, d, Math.floor(t / 60), t % 60, 0, 0);
    if (slotDateObj.getTime() < earliestEpoch) continue;
    const slotEnd = t + duration;
    const studioWideOverlap = busyToday.some(
      (b) => b.professionalId === '' && t < b.end && slotEnd > b.start
    );

    let isBusy = false;
    if (studioWideOverlap) {
      isBusy = true;
    } else if (onlineProfs.length === 0) {
      isBusy = busyToday.some((b) => t < b.end && slotEnd > b.start);
    } else if (targetProf) {
      isBusy = busyToday.some(
        (b) => b.professionalId === targetProf.id && t < b.end && slotEnd > b.start
      );
    } else {
      const anyProfFree = onlineProfs.some(
        (prof) =>
          !busyToday.some((b) => b.professionalId === prof.id && t < b.end && slotEnd > b.start)
      );
      isBusy = !anyProfFree;
    }

    slots.push({ time: minutesToTime(t), busy: isBusy });
  }

  return slots;
}

export function isSpecificSlotFree(
  profile: PublicBookingProfile,
  dateIso: string,
  timeStr: string,
  duration: number,
  targetProf: PublicBookingProfessional | null,
  localOptimisticBusy: PublicBusySlot[] = [],
  nowEpochMs = Date.now()
): boolean {
  const normalizedTime = normalizeSlotTime(timeStr);
  const states = computeSlotStatesForDate(
    profile,
    duration,
    targetProf,
    dateIso,
    localOptimisticBusy,
    nowEpochMs
  );
  const found = states.find((s) => s.time === normalizedTime);
  return Boolean(found && !found.busy);
}

export function findFirstAvailableDate(
  profile: PublicBookingProfile,
  duration: number,
  targetProf: PublicBookingProfessional | null,
  localOptimisticBusy: PublicBusySlot[] = [],
  nowDate = new Date()
): string {
  const bounds = getDateBounds(profile, nowDate);
  let firstWorkingIso = '';
  const cursor = new Date(bounds.today);
  while (cursor <= bounds.maxDate) {
    if (isDaySelectable(cursor, bounds)) {
      const iso = toIsoDateLocal(cursor);
      if (!firstWorkingIso) firstWorkingIso = iso;
      const states = computeSlotStatesForDate(
        profile,
        duration,
        targetProf,
        iso,
        localOptimisticBusy,
        nowDate.getTime()
      );
      if (states.some((s) => !s.busy)) return iso;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return firstWorkingIso;
}

export function formatPhoneBr(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function isValidPhoneBr(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!/^[0-9+()\-\s]{8,20}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function formatPtDisplayDate(dateIso: string): string {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateIso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekday = WEEKDAY_NAMES_FULL[dt.getDay()] || '';
  return `${weekday}, ${String(parts[2]).padStart(2, '0')}/${String(parts[1]).padStart(2, '0')}/${parts[0]}`;
}
