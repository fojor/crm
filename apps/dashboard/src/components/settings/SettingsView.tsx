import React, { useState, useEffect } from 'react';
import { SellerSettings } from '../../types';
import { InstagramIcon, NovaPoshtaIcon } from '../Icons';

interface SettingsViewProps {
  settings: SellerSettings;
  onSave: (updated: Partial<SellerSettings>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onSave }) => {
  const [monoToken, setMonoToken] = useState(settings.monoTokenMasked || '');
  const [npApiKey, setNpApiKey] = useState(settings.npApiKeyMasked || '');
  const [senderCity, setSenderCity] = useState(settings.senderCity || 'Київ');
  const [senderWarehouse, setSenderWarehouse] = useState(
    settings.senderWarehouse || 'Відділення №42 (вул. Саксаганського, 119)'
  );

  useEffect(() => {
    setMonoToken(settings.monoTokenMasked || '');
    setNpApiKey(settings.npApiKeyMasked || '');
    if (settings.senderCity) setSenderCity(settings.senderCity);
    if (settings.senderWarehouse) setSenderWarehouse(settings.senderWarehouse);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      monoToken: monoToken.includes('••••') ? undefined : monoToken.trim(),
      npApiKey: npApiKey.includes('••••') ? undefined : npApiKey.trim(),
      senderCity,
      senderWarehouse,
    });
  };

  return (
    <section className="flex-1 flex flex-col h-full bg-slate-950 p-4 md:p-6 overflow-y-auto space-y-6 max-w-3xl">
      <div>
        <h1 className="font-bold text-lg text-white">Налаштування системи</h1>
        <p className="text-xs text-slate-400">Ключі доступу до сервісів Нової Пошти, Monobank та Instagram</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Інтеграція Instagram */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shadow-md">
                <InstagramIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-white">Instagram Direct API</h3>
                <p className="text-[11px] text-slate-400">Підключено: @{settings.igUsername}</p>
              </div>
            </div>
            <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              З'єднано
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Вебхук активний. Вхідні повідомлення клієнтів автоматично надходять у вкладку «Чати».
          </p>
        </div>

        {/* 2. Еквайринг Monobank */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-black border border-slate-700 flex items-center justify-center font-bold text-xs text-white shadow-inner">
                mono
              </div>
              <div>
                <h3 className="font-bold text-xs text-white">Еквайринг Monobank</h3>
                <p className="text-[11px] text-slate-400">Для прийому оплат за рахунками</p>
              </div>
            </div>
            {settings.monoConnected ? (
              <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                Підключено
              </span>
            ) : (
              <span className="text-[10px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                Не підключено
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300">X-Token інтернет-еквайрингу</label>
            <input
              type="password"
              value={monoToken}
              onChange={(e) => setMonoToken(e.target.value)}
              placeholder="Введіть токен інтернет-еквайрингу"
              className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-[11px] text-slate-500">
              Отримується в особистому кабінеті ФОП у веб-версії Monobank.
            </p>
          </div>
        </div>

        {/* 3. Нова Пошта */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-np/10 border border-np/20 flex items-center justify-center text-np">
                <NovaPoshtaIcon className="w-6 h-6 text-np" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-white">Нова Пошта (Автогенерація ТТН)</h3>
                <p className="text-[11px] text-slate-400">Створення накладних без вашої участі</p>
              </div>
            </div>
            {settings.npConnected ? (
              <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                Підключено
              </span>
            ) : (
              <span className="text-[10px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                Не налаштовано
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">API Key Нової Пошти</label>
              <input
                type="password"
                value={npApiKey}
                onChange={(e) => setNpApiKey(e.target.value)}
                placeholder="Введіть API ключ Нової Пошти"
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Місто відправника</label>
                <input
                  type="text"
                  value={senderCity}
                  onChange={(e) => setSenderCity(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Відділення відправки</label>
                <input
                  type="text"
                  value={senderWarehouse}
                  onChange={(e) => setSenderWarehouse(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow-md active:scale-95"
        >
          Зберегти зміни
        </button>
      </form>
    </section>
  );
};
