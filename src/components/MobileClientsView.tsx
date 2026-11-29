import React, { useMemo, useRef, useState } from 'react';
import { Search, ChevronRight, Plus, Contact, RotateCcw } from 'lucide-react';
import { Appointment, Client } from '../types/marqei';
import {
  calculateClientProfileStats,
  formatMoney,
  resolveClientClassificationType
} from '../utils/marqeiUtils';

interface MobileClientsViewProps {
  clients: Client[];
  appointments: Appointment[];
  onOpenNewClient: () => void;
  onSelectClient: (client: Client) => void;
  onRestoreClient: (clientId: string) => Promise<void>;
  onImportContact: (name: string, phone: string) => void;
}

export const MobileClientsView: React.FC<MobileClientsViewProps> = ({
  clients,
  appointments,
  onOpenNewClient,
  onSelectClient,
  onRestoreClient,
  onImportContact
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'todos' | 'maior_gasto' | 'novos' | 'recorrentes' | 'arquivados'>('todos');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeClients = useMemo(() => clients.filter((c) => !c.archived), [clients]);
  const archivedClients = useMemo(() => clients.filter((c) => Boolean(c.archived)), [clients]);

  const clientTotalsMap = useMemo(() => {
    const map = new Map<string, number>();
    clients.forEach((c) => {
      map.set(c.id, calculateClientProfileStats(c.id, appointments).totalSpent);
    });
    return map;
  }, [clients, appointments]);

  const clientTypesMap = useMemo(() => {
    const map = new Map<string, 'novo' | 'recorrente'>();
    clients.forEach((c) => {
      map.set(c.id, resolveClientClassificationType(c, appointments));
    });
    return map;
  }, [clients, appointments]);

  const filtered = useMemo(() => {
    const base = filter === 'arquivados' ? archivedClients : activeClients;
    const q = searchTerm.trim().toLowerCase();
    const matched = base.filter((c) => {
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || (c.phone || '').includes(q);
    });

    if (filter === 'novos') {
      return matched
        .filter((c) => (clientTypesMap.get(c.id) || 'novo') === 'novo')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    if (filter === 'recorrentes') {
      return matched
        .filter((c) => (clientTypesMap.get(c.id) || 'novo') === 'recorrente')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    if (filter === 'maior_gasto') {
      return [...matched].sort((a, b) => (clientTotalsMap.get(b.id) || 0) - (clientTotalsMap.get(a.id) || 0));
    }
    return [...matched].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [activeClients, archivedClients, filter, searchTerm, clientTypesMap, clientTotalsMap]);

  const handleImportVcfOrCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      let name = '';
      let phone = '';
      if (text.includes('BEGIN:VCARD')) {
        const fnMatch = text.match(/FN[^:]*:([^\r\n]+)/i);
        const telMatch = text.match(/TEL[^:]*:([^\r\n]+)/i);
        name = fnMatch ? fnMatch[1].trim() : '';
        phone = telMatch ? telMatch[1].trim() : '';
      } else {
        const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
        const parts = firstLine.split(/[;,]/).map((s) => s.trim().replace(/^"|"$/g, ''));
        name = parts[0] || '';
        phone = parts[1] || '';
      }
      if (name) {
        onImportContact(name, phone);
      }
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 pb-24 relative">
      <input
        ref={fileInputRef}
        type="file"
        accept=".vcf,.csv,text/vcard,text/csv"
        onChange={handleImportVcfOrCsv}
        className="sr-only"
      />

      {/* 1. Top Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenNewClient}
          className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[44px] py-2.5 rounded-xl border border-[#FF7A1A] bg-[#FFF0E2]/50 text-[#D95500] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#FFF0E2] transition cursor-pointer"
        >
          <Contact className="w-4 h-4" />
          <span>Importar contato</span>
        </button>
      </div>

      {/* 2. Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#4A4A56] absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar por nome ou WhatsApp..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-white text-[#0F0F12] pl-11 pr-4 py-3 rounded-xl text-xs border border-[#D6D6DC] placeholder:text-[#4A4A56] focus:outline-none focus:border-[#FF7A1A]"
        />
      </div>

      {/* 3. Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: 'todos', label: `Todos (${activeClients.length})` },
          { id: 'maior_gasto', label: 'Maior gasto' },
          { id: 'novos', label: 'Novos' },
          { id: 'recorrentes', label: 'Recorrentes' },
          { id: 'arquivados', label: `Arquivados (${archivedClients.length})` }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id as typeof filter)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              filter === item.id
                ? 'bg-[#FF7A1A] text-white'
                : 'bg-white text-[#26262E] border border-[#D6D6DC] hover:bg-gray-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 4. Client List */}
      <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-[#0F0F12]">Nenhum cliente encontrado</p>
            <p className="text-xs text-[#4A4A56] mt-1">
              {filter === 'arquivados'
                ? 'Não há clientes arquivados no momento.'
                : 'Cadastre um novo cliente ou ajuste sua busca.'}
            </p>
          </div>
        ) : (
          filtered.map((client) => {
            const revenue = clientTotalsMap.get(client.id) || 0;
            const cType = clientTypesMap.get(client.id) || 'novo';

            return (
              <div
                key={client.id}
                onClick={() => onSelectClient(client)}
                className="p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition cursor-pointer gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center font-bold text-sm shrink-0">
                    {client.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-bold text-[#0F0F12] text-xs truncate">{client.name}</h4>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          cType === 'recorrente' ? 'text-[#0F7838]' : 'text-[#D95500]'
                        }`}
                      >
                        · {cType === 'recorrente' ? 'Recorrente' : 'Novo'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums truncate">
                      {client.phone || 'Sem telefone'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {client.archived ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreClient(client.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#E5F7EC] text-[#094820] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </button>
                  ) : (
                    <>
                      {revenue > 0 && (
                        <span className="text-xs font-bold text-[#0F7838] tabular-nums">
                          {formatMoney(revenue)}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* FAB Laranja */}
      <button
        type="button"
        onClick={onOpenNewClient}
        className="fixed bottom-20 right-6 z-30 w-14 h-14 rounded-full bg-[#FF7A1A] hover:bg-[#D95500] text-white flex items-center justify-center shadow-lg transition transform active:scale-95 cursor-pointer"
        title="Cadastrar Novo Cliente"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>
    </div>
  );
};
