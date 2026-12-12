import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  Calendar,
  User,
  MessageCircle,
  Instagram,
  Sparkles,
  X,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import {
  PublicBookingProfessional,
  PublicBookingProfile,
  PublicBookingService
} from '../types/marqei';
import { MarqeiService } from '../services/marqeiService';
import { formatMoney, sanitizeSlug } from '../utils/marqeiUtils';
import {
  buildInstagramInfo,
  buildMapsHref,
  buildWhatsappHref,
  computeSlotStatesForDate,
  computeThemeTokens,
  extractCategories,
  findFirstAvailableDate,
  formatPhoneBr,
  formatPtDisplayDate,
  formatWorkingSchedule,
  getDateBounds,
  getOnlineProfessionals,
  getServiceTotals,
  getWeeklyHoursRows,
  groupServicesByCategory,
  isDaySelectable,
  isSpecificSlotFree,
  isValidPhoneBr,
  normalizeSlotTime,
  OptimisticBusySlot,
  reconcileLocalOptimisticBusy,
  sanitizeImageSrc,
  toIsoDateLocal
} from '../utils/publicBookingUtils';

interface PublicBookingViewProps {
  slug: string;
}

type BookingStep = 'services' | 'professional' | 'datetime' | 'details' | 'review' | 'success';

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

