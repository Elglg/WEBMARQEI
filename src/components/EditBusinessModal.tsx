import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Store,
  Camera,
  Trash2,
  Upload,
  Image as ImageIcon,
  Palette,
  MapPin,
  Phone,
  Instagram,
  Plus,
  RotateCcw
} from 'lucide-react';
import { BusinessSettings } from '../types/marqei';
import {
  compressImageFileToBase64,
  decodeGalleryJson,
  encodeGalleryJson,
  IMAGE_LIMITS,
  normalizeInstagramHandleOrUrl,
  normalizeOptionalHexColor,
  resolveBusinessLogoSrc,
  STOREFRONT_BG_PALETTE,
  STOREFRONT_BRAND_PALETTE
} from '../utils/marqeiUtils';
import { computeThemeTokens } from '../utils/publicBookingUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface EditBusinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: BusinessSettings;
  onSave: (updates: Partial<BusinessSettings>) => Promise<void>;
}

export const EditBusinessModal: React.FC<EditBusinessModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave
}) => {
  const [name, setName] = useState(settings.businessName);
  const [subtitle, setSubtitle] = useState(settings.businessSubtitle);
  const [logoBase64, setLogoBase64] = useState(settings.businessLogoBase64 || '');
  const [coverPhotoBase64, setCoverPhotoBase64] = useState(settings.coverPhotoBase64 || '');
  const [primaryColorHex, setPrimaryColorHex] = useState(settings.primaryColorHex || '');
  const [secondaryColorHex, setSecondaryColorHex] = useState(settings.secondaryColorHex || '');
  const [backgroundColorHex, setBackgroundColorHex] = useState(settings.backgroundColorHex || '');
  const [businessAddress, setBusinessAddress] = useState(settings.businessAddress || '');
  const [businessWhatsapp, setBusinessWhatsapp] = useState(settings.businessWhatsapp || '');
  const [businessInstagram, setBusinessInstagram] = useState(settings.businessInstagram || '');
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);

  const [processingTarget, setProcessingTarget] = useState<'logo' | 'cover' | 'gallery' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(settings.businessName);
    setSubtitle(settings.businessSubtitle);
    setLogoBase64(settings.businessLogoBase64 || '');
    setCoverPhotoBase64(settings.coverPhotoBase64 || '');
    setPrimaryColorHex(settings.primaryColorHex || '');
    setSecondaryColorHex(settings.secondaryColorHex || '');
    setBackgroundColorHex(settings.backgroundColorHex || '');
    setBusinessAddress(settings.businessAddress || '');
    setBusinessWhatsapp(settings.businessWhatsapp || '');
    setBusinessInstagram(settings.businessInstagram || '');
    setGalleryPhotos(decodeGalleryJson(settings.galleryPhotosJson));
    setErrorMsg('');
  }, [settings, isOpen]);

  const previewTheme = useMemo(
    () => computeThemeTokens(primaryColorHex, secondaryColorHex, backgroundColorHex),
    [primaryColorHex, secondaryColorHex, backgroundColorHex]
  );

  if (!isOpen) return null;

  const logoPreviewSrc = resolveBusinessLogoSrc(logoBase64);
  const coverPreviewSrc = resolveBusinessLogoSrc(coverPhotoBase64);

  const handleSelectLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setProcessingTarget('logo');
    try {
      const optimized = await compressImageFileToBase64(
        file,
        IMAGE_LIMITS.LOGO_MAX_SIZE,
        0.82,
        IMAGE_LIMITS.LOGO_MAX_BYTES
      );
      setLogoBase64(optimized);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a logo.');
    } finally {
      setProcessingTarget(null);
    }
  };

  const handleSelectCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setProcessingTarget('cover');
    try {
      const optimized = await compressImageFileToBase64(
        file,
        IMAGE_LIMITS.COVER_MAX_SIZE,
        0.8,
        IMAGE_LIMITS.COVER_MAX_BYTES
      );
      setCoverPhotoBase64(optimized);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a foto de capa.');
    } finally {
      setProcessingTarget(null);
    }
  };

  const handleAddGalleryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (galleryPhotos.length >= IMAGE_LIMITS.MAX_GALLERY_PHOTOS) {
      setErrorMsg(`Você pode adicionar no máximo ${IMAGE_LIMITS.MAX_GALLERY_PHOTOS} fotos na galeria.`);
      return;
    }

    setErrorMsg('');
    setProcessingTarget('gallery');
    try {
      const optimized = await compressImageFileToBase64(
        file,
        IMAGE_LIMITS.GALLERY_MAX_SIZE,
        0.78,
        IMAGE_LIMITS.GALLERY_MAX_BYTES
      );
      setGalleryPhotos((prev) =>
        [...prev, optimized].slice(0, IMAGE_LIMITS.MAX_GALLERY_PHOTOS)
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível adicionar a foto na galeria.');
    } finally {
      setProcessingTarget(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Informe o nome do negócio.');
      return;
    }

    const normalizedPrimary = primaryColorHex.trim()
      ? normalizeOptionalHexColor(primaryColorHex)
      : '';
    if (primaryColorHex.trim() && !normalizedPrimary) {
      setErrorMsg('Cor principal inválida. Use formato #RRGGBB (ex: #FF7A1A).');
      return;
    }

    const normalizedSecondary = secondaryColorHex.trim()
      ? normalizeOptionalHexColor(secondaryColorHex)
      : '';
    if (secondaryColorHex.trim() && !normalizedSecondary) {
      setErrorMsg('Cor secundária inválida. Use formato #RRGGBB (ex: #18181D).');
      return;
    }

    const normalizedBg = backgroundColorHex.trim()
      ? normalizeOptionalHexColor(backgroundColorHex)
      : '';
    if (backgroundColorHex.trim() && !normalizedBg) {
      setErrorMsg('Cor de fundo inválida. Use formato #RRGGBB (ex: #121218).');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const nextGalleryJson = encodeGalleryJson(galleryPhotos);
      const payload: Partial<BusinessSettings> = {
        businessName: name.trim() || 'Meu Negócio',
        businessSubtitle: subtitle.trim() || 'Você está no seu painel de clientes',
        primaryColorHex: normalizedPrimary,
        secondaryColorHex: normalizedSecondary,
        backgroundColorHex: normalizedBg,
        businessAddress: businessAddress.trim().slice(0, 160),
        businessWhatsapp: businessWhatsapp.trim().slice(0, 32),
        businessInstagram: normalizeInstagramHandleOrUrl(businessInstagram)
      };
      if (logoBase64 !== (settings.businessLogoBase64 || '')) {
        payload.businessLogoBase64 = logoBase64;
      }
      if (coverPhotoBase64 !== (settings.coverPhotoBase64 || '')) {
        payload.coverPhotoBase64 = coverPhotoBase64;
      }
      if (nextGalleryJson !== (settings.galleryPhotosJson || '')) {
        payload.galleryPhotosJson = nextGalleryJson;
      }
      await onSave(payload);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar as alterações. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const busy = isSaving || processingTarget !== null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-xl shadow-2xl border border-[#D6D6DC] max-h-[92vh] overflow-y-auto flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#0F0F12] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#FF7A1A]" />
            <span>Perfil e Vitrine do Negócio</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* Logo */}
          <div className="p-4 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/80 flex items-center gap-4">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={busy}
              className="w-20 h-20 rounded-full bg-[#FFF0E2] border-2 border-[#FF7A1A]/40 flex items-center justify-center text-[#D95500] shrink-0 overflow-hidden relative group cursor-pointer"
              title="Escolher foto do negócio"
            >
              {logoPreviewSrc ? (
                <img src={logoPreviewSrc} alt="Logo do negócio" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-7 h-7" />
              )}
              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                <Camera className="w-5 h-5" />
              </span>
            </button>

            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-xs font-bold text-[#0F0F12]">Foto de perfil / logo</p>
                <p className="text-[11px] text-[#4A4A56]">
                  Aparece no topo do painel e na página pública do link.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => logoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF0E2]/60 border border-[#D6D6DC] text-[#0F0F12] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-[#FF7A1A]" />
                  <span>
                    {processingTarget === 'logo'
                      ? 'Carregando...'
                      : logoPreviewSrc
                      ? 'Alterar logo'
                      : 'Escolher logo'}
                  </span>
                </button>
                {logoPreviewSrc && (
                  <button
                    type="button"
                    onClick={() => setLogoBase64('')}
                    className="px-3 py-1.5 rounded-xl bg-[#FDE8E8] hover:bg-red-100 text-[#C62828] text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                )}
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelectLogo}
                className="sr-only"
              />
            </div>
          </div>

          {/* Nome e Subtítulo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">
                Nome do Negócio *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">
                Subtítulo / Slogan
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ex: Studio de Beleza & Bem-Estar"
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>
          </div>

          {/* Foto de Capa da Vitrine */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#0F0F12] flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-[#FF7A1A]" />
                  <span>Foto de capa da vitrine (opcional)</span>
                </p>
                <p className="text-[11px] text-[#4A4A56]">
                  Exibida na apresentação do link público quando enviada.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => coverInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-[#F6F6F8] hover:bg-[#FFF0E2]/70 border border-[#D6D6DC] text-xs font-bold text-[#0F0F12] cursor-pointer disabled:opacity-50"
                >
                  {processingTarget === 'cover' ? 'Otimizando...' : coverPreviewSrc ? 'Trocar' : 'Enviar capa'}
                </button>
                {coverPreviewSrc && (
                  <button
                    type="button"
                    onClick={() => setCoverPhotoBase64('')}
                    className="p-1.5 rounded-xl bg-[#FDE8E8] text-[#C62828] cursor-pointer"
                    title="Remover foto de capa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
            {coverPreviewSrc && (
              <div className="w-full h-36 rounded-xl overflow-hidden border border-[#D6D6DC]">
                <img src={coverPreviewSrc} alt="Capa da vitrine" className="w-full h-full object-cover" />
              </div>
            )}
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleSelectCover}
              className="sr-only"
            />
          </div>

          {/* Cores da Vitrine + Contraste em Tempo Real */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#0F0F12] flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#FF7A1A]" />
                <span>Cores da página pública (Vitrine 2.0)</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setPrimaryColorHex('');
                  setSecondaryColorHex('');
                  setBackgroundColorHex('');
                }}
                className="text-[11px] font-bold text-[#D95500] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Usar padrão</span>
              </button>
            </div>

            {/* Cor principal */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#26262E]">
                Cor principal (botões e destaques)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {STOREFRONT_BRAND_PALETTE.map((hex) => {
                  const selected = primaryColorHex.toUpperCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setPrimaryColorHex(hex)}
                      className={`w-7 h-7 rounded-full cursor-pointer border border-black/10 transition ${
                        selected ? 'ring-2 ring-offset-2 ring-[#0F0F12] scale-105' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  );
                })}
                <input
                  type="text"
                  value={primaryColorHex}
                  onChange={(e) => setPrimaryColorHex(e.target.value.slice(0, 7))}
                  placeholder="#FF7A1A"
                  className="w-24 bg-[#F6F6F8] border border-[#D6D6DC] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#0F0F12] uppercase focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
            </div>

            {/* Cor secundária */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold text-[#26262E]">
                Cor secundária (opcional)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {STOREFRONT_BRAND_PALETTE.map((hex) => {
                  const selected = secondaryColorHex.toUpperCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSecondaryColorHex(hex)}
                      className={`w-7 h-7 rounded-full cursor-pointer border border-black/10 transition ${
                        selected ? 'ring-2 ring-offset-2 ring-[#0F0F12] scale-105' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  );
                })}
                <input
                  type="text"
                  value={secondaryColorHex}
                  onChange={(e) => setSecondaryColorHex(e.target.value.slice(0, 7))}
                  placeholder="#18181D"
                  className="w-24 bg-[#F6F6F8] border border-[#D6D6DC] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#0F0F12] uppercase focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
            </div>

            {/* Cor de fundo */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-semibold text-[#26262E]">
                  Cor de fundo da página (claro ou escuro)
                </label>
                {backgroundColorHex && (
                  <button
                    type="button"
                    onClick={() => setBackgroundColorHex('')}
                    className="text-[11px] font-semibold text-[#4A4A56] hover:text-[#0F0F12] cursor-pointer"
                  >
                    Limpar fundo
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {STOREFRONT_BG_PALETTE.map((hex) => {
                  const selected = backgroundColorHex.toUpperCase() === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBackgroundColorHex(hex)}
                      className={`w-7 h-7 rounded-full cursor-pointer border border-[#D6D6DC] transition ${
                        selected ? 'ring-2 ring-offset-2 ring-[#0F0F12] scale-105' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  );
                })}
                <input
                  type="text"
                  value={backgroundColorHex}
                  onChange={(e) => setBackgroundColorHex(e.target.value.slice(0, 7))}
                  placeholder="#F6F6F9"
                  className="w-24 bg-[#F6F6F8] border border-[#D6D6DC] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#0F0F12] uppercase focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
            </div>

            {/* Prévia adaptativa WCAG */}
            <div
              className="p-3.5 rounded-2xl border transition-colors"
              style={{
                backgroundColor: previewTheme.bg,
                borderColor: previewTheme.border
              }}
            >
              <div
                className="p-3 rounded-xl border flex items-center justify-between gap-3"
                style={{
                  backgroundColor: previewTheme.surface,
                  borderColor: previewTheme.border
                }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: previewTheme.text }}>
                    {name.trim() || 'Seu Estabelecimento'}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: previewTheme.textSoft }}>
                    Prévia automática de contraste ({previewTheme.isDarkBg ? 'Modo Escuro' : 'Modo Claro'})
                  </p>
                </div>
                <span
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0"
                  style={{
                    backgroundColor: previewTheme.brand,
                    color: previewTheme.brandFg
                  }}
                >
                  Agendar
                </span>
              </div>
            </div>
          </div>

          {/* Endereço e Contatos Públicos */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] space-y-3">
            <p className="text-xs font-bold text-[#0F0F12]">Localização e Contato na Vitrine</p>

            <div>
              <label className="block text-[11px] font-semibold text-[#26262E] mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#FF7A1A]" />
                <span>Endereço completo (abre direto no Google Maps)</span>
              </label>
              <input
                type="text"
                maxLength={160}
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value.slice(0, 160))}
                placeholder="Ex: Rua das Flores, 120 - Centro, São Paulo"
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#26262E] mb-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#0F7838]" />
                  <span>WhatsApp de contato</span>
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={businessWhatsapp}
                  onChange={(e) => setBusinessWhatsapp(e.target.value.slice(0, 32))}
                  placeholder="(11) 99999-9999"
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#26262E] mb-1 flex items-center gap-1">
                  <Instagram className="w-3.5 h-3.5 text-[#D95500]" />
                  <span>Instagram (@usuario ou link)</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={businessInstagram}
                  onChange={(e) => setBusinessInstagram(e.target.value.slice(0, 80))}
                  placeholder="@seustudio"
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
            </div>
          </div>

          {/* Galeria do Espaço (até 4 fotos) */}
          <div className="p-4 rounded-2xl border border-[#D6D6DC] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#0F0F12]">
                  Galeria do espaço ({galleryPhotos.length}/{IMAGE_LIMITS.MAX_GALLERY_PHOTOS})
                </p>
                <p className="text-[11px] text-[#4A4A56]">
                  Adicione até 4 fotos reais do ambiente ou resultados.
                </p>
              </div>
              {galleryPhotos.length < IMAGE_LIMITS.MAX_GALLERY_PHOTOS && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => galleryInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-[#FFF0E2] hover:bg-[#ffe3c7] text-[#D95500] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{processingTarget === 'gallery' ? 'Adicionando...' : 'Adicionar foto'}</span>
                </button>
              )}
            </div>

            {galleryPhotos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {galleryPhotos.map((photo, idx) => {
                  const src = resolveBusinessLogoSrc(photo);
                  return (
                    <div
                      key={`${idx}-${photo.slice(0, 16)}`}
                      className="relative aspect-square rounded-xl overflow-hidden border border-[#D6D6DC] bg-[#F6F6F8]"
                    >
                      {src && (
                        <img
                          src={src}
                          alt={`Galeria ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-[#C62828] cursor-pointer"
                        title="Remover foto"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleAddGalleryPhoto}
              className="sr-only"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
