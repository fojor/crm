import React, { useState, useEffect, useRef } from 'react';
import { CityOption, WarehouseOption } from '../types';
import { searchCities, fetchWarehouses } from '../api/client';
import { DeliveryTruckIcon } from './Icons';

interface DeliverySectionProps {
  selectedCity: CityOption | null;
  onCitySelect: (city: CityOption | null) => void;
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
  const [cityInput, setCityInput] = useState(selectedCity?.present || selectedCity?.name || '');
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState<CityOption[]>([]);
  const [loadingCities, setLoadingCities] = useState(false);

  const [warehouseInput, setWarehouseInput] = useState(selectedWarehouse?.name || '');
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const [baseWarehouses, setBaseWarehouses] = useState<WarehouseOption[]>([]);
  const [searchResults, setSearchResults] = useState<WarehouseOption[] | null>(null);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const warehouseDropdownRef = useRef<HTMLDivElement>(null);
  const warehouseInputRef = useRef<HTMLInputElement>(null);

  // Синхронізація текстового поля з вибраним містом при зовнішній зміні
  useEffect(() => {
    if (selectedCity && !cityDropdownOpen) {
      setCityInput(selectedCity.present || selectedCity.name);
    } else if (!selectedCity && !cityDropdownOpen) {
      setCityInput('');
    }
  }, [selectedCity?.ref, selectedCity?.present, selectedCity?.name]);

