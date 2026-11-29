import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Plus,
  MessageCircle,
  Calendar,
  Gift,
  Phone,
  Clock,
  Sparkles,
  FileText
} from 'lucide-react';
import { Client, Appointment } from '../types/marqei';

interface ClientsViewProps {
  clients: Client[];
  appointments: Appointment[];
  onOpenNewClient: () => void;
  onOpenNewAppointmentForClient: (clientId: string) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  appointments,
  onOpenNewClient,
  onOpenNewAppointmentForClient
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'todos' | 'frequente' | 'novo'>('todos');

  // Contagem de agendamentos por cliente
  const appointmentCountMap = useMemo(() => {
    const map = new Map<string, number>();
    appointments.forEach((a) => {
      if (a.status !== 'cancelado') {
        map.set(a.clientId, (map.get(a.clientId) || 0) + 1);
      }
    });
    return map;
  }, [appointments]);

  // Filtro e busca
  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchSearch =
        client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.phone.includes(searchTerm) ||
        (client.notes && client.notes.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchType = selectedFilter === 'todos' || client.type === selectedFilter;

      return matchSearch && matchType;
    });
  }, [clients, searchTerm, selectedFilter]);

  const getWhatsAppLink = (phone: string, name: string) => {
    const clean = phone.replace(/\D/g, '');
    const text = encodeURIComponent(`Olá ${name}! Tudo bem? Entrando em contato do MARQEI para saber como você está.`);
    return `https://wa.me/${clean}?text=${text}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Search Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" />
            <span>Gestão de Clientes ({clients.length})</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Cadastros e histórico sincronizados com a mesma base do aplicativo Android.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nome ou WhatsApp..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-800 text-slate-100 pl-9 pr-3.5 py-2 rounded-xl text-xs border border-slate-700 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={onOpenNewClient}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Cliente</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {[
          { id: 'todos', label: 'Todos os Clientes' },
          { id: 'frequente', label: 'Frequentes' },
          { id: 'novo', label: 'Novos' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setSelectedFilter(item.id as 'todos' | 'frequente' | 'novo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              selectedFilter === item.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Client Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredClients.map((client) => {
          const totalAppointments = appointmentCountMap.get(client.id) || 0;

          return (
            <div
              key={client.id}
              className="bg-slate-900 border border-slate-800 hover:border-slate-750 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center font-bold text-indigo-300 text-sm">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-100 text-sm leading-tight">{client.name}</h3>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-slate-800 text-indigo-300 border border-slate-700 mt-1">
                        {client.type || 'Cliente'}
                      </span>
                    </div>
                  </div>

                  {client.phone && (
                    <a
                      href={getWhatsAppLink(client.phone, client.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-xl border border-emerald-500/20 transition cursor-pointer"
                      title="Chamar no WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                </div>

                {/* Details */}
                <div className="mt-4 space-y-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{client.phone}</span>
                  </div>

                  {client.birthday && (
                    <div className="flex items-center gap-2">
                      <Gift className="w-3.5 h-3.5 text-pink-400" />
                      <span>Aniversário: <strong className="text-slate-300">{client.birthday}</strong></span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Cliente desde: {client.customSince || '2026-11-05'}</span>
                  </div>

                  {client.notes && (
                    <div className="mt-2 p-2.5 bg-slate-950/60 rounded-xl border border-slate-800/80 text-[11px] text-slate-300 flex items-start gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{client.notes}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Action */}
              <div className="mt-5 pt-3.5 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">
                  {totalAppointments} {totalAppointments === 1 ? 'visita' : 'visitas'}
                </span>
                
                <button
                  onClick={() => onOpenNewAppointmentForClient(client.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:text-white bg-indigo-600/10 hover:bg-indigo-600 rounded-lg border border-indigo-500/30 transition cursor-pointer"
                >
                  <Clock className="w-3 h-3" />
                  <span>Novo Agendamento</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
