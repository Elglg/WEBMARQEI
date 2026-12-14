import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Link as LinkIcon,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  BellRing,
  ChevronRight,
  Palette,
  Share2,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { ErrorPopupToast } from './ErrorPopupToast';
import { MarqeiService } from '../services/marqeiService';
import { BusinessSettings, DayScheduleWindow } from '../types/marqei';
import {
  buildBookingUrl,
  DEFAULT_BOOKING_HOSTING_BASE_URL,
  encodeDayHoursJson,
  generateDefaultSlug,
  generateRandomSlug,
  isValidHourMinute,
  isValidSlug,
  parseDayHoursJson,
  parseTimeMinutes,
  parseWorkingDays,
  sanitizeSlug,
  weekdayNamePt
} from '../utils/marqeiUtils';

interface BookingLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: BusinessSettings;
  userUid: string;
  pendingRequestsCount: number;
  onOpenRequests: () => void;
  onSaveConfig: (config: {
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
  }) => Promise<void>;
  onRotateSlug: (newSlug: string) => Promise<void>;
  onLinkShared?: () => void;
  onOpenEditBusiness?: () => void;
}

const WEEK_DAYS = [
  { num: 1, label: 'Seg' },
  { num: 2, label: 'Ter' },
  { num: 3, label: 'Qua' },
  { num: 4, label: 'Qui' },
  { num: 5, label: 'Sex' },
  { num: 6, label: 'Sáb' },
  { num: 7, label: 'Dom' }
];

