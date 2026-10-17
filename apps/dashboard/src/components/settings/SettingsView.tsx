import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SellerSettings, CityOption, WarehouseOption } from '../../types';
import { InstagramIcon, NovaPoshtaIcon } from '../Icons';
import { searchCities, fetchWarehouses, resolveNpSenderProfile } from '../../api/client';

interface SettingsViewProps {
  settings: SellerSettings;
  onSave: (updated: Partial<SellerSettings>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onSave }) => {
  const [monoToken, setMonoToken] = useState(settings.monoTokenMasked || '');
  const [npApiKey, setNpApiKey] = useState(settings.npApiKeyMasked || '');

  // Дані відправника Нової Пошти
  const [senderCity, setSenderCity] = useState(settings.senderCity || '');
  const [senderCityRef, setSenderCityRef] = useState(settings.senderCityRef || '');
  const [senderWarehouse, setSenderWarehouse] = useState(settings.senderWarehouse || '');
  const [senderWarehouseRef, setSenderWarehouseRef] = useState(settings.senderWarehouseRef || '');

  // Стан вибору міста
  const [cityInput, setCityInput] = useState(settings.senderCity || '');
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState<CityOption[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);

  // Стан вибору відділення
  const [warehouseInput, setWarehouseInput] = useState(settings.senderWarehouse || '');
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  // Стан авто-розпізнавання даних відправника за API-ключем
  const [isResolving, setIsResolving] = useState(false);
  const [resolveStatus, setResolveStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const cityDropdownRef = useRef<HTMLDivElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const warehouseDropdownRef = useRef<HTMLDivElement>(null);
  const warehouseInputRef = useRef<HTMLInputElement>(null);

  // Синхронізація з пропсами при першому завантаженні або оновленні
  useEffect(() => {
    setMonoToken(settings.monoTokenMasked || '');
    setNpApiKey(settings.npApiKeyMasked || '');
    setSenderCity(settings.senderCity || '');
    setSenderCityRef(settings.senderCityRef || '');
    setCityInput(settings.senderCity || '');
    setSenderWarehouse(settings.senderWarehouse || '');
    setSenderWarehouseRef(settings.senderWarehouseRef || '');
    setWarehouseInput(settings.senderWarehouse || '');
  }, [settings]);

  // Закриття дропдаунів при кліку поза їх межами
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        cityDropdownRef.current &&
        !cityDropdownRef.current.contains(target) &&
        cityInputRef.current &&
        !cityInputRef.current.contains(target)
      ) {
        setCityDropdownOpen(false);
      }
      if (
        warehouseDropdownRef.current &&
        !warehouseDropdownRef.current.contains(target) &&
        warehouseInputRef.current &&
        !warehouseInputRef.current.contains(target)
      ) {
        setWarehouseDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Підвантаження списку відділень при зміні senderCityRef
  useEffect(() => {
    if (!senderCityRef) {
      setWarehouses([]);
      return;
    }

    let isMounted = true;
    setLoadingWarehouses(true);

    fetchWarehouses(senderCityRef)
      .then((data) => {
        if (!isMounted) return;
        setWarehouses(data);
      })
      .catch((err) => {
        console.error('Failed to load warehouses in settings', err);
        if (isMounted) setWarehouses([]);
      })
      .finally(() => {
        if (isMounted) setLoadingWarehouses(false);
      });

    return () => {
      isMounted = false;
    };
  }, [senderCityRef]);

  // Пошук міст при введенні тексту
  useEffect(() => {
    const clean = cityInput.trim();
    if (clean.length < 2) {
      setCitySuggestions([]);
      return;
    }

    // Якщо поточний інпут вже точно відповідає вибраному місту — не повторювати запит
    if (senderCity && clean.toLowerCase() === senderCity.toLowerCase()) {
      return;
    }

    const timer = setTimeout(async () => {
      setLoadingCities(true);
      try {
        const results = await searchCities(clean);
        setCitySuggestions(results);
      } catch (err) {
        console.error('Error searching cities in settings', err);
      } finally {
        setLoadingCities(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [cityInput, senderCity]);

  // Фільтрація списку відділень за введеним номером або текстом
  const filteredWarehouses = useMemo(() => {
    const clean = warehouseInput.trim().toLowerCase();
    if (!clean || (senderWarehouse && clean === senderWarehouse.trim().toLowerCase())) {
      return warehouses;
    }

    const cleanNum = clean
      .replace(/^(відділення|поштомат|відділ|пункт)\s*(№|no|#)?\s*/i, '')
      .replace(/^(№|no|#)\s*/i, '')
      .trim();

    return warehouses.filter((w) => {
      if (cleanNum && (w.number === cleanNum || w.number.startsWith(cleanNum) || w.number.includes(cleanNum))) {
        return true;
      }
      return w.name.toLowerCase().includes(clean);
    });
  }, [warehouses, warehouseInput, senderWarehouse]);

  // Функція авто-заповнення даних відправника за API-ключем
  const handleResolveSender = async (keyToTest?: string) => {
    const targetKey = (keyToTest || npApiKey).trim();
    if (!targetKey || targetKey.includes('••••')) {
      return;
    }

    setIsResolving(true);
    setResolveStatus({ type: null, message: '' });

    try {
      const res = await resolveNpSenderProfile(targetKey);
      if (res.success && res.data) {
        let cityApplied = false;
        let whApplied = false;

        if (res.data.senderCityName) {
          setSenderCity(res.data.senderCityName);
          setCityInput(res.data.senderCityName);
          setSenderCityRef(res.data.senderCityRef);
          cityApplied = true;
        }

        if (res.data.senderWarehouseName) {
          setSenderWarehouse(res.data.senderWarehouseName);
          setWarehouseInput(res.data.senderWarehouseName);
          setSenderWarehouseRef(res.data.senderWarehouseRef);
          whApplied = true;
        }

        if (cityApplied && whApplied) {
          setResolveStatus({
            type: 'success',
            message: `✓ Автоматично визначено: ${res.data.senderCityName}, ${res.data.senderWarehouseName}`,
          });
        } else if (cityApplied) {
          setResolveStatus({
            type: 'success',
            message: `✓ Місто визначено: ${res.data.senderCityName}. Оберіть зручне відділення зі списку.`,
          });
        } else {
          setResolveStatus({
            type: 'success',
            message: '✓ Ключ перевірено. Будь ласка, оберіть ваше місто та відділення зі списку нижче.',
          });
        }
      } else {
        setResolveStatus({
          type: 'error',
          message: res.message || 'Не вдалося отримати профіль. Перевірте правильність API-ключа.',
        });
      }
    } catch {
      setResolveStatus({
        type: 'error',
        message: 'Помилка з’єднання при перевірці ключа Нової Пошти.',
      });
    } finally {
      setIsResolving(false);
    }
  };

  // Автоматична перевірка ключа після вставки (32-значний ключ Нової Пошти)
  const handleApiKeyChange = (val: string) => {
    setNpApiKey(val);
    const clean = val.trim();
    if (clean.length === 32 && !clean.includes('••••')) {
      handleResolveSender(clean);
    }
  };

  const handleCityPick = (city: CityOption) => {
    setSenderCity(city.name);
    setSenderCityRef(city.ref);
    setCityInput(city.present || city.name);
    setCityDropdownOpen(false);

    // Скидаємо попередньо обране відділення іншого міста
    setSenderWarehouse('');
    setSenderWarehouseRef('');
    setWarehouseInput('');
    setWarehouseDropdownOpen(true);
    setTimeout(() => {
      warehouseInputRef.current?.focus();
    }, 100);
  };

  const handleWarehousePick = (wh: WarehouseOption) => {
    setSenderWarehouse(wh.name);
    setSenderWarehouseRef(wh.ref);
    setWarehouseInput(wh.name);
    setWarehouseDropdownOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      monoToken: monoToken.includes('••••') ? undefined : monoToken.trim(),
      npApiKey: npApiKey.includes('••••') ? undefined : npApiKey.trim(),
      senderCity: senderCity.trim(),
      senderCityRef: senderCityRef.trim(),
      senderWarehouse: senderWarehouse.trim(),
      senderWarehouseRef: senderWarehouseRef.trim(),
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

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">API Key Нової Пошти</label>
                {npApiKey && !npApiKey.includes('••••') && (
                  <button
                    type="button"
                    onClick={() => handleResolveSender()}
                    disabled={isResolving}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 font-medium disabled:opacity-50"
                  >
                    {isResolving ? (
                      <span className="inline-block animate-spin">⟳</span>
                    ) : (
                      <span>⚡</span>
                    )}
                    {isResolving ? 'Перевіряємо...' : 'Підтягнути мої дані з НП'}
                  </button>
                )}
              </div>
              <input
                type="password"
                value={npApiKey}
                onChange={(e) => handleApiKeyChange(e.target.value)}
                onBlur={() => {
                  if (npApiKey.trim().length >= 30 && !npApiKey.includes('••••')) {
                    handleResolveSender();
                  }
                }}
                placeholder="Введіть 32-значний API ключ Нової Пошти"
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {resolveStatus.message && (
                <p
                  className={`text-[11px] mt-1.5 ${
                    resolveStatus.type === 'success' ? 'text-emerald-400 font-medium' : 'text-amber-400'
                  }`}
                >
                  {resolveStatus.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Поле вибору міста зі списку API Нової Пошти */}
              <div className="relative">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Місто відправника
                </label>
                <div className="relative">
                  <input
                    ref={cityInputRef}
                    type="text"
                    value={cityInput}
                    onChange={(e) => {
                      setCityInput(e.target.value);
                      setCityDropdownOpen(true);
                      if (!e.target.value.trim()) {
                        setSenderCity('');
                        setSenderCityRef('');
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                        setWarehouseInput('');
                      }
                    }}
                    onFocus={() => {
                      if (citySuggestions.length > 0 || cityInput.trim().length >= 2) {
                        setCityDropdownOpen(true);
                      }
                    }}
                    placeholder="Почніть вводити назву міста..."
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {loadingCities && (
                    <div className="absolute right-3 top-2.5 text-slate-400 text-xs animate-spin">
                      ⟳
                    </div>
                  )}
                </div>

                {cityDropdownOpen && citySuggestions.length > 0 && (
                  <div
                    ref={cityDropdownRef}
                    className="absolute z-40 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl divide-y divide-slate-800/60"
                  >
                    {citySuggestions.map((c) => (
                      <div
                        key={c.ref}
                        onClick={() => handleCityPick(c)}
                        className="px-3.5 py-2.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer flex flex-col transition-colors"
                      >
                        <span className="font-semibold text-slate-200">{c.name}</span>
                        <span className="text-[10px] text-slate-400">
                          {c.present || `${c.area} обл.`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Поле вибору відділення зі списку API Нової Пошти */}
              <div className="relative">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Відділення відправки
                </label>
                <div className="relative">
                  <input
                    ref={warehouseInputRef}
                    type="text"
                    value={warehouseInput}
                    disabled={!senderCityRef && !senderCity}
                    onChange={(e) => {
                      setWarehouseInput(e.target.value);
                      setWarehouseDropdownOpen(true);
                      if (!e.target.value.trim()) {
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                      }
                    }}
                    onFocus={() => {
                      if (senderCityRef || senderCity) {
                        setWarehouseDropdownOpen(true);
                      }
                    }}
                    placeholder={
                      !senderCityRef && !senderCity
                        ? 'Спочатку оберіть місто'
                        : 'Введіть номер або адресу відділення...'
                    }
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  {loadingWarehouses && (
                    <div className="absolute right-3 top-2.5 text-slate-400 text-xs animate-spin">
                      ⟳
                    </div>
                  )}
                </div>

                {warehouseDropdownOpen && filteredWarehouses.length > 0 && (
                  <div
                    ref={warehouseDropdownRef}
                    className="absolute z-40 left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-2xl divide-y divide-slate-800/60"
                  >
                    {filteredWarehouses.slice(0, 50).map((w) => (
                      <div
                        key={w.ref}
                        onClick={() => handleWarehousePick(w)}
                        className="px-3.5 py-2.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer flex flex-col transition-colors"
                      >
                        <span className="font-semibold text-slate-200">{w.name}</span>
                        {w.number && (
                          <span className="text-[10px] text-slate-500">
                            Відділення №{w.number}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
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