  // Завантаження базового списку відділень/поштоматів для обраного міста
  useEffect(() => {
    if (!selectedCity) {
      setBaseWarehouses([]);
      setSearchResults(null);
      onWarehouseSelect(null);
      setWarehouseInput('');
      return;
    }

    let isMounted = true;
    setLoadingWarehouses(true);
    setBaseWarehouses([]);
    setSearchResults(null);
    onWarehouseSelect(null);
    setWarehouseInput('');

    fetchWarehouses(selectedCity.ref, deliveryType)
      .then((data) => {
        if (!isMounted) return;
        setBaseWarehouses(data);
      })
      .catch((err) => {
        console.error('Failed to load warehouses', err);
        if (isMounted) setBaseWarehouses([]);
      })
      .finally(() => {
        if (isMounted) setLoadingWarehouses(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCity?.ref, deliveryType]);

  const cleanWarehouseQuery = warehouseInput.trim();
  const isInputMatchingSelected = Boolean(
    selectedWarehouse && cleanWarehouseQuery === selectedWarehouse.name.trim()
  );

  // Обчислення відображуваних відділень (миттєва локальна фільтрація + результати пошуку)
  const displayedWarehouses = React.useMemo(() => {
    if (isInputMatchingSelected || !cleanWarehouseQuery) {
      return baseWarehouses;
    }
    if (searchResults !== null) {
      return searchResults;
    }
    const lower = cleanWarehouseQuery.toLowerCase();
    const cleanNum = cleanWarehouseQuery
      .replace(/^(відділення|поштомат|відділ|пункт)\s*(№|no|#)?\s*/i, '')
      .replace(/^(№|no|#)\s*/i, '')
      .trim();

    return baseWarehouses.filter((w) => {
      if (cleanNum && (w.number === cleanNum || w.number.startsWith(cleanNum) || w.number.includes(cleanNum))) {
        return true;
      }
      return w.name.toLowerCase().includes(lower);
    });
  }, [baseWarehouses, searchResults, cleanWarehouseQuery, isInputMatchingSelected]);

  // Debounced серверний пошук відділень/поштоматів (для великих списків та поштоматів)
  useEffect(() => {
    if (!selectedCity || isInputMatchingSelected || !cleanWarehouseQuery) {
      setSearchResults(null);
      return;
    }

    let isMounted = true;
    const timer = setTimeout(async () => {
      setLoadingWarehouses(true);
      try {
        const results = await fetchWarehouses(selectedCity.ref, deliveryType, cleanWarehouseQuery);
        if (isMounted) {
          setSearchResults(results);
        }
      } catch (err) {
        console.error('Error searching warehouses', err);
      } finally {
        if (isMounted) setLoadingWarehouses(false);
      }
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [cleanWarehouseQuery, selectedCity?.ref, deliveryType, isInputMatchingSelected]);

  // Закриття дропдаунів при кліку поза полем
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;

      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        inputRef.current &&
        !inputRef.current.contains(target)
      ) {
        setCityDropdownOpen(false);
        if (
          cityInput.trim() &&
          (!selectedCity ||
            (selectedCity.name.toLowerCase() !== cityInput.trim().toLowerCase() &&
              selectedCity.present?.toLowerCase() !== cityInput.trim().toLowerCase()))
        ) {
          const match = citySuggestions.find(
            (c) =>
              c.name.toLowerCase() === cityInput.trim().toLowerCase() ||
              c.present.toLowerCase() === cityInput.trim().toLowerCase()
          );
          if (match) {
            onCitySelect(match);
            setCityInput(match.present || match.name);
          }
        }
      }

      if (
        warehouseDropdownRef.current &&
        !warehouseDropdownRef.current.contains(target) &&
        warehouseInputRef.current &&
        !warehouseInputRef.current.contains(target)
      ) {
        setWarehouseDropdownOpen(false);
        if (selectedWarehouse) {
          setWarehouseInput(selectedWarehouse.name);
        }
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedWarehouse, selectedCity, cityInput, citySuggestions]);

  // Debounce пошук міст за введеними символами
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
    }, 250);

    return () => clearTimeout(timer);
  }, [cityInput]);

  const handleCityPick = (city: CityOption) => {
    onCitySelect(city);
    setCityInput(city.present || city.name);
    setCityDropdownOpen(false);
    onWarehouseSelect(null);
    setWarehouseInput('');
    setSearchResults(null);
    // Відкриваємо вибір відділення для обраного міста
    setWarehouseDropdownOpen(true);
    setTimeout(() => {
      warehouseInputRef.current?.focus();
    }, 100);
  };

  const handleQuickCity = async (cityName: string) => {
    setCityInput(cityName);
    setLoadingCities(true);
    try {
      const cities = await searchCities(cityName);
      if (cities.length > 0) {
        const exact = cities.find((c) => c.name.toLowerCase() === cityName.toLowerCase()) || cities[0];
        handleCityPick(exact);
      }
    } catch (err) {
      console.error('Error fetching quick city', err);
    } finally {
      setLoadingCities(false);
    }
  };

  const handleWarehousePick = (wh: WarehouseOption) => {
    onWarehouseSelect(wh);
    setWarehouseInput(wh.name);
    setSearchResults(null);
    setWarehouseDropdownOpen(false);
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
            placeholder="Введіть назву міста (наприклад: Київ, Львів, Одеса...)"
            value={cityInput}
            onFocus={() => {
              if (cityInput.trim().length >= 2) {
                setCityDropdownOpen(true);
              }
            }}
            onChange={(e) => {
              const val = e.target.value;
              setCityInput(val);
              setCityDropdownOpen(true);
              if (!val.trim()) {
                onCitySelect(null);
                onWarehouseSelect(null);
                setCitySuggestions([]);
              } else if (selectedCity && selectedCity.name !== val && selectedCity.present !== val) {
                onCitySelect(null);
                onWarehouseSelect(null);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (citySuggestions.length > 0) {
                  handleCityPick(citySuggestions[0]);
                }
              }
            }}
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all"
          />
          {cityInput.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCityInput('');
                onCitySelect(null);
                onWarehouseSelect(null);
                setCitySuggestions([]);
                setCityDropdownOpen(false);
                inputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
              title="Очистити"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Дропдаун автокомпліту міст */}
        {cityDropdownOpen && (
          <div
            ref={dropdownRef}
            className="absolute top-full left-0 right-0 mt-1.5 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-40 max-h-48 overflow-y-auto divide-y divide-slate-700/50"
          >
            {loadingCities ? (
              <div className="px-3.5 py-3 text-xs text-slate-400 flex items-center justify-center gap-2">
                <svg className="w-4 h-4 animate-spin text-indigo-400" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Пошук міст...</span>
              </div>
            ) : citySuggestions.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-400 text-center">
                {cityInput.trim().length < 2
                  ? 'Введіть щонайменше 2 літери...'
                  : 'Місто не знайдено. Спробуйте іншу назву'}
              </div>
            ) : (
              citySuggestions.map((c) => (
                <div
                  key={c.ref}
                  onClick={() => handleCityPick(c)}
                  className={`px-3.5 py-2.5 text-xs hover:bg-slate-700 cursor-pointer flex items-center justify-between transition-colors ${
                    selectedCity?.ref === c.ref ? 'bg-indigo-600/20 text-indigo-300 font-medium' : 'text-slate-200'
                  }`}
                >
                  <span>{c.present}</span>
                  <span className="text-[10px] text-slate-400">{c.area || 'Україна'}</span>
                </div>
              ))
            )}
          </div>
        )}

        {/* Швидкі міста */}
        <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1 text-xs">
          <span className="text-[10px] text-slate-500">Швидко:</span>
          {['Київ', 'Львів', 'Дніпро', 'Одеса', 'Харків'].map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => handleQuickCity(city)}
              className={`px-2 py-0.5 rounded-lg border text-xs transition-colors ${
                selectedCity?.name === city
                  ? 'bg-indigo-600/30 border-indigo-500 text-white font-medium'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700/60'
              }`}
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

      {/* 3. Пошук та вибір номера відділення/поштомату */}
      <div className="relative">
        <label className="block text-[11px] text-slate-400 mb-1">
          {deliveryType === 'branch' ? 'Відділення Нової Пошти' : 'Поштомат Нової Пошти'}
        </label>
        <div className="relative">
          <input
            ref={warehouseInputRef}
            type="text"
            id="warehouseInput"
            autoComplete="off"
            placeholder={
              !selectedCity
                ? 'Спочатку оберіть місто...'
                : deliveryType === 'branch'
                ? 'Оберіть відділення зі списку або введіть номер/вулицю...'
                : 'Оберіть поштомат зі списку або введіть номер/адресу...'
            }
            value={warehouseInput}
            disabled={!selectedCity}
            onFocus={() => {
              if (selectedCity) setWarehouseDropdownOpen(true);
            }}
            onChange={(e) => {
              const val = e.target.value;
              setWarehouseInput(val);
              setWarehouseDropdownOpen(true);
              if (!val.trim()) {
                onWarehouseSelect(null);
              }
            }}
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          />
          {warehouseInput.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setWarehouseInput('');
                onWarehouseSelect(null);
                setSearchResults(null);
                setWarehouseDropdownOpen(true);
                warehouseInputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
              title="Очистити"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          ) : (
            <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          )}
        </div>

        {/* Дропдаун автокомпліту відділень/поштоматів */}
        {warehouseDropdownOpen && selectedCity && (
          <div
            ref={warehouseDropdownRef}
            className="absolute top-full left-0 right-0 mt-1.5 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-40 max-h-56 overflow-y-auto divide-y divide-slate-700/50"
          >
            {loadingWarehouses && displayedWarehouses.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-400 flex items-center justify-center gap-2">
                <svg className="w-4 h-4 animate-spin text-indigo-400" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Завантаження відділень...</span>
              </div>
            ) : displayedWarehouses.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-400 text-center">
                Не знайдено доступних {deliveryType === 'branch' ? 'відділень' : 'поштоматів'} за вашим запитом
              </div>
            ) : (
              displayedWarehouses.map((wh) => (
                <div
                  key={wh.ref}
                  onClick={() => handleWarehousePick(wh)}
                  className={`px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between transition-colors ${
                    selectedWarehouse?.ref === wh.ref
                      ? 'bg-indigo-600/20 text-indigo-300 font-medium'
                      : 'text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <span className="leading-snug">{wh.name}</span>
                  {selectedWarehouse?.ref === wh.ref && (
                    <svg
                      className="w-4 h-4 text-indigo-400 shrink-0 ml-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
};
