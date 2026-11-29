import React, { useState } from 'react';
import { X, Package, Plus, Trash2 } from 'lucide-react';
import { Product } from '../types/marqei';
import { formatMoney } from '../utils/marqeiUtils';

interface InventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onSaveProduct: (product: Omit<Product, 'id'> & { id?: string }) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  isOpen,
  onClose,
  products,
  onSaveProduct,
  onDeleteProduct
}) => {
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [minQty, setMinQty] = useState('1');
  const [cost, setCost] = useState('0');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const openCreate = () => {
    setEditingProduct(null);
    setName('');
    setQty('1');
    setMinQty('1');
    setCost('0');
    setIsFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setQty(String(p.qty));
    setMinQty(String(p.minQty));
    setCost(String(p.cost));
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveProduct({
        id: editingProduct?.id,
        name: name.trim(),
        qty: Math.max(0, parseInt(qty, 10) || 0),
        minQty: Math.max(0, parseInt(minQty, 10) || 0),
        cost: Math.max(0, parseFloat(cost.replace(',', '.')) || 0),
        price: editingProduct?.price || 0
      });
      setIsFormOpen(false);
      setEditingProduct(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsSaving(true);
    try {
      await onDeleteProduct(id);
      setIsFormOpen(false);
      setEditingProduct(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-lg font-bold text-[#0F0F12]">Estoque de Produtos</h3>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isFormOpen ? (
          <div className="mt-4 space-y-4">
            <button
              type="button"
              onClick={openCreate}
              className="w-full min-h-[46px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Produto</span>
            </button>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {products.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm font-semibold text-[#0F0F12]">Estoque vazio</p>
                  <p className="text-xs text-[#4A4A56] mt-1">
                    Cadastre os produtos usados no atendimento para controlar a quantidade.
                  </p>
                </div>
              ) : (
                products.map((prod) => {
                  const isLow = prod.qty <= prod.minQty;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => openEdit(prod)}
                      className="w-full p-3.5 flex items-center justify-between text-left hover:bg-[#F6F6F8] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#F6F6F8] text-[#26262E] flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F0F12] truncate">{prod.name}</p>
                          <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                            Qtd: {prod.qty} · Mín: {prod.minQty}
                            {prod.cost > 0 ? ` · Custo: ${formatMoney(prod.cost)}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                          isLow ? 'bg-[#FDE8E8] text-[#C62828]' : 'bg-[#E5F7EC] text-[#0F7838]'
                        }`}
                      >
                        {isLow ? 'BAIXO' : 'OK'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">Nome do produto</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Esmalte em Gel, Base, Lixa..."
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>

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
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'Salvando...' : 'Salvar Produto'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
