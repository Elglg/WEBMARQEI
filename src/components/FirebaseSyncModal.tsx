import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Database,
  Lock,
  Key,
  CheckCircle,
  ExternalLink,
  Smartphone,
  Globe,
  RefreshCw
} from 'lucide-react';
import { MARQEI_FIREBASE_CONSTANTS } from '../firebase/config';

interface FirebaseSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFirebaseLive: boolean;
  onSaveApiKey: (apiKey: string) => void;
}

export const FirebaseSyncModal: React.FC<FirebaseSyncModalProps> = ({
  isOpen,
  onClose,
  isFirebaseLive,
  onSaveApiKey
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(
    typeof window !== 'undefined' ? localStorage.getItem('marqei_firebase_api_key') || '' : ''
  );
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (apiKeyInput.trim()) {
      localStorage.setItem('marqei_firebase_api_key', apiKeyInput.trim());
      onSaveApiKey(apiKeyInput.trim());
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 1500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Painel de Segurança & Sincronização</h3>
              <p className="text-xs text-slate-400">Garantia de preservação e conexão com o Firebase oficial.</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Status Geral */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Firebase Project ID:</span>
              <code className="text-indigo-400 font-mono font-semibold">{MARQEI_FIREBASE_CONSTANTS.projectId}</code>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Database ID Oficial:</span>
              <code className="text-emerald-400 font-mono text-[11px] truncate max-w-[280px]">
                {MARQEI_FIREBASE_CONSTANTS.databaseId}
              </code>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Região de Hospedagem:</span>
              <span className="text-slate-200 font-mono">{MARQEI_FIREBASE_CONSTANTS.region}</span>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-800">
              <span className="text-slate-400">Mecanismo de Exclusão Tombstone:</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle className="w-3.5 h-3.5" /> Ativo (/deleted_records)
              </span>
            </div>
          </div>

          {/* Como funciona a segurança dos dados */}
          <div className="bg-indigo-950/40 border border-indigo-900/40 rounded-xl p-4 text-xs text-indigo-200 space-y-2">
            <h4 className="font-semibold text-indigo-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Como seus dados são protegidos:
            </h4>
            <ul className="list-disc list-inside space-y-1 text-slate-300">
              <li><strong>Nenhum dado é migrado ou apagado:</strong> O aplicativo Android continua usando seu banco original normalmente.</li>
              <li><strong>Mesma Conta:</strong> Ao logar na Web, o sistema lê exatamente a sub-árvore do seu <code className="text-indigo-300">userId</code>.</li>
              <li><strong>Compatibilidade Total:</strong> Datas e horas gravadas na Web seguem o mesmo padrão milissegundos e UUID do Android.</li>
            </ul>
          </div>

          {/* Inserção opcional de Web API Key */}
          <form onSubmit={handleSave} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-amber-400" />
                <span>Chave Web API do Firebase (Opcional para conexão direta)</span>
              </label>
              <a
                href={`https://console.firebase.google.com/project/${MARQEI_FIREBASE_CONSTANTS.projectId}/settings/general`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
              >
                <span>Obter no Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Para sincronizar as alterações feitas nesta versão Web com o aplicativo Android em tempo real, você pode colar a <code className="text-slate-300">apiKey</code> do seu aplicativo Web gerada no Firebase Console.
            </p>

            <input
              type="text"
              placeholder="Cole sua Web API Key (ex: AIzaSy...)"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500"
            />

            {savedSuccess && (
              <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-400 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                <span>Chave de conexão salva! Reiniciando sincronização segura...</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow transition cursor-pointer"
              >
                Conectar / Atualizar Chave
              </button>
            </div>
          </form>
        </div>

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-xl transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
