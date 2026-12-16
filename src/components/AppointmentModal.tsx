import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Settings,
  Calendar as CalendarIcon,
  Clock,
  ChevronDown,
  Search,
  Check,
  Trash2,
  ShoppingBag,
  Minus
} from 'lucide-react';
import { ErrorPopupToast } from './ErrorPopupToast';
import { StaffAvatar } from './StaffAvatar';
import {
  Appointment,
  AppointmentProductEntry,
  AppointmentServiceEntry,
  AppointmentStatus,
  BlockedTime,
  Client,
  Product,
  Professional,
  ServiceItem
} from '../types/marqei';
import {
  checkAppointmentConflict,
  decodeAppointmentProducts,
  encodeAppointmentProducts,
  encodeAppointmentServices,
  formatMoney,
  resolveAppointmentServices
} from '../utils/marqeiUtils';

interface AppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  services: ServiceItem[];
  products?: Product[];
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  selectedDate: string;
  initialTime?: string;
  preselectedClientId?: string;
  editingAppointment?: Appointment | null;
  hasBusinessAccess?: boolean;
  professionals?: Professional[];
  onSave: (data: {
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
  }) => Promise<void>;
  onOpenNewClient: () => void;
  onOpenManageServices: () => void;
}

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  isOpen,
  onClose,
  clients,
  services,
  products = [],
  appointments,
  blockedTimes,
  selectedDate,
  initialTime,
  preselectedClientId,
  editingAppointment,
  hasBusinessAccess = false,
  professionals = [],
  onSave,
  onOpenNewClient,
  onOpenManageServices
}) => {
  const activeClients = useMemo(() => clients.filter((c) => !c.archived), [clients]);

  const [clientId, setClientId] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [isClientPickerOpen, setIsClientPickerOpen] = useState(false);

  const [selectedServices, setSelectedServices] = useState<AppointmentServiceEntry[]>([]);
  const [isServicePickerOpen, setIsServicePickerOpen] = useState(false);
  const [customServiceName, setCustomServiceName] = useState('');

  const [selectedProducts, setSelectedProducts] = useState<AppointmentProductEntry[]>([]);
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);

  const [date, setDate] = useState(selectedDate);
  const [time, setTime] = useState('14:00');
  const [hours, setHours] = useState<number>(1);
  const [minutes, setMinutes] = useState<number>(0);
  const [value, setValue] = useState('0,00');

  const [repeatAppointment, setRepeatAppointment] = useState(false);
  const [repeatFreqDays, setRepeatFreqDays] = useState(7);
  const [repeatCount, setRepeatCount] = useState(4);

  const [notes, setNotes] = useState('');
  const [selectedProfessionalId, setSelectedProfessionalId] = useState('');
  const [commissionText, setCommissionText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState<'client' | 'service' | 'datetime' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const clientSectionRef = useRef<HTMLDivElement | null>(null);
  const serviceSectionRef = useRef<HTMLDivElement | null>(null);
  const dateTimeSectionRef = useRef<HTMLDivElement | null>(null);

  const activeProfessionals = useMemo(
    () => professionals.filter((p) => p.active),
    [professionals]
  );

  // Quantidade previamente baixada neste agendamento em edição (para validar deltas)
  const previouslyDeductedByProductId = useMemo(() => {
    const map = new Map<string, number>();
    if (editingAppointment?.stockDeducted && editingAppointment.status !== 'cancelado') {
      for (const item of decodeAppointmentProducts(editingAppointment.productsJson)) {
        if (item.productId) {
          map.set(item.productId, (map.get(item.productId) || 0) + item.qty);
        }
      }
    }
    return map;
  }, [editingAppointment]);

  const saleCatalogProducts = useMemo(() => {
    const attachedIds = new Set(selectedProducts.map((p) => p.productId));
    return products
      .filter((p) => (p.forSale && p.qty > 0) || previouslyDeductedByProductId.has(p.id) || attachedIds.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
  }, [products, selectedProducts, previouslyDeductedByProductId]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setErrorField(null);
    setIsClientPickerOpen(false);
    setIsServicePickerOpen(false);
    setIsProductPickerOpen(false);

    if (editingAppointment) {
      setClientId(editingAppointment.clientId);
      const decoded = resolveAppointmentServices(editingAppointment);
      setSelectedServices(decoded);
      setSelectedProducts(decodeAppointmentProducts(editingAppointment.productsJson));
      setDate(editingAppointment.date);
      setTime(editingAppointment.time || '14:00');
      const totalMin = editingAppointment.duration || 30;
      setHours(Math.floor(totalMin / 60));
      setMinutes(totalMin % 60);
      setValue((editingAppointment.value || 0).toFixed(2).replace('.', ','));
      setNotes(editingAppointment.notes || '');
      setSelectedProfessionalId(editingAppointment.professionalId || '');
      if (
        editingAppointment.commissionPercent !== null &&
        editingAppointment.commissionPercent !== undefined
      ) {
        const pct = editingAppointment.commissionPercent;
        setCommissionText(pct % 1 === 0 ? String(pct) : pct.toFixed(1));
      } else {
        setCommissionText('');
      }
      setRepeatAppointment(false);
    } else {
      setClientId(preselectedClientId || '');
      setSelectedServices([]);
      setSelectedProducts([]);
      setDate(selectedDate);
      setTime(initialTime || '14:00');
      setHours(1);
      setMinutes(0);
      setValue('');
      setNotes('');
      setSelectedProfessionalId('');
      setCommissionText('');
      setRepeatAppointment(false);
      setRepeatFreqDays(7);
      setRepeatCount(4);
    }
  }, [isOpen, editingAppointment, preselectedClientId, selectedDate, initialTime]);

  if (!isOpen) return null;

  const selectedClient = clients.find((c) => c.id === clientId);
  const totalDurationMinutes = Math.max(5, hours * 60 + minutes);

  const productsTotal = selectedProducts.reduce(
    (sum, item) => sum + (Number(item.unitPrice) || 0) * Math.max(1, Number(item.qty) || 1),
    0
  );
  const parsedTotalValue = Math.max(
    0,
    parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0
  );
  const estimatedServicesBase = Math.max(0, parsedTotalValue - productsTotal);

  const getMaxAvailableForProduct = (productId: string): number => {
    const catalog = products.find((p) => p.id === productId);
    const catalogQty = catalog ? Math.max(0, catalog.qty) : 0;
    const prevQty = previouslyDeductedByProductId.get(productId) || 0;
    const repeatMultiplier = !editingAppointment && repeatAppointment ? Math.max(2, repeatCount || 1) : 1;
    return Math.floor((catalogQty + prevQty) / repeatMultiplier);
  };

  const quickDurationPills = [
    { label: '30 min', h: 0, m: 30 },
    { label: '45 min', h: 0, m: 45 },
    { label: '1 hora', h: 1, m: 0 },
    { label: '1h 30 min', h: 1, m: 30 },
    { label: '2 horas', h: 2, m: 0 },
    { label: '2h 30 min', h: 2, m: 30 }
  ];

  const allHours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

  const syncTotalsFromServicesAndProducts = (
    srvList: AppointmentServiceEntry[],
    prodList: AppointmentProductEntry[]
  ) => {
    const prodSum = prodList.reduce(
      (s, p) => s + (Number(p.unitPrice) || 0) * Math.max(1, Number(p.qty) || 1),
      0
    );
    if (srvList.length > 0) {
      const srvSum = srvList.reduce((s, item) => s + (item.price || 0), 0);
      const sumDur = srvList.reduce((s, item) => s + (item.durationMinutes || 30), 0);
      setValue((srvSum + prodSum).toFixed(2).replace('.', ','));
      setHours(Math.floor(sumDur / 60));
      setMinutes(sumDur % 60);
    } else if (prodSum > 0) {
      setValue(prodSum.toFixed(2).replace('.', ','));
    }
  };

  const scrollToErrorField = (field: 'client' | 'service' | 'datetime') => {
    const targetRef =
      field === 'client'
        ? clientSectionRef
        : field === 'service'
        ? serviceSectionRef
        : dateTimeSectionRef;
    requestAnimationFrame(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const triggerFieldError = (field: 'client' | 'service' | 'datetime', message: string) => {
    setErrorField(field);
    setErrorMsg(message);
    if (field === 'client' && activeClients.length > 0 && !clientId) {
      setIsClientPickerOpen(true);
    }
    if (field === 'service') {
      setIsServicePickerOpen(true);
    }
    scrollToErrorField(field);
  };

  const handleAddService = (entry: AppointmentServiceEntry) => {
    const next = [...selectedServices, entry];
    setSelectedServices(next);
    syncTotalsFromServicesAndProducts(next, selectedProducts);
    setIsServicePickerOpen(false);
    if (errorField === 'service') {
      setErrorField(null);
      setErrorMsg('');
    }
  };

  const handleRemoveService = (idx: number) => {
    const next = selectedServices.filter((_, i) => i !== idx);
    setSelectedServices(next);
    if (next.length > 0) {
      syncTotalsFromServicesAndProducts(next, selectedProducts);
    }
  };

  const handleUpdateProductQty = (catalogProd: Product, nextQtyRaw: number) => {
    const maxAvail = getMaxAvailableForProduct(catalogProd.id);
    const nextQty = Math.max(0, Math.min(maxAvail, nextQtyRaw));
    const existingIdx = selectedProducts.findIndex((p) => p.productId === catalogProd.id);
    const oldProductsTotal = selectedProducts.reduce(
      (s, p) => s + (p.unitPrice || 0) * Math.max(1, p.qty || 1),
      0
    );

    let nextList: AppointmentProductEntry[];
    if (nextQty <= 0) {
      nextList = selectedProducts.filter((p) => p.productId !== catalogProd.id);
    } else if (existingIdx >= 0) {
      nextList = selectedProducts.map((p, idx) =>
        idx === existingIdx ? { ...p, qty: nextQty, unitPrice: catalogProd.price || p.unitPrice } : p
      );
    } else {
      nextList = [
        ...selectedProducts,
        {
          productId: catalogProd.id,
          name: catalogProd.name,
          unitPrice: catalogProd.price || 0,
          qty: nextQty
        }
      ];
    }

    setSelectedProducts(nextList);
    const nextProductsTotal = nextList.reduce(
      (s, p) => s + (p.unitPrice || 0) * Math.max(1, p.qty || 1),
      0
    );
    const delta = nextProductsTotal - oldProductsTotal;
    const currentParsed = parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0;
    const nextVal = Math.max(0, currentParsed + delta);
    setValue(nextVal > 0 ? nextVal.toFixed(2).replace('.', ',') : '');
  };

  const handleRemoveAttachedProduct = (productId: string) => {
    const target = selectedProducts.find((p) => p.productId === productId);
    if (!target) return;
    const removedVal = (target.unitPrice || 0) * Math.max(1, target.qty || 1);
    const nextList = selectedProducts.filter((p) => p.productId !== productId);
    setSelectedProducts(nextList);
    const currentParsed = parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0;
    const nextVal = Math.max(0, currentParsed - removedVal);
    setValue(nextVal > 0 ? nextVal.toFixed(2).replace('.', ',') : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setErrorField(null);

    if (!clientId) {
      triggerFieldError(
        'client',
        activeClients.length === 0
          ? 'Cadastre um cliente antes de agendar.'
          : 'Selecione um cliente antes de agendar.'
      );
      return;
    }

    const finalClientId = clientId;
    const chosenClientObj = clients.find((c) => c.id === finalClientId);
    if (!editingAppointment && chosenClientObj?.archived) {
      triggerFieldError(
        'client',
        'Cliente arquivado. Restaure o cliente antes de criar um novo agendamento.'
      );
      return;
    }

    if (selectedServices.length === 0 && !customServiceName.trim()) {
      triggerFieldError('service', 'Selecione ao menos um serviço.');
      return;
    }

    if (!date || !time) {
      triggerFieldError('datetime', 'Informe a data e o horário do agendamento.');
      return;
    }

    // Valida estoque dos produtos vinculados
    const sessionsToSave = !editingAppointment && repeatAppointment ? Math.max(2, Math.min(24, repeatCount || 4)) : 1;
    for (const attached of selectedProducts) {
      const catalog = products.find((p) => p.id === attached.productId);
      const prevQty = previouslyDeductedByProductId.get(attached.productId) || 0;
      const availableTotal = (catalog?.qty ?? 0) + prevQty;
      const neededTotal = attached.qty * sessionsToSave;
      if (neededTotal > availableTotal) {
        setErrorMsg(
          `Estoque insuficiente para ${attached.name}. Disponível: ${availableTotal} un.`
        );
        return;
      }
    }

    const entries: AppointmentServiceEntry[] =
      selectedServices.length > 0
        ? selectedServices
        : [
            {
              serviceId: '',
              name: customServiceName.trim(),
              price: Math.max(0, (parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0) - productsTotal),
              durationMinutes: totalDurationMinutes
            }
          ];

    const serviceJoined = entries.map((s) => s.name).join(' + ');
    const servicesJson = encodeAppointmentServices(entries);
    const productsJson = encodeAppointmentProducts(selectedProducts);
    const parsedValue = Math.max(0, parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0);

    const conflict = checkAppointmentConflict(
      date,
      time,
      totalDurationMinutes,
      appointments,
      blockedTimes,
      clients,
      editingAppointment?.id,
      selectedProfessionalId || null
    );
    if (conflict) {
      triggerFieldError('datetime', conflict);
      return;
    }

    const fallbackClientName =
      chosenClientObj?.name ||
      editingAppointment?.clientNameSnapshot ||
      editingAppointment?.clientName ||
      'Cliente';

    const selectedProf = selectedProfessionalId
      ? professionals.find((p) => p.id === selectedProfessionalId)
      : undefined;
    const resolvedProfName =
      selectedProf?.name ||
      (selectedProfessionalId && editingAppointment?.professionalId === selectedProfessionalId
        ? editingAppointment.professionalNameSnapshot || ''
        : '');
    const parsedCommission = selectedProfessionalId
      ? Math.min(100, Math.max(0, parseFloat(commissionText.replace(',', '.')) || 0))
      : null;

    setIsSubmitting(true);
    try {
      await onSave({
        id: editingAppointment?.id,
        clientId: finalClientId,
        clientName: fallbackClientName,
        clientPhone: chosenClientObj?.phone || editingAppointment?.clientPhone || '',
        service: serviceJoined,
        servicesJson,
        productsJson,
        productsTotal,
        stockDeducted: selectedProducts.length > 0,
        date,
        time,
        duration: totalDurationMinutes,
        value: parsedValue,
        status: editingAppointment?.status || 'agendado',
        notes: notes.trim(),
        repeat: !editingAppointment && repeatAppointment,
        repeatFreqDays,
        repeatCount,
        professionalId: selectedProfessionalId || null,
        professionalNameSnapshot: resolvedProfName,
        commissionPercent: parsedCommission
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o agendamento.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast
        message={errorMsg}
        actionLabel={errorField ? 'Ir para o campo' : undefined}
        onAction={errorField ? () => scrollToErrorField(errorField) : undefined}
        onClose={() => setErrorMsg('')}
      />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-20 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0F0F12] tracking-tight">
            {editingAppointment ? 'Editar agendamento' : 'Novo agendamento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* 1. CLIENTE */}
          <div ref={clientSectionRef}>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                errorField === 'client' ? 'text-[#C62828]' : 'text-[#26262E]'
              }`}
            >
              Cliente {errorField === 'client' && '· Obrigatório'}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsClientPickerOpen(!isClientPickerOpen)}
                className={`flex-1 bg-white rounded-2xl px-4 py-3.5 flex items-center justify-between text-sm cursor-pointer transition text-left ${
                  errorField === 'client'
                    ? 'border-2 border-[#C62828] ring-2 ring-[#C62828]/15'
                    : 'border border-[#D6D6DC] hover:border-[#FF7A1A]'
                }`}
              >
                <span
                  className={
                    selectedClient || editingAppointment?.clientNameSnapshot || editingAppointment?.clientName
                      ? 'font-semibold text-[#0F0F12]'
                      : 'text-[#4A4A56]'
                  }
                >
                  {selectedClient
                    ? selectedClient.name
                    : editingAppointment?.clientNameSnapshot ||
                      editingAppointment?.clientName ||
                      'Selecione um cliente'}
                </span>
                <ChevronDown className="w-4 h-4 text-[#4A4A56]" />
              </button>

              <button
                type="button"
                onClick={onOpenNewClient}
                className="w-12 h-12 rounded-2xl bg-[#F6F6F8] hover:bg-gray-200 border border-[#D6D6DC] text-[#0F0F12] flex items-center justify-center transition cursor-pointer shrink-0"
                title="Cadastrar Novo Cliente"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {isClientPickerOpen && (
            <div className="bg-[#F6F6F8] p-4 rounded-2xl border border-[#D6D6DC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F0F12]">Escolha o cliente</span>
                <button
                  type="button"
                  onClick={() => setIsClientPickerOpen(false)}
                  className="text-xs text-[#4A4A56] hover:text-[#0F0F12] font-semibold cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#4A4A56] absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar por nome ou WhatsApp..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl pl-9 pr-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-gray-100 bg-white rounded-xl border border-[#D6D6DC]">
                {activeClients
                  .filter(
                    (c) =>
                      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
                      (c.phone || '').includes(clientSearch)
                  )
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setClientId(c.id);
                        setIsClientPickerOpen(false);
                        if (errorField === 'client') {
                          setErrorField(null);
                          setErrorMsg('');
                        }
                      }}
                      className="w-full p-3 flex items-center justify-between hover:bg-[#FFF0E2]/50 cursor-pointer transition text-left text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#0F0F12]">{c.name}</p>
                        <p className="text-[11px] text-[#4A4A56] tabular-nums">{c.phone}</p>
                      </div>
                      {clientId === c.id && <Check className="w-4 h-4 text-[#FF7A1A]" />}
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* 2. SERVIÇOS DO AGENDAMENTO */}
          <div
            ref={serviceSectionRef}
            className={`rounded-2xl p-4 bg-white space-y-2.5 transition ${
              errorField === 'service'
                ? 'border-2 border-[#C62828] ring-2 ring-[#C62828]/15'
                : 'border border-[#D6D6DC]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-semibold ${
                  errorField === 'service' ? 'text-[#C62828]' : 'text-[#0F0F12]'
                }`}
              >
                Serviços do agendamento {errorField === 'service' && '· Selecione ao menos 1'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenManageServices();
                }}
                className="text-xs text-[#D95500] font-semibold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Gerenciar serviços</span>
              </button>
            </div>

            {selectedServices.length === 0 ? (
              <p className={`text-xs ${errorField === 'service' ? 'text-[#C62828] font-medium' : 'text-[#4A4A56]'}`}>
                Selecione um serviço (toque abaixo para escolher)
              </p>
            ) : (
              <div className="space-y-1.5">
                {selectedServices.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between bg-[#FFF0E2]/60 border border-[#FF7A1A]/30 rounded-xl px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#0F0F12]">{item.name}</p>
                      <p className="text-[11px] text-[#4A4A56] tabular-nums">
                        {item.durationMinutes} min · {formatMoney(item.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveService(idx)}
                      className="p-1.5 text-[#C62828] hover:bg-white rounded-lg cursor-pointer"
                      title="Remover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsServicePickerOpen(!isServicePickerOpen)}
              className="w-full py-3 px-4 border border-[#FF7A1A] rounded-xl text-[#D95500] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#FFF0E2]/50 transition cursor-pointer"
            >
              <span>+ Selecionar serviço</span>
            </button>
          </div>

          {isServicePickerOpen && (
            <div className="bg-[#FFF0E2]/50 p-4 rounded-2xl border border-[#FF7A1A]/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F0F12]">Adicionar Serviço</span>
                <button
                  type="button"
                  onClick={() => setIsServicePickerOpen(false)}
                  className="text-xs text-[#4A4A56] hover:text-[#0F0F12] font-semibold cursor-pointer"
                >
                  Fechar
                </button>
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {services.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      handleAddService({
                        serviceId: s.id,
                        name: s.name,
                        price: s.price,
                        durationMinutes: s.durationMinutes || s.duration || 30
                      })
                    }
                    className="w-full p-2.5 bg-white border border-[#D6D6DC] rounded-xl flex items-center justify-between hover:bg-[#FFF0E2] cursor-pointer transition text-left text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#0F0F12]">{s.name}</p>
                      <p className="text-[11px] text-[#4A4A56] tabular-nums">
                        {s.durationMinutes || s.duration || 30} min
                      </p>
                    </div>
                    <span className="font-bold text-[#D95500] tabular-nums">{formatMoney(s.price)}</span>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#FF7A1A]/20">
                <p className="text-[11px] font-semibold text-[#26262E] mb-1">
                  Ou digite um procedimento avulso:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: Plástica dos pés, Unha em gel..."
                    value={customServiceName}
                    onChange={(e) => setCustomServiceName(e.target.value)}
                    className="flex-1 bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (customServiceName.trim()) {
                        handleAddService({
                          serviceId: '',
                          name: customServiceName.trim(),
                          price: Math.max(
                            0,
                            (parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0) - productsTotal
                          ),
                          durationMinutes: totalDurationMinutes
                        });
                        setCustomServiceName('');
                      }
                    }}
                    className="px-3 py-2 bg-[#FF7A1A] text-white rounded-xl text-xs font-bold hover:bg-[#D95500] cursor-pointer"
                  >
                    Adicionar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 2B. PRODUTOS ANEXADOS (OPCIONAL) */}
          {(saleCatalogProducts.length > 0 || selectedProducts.length > 0) && (
            <div className="rounded-2xl p-4 bg-white border border-[#D6D6DC] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0F0F12] inline-flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-[#FF7A1A]" />
                  <span>Produtos vendidos junto (opcional)</span>
                </span>
                {productsTotal > 0 && (
                  <span className="text-xs font-bold text-[#0F7838] tabular-nums">
                    + {formatMoney(productsTotal)}
                  </span>
                )}
              </div>

              {selectedProducts.length > 0 && (
                <div className="space-y-1.5">
                  {selectedProducts.map((item) => {
                    const catalog = products.find((p) => p.id === item.productId);
                    const maxAvail = getMaxAvailableForProduct(item.productId);
                    return (
                      <div
                        key={item.productId}
                        className="flex items-center justify-between gap-2 bg-[#E5F7EC]/55 border border-[#0F7838]/25 rounded-xl px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#0F0F12] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#4A4A56] tabular-nums">
                            {item.qty}× {formatMoney(item.unitPrice)} ={' '}
                            <span className="font-bold text-[#0F7838]">
                              {formatMoney(item.unitPrice * item.qty)}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {catalog && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUpdateProductQty(catalog, item.qty - 1)}
                                className="w-7 h-7 rounded-lg bg-white border border-[#D6D6DC] flex items-center justify-center text-[#0F0F12] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={item.qty >= maxAvail}
                                onClick={() => handleUpdateProductQty(catalog, item.qty + 1)}
                                className="w-7 h-7 rounded-lg bg-white border border-[#D6D6DC] flex items-center justify-center text-[#0F0F12] disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachedProduct(item.productId)}
                            className="p-1.5 text-[#C62828] hover:bg-white rounded-lg cursor-pointer"
                            title="Remover produto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsProductPickerOpen((o) => !o)}
                className="w-full py-2.5 px-4 border border-[#0F7838]/40 rounded-xl text-[#0F7838] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#E5F7EC]/50 transition cursor-pointer"
              >
                <span>
                  {isProductPickerOpen ? 'Fechar catálogo de produtos' : '+ Anexar produto do estoque'}
                </span>
              </button>

              {isProductPickerOpen && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pt-1">
                  {saleCatalogProducts.map((prod) => {
                    const currentEntry = selectedProducts.find((p) => p.productId === prod.id);
                    const selectedQty = currentEntry?.qty || 0;
                    const maxAvail = getMaxAvailableForProduct(prod.id);
                    return (
                      <div
                        key={prod.id}
                        className="p-2.5 bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F0F12] truncate">{prod.name}</p>
                          <p className="text-[11px] text-[#4A4A56] tabular-nums">
                            {formatMoney(prod.price)} · Disp: {maxAvail} un
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={selectedQty <= 0}
                            onClick={() => handleUpdateProductQty(prod, selectedQty - 1)}
                            className="w-7 h-7 rounded-lg bg-white border border-[#D6D6DC] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-bold tabular-nums">{selectedQty}</span>
                          <button
                            type="button"
                            disabled={selectedQty >= maxAvail}
                            onClick={() => handleUpdateProductQty(prod, selectedQty + 1)}
                            className="w-7 h-7 rounded-lg bg-[#0F7838] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. DATA E HORA */}
          <div ref={dateTimeSectionRef}>
            <h3
              className={`text-xs font-semibold mb-2 ${
                errorField === 'datetime' ? 'text-[#C62828]' : 'text-[#26262E]'
              }`}
            >
              Quando será o serviço? {errorField === 'datetime' && '· Ajuste data/horário'}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div
                className={`bg-white rounded-2xl p-3.5 transition ${
                  errorField === 'datetime'
                    ? 'border-2 border-[#C62828] ring-2 ring-[#C62828]/15'
                    : 'border border-[#D6D6DC]'
                }`}
              >
                <p className="text-[11px] font-medium text-[#4A4A56] mb-1">Data (DIA/MÊS/ANO)</p>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-[#FF7A1A] shrink-0" />
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      if (errorField === 'datetime') {
                        setErrorField(null);
                        setErrorMsg('');
                      }
                    }}
                    className="w-full text-xs font-bold text-[#0F0F12] bg-transparent focus:outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div
                className={`bg-white rounded-2xl p-3.5 transition ${
                  errorField === 'datetime'
                    ? 'border-2 border-[#C62828] ring-2 ring-[#C62828]/15'
                    : 'border border-[#D6D6DC]'
                }`}
              >
                <p className="text-[11px] font-medium text-[#4A4A56] mb-1">Hora (24h)</p>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#FF7A1A] shrink-0" />
                  <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => {
                      setTime(e.target.value);
                      if (errorField === 'datetime') {
                        setErrorField(null);
                        setErrorMsg('');
                      }
                    }}
                    className="w-full text-xs font-bold text-[#0F0F12] bg-transparent focus:outline-none cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="mt-3">
              <p className="text-xs text-[#26262E] font-medium mb-1.5">Horários do dia (00h às 23h):</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
                {allHours.map((slot) => {
                  const isSelected = time === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setTime(slot);
                        if (errorField === 'datetime') {
                          setErrorField(null);
                          setErrorMsg('');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer tabular-nums ${
                        isSelected
                          ? 'bg-[#FF7A1A] text-white'
                          : 'bg-[#F6F6F8] text-[#26262E] hover:bg-gray-200'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. DURAÇÃO */}
          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-2">Duração do serviço</label>

            <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none">
              {quickDurationPills.map((pill) => {
                const isSelected = hours === pill.h && minutes === pill.m;
                return (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => {
                      setHours(pill.h);
                      setMinutes(pill.m);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF7A1A] text-white'
                        : 'bg-[#F6F6F8] text-[#26262E] hover:bg-gray-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-1">
              <div className="border border-[#D6D6DC] rounded-2xl px-4 py-2.5 bg-white">
                <span className="text-[10px] text-[#4A4A56] block font-medium">Horas (h)</span>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={hours}
                  onChange={(e) => setHours(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full text-sm font-semibold text-[#0F0F12] bg-transparent focus:outline-none tabular-nums"
                />
              </div>

              <div className="border border-[#D6D6DC] rounded-2xl px-4 py-2.5 bg-white">
                <span className="text-[10px] text-[#4A4A56] block font-medium">Minutos (min)</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  step="5"
                  value={minutes}
                  onChange={(e) => setMinutes(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full text-sm font-semibold text-[#0F0F12] bg-transparent focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <p className="text-xs text-[#D95500] font-semibold mt-1.5 tabular-nums">
              Tempo total: {hours > 0 ? `${hours} hora${hours > 1 ? 's' : ''} ` : ''}
              {minutes > 0 ? `${minutes} min ` : ''}({totalDurationMinutes} min)
            </p>
          </div>

          {/* 5. VALOR TOTAL */}
          <div>
            <div className="border border-[#D6D6DC] rounded-2xl px-4 py-3 bg-white">
              <span className="text-[10px] text-[#4A4A56] block font-medium">
                {productsTotal > 0 ? 'Valor Total (Serviços + Produtos R$)' : 'Valor Total (R$)'}
              </span>
              <input
                type="text"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="0,00"
                className="w-full text-sm font-bold text-[#0F0F12] bg-transparent focus:outline-none mt-0.5 tabular-nums"
              />
              {productsTotal > 0 && (
                <p className="text-[11px] text-[#4A4A56] mt-1 tabular-nums">
                  Serviços: {formatMoney(estimatedServicesBase)} · Produtos:{' '}
                  {formatMoney(productsTotal)}
                </p>
              )}
            </div>
          </div>

          {/* 5B. PROFISSIONAL E COMISSÃO (Plano Business) */}
          {hasBusinessAccess &&
            (activeProfessionals.length > 0 || Boolean(editingAppointment?.professionalId)) && (
              <div className="border border-[#D6D6DC] rounded-2xl p-4 bg-[#F6F6F8]/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F0F12]">Profissional e Comissão</span>
                  <span className="text-[10px] font-bold uppercase text-blue-700">Business</span>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProfessionalId('');
                      setCommissionText('');
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                      !selectedProfessionalId
                        ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                        : 'bg-white text-[#26262E] border-[#D6D6DC]'
                    }`}
                  >
                    Sem profissional
                  </button>

                  {activeProfessionals.map((prof) => {
                    const isSelected = selectedProfessionalId === prof.id;
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => {
                          setSelectedProfessionalId(prof.id);
                          setCommissionText(
                            prof.commissionPercent % 1 === 0
                              ? String(prof.commissionPercent)
                              : prof.commissionPercent.toFixed(1)
                          );
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                            : 'bg-white text-[#26262E] border-[#D6D6DC] hover:bg-gray-50'
                        }`}
                      >
                        <StaffAvatar
                          name={prof.name}
                          photoBase64={prof.photoBase64}
                          colorHex={prof.colorHex}
                          size="xs"
                        />
                        <span>{prof.name}</span>
                      </button>
                    );
                  })}

                  {editingAppointment?.professionalId &&
                    !activeProfessionals.some((p) => p.id === editingAppointment.professionalId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProfessionalId(editingAppointment.professionalId || '');
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                          selectedProfessionalId === editingAppointment.professionalId
                            ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                            : 'bg-white text-[#26262E] border-[#D6D6DC]'
                        }`}
                      >
                        <StaffAvatar
                          name={editingAppointment.professionalNameSnapshot || 'P'}
                          colorHex="#64748B"
                          size="xs"
                        />
                        <span>{editingAppointment.professionalNameSnapshot || 'Profissional anterior'}</span>
                      </button>
                    )}
                </div>

                {selectedProfessionalId && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs font-semibold text-[#26262E]">Comissão (%):</label>
                        <input
                          type="text"
                          value={commissionText}
                          onChange={(e) =>
                            setCommissionText(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5))
                          }
                          placeholder="0"
                          className="w-20 bg-white border border-[#D6D6DC] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] tabular-nums"
                        />
                      </div>
                      <span className="text-xs font-bold text-[#D95500] tabular-nums">
                        Comissão estimada:{' '}
                        {formatMoney(
                          (estimatedServicesBase *
                            Math.min(100, Math.max(0, parseFloat(commissionText.replace(',', '.')) || 0))) /
                            100
                        )}
                      </span>
                    </div>
                    {productsTotal > 0 && (
                      <p className="text-[11px] text-[#4A4A56]">
                        Comissão calculada apenas sobre os serviços ({formatMoney(estimatedServicesBase)}).
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

          {/* 6. REPETIR AGENDAMENTO (apenas criação) */}
          {!editingAppointment && (
            <div className="space-y-3">
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-xs font-semibold text-[#0F0F12]">Repetir este agendamento</p>
                  <p className="text-[11px] text-[#4A4A56]">Cria os próximos horários automaticamente</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRepeatAppointment(!repeatAppointment)}
                  className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                    repeatAppointment ? 'bg-[#FF7A1A]' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                      repeatAppointment ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              {repeatAppointment && (
                <div className="grid grid-cols-2 gap-3 bg-[#FFF0E2]/50 p-3 rounded-2xl border border-[#FF7A1A]/30">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#26262E] mb-1">
                      A cada quantos dias?
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={repeatFreqDays}
                      onChange={(e) => setRepeatFreqDays(Math.max(1, parseInt(e.target.value, 10) || 7))}
                      className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs font-bold text-[#0F0F12] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#26262E] mb-1">
                      Total de sessões
                    </label>
                    <input
                      type="number"
                      min="2"
                      max="24"
                      value={repeatCount}
                      onChange={(e) => setRepeatCount(Math.max(2, parseInt(e.target.value, 10) || 4))}
                      className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs font-bold text-[#0F0F12] tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 7. OBSERVAÇÕES */}
          <div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observações (opcional)"
              className="w-full bg-white border border-[#D6D6DC] rounded-2xl p-4 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting
              ? 'Salvando...'
              : editingAppointment
              ? 'Salvar Alterações'
              : 'Salvar Agendamento'}
          </button>
        </form>
      </div>
    </div>
  );
};