export const BookingLinkModal: React.FC<BookingLinkModalProps> = ({
  isOpen,
  onClose,
  settings,
  userUid,
  pendingRequestsCount,
  onOpenRequests,
  onSaveConfig,
  onRotateSlug,
  onLinkShared,
  onOpenEditBusiness
}) => {
  const [enabled, setEnabled] = useState(false);
  const [autoConfirmOnlineBooking, setAutoConfirmOnlineBooking] = useState(false);
  const [slugText, setSlugText] = useState('');
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [startHour, setStartHour] = useState('08:00');
  const [endHour, setEndHour] = useState('19:00');
  const [dayDrafts, setDayDrafts] = useState<Record<number, DayScheduleWindow>>({});
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const [slotStepMinutes, setSlotStepMinutes] = useState(30);
  const [minAdvanceHours, setMinAdvanceHours] = useState(2);
  const [maxDaysAhead, setMaxDaysAhead] = useState(30);
  const [baseUrl, setBaseUrl] = useState('');
  const [showAdvancedHost, setShowAdvancedHost] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState<'slug' | 'hours' | 'days' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [serverProbe, setServerProbe] = useState<'idle' | 'checking' | 'published' | 'missing'>(
    'idle'
  );

  const slugInputRef = useRef<HTMLInputElement | null>(null);
  const hoursSectionRef = useRef<HTMLDivElement | null>(null);
  const daysSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const initialSlug = isValidSlug(settings.bookingSlug || '')
      ? settings.bookingSlug
      : generateDefaultSlug(settings.businessName, userUid);
    setEnabled(Boolean(settings.onlineBookingEnabled));
    setAutoConfirmOnlineBooking(Boolean(settings.autoConfirmOnlineBooking));
    setSlugText(initialSlug);
    setWorkingDays(parseWorkingDays(settings.bookingWorkingDays || '1,2,3,4,5,6'));
    setStartHour(settings.bookingStartHour || '08:00');
    setEndHour(settings.bookingEndHour || '19:00');
    setDayDrafts(parseDayHoursJson(settings.bookingDayHoursJson));
    setExpandedDay(null);
    setSlotStepMinutes(settings.bookingSlotStepMinutes || 30);
    setMinAdvanceHours(settings.bookingMinAdvanceHours ?? 2);
    setMaxDaysAhead(settings.bookingMaxDaysAhead || 30);
    setBaseUrl(settings.bookingBaseUrl || '');
    setShowAdvancedHost(Boolean(settings.bookingBaseUrl?.trim()));
    setErrorMsg('');
    setErrorField(null);
    setCopied(false);
    setSharedFeedback(false);
  }, [isOpen, settings, userUid]);

  useEffect(() => {
    const targetSlug = sanitizeSlug(settings.bookingSlug || '');
    if (!isOpen || !settings.onlineBookingEnabled || !isValidSlug(targetSlug)) {
      setServerProbe('idle');
      return;
    }
    let cancelled = false;
    setServerProbe('checking');
    MarqeiService.getPublicBookingOnceFromServer(targetSlug)
      .then((remote) => {
        if (cancelled) return;
        const ok =
          Boolean(remote) &&
          Boolean(remote?.enabled) &&
          (!userUid || !remote?.ownerUid || remote.ownerUid === userUid);
        setServerProbe(ok ? 'published' : 'missing');
      })
      .catch(() => {
        if (!cancelled) setServerProbe('missing');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, settings.bookingSlug, settings.onlineBookingEnabled, userUid]);

  if (!isOpen) return null;

  const cleanSlug = sanitizeSlug(slugText);
  const slugValid = isValidSlug(cleanSlug);
  const shareableUrl = buildBookingUrl(cleanSlug, baseUrl);
  const savedSlug = sanitizeSlug(settings.bookingSlug || '');
  const savedEnabled = Boolean(settings.onlineBookingEnabled);
  const savedBaseUrl = (settings.bookingBaseUrl || '').trim();
  const isPublishedOnServer =
    savedEnabled && isValidSlug(savedSlug) && serverProbe === 'published';
  const hasUnsavedLinkChanges =
    enabled !== savedEnabled ||
    cleanSlug !== savedSlug ||
    baseUrl.trim() !== savedBaseUrl;
  const canSharePublishedLink =
    isPublishedOnServer &&
    !hasUnsavedLinkChanges &&
    slugValid &&
    Boolean(shareableUrl) &&
    !isSaving &&
    !isRotating;

  const handleCopy = () => {
    if (!canSharePublishedLink) return;
    navigator.clipboard.writeText(shareableUrl);
    setCopied(true);
    onLinkShared?.();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (!canSharePublishedLink) return;
    const shareTitle = settings.businessName
      ? `${settings.businessName} — Agendamento Online`
      : 'Agendamento Online';
    const shareText = `Agende seu horário online em ${settings.businessName || 'nosso espaço'}:`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareableUrl });
        setSharedFeedback(true);
        onLinkShared?.();
        setTimeout(() => setSharedFeedback(false), 2000);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    navigator.clipboard.writeText(shareableUrl);
    setSharedFeedback(true);
    onLinkShared?.();
    setTimeout(() => setSharedFeedback(false), 2000);
  };

  const handleRegenerate = async () => {
    if (isSaving || isRotating) return;
    const next = generateRandomSlug(settings.businessName);
    setErrorMsg('');
    if (settings.bookingSlug && isValidSlug(settings.bookingSlug)) {
      setIsRotating(true);
      setSlugText(next);
      try {
        await onRotateSlug(next);
      } catch (err: any) {
        setSlugText(settings.bookingSlug);
        setErrorMsg(err?.message || 'Não foi possível gerar e publicar o novo link.');
      } finally {
        setIsRotating(false);
      }
    } else {
      setSlugText(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorField(null);
    if (!slugValid) {
      setErrorField('slug');
      setErrorMsg('Use um endereço válido com 4 a 40 letras minúsculas, números ou hífen.');
      requestAnimationFrame(() => {
        slugInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        slugInputRef.current?.focus();
      });
      return;
    }
    if (!isValidHourMinute(startHour) || !isValidHourMinute(endHour)) {
      setErrorField('hours');
      setErrorMsg('Informe abertura e fechamento no formato HH:mm (ex: 08:00).');
      requestAnimationFrame(() => {
        hoursSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (parseTimeMinutes(endHour) <= parseTimeMinutes(startHour)) {
      setErrorField('hours');
      setErrorMsg('O horário de fechamento padrão deve ser após a abertura.');
      requestAnimationFrame(() => {
        hoursSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (workingDays.length === 0) {
      setErrorField('days');
      setErrorMsg('Selecione pelo menos um dia de atendimento.');
      requestAnimationFrame(() => {
        daysSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    const customOverrides: Record<number, DayScheduleWindow> = {};
    for (const dayNum of workingDays.filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b)) {
      const draft = dayDrafts[dayNum];
      if (!draft) continue;
      const dStart = draft.startHour.trim();
      const dEnd = draft.endHour.trim();
      if (!isValidHourMinute(dStart) || !isValidHourMinute(dEnd)) {
        setErrorField('hours');
        setExpandedDay(dayNum);
        setErrorMsg(`Informe abertura e fechamento válidos (HH:mm) para ${weekdayNamePt(dayNum)}.`);
        return;
      }
      if (parseTimeMinutes(dEnd) <= parseTimeMinutes(dStart)) {
        setErrorField('hours');
        setExpandedDay(dayNum);
        setErrorMsg(`Em ${weekdayNamePt(dayNum)}, o fechamento deve ser após a abertura.`);
        return;
      }
      if (dStart !== startHour.trim() || dEnd !== endHour.trim()) {
        customOverrides[dayNum] = { startHour: dStart, endHour: dEnd };
      }
    }
    const dayHoursJson = encodeDayHoursJson(customOverrides);

    setIsSaving(true);
    try {
      await onSaveConfig({
        enabled,
        autoConfirmOnlineBooking,
        slug: cleanSlug,
        workingDays,
        startHour: startHour.trim(),
        endHour: endHour.trim(),
        dayHoursJson,
        slotStepMinutes,
        minAdvanceHours,
        maxDaysAhead,
        baseUrl
      });
      setServerProbe(enabled ? 'published' : 'idle');
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          'Não foi possível salvar e publicar o link. Verifique sua conexão e tente novamente.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
              <LinkIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F0F12]">Agendamento por Link</h2>
              <p className="text-xs text-[#4A4A56]">Opcional · você decide quando ativar</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving || isRotating}
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {pendingRequestsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRequests();
              }}
              className="w-full p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#ffe4cc] transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BellRing className="w-4 h-4 text-[#D95500] shrink-0" />
                <span className="text-xs font-bold text-[#8A3400] truncate">
                  {pendingRequestsCount} solicitação(ões) pendente(s) para aprovar
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-[#D95500] shrink-0" />
            </button>
          )}

          {/* Switch principal */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#0F0F12]">Ativar link público</p>
              <p className="text-xs text-[#4A4A56] mt-0.5">
                {enabled
                  ? 'Clientes podem visualizar serviços e solicitar horários pelo link'
                  : 'Link desativado — ninguém consegue enviar solicitações'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEnabled((v) => !v)}
              className={`w-12 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                enabled ? 'bg-[#FF7A1A]' : 'bg-gray-300'
              }`}
            >
              <span
                className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                  enabled ? 'left-6.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {/* Confirmação automática na agenda */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F0F12]">Confirmação automática na agenda</p>
              <p className="text-xs text-[#4A4A56] mt-0.5 leading-snug">
                {autoConfirmOnlineBooking
                  ? 'Quando ativado, novos agendamentos caem direto na agenda sem precisar de aprovação manual.'
                  : 'Quando desativado, novos agendamentos ficam pendentes para aprovação.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoConfirmOnlineBooking}
              aria-label="Confirmação automática na agenda"
              onClick={() => setAutoConfirmOnlineBooking((v) => !v)}
              className={`w-12 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                autoConfirmOnlineBooking ? 'bg-[#FF7A1A]' : 'bg-gray-300'
              }`}
            >
              <span
                className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                  autoConfirmOnlineBooking ? 'left-6.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {/* Link Preview */}
          <div className="p-4 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#0F0F12]">Seu link de agendamento</span>
                {serverProbe === 'checking' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-[#4A4A56] border border-gray-200">
                    Verificando servidor...
                  </span>
                ) : isPublishedOnServer && !hasUnsavedLinkChanges ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Publicado e ativo
                  </span>
                ) : savedEnabled && serverProbe === 'missing' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                    Não publicado no servidor
                  </span>
                ) : isPublishedOnServer && hasUnsavedLinkChanges ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    Alterações não publicadas
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gray-200/80 text-[#4A4A56] border border-gray-300">
                    Não publicado (prévia)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={isSaving || isRotating}
                className="text-xs font-bold text-[#D95500] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRotating ? 'animate-spin' : ''}`} />
                <span>{isRotating ? 'Atualizando...' : 'Novo código'}</span>
              </button>
            </div>

            <div className="bg-white border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-xs font-mono text-[#0F0F12] break-all">
              {shareableUrl || 'Defina um identificador válido abaixo'}
            </div>

            {!canSharePublishedLink && (
              <p className="text-[11px] font-medium text-[#8A3400] bg-[#FFF0E2] border border-[#FF7A1A]/30 rounded-xl px-3 py-2 leading-snug">
                {serverProbe === 'checking'
                  ? 'Confirmando se o link já está ativo no servidor...'
                  : savedEnabled && serverProbe === 'missing'
                  ? 'Este endereço ainda não existe no servidor público (não foi publicado antes ou falhou). Clique em "Salvar e publicar link" abaixo para ativá-lo agora.'
                  : !isPublishedOnServer
                  ? 'Prévia do endereço: ative "Ativar link público" e clique em Salvar e publicar link para liberar Copiar, Enviar e Abrir.'
                  : !enabled
                  ? 'Você desativou a chave acima. Clique em Salvar para confirmar ou mantenha ativado para compartilhar.'
                  : 'Você alterou o endereço. Clique em Salvar e publicar link para confirmar no servidor antes de compartilhar.'}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!canSharePublishedLink}
                className="py-2.5 px-2.5 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {copied ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                <span>{copied ? 'Copiado!' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                disabled={!canSharePublishedLink}
                className="py-2.5 px-2.5 rounded-xl bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {sharedFeedback ? (
                  <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{sharedFeedback ? 'Enviado!' : 'Enviar'}</span>
              </button>

              {canSharePublishedLink ? (
                <a
                  href={shareableUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onLinkShared?.()}
                  className="py-2.5 px-2.5 rounded-xl bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>Abrir</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="py-2.5 px-2.5 rounded-xl bg-white border border-[#D6D6DC] text-gray-400 font-bold text-xs flex items-center justify-center gap-1.5 opacity-45 cursor-not-allowed"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  <span>Abrir</span>
                </button>
              )}
            </div>
          </div>

          {onOpenEditBusiness && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEditBusiness();
              }}
              className="w-full p-3.5 rounded-2xl bg-[#FFF0E2]/70 hover:bg-[#FFF0E2] border border-[#FF7A1A]/40 flex items-center justify-between gap-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Palette className="w-4 h-4 text-[#D95500] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F0F12]">Personalizar vitrine do link</p>
                  <p className="text-[11px] text-[#4A4A56] truncate">
                    Cores, foto de capa, galeria de fotos e endereço no Google Maps
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#D95500] shrink-0" />
            </button>
          )}

          {/* Slug */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1 ${
                errorField === 'slug' ? 'text-[#C62828]' : 'text-[#26262E]'
              }`}
            >
              Identificador do link (slug)
            </label>
            <input
              ref={slugInputRef}
              type="text"
              value={slugText}
              onChange={(e) => {
                setSlugText(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                if (errorField === 'slug') {
                  setErrorField(null);
                  setErrorMsg('');
                }
              }}
              placeholder="ex: studio-maria"
              className={`w-full bg-white rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0F0F12] focus:outline-none ${
                slugValid && errorField !== 'slug'
                  ? 'border border-[#D6D6DC] focus:border-[#FF7A1A]'
                  : 'border-2 border-[#C62828]'
              }`}
            />
            {!slugValid && (
              <p className="text-[11px] text-[#C62828] mt-1">
                Use 4 a 40 caracteres (letras minúsculas, números ou hífen).
              </p>
            )}
          </div>

          {/* Dias de atendimento */}
          <div ref={daysSectionRef}>
            <label
              className={`block text-xs font-bold mb-2 ${
                errorField === 'days' ? 'text-[#C62828]' : 'text-[#0F0F12]'
              }`}
            >
              Dias de atendimento
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((day) => {
                const selected = workingDays.includes(day.num);
                return (
                  <button
                    key={day.num}
                    type="button"
                    onClick={() => {
                      setWorkingDays((prev) =>
                        selected
                          ? prev.filter((d) => d !== day.num)
                          : [...prev, day.num].sort((a, b) => a - b)
                      );
                      if (errorField === 'days') {
                        setErrorField(null);
                        setErrorMsg('');
                      }
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition cursor-pointer border ${
                      selected
                        ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                        : errorField === 'days'
                        ? 'bg-[#FDE8E8]/50 text-[#C62828] border-[#C62828]'
                        : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horários padrão */}
          <div ref={hoursSectionRef} className="space-y-3">
            <div>
              <p className="text-xs font-bold text-[#0F0F12] mb-2">Horário padrão dos dias ativos</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className={`block text-xs font-semibold mb-1 ${
                      errorField === 'hours' ? 'text-[#C62828]' : 'text-[#26262E]'
                    }`}
                  >
                    Abertura (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={startHour}
                    onChange={(e) => {
                      setStartHour(e.target.value);
                      if (errorField === 'hours') {
                        setErrorField(null);
                        setErrorMsg('');
                      }
                    }}
                    className={`w-full bg-white rounded-xl px-3 py-2 text-xs font-bold text-[#0F0F12] tabular-nums ${
                      errorField === 'hours' ? 'border-2 border-[#C62828]' : 'border border-[#D6D6DC]'
                    }`}
                  />
                </div>
                <div>
                  <label
                    className={`block text-xs font-semibold mb-1 ${
                      errorField === 'hours' ? 'text-[#C62828]' : 'text-[#26262E]'
                    }`}
                  >
                    Fechamento (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={endHour}
                    onChange={(e) => {
                      setEndHour(e.target.value);
                      if (errorField === 'hours') {
                        setErrorField(null);
                        setErrorMsg('');
                      }
                    }}
                    className={`w-full bg-white rounded-xl px-3 py-2 text-xs font-bold text-[#0F0F12] tabular-nums ${
                      errorField === 'hours' ? 'border-2 border-[#C62828]' : 'border border-[#D6D6DC]'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Horários por dia da semana */}
            <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-[#D6D6DC] space-y-2.5">
              <div>
                <p className="text-xs font-bold text-[#0F0F12]">Horários por dia da semana</p>
                <p className="text-[11px] text-[#4A4A56] leading-snug mt-0.5">
                  Toque em um dia aberto para definir um horário diferente do padrão (ex: Domingo das 08:00 às 14:00).
                </p>
              </div>

              <div className="space-y-1.5">
                {[7, 1, 2, 3, 4, 5, 6].map((dayNum) => {
                  const isOpen = workingDays.includes(dayNum);
                  const customPair = dayDrafts[dayNum];
                  const effectiveStart = customPair?.startHour || startHour;
                  const effectiveEnd = customPair?.endHour || endHour;
                  const isCustomized =
                    Boolean(customPair) &&
                    (customPair.startHour !== startHour || customPair.endHour !== endHour);
                  const isExpanded = isOpen && expandedDay === dayNum;

                  return (
                    <div
                      key={dayNum}
                      className={`rounded-xl px-3 py-2 transition border ${
                        isExpanded
                          ? 'bg-white border-[#FF7A1A]/60 shadow-2xs'
                          : 'bg-transparent border-[#D6D6DC]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={!isOpen}
                          onClick={() =>
                            setExpandedDay((prev) => (prev === dayNum ? null : dayNum))
                          }
                          className={`flex-1 text-left min-w-0 py-0.5 ${
                            isOpen ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold ${
                                isOpen ? 'text-[#0F0F12]' : 'text-[#4A4A56]'
                              }`}
                            >
                              {weekdayNamePt(dayNum)}
                            </span>
                            {isOpen && isCustomized && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FFF0E2] text-[#D95500] text-[10px] font-bold">
                                Personalizado
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] tabular-nums ${
                              !isOpen
                                ? 'text-[#4A4A56]'
                                : isCustomized
                                ? 'text-[#D95500] font-semibold'
                                : 'text-[#4A4A56]'
                            }`}
                          >
                            {isOpen ? `${effectiveStart} – ${effectiveEnd}` : 'Fechado'}
                          </p>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOpen}
                          aria-label={`${weekdayNamePt(dayNum)} aberto`}
                          onClick={() => {
                            if (isOpen) {
                              if (expandedDay === dayNum) setExpandedDay(null);
                              setWorkingDays((prev) => prev.filter((d) => d !== dayNum));
                            } else {
                              setWorkingDays((prev) =>
                                [...prev, dayNum].sort((a, b) => a - b)
                              );
                            }
                            if (errorField === 'days') {
                              setErrorField(null);
                              setErrorMsg('');
                            }
                          }}
                          className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                            isOpen ? 'bg-[#FF7A1A]' : 'bg-[#B5B5C0]'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                              isOpen ? 'left-5.5' : 'left-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-gray-100 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#26262E] mb-1">
                                Abertura
                              </label>
                              <input
                                type="time"
                                value={effectiveStart}
                                onChange={(e) => {
                                  const nextStart = e.target.value;
                                  setDayDrafts((prev) => ({
                                    ...prev,
                                    [dayNum]: { startHour: nextStart, endHour: effectiveEnd }
                                  }));
                                  if (errorField === 'hours') {
                                    setErrorField(null);
                                    setErrorMsg('');
                                  }
                                }}
                                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#26262E] mb-1">
                                Fechamento
                              </label>
                              <input
                                type="time"
                                value={effectiveEnd}
                                onChange={(e) => {
                                  const nextEnd = e.target.value;
                                  setDayDrafts((prev) => ({
                                    ...prev,
                                    [dayNum]: { startHour: effectiveStart, endHour: nextEnd }
                                  }));
                                  if (errorField === 'hours') {
                                    setErrorField(null);
                                    setErrorMsg('');
                                  }
                                }}
                                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                              />
                            </div>
                          </div>

                          {isCustomized && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setDayDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[dayNum];
                                    return next;
                                  });
                                  setExpandedDay(null);
                                }}
                                className="text-[11px] font-bold text-[#D95500] hover:underline py-1 px-2 cursor-pointer"
                              >
                                Usar padrão ({startHour} – {endHour})
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Intervalo */}
          <div>
            <label className="block text-xs font-bold text-[#0F0F12] mb-1.5">
              Intervalo dos horários exibidos
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[15, 30, 45, 60].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => setSlotStepMinutes(step)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition cursor-pointer tabular-nums ${
                    slotStepMinutes === step
                      ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                  }`}
                >
                  {step} min
                </button>
              ))}
            </div>
          </div>

          {/* Antecedência mínima */}
          <div>
            <label className="block text-xs font-bold text-[#0F0F12] mb-1.5">
              Antecedência mínima para pedir horário
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 4, 12, 24].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setMinAdvanceHours(hrs)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition cursor-pointer tabular-nums ${
                    minAdvanceHours === hrs
                      ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                  }`}
                >
                  {hrs}h
                </button>
              ))}
            </div>
          </div>

          {/* Janela máxima */}
          <div>
            <label className="block text-xs font-bold text-[#0F0F12] mb-1.5">
              Janela máxima da agenda online
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[7, 15, 30, 60].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setMaxDaysAhead(days)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold border transition cursor-pointer tabular-nums ${
                    maxDaysAhead === days
                      ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedHost((v) => !v)}
              className="text-xs font-bold text-[#D95500] hover:underline cursor-pointer"
            >
              {showAdvancedHost ? 'Ocultar URL personalizada' : 'Usar URL personalizada (opcional)'}
            </button>
            {showAdvancedHost && (
              <div className="mt-2 space-y-1.5">
                <input
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={DEFAULT_BOOKING_HOSTING_BASE_URL}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3.5 py-2.5 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                />
                <p className="text-[11px] text-[#4A4A56] leading-snug">
                  Padrão: {DEFAULT_BOOKING_HOSTING_BASE_URL} · deixe em branco para usar a hospedagem padrão na Vercel.
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs font-semibold text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving || isRotating}
            className="w-full min-h-[48px] py-3 rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isSaving
                ? enabled
                  ? 'Publicando link...'
                  : 'Salvando...'
                : enabled
                ? 'Salvar e publicar link'
                : 'Salvar (manter link desativado)'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
