import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Package,
  Plus,
  Trash2,
  ShoppingBag,
  Upload,
  Crop,
  ZoomIn,
  Crosshair,
  Minus,
  Check,
  ArrowLeft,
  Globe,
  EyeOff
} from 'lucide-react';
import { Client, PaymentMethod, Product } from '../types/marqei';
import {
  cropImageSrcTo4x3Base64,
  formatMoney,
  IMAGE_LIMITS,
  readImageFileAsEditableDataUrl,
  resolveBusinessLogoSrc
} from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  clients?: Client[];
  onSaveProduct: (product: Omit<Product, 'id'> & { id?: string }) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onQuickProductSale?: (
    items: Array<{ productId: string; qty: number }>,
    paymentMethod: PaymentMethod,
    clientId?: string | null
  ) => Promise<void>;
}

interface CropSourceState {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  products,
  clients = [],
  onSaveProduct,
  onDeleteProduct,
  onQuickProductSale
}) => {
  const [activeTab, setActiveTab] = useState<'sale' | 'internal'>('sale');
  const [viewMode, setViewMode] = useState<'list' | 'form' | 'quick-sale'>('list');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [forSale, setForSale] = useState(true);
  const [qty, setQty] = useState('1');
  const [minQty, setMinQty] = useState('1');
  const [cost, setCost] = useState('0');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [showInBooking, setShowInBooking] = useState(true);
  const [photoBase64, setPhotoBase64] = useState('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [cropSource, setCropSource] = useState<CropSourceState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Quick sale state
  const [saleQuantities, setSaleQuantities] = useState<Record<string, number>>({});
  const [saleClientId, setSaleClientId] = useState('');
  const [salePaymentMethod, setSalePaymentMethod] = useState<PaymentMethod>('Pix');

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setViewMode('list');
    setEditingProduct(null);
    setCropSource(null);
    setErrorMsg('');
    setFeedbackMsg('');
    const hasSaleProducts = products.some((p) => p.forSale);
    setActiveTab(hasSaleProducts || products.length === 0 ? 'sale' : 'internal');
  }, [isOpen]);

  const forSaleProducts = useMemo(
    () =>
      products
        .filter((p) => Boolean(p.forSale))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })),
    [products]
  );

  const internalProducts = useMemo(
    () =>
      products
        .filter((p) => !p.forSale)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })),
    [products]
  );

  const availableForQuickSale = useMemo(
    () => forSaleProducts.filter((p) => (p.qty || 0) > 0),
    [forSaleProducts]
  );

  const activeClients = useMemo(() => clients.filter((c) => !c.archived), [clients]);

  const quickSaleItems = useMemo(
    () =>
      availableForQuickSale
        .map((p) => ({ product: p, qty: Math.min(p.qty, Math.max(0, saleQuantities[p.id] || 0)) }))
        .filter((entry) => entry.qty > 0),
    [availableForQuickSale, saleQuantities]
  );

  const quickSaleTotal = useMemo(
    () => quickSaleItems.reduce((sum, entry) => sum + (entry.product.price || 0) * entry.qty, 0),
    [quickSaleItems]
  );

  if (!isOpen) return null;

  const displayedList = activeTab === 'sale' ? forSaleProducts : internalProducts;
  const photoPreviewSrc = resolveBusinessLogoSrc(photoBase64);

  const openCreate = (defaultForSale: boolean) => {
    setEditingProduct(null);
    setName('');
    setForSale(defaultForSale);
    setQty('1');
    setMinQty('1');
    setCost('0');
    setPrice('');
    setCategory('');
    setDescription('');
    setShowInBooking(true);
    setPhotoBase64('');
    setCropSource(null);
    setErrorMsg('');
    setFeedbackMsg('');
    setViewMode('form');
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setForSale(Boolean(p.forSale));
    setQty(String(p.qty));
    setMinQty(String(p.minQty));
    setCost(String(p.cost ?? 0));
    setPrice(p.price > 0 ? p.price.toFixed(2).replace('.', ',') : '');
    setCategory(p.category || '');
    setDescription(p.description || '');
    setShowInBooking(p.showInBooking !== false);
    setPhotoBase64(p.photoBase64 || '');
    setCropSource(null);
    setErrorMsg('');
    setFeedbackMsg('');
    setViewMode('form');
  };

  const openQuickSale = () => {
    setSaleQuantities({});
    setSaleClientId('');
    setSalePaymentMethod('Pix');
    setErrorMsg('');
    setFeedbackMsg('');
    setViewMode('quick-sale');
  };

  const openCropperWithSrc = (src: string) => {
    const img = new Image();
    img.onload = () => {
      setCropSource({
        src,
        naturalWidth: Math.max(1, img.naturalWidth || img.width),
        naturalHeight: Math.max(1, img.naturalHeight || img.height)
      });
    };
    img.onerror = () => {
      setErrorMsg('Não foi possível abrir o ajuste 4:3 para esta imagem.');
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
      openCropperWithSrc(editableDataUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a foto do produto.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleConfirmCrop = async (zoom: number, panNormX: number, panNormY: number) => {
    if (!cropSource) return;
    const targetSrc = cropSource.src;
    setCropSource(null);
    setIsProcessingPhoto(true);
    setErrorMsg('');
    try {
      const encoded = await cropImageSrcTo4x3Base64(targetSrc, {
        zoom,
        panNormX,
        panNormY,
        targetWidth: IMAGE_LIMITS.PRODUCT_PHOTO_MAX_WIDTH,
        targetHeight: IMAGE_LIMITS.PRODUCT_PHOTO_MAX_HEIGHT,
        maxEncodedBytes: IMAGE_LIMITS.THUMBNAIL_MAX_BYTES
      });
      setPhotoBase64(encoded);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível otimizar a foto do produto.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('Informe o nome do produto.');
      return;
    }

    const parsedQty = Math.max(0, parseInt(qty, 10) || 0);
    const parsedMinQty = Math.max(0, parseInt(minQty, 10) || 0);
    const parsedCost = Math.max(0, parseFloat(cost.replace(/\./g, '').replace(',', '.')) || 0);
    const parsedPrice = Math.max(0, parseFloat(price.replace(/\./g, '').replace(',', '.')) || 0);

    if (forSale && parsedPrice <= 0) {
      setErrorMsg('Informe um preço de venda maior que R$ 0,00 para produtos à venda.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSaveProduct({
        id: editingProduct?.id,
        name: trimmedName,
        qty: parsedQty,
        minQty: parsedMinQty,
        cost: parsedCost,
        price: forSale ? parsedPrice : editingProduct?.price || 0,
        forSale,
        category: forSale ? category.trim().slice(0, 40) : '',
        description: forSale ? description.trim().slice(0, 240) : '',
        showInBooking: forSale ? showInBooking : false,
        photoBase64: forSale ? photoBase64 : '',
        updatedAt: Date.now()
      });
      setActiveTab(forSale ? 'sale' : 'internal');
      setViewMode('list');
      setEditingProduct(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o produto.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onDeleteProduct(id);
      setViewMode('list');
      setEditingProduct(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível excluir o produto.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmQuickSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickProductSale) return;
    if (quickSaleItems.length === 0) {
      setErrorMsg('Selecione ao menos 1 produto com quantidade maior que zero.');
      return;
    }
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onQuickProductSale(
        quickSaleItems.map((entry) => ({
          productId: entry.product.id,
          qty: entry.qty
        })),
        salePaymentMethod,
        saleClientId || null
      );
      setViewMode('list');
      setFeedbackMsg(
        `Venda rápida registrada (${formatMoney(quickSaleTotal)}) e lançada no financeiro!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível registrar a venda rápida.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {viewMode !== 'list' && (
              <button
                type="button"
                onClick={() => {
                  setViewMode('list');
                  setEditingProduct(null);
                  setErrorMsg('');
                }}
                className="w-9 h-9 rounded-xl bg-[#F6F6F8] hover:bg-gray-200 flex items-center justify-center text-[#0F0F12] cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h3 className="text-lg font-bold text-[#0F0F12] truncate">
              {viewMode === 'quick-sale'
                ? 'Registrar Venda Rápida'
                : viewMode === 'form'
                ? editingProduct
                  ? 'Editar Produto'
                  : 'Novo Produto'
                : 'Produtos & Estoque'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {viewMode === 'list' && (
          <div className="mt-4 space-y-4">
            {feedbackMsg && (
              <div className="p-3 rounded-xl bg-[#E5F7EC] border border-[#0F7838]/25 text-xs font-semibold text-[#094820] flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{feedbackMsg}</span>
              </div>
            )}

            {/* Abas Para Vender vs Uso Interno */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('sale');
                  setFeedbackMsg('');
                }}
                className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'sale'
                    ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                    : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Para Vender ({forSaleProducts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('internal');
                  setFeedbackMsg('');
                }}
                className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'internal'
                    ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                    : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Uso Interno ({internalProducts.length})</span>
              </button>
            </div>

            <div className={activeTab === 'sale' && onQuickProductSale ? 'grid grid-cols-2 gap-2.5' : ''}>
              <button
                type="button"
                onClick={() => openCreate(activeTab === 'sale')}
                className="w-full min-h-[46px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer px-3"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{activeTab === 'sale' ? 'Novo Produto' : 'Novo Insumo'}</span>
              </button>

              {activeTab === 'sale' && onQuickProductSale && (
                <button
                  type="button"
                  disabled={availableForQuickSale.length === 0}
                  onClick={openQuickSale}
                  className="w-full min-h-[46px] rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-45 px-3"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Venda Rápida</span>
                </button>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {displayedList.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm font-semibold text-[#0F0F12]">
                    {activeTab === 'sale'
                      ? 'Nenhum produto para vender cadastrado'
                      : 'Nenhum item de uso interno'}
                  </p>
                  <p className="text-xs text-[#4A4A56] mt-1">
                    {activeTab === 'sale'
                      ? 'Cadastre produtos de revenda para anexar em agendamentos, registrar vendas rápidas e exibir no site.'
                      : 'Cadastre os insumos do dia a dia usados nos atendimentos (não aparecem no site público).'}
                  </p>
                </div>
              ) : (
                displayedList.map((prod) => {
                  const isLow = prod.qty <= prod.minQty;
                  const thumbSrc = prod.forSale ? resolveBusinessLogoSrc(prod.photoBase64) : '';
                  const isPublishedOnline =
                    Boolean(prod.forSale) &&
                    prod.showInBooking !== false &&
                    (prod.price || 0) > 0 &&
                    (prod.qty || 0) > 0;

                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => openEdit(prod)}
                      className="w-full p-3.5 flex items-center justify-between gap-2.5 text-left hover:bg-[#F6F6F8] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={prod.name}
                            className="w-14 aspect-[4/3] rounded-xl object-cover border border-[#D6D6DC] shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-[#F6F6F8] text-[#26262E] flex items-center justify-center shrink-0">
                            {prod.forSale ? (
                              <ShoppingBag className="w-4 h-4 text-[#FF7A1A]" />
                            ) : (
                              <Package className="w-4 h-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-[#0F0F12] truncate">{prod.name}</p>
                            {prod.forSale && prod.category && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FFF0E2] text-[#D95500] text-[10px] font-bold truncate max-w-[110px]">
                                {prod.category}
                              </span>
                            )}
                          </div>
                          {prod.forSale ? (
                            <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                              <span className="font-bold text-[#0F7838]">{formatMoney(prod.price)}</span>
                              {' · '}Estoque: {prod.qty}
                              {prod.cost > 0 ? ` · Custo: ${formatMoney(prod.cost)}` : ''}
                            </p>
                          ) : (
                            <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                              Qtd: {prod.qty} · Mín: {prod.minQty}
                              {prod.cost > 0 ? ` · Custo: ${formatMoney(prod.cost)}` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      {prod.forSale ? (
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                              prod.qty <= 0
                                ? 'bg-[#FDE8E8] text-[#C62828]'
                                : isPublishedOnline
                                ? 'bg-[#E5F7EC] text-[#0F7838]'
                                : 'bg-gray-100 text-[#4A4A56]'
                            }`}
                          >
                            {isPublishedOnline ? (
                              <>
                                <Globe className="w-3 h-3" />
                                <span>No site</span>
                              </>
                            ) : prod.qty <= 0 ? (
                              <span>Sem estoque</span>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>Oculto</span>
                              </>
                            )}
                          </span>
                          {isLow && prod.qty > 0 && (
                            <span className="text-[10px] font-bold text-[#D95500]">Estoque baixo</span>
                          )}
                        </div>
                      ) : (
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                            isLow ? 'bg-[#FDE8E8] text-[#C62828]' : 'bg-[#E5F7EC] text-[#0F7838]'
                          }`}
                        >
                          {isLow ? 'BAIXO' : 'OK'}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {viewMode === 'form' && (
          <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Tipo de produto */}
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1.5">
                Finalidade do cadastro
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForSale(true)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    forSale
                      ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#4A4A56]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Para Vender</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForSale(false)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    !forSale
                      ? 'bg-[#0F0F12] border-[#0F0F12] text-white'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#4A4A56]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Uso Interno</span>
                </button>
              </div>
            </div>

            {forSale && (
              <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-[#D6D6DC] space-y-2.5">
                <p className="text-xs font-bold text-[#0F0F12]">
                  Foto na vitrine (opcional · 4:3)
                </p>

                <div className="rounded-2xl overflow-hidden border border-[#D6D6DC] bg-white">
                  <div className="relative w-full aspect-[4/3] bg-[#FFF0E2]/45 flex items-center justify-center overflow-hidden">
                    {isProcessingPhoto ? (
                      <div className="w-7 h-7 rounded-full border-2 border-[#FF7A1A] border-t-transparent animate-spin" />
                    ) : photoPreviewSrc ? (
                      <img
                        src={photoPreviewSrc}
                        alt={name || 'Prévia do produto'}
                        className="w-full h-full object-cover object-center block"
                      />
                    ) : (
                      <div className="p-4 text-center space-y-1">
                        <ShoppingBag className="w-6 h-6 text-[#D95500] mx-auto" />
                        <p className="text-xs font-bold text-[#D95500]">Foto do produto (4:3)</p>
                        <p className="text-[11px] text-[#4A4A56]">
                          Aparece na loja do link público de agendamento.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isProcessingPhoto}
                    onClick={() => photoInputRef.current?.click()}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF0E2]/40 border border-[#FF7A1A] text-xs font-bold text-[#D95500] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{photoPreviewSrc ? 'Trocar foto' : 'Escolher foto'}</span>
                  </button>
                  {photoPreviewSrc && (
                    <>
                      <button
                        type="button"
                        disabled={isProcessingPhoto}
                        onClick={() => openCropperWithSrc(photoPreviewSrc)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#FF7A1A]/70 text-xs font-bold text-[#D95500] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span>Ajustar 4:3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoBase64('')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDE8E8] text-[#C62828] text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
            )}

            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">
                Nome do produto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  forSale
                    ? 'Ex: Pomada Modeladora, Óleo para Barba, Sérum...'
                    : 'Ex: Esmalte em Gel, Base, Lixa...'
                }
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>

            {forSale && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#26262E] mb-1">
                      Preço de venda (R$) *
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="45,00"
                      className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm font-bold text-[#0F7838] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#26262E] mb-1">
                      Categoria (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={category}
                      onChange={(e) => setCategory(e.target.value.slice(0, 40))}
                      placeholder="Ex: Finalizadores"
                      className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#26262E] mb-1">
                    Descrição na vitrine (opcional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={240}
                    value={description}
                    onChange={(e) => setDescription(e.target.value.slice(0, 240))}
                    placeholder="Conte os benefícios e tamanho do produto..."
                    className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] resize-none"
                  />
                </div>
              </>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-1">Quantidade</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-1">Mínimo</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={minQty}
                  onChange={(e) => setMinQty(e.target.value)}
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-1">Custo (R$)</label>
                <input
                  type="text"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>
            </div>

            {forSale && (
              <div className="p-3.5 rounded-2xl border border-[#D6D6DC] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#0F0F12]">Exibir no agendamento online</p>
                  <p className="text-[11px] text-[#4A4A56]">
                    Publica o produto na loja quando tiver estoque e preço maior que zero.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInBooking((v) => !v)}
                  className={`w-12 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
                    showInBooking ? 'bg-[#FF7A1A]' : 'bg-gray-300'
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                      showInBooking ? 'left-6.5' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              {editingProduct ? (
                <button
                  type="button"
                  onClick={() => handleDelete(editingProduct.id)}
                  disabled={isSaving}
                  className="px-3 py-2 rounded-xl bg-[#FDE8E8] text-[#C62828] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isProcessingPhoto}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'Salvando...' : 'Salvar Produto'}
                </button>
              </div>
            </div>
          </form>
        )}

        {viewMode === 'quick-sale' && (
          <form onSubmit={handleConfirmQuickSale} className="mt-4 space-y-4">
            <p className="text-xs text-[#4A4A56]">
              Escolha os produtos vendidos no balcão. O estoque será atualizado e a entrada lançada no financeiro automaticamente.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {availableForQuickSale.map((prod) => {
                const selectedQty = Math.min(prod.qty, Math.max(0, saleQuantities[prod.id] || 0));
                const thumb = resolveBusinessLogoSrc(prod.photoBase64);
                return (
                  <div
                    key={prod.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 transition ${
                      selectedQty > 0
                        ? 'border-[#FF7A1A] bg-[#FFF0E2]/45'
                        : 'border-[#D6D6DC] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={prod.name}
                          className="w-11 aspect-[4/3] rounded-lg object-cover shrink-0 border border-[#D6D6DC]"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-[#F6F6F8] flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-4 h-4 text-[#FF7A1A]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F0F12] truncate">{prod.name}</p>
                        <p className="text-[11px] text-[#4A4A56] tabular-nums">
                          {formatMoney(prod.price)} · Disp: {prod.qty} un
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSaleQuantities((prev) => ({
                            ...prev,
                            [prod.id]: Math.max(0, (prev[prod.id] || 0) - 1)
                          }))
                        }
                        disabled={selectedQty <= 0}
                        className="w-8 h-8 rounded-lg bg-white border border-[#D6D6DC] flex items-center justify-center text-[#0F0F12] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-extrabold tabular-nums text-[#0F0F12]">
                        {selectedQty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSaleQuantities((prev) => ({
                            ...prev,
                            [prod.id]: Math.min(prod.qty, (prev[prod.id] || 0) + 1)
                          }))
                        }
                        disabled={selectedQty >= prod.qty}
                        className="w-8 h-8 rounded-lg bg-[#FF7A1A] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">
                Cliente (opcional)
              </label>
              <select
                value={saleClientId}
                onChange={(e) => setSaleClientId(e.target.value)}
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#FF7A1A]"
              >
                <option value="">Venda avulsa (sem cliente)</option>
                {activeClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1.5">
                Forma de pagamento
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['Pix', 'Dinheiro', 'Cartão', 'Boleto'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setSalePaymentMethod(method)}
                    className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      salePaymentMethod === method
                        ? 'bg-[#FF7A1A] text-white'
                        : 'bg-[#F6F6F8] text-[#26262E] hover:bg-gray-200'
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A]/30 flex items-center justify-between">
              <span className="text-xs font-bold text-[#8A3400]">Total da venda</span>
              <span className="text-lg font-extrabold text-[#D95500] tabular-nums">
                {formatMoney(quickSaleTotal)}
              </span>
            </div>

            <button
              type="submit"
              disabled={isSaving || quickSaleItems.length === 0 || quickSaleTotal <= 0}
              className="w-full min-h-[46px] rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
            >
              {isSaving ? 'Registrando...' : `Confirmar Venda · ${formatMoney(quickSaleTotal)}`}
            </button>
          </form>
        )}
      </div>

      {cropSource && (
        <ProductPhotoCropDialog
          source={cropSource}
          productTitle={name}
          onCancel={() => setCropSource(null)}
          onConfirmCrop={handleConfirmCrop}
        />
      )}
    </div>
  );
};

interface ProductPhotoCropDialogProps {
  source: CropSourceState;
  productTitle: string;
  onCancel: () => void;
  onConfirmCrop: (zoom: number, panNormX: number, panNormY: number) => void;
}

const ProductPhotoCropDialog: React.FC<ProductPhotoCropDialogProps> = ({
  source,
  productTitle,
  onCancel,
  onConfirmCrop
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 360,
    height: 270
  });
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const getMaxOffsets = useCallback(
    (targetZoom: number, vpW = viewportSize.width, vpH = viewportSize.height) => {
      if (vpW <= 0 || vpH <= 0) return { maxDx: 0, maxDy: 0, drawnW: vpW, drawnH: vpH };
      const baseScale = Math.max(vpW / source.naturalWidth, vpH / source.naturalHeight);
      const drawnW = source.naturalWidth * baseScale * targetZoom;
      const drawnH = source.naturalHeight * baseScale * targetZoom;
      return {
        maxDx: Math.max(0, (drawnW - vpW) / 2),
        maxDy: Math.max(0, (drawnH - vpH) / 2),
        drawnW,
        drawnH
      };
    },
    [source.naturalHeight, source.naturalWidth, viewportSize.height, viewportSize.width]
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const { maxDx, maxDy, drawnW, drawnH } = getMaxOffsets(zoom);

  useEffect(() => {
    setOffsetX((prev) => Math.max(-maxDx, Math.min(maxDx, prev)));
    setOffsetY((prev) => Math.max(-maxDy, Math.min(maxDy, prev)));
  }, [maxDx, maxDy]);

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = Math.min(3, Math.max(1, nextZoomRaw));
    const bounds = getMaxOffsets(nextZoom);
    setZoom(nextZoom);
    setOffsetX((prev) => Math.max(-bounds.maxDx, Math.min(bounds.maxDx, prev)));
    setOffsetY((prev) => Math.max(-bounds.maxDy, Math.min(bounds.maxDy, prev)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffsetX: offsetX,
      baseOffsetY: offsetY
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffsetX(Math.max(-maxDx, Math.min(maxDx, drag.baseOffsetX + dx)));
    setOffsetY(Math.max(-maxDy, Math.min(maxDy, drag.baseOffsetY + dy)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleApply = () => {
    const panNormX = maxDx > 0.5 ? Math.max(-1, Math.min(1, offsetX / maxDx)) : 0;
    const panNormY = maxDy > 0.5 ? Math.max(-1, Math.min(1, offsetY / maxDy)) : 0;
    onConfirmCrop(zoom, panNormX, panNormY);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl border border-[#D6D6DC] space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
            <Crop className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#0F0F12]">Ajustar foto do produto (4:3)</h4>
            <p className="text-[11px] text-[#4A4A56]">
              Arraste ou dê zoom para centralizar o produto no card da loja.
            </p>
          </div>
        </div>

        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#14141A] border-2 border-[#FF7A1A] touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center"
        >
          <img
            src={source.src}
            alt="Prévia do recorte 4:3"
            draggable={false}
            style={{
              width: drawnW,
              height: drawnH,
              maxWidth: 'none',
              maxHeight: 'none',
              transform: `translate(${offsetX}px, ${offsetY}px)`
            }}
            className="pointer-events-none select-none shrink-0"
          />
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ZoomIn className="w-4 h-4 text-[#D95500] shrink-0" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            aria-label="Zoom do recorte"
            className="flex-1 accent-[#FF7A1A] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffsetX(0);
              setOffsetY(0);
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#D95500] hover:bg-[#FFF0E2] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Centralizar</span>
          </button>
        </div>

        <p className="text-[11px] text-[#4A4A56]">
          Produto: {productTitle.trim() || 'Novo produto'} · Formato 640×480 otimizado.
        </p>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#D6D6DC] bg-white hover:bg-gray-50 text-xs font-bold text-[#0F0F12] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-[44px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-xs font-bold text-white cursor-pointer"
          >
            Aplicar corte 4:3
          </button>
        </div>
      </div>
    </div>
  );
};
