import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Users,
  Plus,
  Pencil,
  Link as LinkIcon,
  Phone,
  Percent,
  Check,
  Trash2,
  ArrowLeft,
  AtSign,
  Camera,
  Upload,
  Crop
} from 'lucide-react';
import { Professional } from '../types/marqei';
import {
  cropImageSrcToSquareBase64,
  IMAGE_LIMITS,
  PROFESSIONAL_PALETTE_HEX,
  readImageFileAsEditableDataUrl,
  resolveBusinessLogoSrc
} from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';
import { CircularPhotoCropDialog, CropSourceImage } from './CircularPhotoCropDialog';
import { StaffAvatar } from './StaffAvatar';

interface EquipeModalProps {
  isOpen: boolean;
  onClose: () => void;
  professionals: Professional[];
  initialFormMode?: 'list' | 'create' | 'edit';
  initialProfessional?: Professional | null;
  onSaveProfessional: (data: {
    id?: string;
    name: string;
    specialty: string;
    phone: string;
    email: string;
    colorHex: string;
    commissionPercent: number;
    active: boolean;
    availableOnline: boolean;
    photoBase64?: string;
  }) => Promise<void>;
  onDeleteProfessional: (id: string) => Promise<void>;
}

const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const EquipeModal: React.FC<EquipeModalProps> = ({
  isOpen,
  onClose,
  professionals,
  initialFormMode = 'list',
  initialProfessional = null,
  onSaveProfessional,
  onDeleteProfessional
}) => {
  const [editingProf, setEditingProf] = useState<Professional | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [colorHex, setColorHex] = useState(PROFESSIONAL_PALETTE_HEX[0]);
  const [commissionText, setCommissionText] = useState('0');
  const [active, setActive] = useState(true);
  const [availableOnline, setAvailableOnline] = useState(true);
  const [photoBase64, setPhotoBase64] = useState('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [cropSource, setCropSource] = useState<CropSourceImage | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState<'name' | 'email' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialFormMode === 'create') {
      setEditingProf(null);
      setName('');
      setSpecialty('');
      setPhone('');
      setEmail('');
      setColorHex(PROFESSIONAL_PALETTE_HEX[professionals.length % PROFESSIONAL_PALETTE_HEX.length]);
      setCommissionText('0');
      setActive(true);
      setAvailableOnline(true);
      setPhotoBase64('');
      setErrorMsg('');
      setErrorField(null);
      setConfirmDeleteId(null);
      setIsFormOpen(true);
    } else if (initialFormMode === 'edit' && initialProfessional) {
      setEditingProf(initialProfessional);
      setName(initialProfessional.name);
      setSpecialty(initialProfessional.specialty || '');
      setPhone(initialProfessional.phone || '');
      setEmail((initialProfessional.email || '').trim().toLowerCase());
      setColorHex(initialProfessional.colorHex || PROFESSIONAL_PALETTE_HEX[0]);
      setCommissionText(
        initialProfessional.commissionPercent % 1 === 0
          ? String(initialProfessional.commissionPercent)
          : initialProfessional.commissionPercent.toFixed(1)
      );
      setActive(initialProfessional.active);
      setAvailableOnline(initialProfessional.availableOnline);
      setPhotoBase64(initialProfessional.photoBase64 || '');
      setErrorMsg('');
      setErrorField(null);
      setConfirmDeleteId(null);
      setIsFormOpen(true);
    } else {
      setIsFormOpen(false);
      setEditingProf(null);
      setPhotoBase64('');
      setErrorMsg('');
      setErrorField(null);
      setConfirmDeleteId(null);
    }
  }, [isOpen, initialFormMode, initialProfessional]);

  if (!isOpen) return null;

  const sortedProfessionals = [...professionals].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  });

  const openCreateForm = () => {
    setEditingProf(null);
    setName('');
    setSpecialty('');
    setPhone('');
    setEmail('');
    setColorHex(PROFESSIONAL_PALETTE_HEX[professionals.length % PROFESSIONAL_PALETTE_HEX.length]);
    setCommissionText('0');
    setActive(true);
    setAvailableOnline(true);
    setPhotoBase64('');
    setErrorMsg('');
    setErrorField(null);
    setConfirmDeleteId(null);
    setIsFormOpen(true);
  };

  const openEditForm = (prof: Professional) => {
    setEditingProf(prof);
    setName(prof.name);
    setSpecialty(prof.specialty || '');
    setPhone(prof.phone || '');
    setEmail((prof.email || '').trim().toLowerCase());
    setColorHex(prof.colorHex || PROFESSIONAL_PALETTE_HEX[0]);
    setCommissionText(
      prof.commissionPercent % 1 === 0
        ? String(prof.commissionPercent)
        : prof.commissionPercent.toFixed(1)
    );
    setActive(prof.active);
    setAvailableOnline(prof.availableOnline);
    setPhotoBase64(prof.photoBase64 || '');
    setErrorMsg('');
    setErrorField(null);
    setConfirmDeleteId(null);
    setIsFormOpen(true);
  };

  const openCircularCropperWithSrc = (src: string) => {
    const img = new Image();
    img.onload = () => {
      setCropSource({
        src,
        naturalWidth: Math.max(1, img.naturalWidth || img.width),
        naturalHeight: Math.max(1, img.naturalHeight || img.height)
      });
    };
    img.onerror = () => {
      setErrorMsg('Não foi possível abrir o recorte circular para esta foto.');
    };
    img.src = src;
  };

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setIsProcessingPhoto(true);
    try {
      const editableDataUrl = await readImageFileAsEditableDataUrl(file, 1280);
      openCircularCropperWithSrc(editableDataUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a foto do profissional.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleConfirmCircularCrop = async (
    zoom: number,
    panNormX: number,
    panNormY: number
  ) => {
    if (!cropSource) return;
    const targetSrc = cropSource.src;
    setCropSource(null);
    setIsProcessingPhoto(true);
    setErrorMsg('');
    try {
      const optimized = await cropImageSrcToSquareBase64(targetSrc, {
        zoom,
        panNormX,
        panNormY,
        targetSize: IMAGE_LIMITS.STAFF_PHOTO_SIZE,
        maxEncodedBytes: IMAGE_LIMITS.THUMBNAIL_MAX_BYTES
      });
      setPhotoBase64(optimized);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível otimizar a foto recortada.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Informe o nome do profissional.');
      setErrorField('name');
      nameInputRef.current?.focus();
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
      setErrorMsg('Informe um e-mail válido do Google.');
      setErrorField('email');
      emailInputRef.current?.focus();
      return;
    }

    if (cleanEmail) {
      const duplicate = professionals.find(
        (p) =>
          p.id !== editingProf?.id &&
          (p.email || '').trim().toLowerCase() === cleanEmail
      );
      if (duplicate) {
        setErrorMsg(`Este e-mail já está vinculado a ${duplicate.name}.`);
        setErrorField('email');
        emailInputRef.current?.focus();
        return;
      }
    }

    const pct = Math.min(100, Math.max(0, parseFloat(commissionText.replace(',', '.')) || 0));
    setIsSaving(true);
    setErrorMsg('');
    setErrorField(null);
    try {
      await onSaveProfessional({
        id: editingProf?.id,
        name: trimmed,
        specialty: specialty.trim(),
        phone: phone.trim(),
        email: cleanEmail,
        colorHex,
        commissionPercent: pct,
        active,
        availableOnline,
        photoBase64
      });
      setIsFormOpen(false);
      setEditingProf(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o profissional. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast
        message={errorMsg}
        onClose={() => {
          setErrorMsg('');
          setErrorField(null);
        }}
      />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {isFormOpen ? (
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-gray-200 flex items-center justify-center text-[#0F0F12] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0F0F12] truncate">
                {isFormOpen
                  ? editingProf
                    ? 'Editar profissional'
                    : 'Novo profissional'
                  : 'Equipe e Profissionais'}
              </h2>
              <p className="text-xs text-[#4A4A56] truncate">
                {isFormOpen
                  ? 'Cor na agenda, comissão, e-mail e link público'
                  : `${professionals.filter((p) => p.active).length} ativo(s) · Plano Business`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!isFormOpen && (
              <button
                type="button"
                onClick={openCreateForm}
                className="min-h-[40px] min-w-[40px] rounded-full text-[#D95500] hover:bg-[#FFF0E2] flex items-center justify-center cursor-pointer"
                title="Adicionar profissional"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {!isFormOpen ? (
            <>
              <div className="p-3.5 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/70 text-xs text-[#4A4A56] leading-relaxed">
                Cadastre cada profissional da sua equipe com cor na agenda, comissão padrão (%) e o e-mail do Google para acesso individual ao Modo Equipe.
              </div>

              {sortedProfessionals.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white border border-[#D6D6DC] text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center mx-auto">
                    <Users className="w-7 h-7" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0F0F12]">Nenhum profissional cadastrado</h3>
                  <p className="text-xs text-[#4A4A56]">
                    Adicione sua equipe para dividir horários na agenda e acompanhar comissões no financeiro.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="w-full min-h-[46px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Cadastrar primeiro profissional</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedProfessionals.map((prof) => {
                    const color = prof.colorHex || '#FF6B00';
                    const cleanEmail = (prof.email || '').trim();
                    return (
                      <div
                        key={prof.id}
                        onClick={() => openEditForm(prof)}
                        className={`p-3.5 rounded-2xl border border-[#D6D6DC] flex items-center gap-3 transition cursor-pointer hover:border-[#FF7A1A]/60 ${
                          prof.active ? 'bg-white' : 'bg-[#F6F6F8] opacity-80'
                        }`}
                      >
                        <StaffAvatar
                          name={prof.name}
                          photoBase64={prof.photoBase64}
                          colorHex={color}
                          size="md"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-sm text-[#0F0F12] truncate">{prof.name}</p>
                            {!prof.active && (
                              <span className="text-[10px] font-bold text-[#4A4A56] uppercase">
                                Inativo
                              </span>
                            )}
                          </div>
                          {prof.specialty && (
                            <p className="text-xs text-[#4A4A56] truncate">{prof.specialty}</p>
                          )}
                          <div className="flex items-center flex-wrap gap-2.5 mt-1 text-[11px] font-semibold">
                            <span className="text-[#D95500] inline-flex items-center gap-1 tabular-nums">
                              <Percent className="w-3 h-3" />
                              {prof.commissionPercent.toFixed(0)}% comissão
                            </span>
                            {prof.availableOnline && prof.active && (
                              <span className="text-[#0F7838] inline-flex items-center gap-1">
                                <LinkIcon className="w-3 h-3" />
                                No Link
                              </span>
                            )}
                            {prof.phone && (
                              <span className="text-[#4A4A56] inline-flex items-center gap-1 tabular-nums">
                                <Phone className="w-3 h-3" />
                                {prof.phone}
                              </span>
                            )}
                          </div>
                          {cleanEmail && (
                            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#DBEAFE] text-[#1D4ED8] text-[10.5px] font-semibold max-w-full">
                              <AtSign className="w-3 h-3 shrink-0" />
                              <span className="truncate">Login: {cleanEmail}</span>
                            </div>
                          )}
                        </div>

                        <Pencil className="w-4 h-4 text-[#4A4A56] shrink-0" />
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="w-full min-h-[46px] mt-2 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar profissional</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <form noValidate onSubmit={handleSave} className="space-y-4">
              {/* Foto opcional do profissional com recorte circular */}
              <div className="p-3.5 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/80 flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={isProcessingPhoto}
                  className="w-14 h-14 rounded-full bg-white border-2 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer"
                  style={{ borderColor: colorHex }}
                  title="Foto do profissional (opcional)"
                >
                  {isProcessingPhoto ? (
                    <div className="w-5 h-5 rounded-full border-2 border-[#FF7A1A] border-t-transparent animate-spin" />
                  ) : resolveBusinessLogoSrc(photoBase64) ? (
                    <img
                      src={resolveBusinessLogoSrc(photoBase64)}
                      alt={name || 'Profissional'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-5 h-5 text-[#4A4A56]" />
                  )}
                </button>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs font-bold text-[#0F0F12]">Foto do profissional (opcional)</p>
                  <p className="text-[11px] text-[#4A4A56]">
                    Recorte circular exibido no painel e no link público.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isProcessingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#D6D6DC] text-[11px] font-bold text-[#0F0F12] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3 h-3 text-[#FF7A1A]" />
                      <span>{isProcessingPhoto ? 'Carregando...' : photoBase64 ? 'Trocar' : 'Escolher'}</span>
                    </button>
                    {resolveBusinessLogoSrc(photoBase64) && (
                      <>
                        <button
                          type="button"
                          disabled={isProcessingPhoto}
                          onClick={() => openCircularCropperWithSrc(resolveBusinessLogoSrc(photoBase64))}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#FF7A1A]/70 text-[11px] font-bold text-[#D95500] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Crop className="w-3 h-3" />
                          <span>Ajustar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPhotoBase64('')}
                          className="px-2.5 py-1 rounded-lg bg-[#FDE8E8] text-[#C62828] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remover</span>
                        </button>
                      </>
                    )}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleSelectPhoto}
                    className="sr-only"
                  />
                </div>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold mb-1 ${
                    errorField === 'name' ? 'text-[#C62828]' : 'text-[#26262E]'
                  }`}
                >
                  Nome do profissional *
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorField === 'name') {
                      setErrorMsg('');
                      setErrorField(null);
                    }
                  }}
                  placeholder="Ex: Ana Paula, Juliana..."
                  className={`w-full bg-white rounded-xl px-3.5 py-2.5 text-sm text-[#0F0F12] focus:outline-none ${
                    errorField === 'name'
                      ? 'border-2 border-[#C62828]'
                      : 'border border-[#D6D6DC] focus:border-[#FF7A1A]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#26262E] mb-1">
                    Especialidade (opcional)
                  </label>
                  <input
                    type="text"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Ex: Manicure, Designer..."
                    className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3.5 py-2.5 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#26262E] mb-1">
                    WhatsApp / Telefone
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3.5 py-2.5 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  className={`block text-xs font-semibold mb-1 ${
                    errorField === 'email' ? 'text-[#C62828]' : 'text-[#26262E]'
                  }`}
                >
                  E-mail do Google (Login no Modo Equipe)
                </label>
                <input
                  ref={emailInputRef}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value.replace(/\s+/g, '').slice(0, 120));
                    if (errorField === 'email') {
                      setErrorMsg('');
                      setErrorField(null);
                    }
                  }}
                  placeholder="Ex: camila@gmail.com"
                  className={`w-full bg-white rounded-xl px-3.5 py-2.5 text-xs text-[#0F0F12] focus:outline-none ${
                    errorField === 'email'
                      ? 'border-2 border-[#C62828]'
                      : 'border border-[#D6D6DC] focus:border-[#FF7A1A]'
                  }`}
                />
                <p className="text-[11px] text-[#4A4A56] mt-1 leading-relaxed">
                  Opcional: permite que a profissional entre pelo próprio celular ou navegador vendo apenas a própria agenda e comissões.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-1">
                  Comissão padrão (%)
                </label>
                <input
                  type="text"
                  value={commissionText}
                  onChange={(e) =>
                    setCommissionText(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5))
                  }
                  placeholder="0"
                  className="w-32 bg-white border border-[#D6D6DC] rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-2">
                  Cor na agenda
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {PROFESSIONAL_PALETTE_HEX.map((hex) => {
                    const isSelected = colorHex.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColorHex(hex)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition ${
                          isSelected ? 'ring-2 ring-offset-2 ring-[#0F0F12]' : ''
                        }`}
                        style={{ backgroundColor: hex }}
                      >
                        {isSelected && <Check className="w-4 h-4 text-white stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#D6D6DC] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#0F0F12]">Profissional ativo</p>
                  <p className="text-[11px] text-[#4A4A56]">
                    Aparece para novos agendamentos na agenda
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActive((v) => !v)}
                  className={`w-12 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                    active ? 'bg-[#FF7A1A]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                      active ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl border border-[#D6D6DC] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#0F0F12]">Disponível no Link Público</p>
                  <p className="text-[11px] text-[#4A4A56]">
                    Clientes podem escolher este profissional ao agendar pelo link
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailableOnline((v) => !v)}
                  className={`w-12 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                    availableOnline ? 'bg-[#FF7A1A]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                      availableOnline ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>

              <button
                type="submit"
                disabled={isSaving || isProcessingPhoto}
                className="w-full min-h-[48px] py-3 rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
              >
                {isSaving
                  ? 'Salvando...'
                  : editingProf
                  ? 'Atualizar profissional'
                  : 'Salvar profissional'}
              </button>

              {editingProf && (
                confirmDeleteId === editingProf.id ? (
                  <div className="p-3.5 rounded-2xl bg-[#FDE8E8] border border-[#C62828]/30 space-y-2">
                    <p className="text-xs font-bold text-[#C62828]">
                      Remover {editingProf.name} da equipe ativa?
                    </p>
                    <p className="text-[11px] text-[#4A4A56]">
                      O histórico e as comissões dos atendimentos já realizados serão preservados.
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-[#4A4A56] cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteProfessional(editingProf.id);
                          setIsFormOpen(false);
                          setEditingProf(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#C62828] text-white text-xs font-bold cursor-pointer"
                      >
                        Confirmar remoção
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editingProf.id)}
                    className="w-full py-2.5 text-xs font-bold text-[#C62828] hover:underline flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover da equipe</span>
                  </button>
                )
              )}
            </form>
          )}
        </div>
      </div>

      {cropSource && (
        <CircularPhotoCropDialog
          source={cropSource}
          subjectLabel={name}
          onCancel={() => setCropSource(null)}
          onConfirmCrop={handleConfirmCircularCrop}
        />
      )}
    </div>
  );
};
