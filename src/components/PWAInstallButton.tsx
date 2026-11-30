import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title="Instalar aplicativo MARQEI na tela inicial"
        className="h-9 px-2.5 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Instalar app</span>
        <span className="sm:hidden">Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Instalar no iPhone / iPad"
          className="h-9 px-2.5 rounded-xl bg-[#FFF0E2] hover:bg-[#ffe3c8] border border-[#FF7A1A]/40 text-[#D95500] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Instalar app</span>
          <span className="sm:hidden">App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-[#D6D6DC]">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <h3 className="text-base font-bold text-[#0F0F12]">Instalar no iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[34px] min-w-[34px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-xs text-[#26262E] leading-relaxed">
                <p>
                  Para usar o <strong>MARQEI</strong> em tela cheia igual ao aplicativo:
                </p>
                <div className="p-3 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/80 space-y-2">
                  <p className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF7A1A] text-white font-bold flex items-center justify-center text-[11px] shrink-0">
                      1
                    </span>
                    <span>
                      Toque no botão <Share className="w-3.5 h-3.5 inline text-[#D95500]" />{' '}
                      <strong>Compartilhar</strong> na barra do Safari.
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#FF7A1A] text-white font-bold flex items-center justify-center text-[11px] shrink-0">
                      2
                    </span>
                    <span>
                      Role e toque em <strong>Adicionar à Tela de Início</strong>.
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2.5 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white text-xs font-bold transition cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
