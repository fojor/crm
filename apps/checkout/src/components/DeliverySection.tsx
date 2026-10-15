import React, { useState, useEffect, useRef } from 'react';
import { CityOption, WarehouseOption } from '../types';
import { searchCities, fetchWarehouses } from '../api/client';
import { DeliveryTruckIcon } from './Icons';

interface DeliverySectionProps {
  selectedCity: CityOption | null;
  onCitySelect: (city: CityOption) => void;
  deliveryType: 'branch' | 'postomat';
  onDeliveryTypeChange: (type: 'branch' | 'postomat') => void;
  selectedWarehouse: WarehouseOption | null;
  onWarehouseSelect: (warehouse: WarehouseOption | null) => void;
}

export const DeliverySection: React.FC<DeliverySectionProps> = ({
  selectedCity,
  onCitySelect,
  deliveryType,
  onDeliveryTypeChange,
  selectedWarehouse,
  onWarehouseSelect,
}) => {
  const [cityInput, setCityInput] = useState('Київ');
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState<CityOption[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);

  const [warehouses, setWarehouses] = useState<WarehouseOption[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ініціалізація дефолтного міста (Київ)
  useEffect(() => {
    let isMounted = true;
    searchCities('Київ').then((cities) => {
      if (isMounted && cities.length > 0) {
        onCitySelect(cities[0]);
        setCityInput(cities[0].name);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Підвантаження списку відділень при зміні міста або типу доставки
  useEffect(() => {
    if (!selectedCity) return;

    let isMounted = true;
    setLoadingWarehouses(true);

    fetchWarehouses(selectedCity.ref, deliveryType)
      .then((data) => {
        if (!isMounted) return;
        setWarehouses(data);
        if (data.length > 0) {
          // За замовчуванням вибираємо перше відділення/поштомат
          onWarehouseSelect(data[0]);
        } else {
          onWarehouseSelect(null);
        }
      })
      .catch((err) => {
        console.error('Failed to load warehouses', err);
        if (isMounted) setWarehouses([]);
      })
      .finally(() => {
        if (isMounted) setLoadingWarehouses(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCity?.ref, deliveryType]);

  // Закриття дропдауну при кліку поза полем
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setCityDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounce пошук міст
  useEffect(() => {
    const clean = cityInput.trim();
    if (clean.length < 2) {
      setCitySuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoadingCities(true);
      try {
        const results = await searchCities(clean);
        setCitySuggestions(results);
      } catch (err) {
        console.error('Error searching cities', err);
      } finally {
        setLoadingCities(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [cityInput]);

  const handleCityPick = (city: CityOption) => {
    onCitySelect(city);
    setCityInput(city.name);
    setCityDropdownOpen(false);
  };

  const handleQuickCity = async (cityName: string) => {
    setCityInput(cityName);
    const cities = await searchCities(cityName);
    if (cities.length > 0) {
      handleCityPick(cities[0]);
    }
  };

  return (
    <section className="space-y-3">
      {/* Заголовок блоку доставки з іконкою вантажівки */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <DeliveryTruckIcon className="w-4 h-4 text-indigo-400" />
          Доставка Новою Поштою
        </label>
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <svg className="w-3 h-3 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm.75 11.25h-1.5v-1.5h1.5v1.5zm0-3h-1.5V5.5h1.5v4.25z" />
          </svg>
          За тарифами НП
        </span>
      </div>

      {/* 1. Пошук населеного пункту */}
      <div className="relative">
        <label className="block text-[11px] text-slate-400 mb-1">Місто або село</label>
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            id="cityInput"
            autoComplete="off"
            placeholder="Введіть назву міста (наприклад: Київ, Львів...)"
            value={cityInput}
            onFocus={() => setCityDropdownOpen(true)}
            onChange={(e) => {
              setCityInput(e.target.value);
              setCityDropdownOpen(true);
            }}
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all"
          />
          {cityInput.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCityInput('');
                inputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Дропдаун автокомпліту міст */}
        {cityDropdownOpen && citySuggestions.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute top-full left-0 right-0 mt-1.5 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-40 max-h-48 overflow-y-auto divide-y divide-slate-700/50"
          >
            {citySuggestions.map((c) => (
              <div
                key={c.ref}
                onClick={() => handleCityPick(c)}
                className="px-3.5 py-2.5 text-xs text-slate-200 hover:bg-slate-700 cursor-pointer flex items-center justify-between"
              >
                <span>{c.present}</span>
                <span className="text-[10px] text-slate-400">{c.area || 'Україна'}</span>
              </div>
            ))}
          </div>
        )}

        {/* Швидкі міста */}
        <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1 text-xs">
          <span className="text-[10px] text-slate-500">Швидко:</span>
          {['Київ', 'Львів', 'Дніпро', 'Одеса'].map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleQuickCity(city)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 transition-colors"
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Вибір типу: Відділення / Поштомат */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => onDeliveryTypeChange('branch')}
          className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-medium transition-all shadow-sm ${
            deliveryType === 'branch'
              ? 'border-indigo-500 bg-indigo-500/15 text-white'
              : 'border-slate-700 bg-slate-800/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
          Відділення
        </button>

        <button
          type="button"
          onClick={() => onDeliveryTypeChange('postomat')}
          className={`flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-medium transition-all ${
            deliveryType === 'postomat'
              ? 'border-indigo-500 bg-indigo-500/15 text-white'
              : 'border-slate-700 bg-slate-800/60 text-slate-400 hover:text-slate-200'
          }`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
          </svg>
          Поштомат
        </button>
      </div>

      {/* 3. Дропдаун вибору номера відділення/поштомату */}
      <div>
        <label className="block text-[11px] text-slate-400 mb-1">
          {deliveryType === 'branch' ? 'Оберіть відділення' : 'Оберіть поштомат'}
        </label>
        <div className="relative">
          <select
            id="warehouseSelect"
            disabled={loadingWarehouses}
            value={selectedWarehouse?.ref || ''}
            onChange={(e) => {
              const wh = warehouses.find((w) => w.ref === e.target.value);
              onWarehouseSelect(wh || null);
            }}
            className="w-full bg-slate-800/80 border border-slate-700/80 rounded-xl px-3.5 py-3 text-sm text-white appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all pr-10 disabled:opacity-50"
          >
            {loadingWarehouses ? (
              <option value="">Завантаження відділень...</option>
            ) : warehouses.length === 0 ? (
              <option value="">Немає доступних відділень для цього типу</option>
            ) : (
              warehouses.map((w) => (
                <option key={w.ref} value={w.ref}>
                  {w.name}
                </option>
              ))
            )}
          </select>

          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
};