export const PublicBookingView: React.FC<PublicBookingViewProps> = ({ slug }) => {
  const cleanSlug = useMemo(() => sanitizeSlug(slug), [slug]);
  const [profile, setProfile] = useState<PublicBookingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailableReason, setUnavailableReason] = useState<
    'missing' | 'disabled' | 'permission-denied' | 'error' | null
  >(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Booking flow state
  const [step, setStep] = useState<BookingStep>('services');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedProfChoice, setSelectedProfChoice] = useState<'NONE' | PublicBookingProfessional | null>(
    null
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState('');
  const [slotsAlert, setSlotsAlert] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localOptimisticBusy, setLocalOptimisticBusy] = useState<OptimisticBusySlot[]>([]);
  const [mobileBarExpanded, setMobileBarExpanded] = useState(false);
  const [lightboxImg, setLightboxImg] = useState('');
  const [confirmedSnapshot, setConfirmedSnapshot] = useState<{
    services: PublicBookingService[];
    totalDuration: number;
    totalPrice: number;
    profName: string;
    date: string;
    time: string;
    clientName: string;
    clientPhone: string;
    notes: string;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    setUnavailableReason(null);
    let resolved = false;
    const initialLoadTimer = setTimeout(() => {
      if (!resolved) {
        setLoading(false);
        setUnavailableReason('error');
      }
    }, 15000);

    const unsub = MarqeiService.subscribeToPublicBookingBySlug(cleanSlug, {
      onData: (data, reason) => {
        resolved = true;
        clearTimeout(initialLoadTimer);
        setLoading(false);
        setLocalOptimisticBusy((prev) =>
          reconcileLocalOptimisticBusy(prev, data?.busySlots || [])
        );
        if (!data || reason) {
          setProfile(null);
          setUnavailableReason(reason || 'missing');
          return;
        }
        setProfile(data);
        setUnavailableReason(null);
      },
      onError: (_err, reason) => {
        resolved = true;
        clearTimeout(initialLoadTimer);
        setLoading(false);
        setUnavailableReason(reason === 'permission-denied' ? 'permission-denied' : 'error');
      }
    });
    return () => {
      clearTimeout(initialLoadTimer);
      unsub();
    };
  }, [cleanSlug, reloadNonce]);

  const theme = useMemo(
    () =>
      computeThemeTokens(
        profile?.primaryColorHex,
        profile?.secondaryColorHex,
        profile?.backgroundColorHex
      ),
    [profile?.primaryColorHex, profile?.secondaryColorHex, profile?.backgroundColorHex]
  );

  useEffect(() => {
    if (profile?.businessName) {
      document.title = `${profile.businessName} — Agendamento Online`;
    }
  }, [profile?.businessName]);

  const onlineProfessionals = useMemo(() => getOnlineProfessionals(profile), [profile]);
  const requiresProfStep = onlineProfessionals.length >= 2;

  const effectiveTargetProf = useMemo<PublicBookingProfessional | null>(() => {
    if (onlineProfessionals.length === 1) return onlineProfessionals[0];
    if (selectedProfChoice && selectedProfChoice !== 'NONE') return selectedProfChoice;
    return null;
  }, [onlineProfessionals, selectedProfChoice]);

  const selectedServices = useMemo(() => {
    if (!profile) return [];
    const byId = new Map(profile.services.map((s) => [s.id, s]));
    return selectedServiceIds
      .map((id) => byId.get(id))
      .filter((s): s is PublicBookingService => Boolean(s));
  }, [profile, selectedServiceIds]);

  const totals = useMemo(() => getServiceTotals(selectedServices), [selectedServices]);

  const categories = useMemo(
    () => (profile ? extractCategories(profile.services) : []),
    [profile]
  );

  const groupedServices = useMemo(
    () => (profile ? groupServicesByCategory(profile.services, activeCategory) : []),
    [profile, activeCategory]
  );

  const safeLogo = useMemo(() => sanitizeImageSrc(profile?.logoDataUrl), [profile?.logoDataUrl]);
  const safeCover = useMemo(
    () => sanitizeImageSrc(profile?.coverPhotoDataUrl),
    [profile?.coverPhotoDataUrl]
  );
  const safeGallery = useMemo(
    () =>
      (profile?.galleryPhotos || [])
        .map((url) => sanitizeImageSrc(url))
        .filter(Boolean)
        .slice(0, 4),
    [profile?.galleryPhotos]
  );

  const mapsHref = useMemo(() => buildMapsHref(profile?.address), [profile?.address]);
  const whatsappHref = useMemo(() => buildWhatsappHref(profile?.whatsapp), [profile?.whatsapp]);
  const instagramInfo = useMemo(() => buildInstagramInfo(profile?.instagram), [profile?.instagram]);
  const workingScheduleText = useMemo(
    () =>
      formatWorkingSchedule(
        profile?.workingDays,
        profile?.startHour,
        profile?.endHour,
        profile?.dayHours
      ),
    [profile?.workingDays, profile?.startHour, profile?.endHour, profile?.dayHours]
  );

  const weeklyHoursRows = useMemo(
    () =>
      getWeeklyHoursRows(
        profile?.workingDays,
        profile?.startHour,
        profile?.endHour,
        profile?.dayHours
      ),
    [profile?.workingDays, profile?.startHour, profile?.endHour, profile?.dayHours]
  );

  const slotStates = useMemo(() => {
    if (!profile || !selectedDate || totals.totalDuration <= 0) return [];
    return computeSlotStatesForDate(
      profile,
      totals.totalDuration,
      effectiveTargetProf,
      selectedDate,
      localOptimisticBusy
    );
  }, [profile, totals.totalDuration, effectiveTargetProf, selectedDate, localOptimisticBusy]);

  // If currently selected slot became busy via realtime snapshot, clear it and warn
  useEffect(() => {
    if (!profile || !selectedDate || !selectedTime || step === 'success') return;
    if (totals.totalDuration <= 0) return;
    const stillFree = isSpecificSlotFree(
      profile,
      selectedDate,
      selectedTime,
      totals.totalDuration,
      effectiveTargetProf,
      localOptimisticBusy
    );
    if (!stillFree) {
      setSelectedTime('');
      setSlotsAlert('O horário selecionado acabou de ser ocupado. Escolha outro horário livre.');
    }
  }, [profile, selectedDate, selectedTime, totals.totalDuration, effectiveTargetProf, localOptimisticBusy, step]);

  const dateBounds = useMemo(
    () => (profile ? getDateBounds(profile) : null),
    [profile]
  );

  const calendarCells = useMemo(() => {
    if (!dateBounds) return [];
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number; selectable: boolean; isToday: boolean } | null> = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    const todayIso = toIsoDateLocal(dateBounds.today);
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      const iso = toIsoDateLocal(dt);
      cells.push({
        iso,
        day: d,
        selectable: isDaySelectable(dt, dateBounds),
        isToday: iso === todayIso
      });
    }
    return cells;
  }, [calendarMonth, dateBounds]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleServiceSelection = (serviceId: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId]
    );
    setSelectedTime('');
  };

  const enterDateTimeStep = (profTarget: PublicBookingProfessional | null) => {
    if (!profile) return;
    setSlotsAlert('');
    const duration = Math.max(5, totals.totalDuration || 30);
    const currentStillValid =
      selectedDate &&
      dateBounds &&
      (() => {
        const [y, m, d] = selectedDate.split('-').map(Number);
        return isDaySelectable(new Date(y, m - 1, d), dateBounds);
      })();
    const targetIso =
      currentStillValid
        ? selectedDate
        : findFirstAvailableDate(profile, duration, profTarget, localOptimisticBusy);
    if (targetIso) {
      setSelectedDate(targetIso);
      const [y, m] = targetIso.split('-').map(Number);
      setCalendarMonth(new Date(y, m - 1, 1));
    }
    setStep('datetime');
    scrollToSection('agendar');
  };

  const handleServicesContinue = () => {
    if (selectedServices.length === 0) return;
    setFormError('');
    if (requiresProfStep) {
      if (selectedProfChoice === null) {
        setSelectedProfChoice('NONE');
      }
      setStep('professional');
      scrollToSection('agendar');
    } else {
      const singleProf = onlineProfessionals.length === 1 ? onlineProfessionals[0] : null;
      setSelectedProfChoice(singleProf || 'NONE');
      enterDateTimeStep(singleProf);
    }
  };

  const handleProfessionalContinue = () => {
    setFormError('');
    const prof =
      selectedProfChoice && selectedProfChoice !== 'NONE' ? selectedProfChoice : null;
    enterDateTimeStep(prof);
  };

  const handleDateTimeContinue = () => {
    if (!selectedDate || !selectedTime) return;
    setFormError('');
    setStep('details');
    scrollToSection('agendar');
  };

  const handleDetailsContinue = () => {
    setFormError('');
    const trimmedName = clientName.trim();
    if (trimmedName.length < 2) {
      setFormError('Informe seu nome completo (mínimo 2 caracteres).');
      return;
    }
    if (!isValidPhoneBr(clientPhone)) {
      setFormError('Informe um telefone/WhatsApp válido com DDD.');
      return;
    }
    setStep('review');
    scrollToSection('agendar');
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!profile || honeypot.trim()) return;
    if (selectedServices.length === 0 || !selectedDate || !selectedTime) {
      setFormError('Selecione os serviços, a data e o horário.');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      const latestServer = await MarqeiService.getPublicBookingOnceFromServer(cleanSlug);
      if (!latestServer || !latestServer.enabled) {
        setFormError('Este link de agendamento foi desativado pelo estabelecimento.');
        return;
      }

      const freshFree = isSpecificSlotFree(
        latestServer,
        selectedDate,
        selectedTime,
        totals.totalDuration,
        effectiveTargetProf,
        localOptimisticBusy
      );

      if (!freshFree) {
        setProfile(latestServer);
        setSelectedTime('');
        setStep('datetime');
        setSlotsAlert('Este horário acabou de ficar indisponível. Escolha outro horário.');
        return;
      }

      const normalizedItems = selectedServices.slice(0, 20).map((svc) => ({
        serviceId: String(svc.id || 'custom').slice(0, 80),
        name: String(svc.name || 'Serviço').trim().slice(0, 80),
        price: Math.max(0, Number(svc.price || 0)),
        durationMinutes: Math.max(5, Math.min(720, Math.round(Number(svc.durationMinutes || 30))))
      }));

      const joinedServiceId = (
        normalizedItems.map((s) => s.serviceId).filter(Boolean).join(',') || 'custom'
      ).slice(0, 240);
      const joinedServiceName = (
        normalizedItems.map((s) => s.name).filter(Boolean).join(' + ') || 'Atendimento'
      ).slice(0, 240);

      const profName = effectiveTargetProf
        ? effectiveTargetProf.name
        : requiresProfStep
        ? 'Sem preferência'
        : '';

      await MarqeiService.submitPublicBookingRequest(cleanSlug, {
        slug: cleanSlug,
        ownerUid: latestServer.ownerUid,
        clientName: clientName.trim().slice(0, 80),
        clientPhone: clientPhone.trim().slice(0, 20),
        serviceId: joinedServiceId,
        serviceName: joinedServiceName,
        servicePrice: Math.min(100000, Number(totals.totalPrice.toFixed(2))),
        durationMinutes: Math.max(5, Math.min(720, Math.round(totals.totalDuration))),
        services: normalizedItems,
        date: selectedDate,
        time: selectedTime,
        notes: clientNotes.trim().slice(0, 300),
        status: 'pendente',
        source: 'web_link',
        professionalId: effectiveTargetProf ? effectiveTargetProf.id.slice(0, 128) : undefined,
        professionalName: effectiveTargetProf ? effectiveTargetProf.name.trim().slice(0, 80) : undefined
      });

      setLocalOptimisticBusy((prev) => [
        ...prev,
        {
          date: selectedDate,
          startTime: normalizeSlotTime(selectedTime),
          durationMinutes: totals.totalDuration,
          professionalId: effectiveTargetProf?.id ? effectiveTargetProf.id.trim() : '',
          seenOnServer: false,
          createdAtMs: Date.now()
        }
      ]);

      setConfirmedSnapshot({
        services: selectedServices,
        totalDuration: totals.totalDuration,
        totalPrice: totals.totalPrice,
        profName,
        date: selectedDate,
        time: selectedTime,
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        notes: clientNotes.trim()
      });
      setStep('success');
      setMobileBarExpanded(false);
      scrollToSection('agendar');
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        setFormError('Agendamento não permitido no momento. Atualize a página e tente novamente.');
      } else if (typeof err?.message === 'string' && err.message.includes('Tempo limite')) {
        setFormError('A conexão demorou para responder. Verifique sua internet e tente novamente.');
      } else {
        setFormError('Não foi possível enviar sua solicitação. Tente novamente em instantes.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetBooking = () => {
    setSelectedServiceIds([]);
    setSelectedProfChoice(null);
    setSelectedTime('');
    setClientNotes('');
    setFormError('');
    setSlotsAlert('');
    setConfirmedSnapshot(null);
    setStep('services');
    scrollToSection('servicos');
  };

  const handleMobileBarAction = () => {
    if (step === 'services') handleServicesContinue();
    else if (step === 'professional') handleProfessionalContinue();
    else if (step === 'datetime') handleDateTimeContinue();
    else if (step === 'details') handleDetailsContinue();
  };

  const canMobileBarProceed =
    (step === 'services' && selectedServices.length > 0) ||
    step === 'professional' ||
    (step === 'datetime' && Boolean(selectedDate && selectedTime)) ||
    step === 'details';

  const stepIndexDisplay =
    step === 'services'
      ? 1
      : step === 'professional'
      ? 2
      : step === 'datetime'
      ? requiresProfStep
        ? 3
        : 2
      : step === 'details'
      ? requiresProfStep
        ? 4
        : 3
      : requiresProfStep
      ? 5
      : 4;
  const totalStepCount = requiresProfStep ? 5 : 4;

  if (loading) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-6"
        style={{ backgroundColor: theme.bg, color: theme.bgText }}
      >
        <div
          className="w-10 h-10 rounded-full border-3 animate-spin"
          style={{ borderColor: theme.border, borderTopColor: theme.brand }}
        />
        <p className="text-xs font-semibold mt-3" style={{ color: theme.bgTextSoft }}>
          Carregando vitrine de agendamento...
        </p>
      </div>
    );
  }

  if (unavailableReason || !profile) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-5"
        style={{ backgroundColor: theme.bg, color: theme.bgText }}
      >
        <div
          className="w-full max-w-md rounded-3xl p-7 text-center space-y-4 shadow-xl"
          style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
        >
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
            style={{ backgroundColor: theme.brandSoft, color: theme.brandInk }}
          >
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold" style={{ color: theme.text }}>
            {unavailableReason === 'disabled'
              ? 'Agendamento desativado'
              : unavailableReason === 'permission-denied'
              ? 'Agendamento indisponível'
              : unavailableReason === 'error'
              ? 'Não foi possível carregar'
              : 'Link indisponível no momento'}
          </h1>
          <p className="text-xs leading-relaxed" style={{ color: theme.textSoft }}>
            {unavailableReason === 'disabled'
              ? 'O estabelecimento desativou os agendamentos por este link no momento. Entre em contato diretamente com o local.'
              : unavailableReason === 'permission-denied'
              ? 'Este link está temporariamente desativado ou aguardando confirmação do estabelecimento.'
              : unavailableReason === 'error'
              ? 'Verifique sua conexão com a internet e tente novamente.'
              : 'O estabelecimento ainda não finalizou a publicação ou o link está desativado. Tente novamente em instantes.'}
          </p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold cursor-pointer transition"
            style={{ backgroundColor: theme.brand, color: theme.brandFg }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tentar novamente</span>
          </button>
        </div>
      </div>
    );
  }

  const businessInitial = (profile.businessName.trim()[0] || 'M').toUpperCase();

  const summaryPanelContent = (
    <div className="space-y-3 text-xs">
      {selectedServices.length === 0 ? (
        <p style={{ color: theme.muted }}>
          Escolha 1 ou mais serviços no catálogo para calcular duração e valor total.
        </p>
      ) : (
        <div className="space-y-1.5">
          {selectedServices.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2">
              <span className="font-semibold truncate" style={{ color: theme.text }}>
                {s.name}
              </span>
              <span className="tabular-nums shrink-0 font-bold" style={{ color: theme.text }}>
                {formatMoney(s.price)}
              </span>
            </div>
          ))}
        </div>
      )}

      <div
        className="pt-2.5 space-y-1.5"
        style={{ borderTop: `1px solid ${theme.dividerSubtle}` }}
      >
        {requiresProfStep && (
          <div className="flex items-center justify-between">
            <span style={{ color: theme.muted }}>Profissional</span>
            <span className="font-bold" style={{ color: theme.text }}>
              {effectiveTargetProf ? effectiveTargetProf.name : 'Sem preferência'}
            </span>
          </div>
        )}
        {selectedDate && (
          <div className="flex items-center justify-between">
            <span style={{ color: theme.muted }}>Data</span>
            <span className="font-bold" style={{ color: theme.text }}>
              {formatPtDisplayDate(selectedDate)}
            </span>
          </div>
        )}
        {selectedTime && (
          <div className="flex items-center justify-between">
            <span style={{ color: theme.muted }}>Horário</span>
            <span className="font-bold tabular-nums" style={{ color: theme.brandInk }}>
              {selectedTime}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span style={{ color: theme.muted }}>Duração total</span>
          <span className="font-bold tabular-nums" style={{ color: theme.text }}>
            {totals.totalDuration} min
          </span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="font-bold" style={{ color: theme.text }}>
            Total estimado
          </span>
          <span className="text-base font-extrabold tabular-nums" style={{ color: theme.brandInk }}>
            {formatMoney(totals.totalPrice)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen pb-28 lg:pb-14 selection:bg-[#FF7A1A] selection:text-white"
      style={{ backgroundColor: theme.bg, color: theme.bgText }}
    >
      {/* HEADER COMPACTO FIXO */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md"
        style={{
          backgroundColor: theme.headerBg,
          borderBottom: `1px solid ${theme.headerBorder}`
        }}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <a
            href="#inicio"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('inicio');
            }}
            className="flex items-center gap-2.5 min-w-0"
          >
            {safeLogo ? (
              <img
                src={safeLogo}
                alt={profile.businessName}
                className="w-9 h-9 rounded-full object-cover shrink-0"
                style={{ border: `1px solid ${theme.border}` }}
              />
            ) : (
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0"
                style={{ backgroundColor: theme.brand, color: theme.brandFg }}
              >
                {businessInitial}
              </div>
            )}
            <span className="font-extrabold text-sm truncate" style={{ color: theme.text }}>
              {profile.businessName}
            </span>
          </a>

          <nav className="hidden sm:flex items-center gap-5 text-xs font-bold" style={{ color: theme.textSoft }}>
            <button
              type="button"
              onClick={() => scrollToSection('inicio')}
              className="hover:opacity-80 cursor-pointer"
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('servicos')}
              className="hover:opacity-80 cursor-pointer"
            >
              Serviços
            </button>
            {onlineProfessionals.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToSection('equipe')}
                className="hover:opacity-80 cursor-pointer"
              >
                Equipe
              </button>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('informacoes')}
              className="hover:opacity-80 cursor-pointer"
            >
              Contato
            </button>
          </nav>

          <button
            type="button"
            onClick={() => scrollToSection('agendar')}
            className="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition"
            style={{ backgroundColor: theme.brand, color: theme.brandFg }}
          >
            Agendar
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-8">
        {/* HERO / APRESENTAÇÃO */}
        <section
          id="inicio"
          className="rounded-3xl overflow-hidden shadow-sm"
          style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
        >
          {safeCover && (
            <div className="w-full h-44 sm:h-60 overflow-hidden bg-black/5">
              <img
                src={safeCover}
                alt={`Capa de ${profile.businessName}`}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt={profile.businessName}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover shrink-0"
                  style={{ border: `2px solid ${theme.brandBorder}` }}
                />
              ) : (
                <div
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center font-extrabold text-2xl shrink-0"
                  style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                >
                  {businessInitial}
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-extrabold leading-tight" style={{ color: theme.text }}>
                  {profile.businessName}
                </h1>
                {profile.businessSubtitle && (
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: theme.textSoft }}>
                    {profile.businessSubtitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: theme.textSoft }}>
                    <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: theme.brandInk }} />
                    <span>{workingScheduleText}</span>
                  </span>

                  {mapsHref && profile.address && (
                    <a
                      href={mapsHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-bold underline-offset-2 hover:underline"
                      style={{ color: theme.brandInk }}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{profile.address} · Ver no mapa</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('servicos')}
              className="px-5 py-3.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition"
              style={{ backgroundColor: theme.brand, color: theme.brandFg }}
            >
              <span>Agendar horário</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* EQUIPE SHOWCASE (se existir profissionais online) */}
        {onlineProfessionals.length > 0 && (
          <section id="equipe" className="space-y-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: theme.brandInkBg }}>
                Equipe
              </p>
              <h2 className="text-lg font-extrabold" style={{ color: theme.bgText }}>
                Profissionais disponíveis
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {onlineProfessionals.map((prof) => {
                const profPhoto = sanitizeImageSrc(prof.photoDataUrl);
                return (
                  <div
                    key={prof.id}
                    className="rounded-2xl p-3.5 flex items-center gap-3"
                    style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
                  >
                    {profPhoto ? (
                      <img
                        src={profPhoto}
                        alt={prof.name}
                        className="w-12 h-12 rounded-full object-cover shrink-0"
                        style={{ border: `2px solid ${prof.colorHex || theme.brand}` }}
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-base shrink-0"
                        style={{
                          backgroundColor: `${prof.colorHex || theme.brand}22`,
                          color: prof.colorHex || theme.brandInk,
                          border: `2px solid ${prof.colorHex || theme.brand}`
                        }}
                      >
                        {(prof.name.trim()[0] || 'P').toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: theme.text }}>
                        {prof.name}
                      </p>
                      {prof.specialty && (
                        <p className="text-xs truncate" style={{ color: theme.textSoft }}>
                          {prof.specialty}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* AGENDAMENTO EM ETAPAS + RESUMO LATERAL */}
        <section id="agendar" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div
            className="lg:col-span-8 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            {step !== 'success' && (
              <div
                className="flex items-center justify-between pb-3"
                style={{ borderBottom: `1px solid ${theme.dividerSubtle}` }}
              >
                <span className="text-xs font-extrabold uppercase tracking-wider" style={{ color: theme.brandInk }}>
                  Etapa {stepIndexDisplay} de {totalStepCount}
                </span>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: totalStepCount }).map((_, idx) => (
                    <span
                      key={idx}
                      className="h-1.5 rounded-full transition-all"
                      style={{
                        width: idx + 1 === stepIndexDisplay ? 22 : 10,
                        backgroundColor:
                          idx + 1 <= stepIndexDisplay ? theme.brand : theme.borderStrong
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ETAPA 1: SERVIÇOS */}
            {step === 'services' && (
              <div id="servicos" className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: theme.text }}>
                    Escolha os serviços
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: theme.textSoft }}>
                    Você pode selecionar um ou mais procedimentos para calcular tempo e valor total.
                  </p>
                </div>

                {categories.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setActiveCategory('ALL')}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition"
                      style={{
                        backgroundColor: activeCategory === 'ALL' ? theme.brand : theme.surfaceSubtle,
                        color: activeCategory === 'ALL' ? theme.brandFg : theme.textSoft,
                        border: `1px solid ${activeCategory === 'ALL' ? theme.brand : theme.border}`
                      }}
                    >
                      Todos
                    </button>
                    {categories.map((cat) => {
                      const active = activeCategory.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition"
                          style={{
                            backgroundColor: active ? theme.brand : theme.surfaceSubtle,
                            color: active ? theme.brandFg : theme.textSoft,
                            border: `1px solid ${active ? theme.brand : theme.border}`
                          }}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                )}

                {profile.services.length === 0 ? (
                  <p className="text-xs py-6 text-center" style={{ color: theme.muted }}>
                    Nenhum serviço disponível para agendamento online no momento.
                  </p>
                ) : (
                  <div className="space-y-5">
                    {groupedServices.map((group) => (
                      <div key={group.category || 'default'} className="space-y-2.5">
                        {group.category && (
                          <h3
                            className="text-xs font-extrabold uppercase tracking-wider"
                            style={{ color: theme.muted }}
                          >
                            {group.category}
                          </h3>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                          {group.items.map((svc) => {
                            const selected = selectedServiceIds.includes(svc.id);
                            const thumb = sanitizeImageSrc(svc.photoDataUrl || svc.imageDataUrl);
                            return (
                              <button
                                key={svc.id}
                                type="button"
                                onClick={() => toggleServiceSelection(svc.id)}
                                className="w-full text-left rounded-2xl overflow-hidden flex flex-col cursor-pointer transition"
                                style={{
                                  backgroundColor: selected ? theme.brandSoft : theme.surfaceSubtle,
                                  border: `1.5px solid ${selected ? theme.brand : theme.border}`
                                }}
                              >
                                {thumb ? (
                                  <div
                                    className="w-full aspect-[4/3] overflow-hidden"
                                    style={{ backgroundColor: theme.surface }}
                                  >
                                    <img
                                      src={thumb}
                                      alt={svc.name}
                                      className="w-full h-full object-cover object-center block"
                                    />
                                  </div>
                                ) : (
                                  <div
                                    className="w-full h-1.5"
                                    style={{ backgroundColor: selected ? theme.brand : theme.border }}
                                  />
                                )}

                                <div className="p-3.5 flex items-start gap-3 w-full">
                                  {!thumb && (
                                    <div
                                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                                      style={{ backgroundColor: theme.brandSoft, color: theme.brandInk }}
                                    >
                                      <Sparkles className="w-4 h-4" />
                                    </div>
                                  )}

                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-bold leading-snug" style={{ color: theme.text }}>
                                      {svc.name}
                                    </p>
                                    {svc.description && (
                                      <p className="text-xs mt-1 line-clamp-2" style={{ color: theme.textSoft }}>
                                        {svc.description}
                                      </p>
                                    )}
                                    <div className="flex items-center gap-3 mt-2 text-xs font-bold tabular-nums">
                                      <span style={{ color: theme.brandInk }}>{formatMoney(svc.price)}</span>
                                      <span style={{ color: theme.muted }}>
                                        {svc.durationMinutes || 30} min
                                      </span>
                                    </div>
                                  </div>

                                  <div
                                    className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition"
                                    style={{
                                      backgroundColor: selected ? theme.brand : 'transparent',
                                      border: `2px solid ${selected ? theme.brand : theme.borderStrong}`,
                                      color: theme.brandFg
                                    }}
                                  >
                                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={selectedServices.length === 0}
                    onClick={handleServicesContinue}
                    className="w-full min-h-[48px] rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-45"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    <span>
                      Continuar ({selectedServices.length}{' '}
                      {selectedServices.length === 1 ? 'serviço' : 'serviços'})
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 2: PROFISSIONAL (somente se 2+ online) */}
            {step === 'professional' && requiresProfStep && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: theme.text }}>
                    Com qual profissional?
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: theme.textSoft }}>
                    A agenda exibirá os horários livres de acordo com a sua escolha.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProfChoice('NONE');
                      setSelectedTime('');
                    }}
                    className="w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition"
                    style={{
                      backgroundColor:
                        selectedProfChoice === 'NONE' || selectedProfChoice === null
                          ? theme.brandSoft
                          : theme.surfaceSubtle,
                      border: `1.5px solid ${
                        selectedProfChoice === 'NONE' || selectedProfChoice === null
                          ? theme.brand
                          : theme.border
                      }`
                    }}
                  >
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: theme.accent2, color: theme.accent2Fg }}
                    >
                      <User className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: theme.text }}>
                        Sem preferência
                      </p>
                      <p className="text-xs" style={{ color: theme.textSoft }}>
                        Mostra todos os horários com algum profissional livre
                      </p>
                    </div>
                  </button>

                  {onlineProfessionals.map((prof) => {
                    const isSelected =
                      selectedProfChoice !== 'NONE' && selectedProfChoice?.id === prof.id;
                    const profPhoto = sanitizeImageSrc(prof.photoDataUrl);
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => {
                          setSelectedProfChoice(prof);
                          setSelectedTime('');
                        }}
                        className="w-full text-left rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer transition"
                        style={{
                          backgroundColor: isSelected ? theme.brandSoft : theme.surfaceSubtle,
                          border: `1.5px solid ${isSelected ? theme.brand : theme.border}`
                        }}
                      >
                        {profPhoto ? (
                          <img
                            src={profPhoto}
                            alt={prof.name}
                            className="w-11 h-11 rounded-full object-cover shrink-0"
                            style={{ border: `2px solid ${prof.colorHex || theme.brand}` }}
                          />
                        ) : (
                          <div
                            className="w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-sm shrink-0"
                            style={{
                              backgroundColor: `${prof.colorHex || theme.brand}22`,
                              color: prof.colorHex || theme.brandInk,
                              border: `2px solid ${prof.colorHex || theme.brand}`
                            }}
                          >
                            {(prof.name.trim()[0] || 'P').toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold truncate" style={{ color: theme.text }}>
                            {prof.name}
                          </p>
                          {prof.specialty && (
                            <p className="text-xs truncate" style={{ color: theme.textSoft }}>
                              {prof.specialty}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('services')}
                    className="px-4 min-h-[48px] rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceSubtle,
                      color: theme.text,
                      border: `1px solid ${theme.border}`
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleProfessionalContinue}
                    className="flex-1 min-h-[48px] rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    <span>Escolher data e hora</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 3: DATA E HORÁRIO */}
            {step === 'datetime' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: theme.text }}>
                    Escolha data e horário
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: theme.textSoft }}>
                    {effectiveTargetProf
                      ? `Agenda de ${effectiveTargetProf.name.trim()} · horários ocupados ficam bloqueados`
                      : onlineProfessionals.length > 1
                      ? 'Sem preferência · exibindo horários com pelo menos um profissional livre'
                      : 'Horários já ocupados ficam bloqueados automaticamente'}
                    {totals.totalDuration > Math.max(15, Number(profile.slotStepMinutes || 30))
                      ? ` · Duração total: ${totals.totalDuration} min (precisa de bloco contínuo livre).`
                      : ` · Duração total: ${totals.totalDuration} min.`}
                  </p>
                </div>

                {/* Calendário */}
                <div
                  className="rounded-2xl p-4 space-y-3"
                  style={{ backgroundColor: theme.surfaceSubtle, border: `1px solid ${theme.border}` }}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarMonth(
                          (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1)
                        )
                      }
                      className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
                      aria-label="Mês anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-extrabold" style={{ color: theme.text }}>
                      {MONTH_NAMES_PT[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarMonth(
                          (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1)
                        )
                      }
                      className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
                      style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
                      aria-label="Próximo mês"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold" style={{ color: theme.muted }}>
                    {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((d) => (
                      <span key={d} className="py-1">
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells.map((cell, idx) => {
                      if (!cell) return <div key={`empty-${idx}`} />;
                      const selected = selectedDate === cell.iso;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={!cell.selectable}
                          onClick={() => {
                            setSelectedDate(cell.iso);
                            setSelectedTime('');
                            setSlotsAlert('');
                          }}
                          className="h-10 rounded-xl text-xs font-bold tabular-nums transition cursor-pointer disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: selected
                              ? theme.brand
                              : cell.selectable
                              ? theme.surface
                              : 'transparent',
                            color: selected
                              ? theme.brandFg
                              : cell.selectable
                              ? theme.text
                              : theme.disabledDay,
                            border: selected
                              ? `1.5px solid ${theme.brand}`
                              : cell.isToday
                              ? `1.5px solid ${theme.brandBorder}`
                              : cell.selectable
                              ? `1px solid ${theme.border}`
                              : '1px solid transparent'
                          }}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Horários */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold" style={{ color: theme.text }}>
                      {selectedDate ? `Horários em ${formatPtDisplayDate(selectedDate)}` : 'Selecione um dia'}
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: theme.muted }}>
                      {slotStates.filter((s) => !s.busy).length} disponível(eis)
                    </span>
                  </div>

                  {slotsAlert && (
                    <div
                      className="rounded-xl p-3 text-xs font-semibold"
                      style={{ backgroundColor: theme.redSoft, color: theme.red }}
                    >
                      {slotsAlert}
                    </div>
                  )}

                  {slotStates.length === 0 ? (
                    <p className="text-xs py-4 text-center" style={{ color: theme.muted }}>
                      Nenhum horário disponível para essa data considerando duração e antecedência mínima.
                    </p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {slotStates.map((slot) => {
                        const isSelected = selectedTime === slot.time && !slot.busy;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={slot.busy}
                            onClick={() => {
                              setSelectedTime(slot.time);
                              setSlotsAlert('');
                            }}
                            className="min-h-[42px] rounded-xl text-xs font-bold tabular-nums transition cursor-pointer disabled:cursor-not-allowed"
                            style={{
                              backgroundColor: isSelected
                                ? theme.brand
                                : slot.busy
                                ? theme.busyBg
                                : theme.surfaceSubtle,
                              color: isSelected
                                ? theme.brandFg
                                : slot.busy
                                ? theme.busyText
                                : theme.text,
                              border: `1.5px solid ${
                                isSelected
                                  ? theme.brand
                                  : slot.busy
                                  ? theme.busyBorder
                                  : theme.border
                              }`,
                              textDecoration: slot.busy ? 'line-through' : 'none'
                            }}
                          >
                            {slot.time}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(requiresProfStep ? 'professional' : 'services')}
                    className="px-4 min-h-[48px] rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceSubtle,
                      color: theme.text,
                      border: `1px solid ${theme.border}`
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedDate || !selectedTime}
                    onClick={handleDateTimeContinue}
                    className="flex-1 min-h-[48px] rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    <span>Continuar</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 4: IDENTIFICAÇÃO DO CLIENTE */}
            {step === 'details' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: theme.text }}>
                    Seus dados
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: theme.textSoft }}>
                    Informe seu nome e WhatsApp para confirmarmos o atendimento.
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1" style={{ color: theme.textSoft }}>
                      Nome completo *
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Ex: Maria Clara"
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        color: theme.text,
                        border: `1px solid ${theme.border}`
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1" style={{ color: theme.textSoft }}>
                      WhatsApp / Telefone *
                    </label>
                    <input
                      type="tel"
                      maxLength={20}
                      value={clientPhone}
                      onChange={(e) => setClientPhone(formatPhoneBr(e.target.value))}
                      placeholder="(11) 99999-8888"
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm tabular-nums focus:outline-none"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        color: theme.text,
                        border: `1px solid ${theme.border}`
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1" style={{ color: theme.textSoft }}>
                      Observações (opcional)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                      placeholder="Algum detalhe ou preferência?"
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        color: theme.text,
                        border: `1px solid ${theme.border}`
                      }}
                    />
                  </div>

                  <input
                    type="text"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="sr-only"
                    aria-hidden="true"
                  />
                </div>

                {formError && (
                  <div
                    className="rounded-xl p-3 text-xs font-semibold"
                    style={{ backgroundColor: theme.redSoft, color: theme.red }}
                  >
                    {formError}
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('datetime')}
                    className="px-4 min-h-[48px] rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceSubtle,
                      color: theme.text,
                      border: `1px solid ${theme.border}`
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDetailsContinue}
                    className="flex-1 min-h-[48px] rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    <span>Revisar agendamento</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ETAPA 5: REVISÃO E CONFIRMAÇÃO */}
            {step === 'review' && (
              <form onSubmit={handleSubmitBooking} className="space-y-4">
                <div>
                  <h2 className="text-lg font-extrabold" style={{ color: theme.text }}>
                    Revisão e confirmação
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: theme.textSoft }}>
                    Confira todos os detalhes antes de confirmar sua solicitação.
                  </p>
                </div>

                <div
                  className="rounded-2xl p-4 space-y-3"
                  style={{ backgroundColor: theme.surfaceSubtle, border: `1px solid ${theme.border}` }}
                >
                  {summaryPanelContent}
                  <div
                    className="pt-2.5 space-y-1 text-xs"
                    style={{ borderTop: `1px solid ${theme.dividerSubtle}` }}
                  >
                    <div className="flex items-center justify-between">
                      <span style={{ color: theme.muted }}>Cliente</span>
                      <span className="font-bold" style={{ color: theme.text }}>
                        {clientName.trim()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: theme.muted }}>WhatsApp</span>
                      <span className="font-bold tabular-nums" style={{ color: theme.text }}>
                        {clientPhone.trim()}
                      </span>
                    </div>
                    {clientNotes.trim() && (
                      <div className="pt-1">
                        <span style={{ color: theme.muted }}>Observações: </span>
                        <span style={{ color: theme.text }}>{clientNotes.trim()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {formError && (
                  <div
                    className="rounded-xl p-3 text-xs font-semibold"
                    style={{ backgroundColor: theme.redSoft, color: theme.red }}
                  >
                    {formError}
                  </div>
                )}

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setStep('details')}
                    className="px-4 min-h-[48px] rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: theme.surfaceSubtle,
                      color: theme.text,
                      border: `1px solid ${theme.border}`
                    }}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 min-h-[48px] rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    <span>{isSubmitting ? 'Enviando solicitação...' : 'Confirmar agendamento'}</span>
                    {!isSubmitting && <Check className="w-4 h-4" />}
                  </button>
                </div>
              </form>
            )}

            {/* SUCESSO */}
            {step === 'success' && confirmedSnapshot && (
              <div className="py-4 text-center space-y-5">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center mx-auto"
                  style={{ backgroundColor: theme.greenSoft, color: theme.green }}
                >
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-extrabold" style={{ color: theme.text }}>
                    Agendamento enviado!
                  </h2>
                  <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: theme.textSoft }}>
                    Sua solicitação foi registrada para o horário escolhido e aguarda confirmação de{' '}
                    <strong>{profile.businessName}</strong>.
                  </p>
                </div>

                <div
                  className="rounded-2xl p-4 text-left space-y-2 text-xs"
                  style={{ backgroundColor: theme.surfaceSubtle, border: `1px solid ${theme.border}` }}
                >
                  <p className="font-bold" style={{ color: theme.text }}>
                    {confirmedSnapshot.services.map((s) => s.name).join(' + ')}
                  </p>
                  {confirmedSnapshot.profName && (
                    <p style={{ color: theme.textSoft }}>
                      Profissional: <strong>{confirmedSnapshot.profName}</strong>
                    </p>
                  )}
                  <p style={{ color: theme.textSoft }}>
                    Data: <strong>{formatPtDisplayDate(confirmedSnapshot.date)}</strong> às{' '}
                    <strong>{confirmedSnapshot.time}</strong> ({confirmedSnapshot.totalDuration} min)
                  </p>
                  <p className="font-extrabold text-sm tabular-nums" style={{ color: theme.brandInk }}>
                    Total: {formatMoney(confirmedSnapshot.totalPrice)}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                  {whatsappHref && (
                    <a
                      href={`${whatsappHref}?text=${encodeURIComponent(
                        `Olá! Acabei de solicitar um horário para ${confirmedSnapshot.services
                          .map((s) => s.name)
                          .join(' + ')} no dia ${formatPtDisplayDate(confirmedSnapshot.date)} às ${
                          confirmedSnapshot.time
                        }.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 min-h-[46px] rounded-2xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: theme.waBg,
                        color: theme.waFg,
                        border: `1px solid ${theme.waBorder}`
                      }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Enviar mensagem no WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleResetBooking}
                    className="px-5 min-h-[46px] rounded-2xl text-xs font-extrabold cursor-pointer"
                    style={{ backgroundColor: theme.brand, color: theme.brandFg }}
                  >
                    Fazer novo agendamento
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* DESKTOP STICKY SIDEBAR */}
          <aside
            className="hidden lg:block lg:col-span-4 sticky top-20 rounded-3xl p-5 shadow-sm space-y-4"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" style={{ color: theme.brandInk }} />
              <h3 className="text-sm font-extrabold" style={{ color: theme.text }}>
                Resumo do agendamento
              </h3>
            </div>
            {summaryPanelContent}
          </aside>
        </section>

        {/* GALERIA & RODAPÉ INSTITUCIONAL */}
        <section id="informacoes" className="space-y-6">
          {safeGallery.length > 0 && (
            <div className="space-y-3">
              <div>
                <p
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: theme.brandInkBg }}
                >
                  Espaço
                </p>
                <h2 className="text-lg font-extrabold" style={{ color: theme.bgText }}>
                  Conheça o ambiente
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {safeGallery.map((imgSrc, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLightboxImg(imgSrc)}
                    className="aspect-[4/3] rounded-2xl overflow-hidden cursor-pointer group"
                    style={{ border: `1px solid ${theme.border}` }}
                  >
                    <img
                      src={imgSrc}
                      alt={`Foto ${idx + 1} de ${profile.businessName}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            className="rounded-3xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6"
            style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}` }}
          >
            <div className="space-y-2.5">
              <h3 className="text-base font-extrabold" style={{ color: theme.text }}>
                {profile.businessName}
              </h3>
              {profile.businessSubtitle && (
                <p className="text-xs leading-relaxed" style={{ color: theme.textSoft }}>
                  {profile.businessSubtitle}
                </p>
              )}
              {mapsHref && profile.address && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                  style={{ color: theme.brandInk }}
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{profile.address}</span>
                </a>
              )}

              {(whatsappHref || instagramInfo) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: theme.waBg,
                        color: theme.waFg,
                        border: `1px solid ${theme.waBorder}`
                      }}
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {instagramInfo && (
                    <a
                      href={instagramInfo.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                      style={{
                        backgroundColor: theme.surfaceSubtle,
                        color: theme.text,
                        border: `1px solid ${theme.border}`
                      }}
                    >
                      <Instagram className="w-3.5 h-3.5" />
                      <span>{instagramInfo.label}</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div
              className="rounded-2xl overflow-hidden"
              style={{
                backgroundColor: theme.surfaceSubtle,
                border: `1px solid ${theme.border}`
              }}
            >
              <div
                className="px-3.5 py-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: theme.surface,
                  borderBottom: `1px solid ${theme.border}`,
                  color: theme.brandInk
                }}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Horários</span>
              </div>
              <div>
                {weeklyHoursRows.map((row, idx) => (
                  <div
                    key={row.day}
                    className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                    style={{
                      borderBottom:
                        idx < weeklyHoursRows.length - 1
                          ? `1px solid ${theme.dividerSubtle}`
                          : 'none'
                    }}
                  >
                    <span
                      className={row.isToday ? 'font-extrabold' : 'font-semibold'}
                      style={{ color: row.isToday ? theme.brandInk : theme.textSoft }}
                    >
                      {row.label}
                    </span>
                    <span
                      className={`tabular-nums ${
                        row.isClosed ? 'font-medium' : 'font-bold'
                      }`}
                      style={{ color: row.isClosed ? theme.muted : theme.text }}
                    >
                      {row.rangeText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] font-semibold" style={{ color: theme.bgMuted }}>
            Agendamento online · MARQEI
          </p>
        </section>
      </main>

      {/* MOBILE BOTTOM SUMMARY BAR */}
      {step !== 'success' && selectedServices.length > 0 && (
        <div
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md shadow-2xl"
          style={{
            backgroundColor: theme.mobileBarBg,
            borderTop: `1px solid ${theme.headerBorder}`
          }}
        >
          {mobileBarExpanded && (
            <div
              className="mb-3 rounded-2xl p-3.5"
              style={{ backgroundColor: theme.surfaceSubtle, border: `1px solid ${theme.border}` }}
            >
              {summaryPanelContent}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileBarExpanded((v) => !v)}
              className="text-left min-w-0 cursor-pointer"
            >
              <p className="text-xs font-extrabold truncate" style={{ color: theme.text }}>
                {totals.count} {totals.count === 1 ? 'serviço' : 'serviços'} ·{' '}
                {mobileBarExpanded ? 'ocultar' : 'ver resumo'}
              </p>
              <p className="text-xs font-bold tabular-nums" style={{ color: theme.brandInk }}>
                {totals.totalDuration} min · {formatMoney(totals.totalPrice)}
              </p>
            </button>

            {step !== 'review' && (
              <button
                type="button"
                disabled={!canMobileBarProceed}
                onClick={handleMobileBarAction}
                className="px-4 py-2.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: theme.brand, color: theme.brandFg }}
              >
                Continuar →
              </button>
            )}
          </div>
        </div>
      )}

      {/* LIGHTBOX DA GALERIA */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImg('')}
        >
          <div
            className="relative max-w-2xl w-full rounded-3xl overflow-hidden bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImg('')}
              className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
              aria-label="Fechar foto"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImg}
              alt="Foto ampliada"
              className="w-full max-h-[82vh] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
