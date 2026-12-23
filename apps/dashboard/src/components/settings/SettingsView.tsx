import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SellerSettings, CityOption, WarehouseOption } from '../../types';
import { InstagramIcon, NovaPoshtaIcon } from '../Icons';
import { AutopilotCard } from './AutopilotCard';
import { searchCities, fetchWarehouses, resolveNpSenderProfile, validateMonoToken, validateCheckboxCredentials, deleteSellerAccount } from '../../api/client';
import { AlertTriangle, Trash2, Loader2, X, CreditCard, CheckCircle2, FileText } from 'lucide-react';

interface SettingsViewProps {
  settings: SellerSettings;
  onSave: (updated: Partial<SellerSettings>) => void;
  onAccountDeleted?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onSave, onAccountDeleted }) => {
  const [monoToken, setMonoToken] = useState(settings.monoTokenMasked || '');
  const [npApiKey, setNpApiKey] = useState(settings.npApiKeyMasked || '');

  // Стан перевірки токена Monobank
  const [isMonoValidating, setIsMonoValidating] = useState(false);
  const [monoStatus, setMonoStatus] = useState<{
    type: 'success' | 'warning' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });
  const [isMonoValidated, setIsMonoValidated] = useState<boolean>(true);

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
    type: 'success' | 'warning' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  // Стан валідації полів адреси відправника при збереженні
  const [validationErrors, setValidationErrors] = useState<{
    city?: string;
    warehouse?: string;
  }>({});

  // Способи оплати та післяплата
  const [allowFullPrepayment, setAllowFullPrepayment] = useState<boolean>(settings.allowFullPrepayment ?? true);
  const [allowCod, setAllowCod] = useState<boolean>(settings.allowCod ?? false);
  const [codAdvanceAmount, setCodAdvanceAmount] = useState<number>(settings.codAdvanceAmount ?? 0);

  // Стан фіскалізації Checkbox
  const [checkboxEnabled, setCheckboxEnabled] = useState<boolean>(settings.checkboxEnabled ?? false);
  const [checkboxLicenseKey, setCheckboxLicenseKey] = useState<string>(settings.checkboxLicenseKeyMasked || settings.checkboxLicenseKey || '');
  const [checkboxCashierLogin, setCheckboxCashierLogin] = useState<string>(settings.checkboxCashierLogin || '');
  const [checkboxCashierPin, setCheckboxCashierPin] = useState<string>(settings.hasCheckboxPin ? '••••••••' : (settings.checkboxCashierPin || ''));
  const [isCheckboxValidating, setIsCheckboxValidating] = useState<boolean>(false);
  const [checkboxStatus, setCheckboxStatus] = useState<{
    type: 'success' | 'warning' | 'error' | null;
    message: string;
  }>({
    type: settings.checkboxConnected ? 'success' : null,
    message: settings.checkboxConnected ? `✓ Каса підключена: ${settings.checkboxCashierName || 'Касир ФОП'}` : '',
  });

  // Стан видалення облікового запису (Danger Zone)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'ВИДАЛИТИ') return;
    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await deleteSellerAccount();
      if (res.success) {
        setIsDeleteModalOpen(false);
        setMonoToken('');
        setNpApiKey('');
        setSenderCity('');
        setSenderCityRef('');
        setSenderWarehouse('');
        setSenderWarehouseRef('');
        setCityInput('');
        setWarehouseInput('');
        onAccountDeleted?.();
      } else {
        setDeleteError(res.message || 'Помилка видалення акаунта');
      }
    } catch (err: any) {
      setDeleteError(err?.message || 'Не вдалося виконати видалення');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const cityDropdownRef = useRef<HTMLDivElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);
  const warehouseDropdownRef = useRef<HTMLDivElement>(null);
  const warehouseInputRef = useRef<HTMLInputElement>(null);

  // Синхронізація з пропсами при першому завантаженні або оновленні
  useEffect(() => {
    setMonoToken(settings.monoTokenMasked || '');
    setMonoStatus({ type: null, message: '' });
    setIsMonoValidated(true);
    setNpApiKey(settings.npApiKeyMasked || '');
    setSenderCity(settings.senderCity || '');
    setSenderCityRef(settings.senderCityRef || '');
    setCityInput(settings.senderCity || '');
    setSenderWarehouse(settings.senderWarehouse || '');
    setSenderWarehouseRef(settings.senderWarehouseRef || '');
    setWarehouseInput(settings.senderWarehouse || '');
    setAllowFullPrepayment(settings.allowFullPrepayment ?? true);
    setAllowCod(settings.allowCod ?? false);
    setCodAdvanceAmount(settings.codAdvanceAmount ?? 0);
    setCheckboxEnabled(settings.checkboxEnabled ?? false);
    setCheckboxLicenseKey(settings.checkboxLicenseKeyMasked || settings.checkboxLicenseKey || '');
    setCheckboxCashierLogin(settings.checkboxCashierLogin || '');
    setCheckboxCashierPin(settings.hasCheckboxPin ? '••••••••' : (settings.checkboxCashierPin || ''));
    setCheckboxStatus({
      type: settings.checkboxConnected ? 'success' : null,
      message: settings.checkboxConnected ? `✓ Каса підключена: ${settings.checkboxCashierName || 'Касир ФОП'}` : '',
    });
    setValidationErrors({});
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

  // Обробник зміни токена Monobank
  const handleMonoTokenChange = (val: string) => {
    setMonoToken(val);
    const clean = val.trim();
    if (!clean) {
      setMonoStatus({ type: null, message: '' });
      setIsMonoValidated(true);
    } else if (clean === settings.monoTokenMasked) {
      setMonoStatus({ type: null, message: '' });
      setIsMonoValidated(true);
    } else {
      setIsMonoValidated(false);
      setMonoStatus({
        type: 'warning',
        message: 'Токен змінено. Натисніть «Перевірити токен» або перейдіть до наступного поля.',
      });
      if (clean.length >= 30 && !clean.includes('••••')) {
        handleValidateMonoToken(clean);
      }
    }
  };

  // Функція перевірки токена еквайрингу Monobank
  const handleValidateMonoToken = async (tokenToTest?: string): Promise<boolean> => {
    const targetToken = (tokenToTest !== undefined ? tokenToTest : monoToken).trim();
    if (!targetToken) {
      setMonoStatus({ type: null, message: '' });
      setIsMonoValidated(true);
      return true;
    }
    if (targetToken.includes('••••')) {
      setMonoStatus({ type: null, message: '' });
      setIsMonoValidated(true);
      return true;
    }

    setIsMonoValidating(true);
    setMonoStatus({ type: null, message: '' });

    try {
      const res = await validateMonoToken(targetToken);
      if (res.success && res.data) {
        setIsMonoValidated(true);
        const merchantInfo = res.data.merchantName ? `: ${res.data.merchantName}` : '';
        setMonoStatus({
          type: 'success',
          message: `✓ Токен підтверджено банком${merchantInfo}`,
        });
        return true;
      } else {
        setIsMonoValidated(false);
        setMonoStatus({
          type: 'error',
          message: res.message || 'Недійсний токен еквайрингу Monobank (банк відхилив доступ)',
        });
        return false;
      }
    } catch {
      setIsMonoValidated(false);
      setMonoStatus({
        type: 'error',
        message: 'Помилка з’єднання при перевірці токена Monobank',
      });
      return false;
    } finally {
      setIsMonoValidating(false);
    }
  };

  // Перевірка наявності змін у полях форм (dirty state)
  const isFormChanged = useMemo(() => {
    const initialMono = (settings.monoTokenMasked || '').trim();
    const currentMono = monoToken.trim();
    if (currentMono !== initialMono) return true;

    const initialNpKey = (settings.npApiKeyMasked || '').trim();
    const currentNpKey = npApiKey.trim();
    if (currentNpKey !== initialNpKey) return true;

    const initialCity = (settings.senderCity || '').trim();
    const currentCity = senderCity.trim();
    const currentCityInput = cityInput.trim();
    if (currentCity !== initialCity || currentCityInput !== initialCity) return true;

    const initialCityRef = (settings.senderCityRef || '').trim();
    const currentCityRef = senderCityRef.trim();
    if (currentCityRef !== initialCityRef) return true;

    const initialWh = (settings.senderWarehouse || '').trim();
    const currentWh = senderWarehouse.trim();
    const currentWhInput = warehouseInput.trim();
    if (currentWh !== initialWh || currentWhInput !== initialWh) return true;

    const initialWhRef = (settings.senderWarehouseRef || '').trim();
    const currentWhRef = senderWarehouseRef.trim();
    if (currentWhRef !== initialWhRef) return true;

    if (allowFullPrepayment !== (settings.allowFullPrepayment ?? true)) return true;
    if (allowCod !== (settings.allowCod ?? false)) return true;
    if (codAdvanceAmount !== (settings.codAdvanceAmount ?? 0)) return true;

    if (checkboxEnabled !== (settings.checkboxEnabled ?? false)) return true;
    const initialCbKey = (settings.checkboxLicenseKeyMasked || settings.checkboxLicenseKey || '').trim();
    if (checkboxLicenseKey.trim() !== initialCbKey) return true;
    if (checkboxCashierLogin.trim() !== (settings.checkboxCashierLogin || '').trim()) return true;
    const initialCbPin = (settings.hasCheckboxPin ? '••••••••' : (settings.checkboxCashierPin || '')).trim();
    if (checkboxCashierPin.trim() !== initialCbPin) return true;

    return false;
  }, [
    settings.monoTokenMasked,
    monoToken,
    settings.npApiKeyMasked,
    npApiKey,
    settings.senderCity,
    settings.senderCityRef,
    settings.senderWarehouse,
    settings.senderWarehouseRef,
    senderCity,
    senderCityRef,
    cityInput,
    senderWarehouse,
    senderWarehouseRef,
    warehouseInput,
    allowFullPrepayment,
    allowCod,
    codAdvanceAmount,
    settings.allowFullPrepayment,
    settings.allowCod,
    settings.codAdvanceAmount,
    checkboxEnabled,
    checkboxLicenseKey,
    checkboxCashierLogin,
    checkboxCashierPin,
    settings.checkboxEnabled,
    settings.checkboxLicenseKeyMasked,
    settings.checkboxLicenseKey,
    settings.checkboxCashierLogin,
    settings.checkboxCashierPin,
    settings.hasCheckboxPin,
  ]);

  // Стан доступності кнопки "Зберегти зміни" (активна ТІЛЬКИ при наявності змін та валідності форми)
  const isFormValidToSave = useMemo(() => {
    // 1. Якщо змін немає взагалі — кнопка неактивна
    if (!isFormChanged) return false;

    // 2. Якщо триває процес валідації чи резолвінгу
    if (isResolving || isMonoValidating) return false;

    // 3. Перевірка Нової Пошти: валідуємо адресу ТІЛЬКИ якщо Нову Пошту було змінено або введено новий ключ
    const hasNp = Boolean(npApiKey && npApiKey.trim());
    const isNpChanged =
      npApiKey.trim() !== (settings.npApiKeyMasked || '').trim() ||
      senderCity.trim() !== (settings.senderCity || '').trim() ||
      senderWarehouse.trim() !== (settings.senderWarehouse || '').trim() ||
      cityInput.trim() !== (settings.senderCity || '').trim() ||
      warehouseInput.trim() !== (settings.senderWarehouse || '').trim();

    if (hasNp && isNpChanged) {
      if (resolveStatus.type === 'error' || resolveStatus.type === 'warning') return false;
      if (validationErrors.city || validationErrors.warehouse) return false;
      if (!senderCity.trim() || !senderCityRef.trim()) return false;
      if (!senderWarehouse.trim() || !senderWarehouseRef.trim()) return false;
      if (!cityInput.trim() || !warehouseInput.trim()) return false;
    }

    // 4. Перевірка Monobank: якщо введено новий токен (без крапок), він має бути підтверджений
    const hasNewMono = Boolean(monoToken && monoToken.trim() && !monoToken.includes('••••'));
    if (hasNewMono) {
      if (monoStatus.type === 'error' || monoStatus.type === 'warning') return false;
      if (!isMonoValidated) return false;
    }

    // 5. Перевірка способів оплати: щонайменше один має бути активним
    if (!allowFullPrepayment && !allowCod) return false;
    if (allowCod && (isNaN(codAdvanceAmount) || codAdvanceAmount < 0)) return false;

    return true;
  }, [
    isFormChanged,
    isResolving,
    isMonoValidating,
    resolveStatus.type,
    monoStatus.type,
    validationErrors,
    npApiKey,
    senderCity,
    senderCityRef,
    senderWarehouse,
    senderWarehouseRef,
    cityInput,
    warehouseInput,
    monoToken,
    isMonoValidated,
    allowFullPrepayment,
    allowCod,
    codAdvanceAmount,
    settings.npApiKeyMasked,
    settings.senderCity,
    settings.senderWarehouse,
  ]);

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
          if (res.data.senderCityRef) {
            setSenderCityRef(res.data.senderCityRef);
          }
          cityApplied = true;
          setValidationErrors((prev) => ({ ...prev, city: undefined }));
        }

        if (res.data.senderWarehouseName) {
          setSenderWarehouse(res.data.senderWarehouseName);
          setWarehouseInput(res.data.senderWarehouseName);
          if (res.data.senderWarehouseRef) {
            setSenderWarehouseRef(res.data.senderWarehouseRef);
          }
          whApplied = true;
          setValidationErrors((prev) => ({ ...prev, warehouse: undefined }));
        }

        if (cityApplied && whApplied) {
          // Якщо обидва поля автоматично визначено — ворнінгу немає
          setResolveStatus({ type: null, message: '' });
          setValidationErrors({});
        } else if (cityApplied) {
          setResolveStatus({
            type: 'warning',
            message: `✓ Місто визначено: ${res.data.senderCityName}. Будь ласка, оберіть відділення зі списку нижче.`,
          });
          setWarehouseDropdownOpen(true);
          setTimeout(() => {
            warehouseInputRef.current?.focus();
          }, 150);
        } else {
          setResolveStatus({
            type: 'warning',
            message: '✓ Ключ дійсний. Будь ласка, оберіть ваше місто та відділення відправника зі списку нижче.',
          });
          setCityDropdownOpen(true);
          setTimeout(() => {
            cityInputRef.current?.focus();
          }, 150);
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
    if (!clean) {
      setValidationErrors({});
      setResolveStatus({ type: null, message: '' });
      setSenderCity('');
      setSenderCityRef('');
      setCityInput('');
      setSenderWarehouse('');
      setSenderWarehouseRef('');
      setWarehouseInput('');
    } else if (clean !== settings.npApiKeyMasked) {
      setSenderCity('');
      setSenderCityRef('');
      setCityInput('');
      setSenderWarehouse('');
      setSenderWarehouseRef('');
      setWarehouseInput('');
      setValidationErrors({});
      setResolveStatus({ type: null, message: '' });
    }
    if (clean.length === 32 && !clean.includes('••••')) {
      handleResolveSender(clean);
    }
  };

  const handleCityPick = (city: CityOption) => {
    setSenderCity(city.name);
    setSenderCityRef(city.ref);
    setCityInput(city.present || city.name);
    setCityDropdownOpen(false);
    setValidationErrors((prev) => ({ ...prev, city: undefined }));

    // Скидаємо попередньо обране відділення іншого міста
    setSenderWarehouse('');
    setSenderWarehouseRef('');
    setWarehouseInput('');
    setWarehouseDropdownOpen(true);
    setTimeout(() => {
      warehouseInputRef.current?.focus();
    }, 100);

    // Показуємо ворнінг, що необхідно вибрати відділення
    setResolveStatus({
      type: 'warning',
      message: `✓ Місто обрано: ${city.name}. Будь ласка, оберіть відділення зі списку нижче.`,
    });
  };

  const handleWarehousePick = (wh: WarehouseOption) => {
    setSenderWarehouse(wh.name);
    setSenderWarehouseRef(wh.ref);
    setWarehouseInput(wh.name);
    setWarehouseDropdownOpen(false);
    setValidationErrors((prev) => ({ ...prev, warehouse: undefined }));

    // Ворнінг зникає, коли форма повністю заповнена (є і місто, і відділення)
    if (senderCity.trim() && senderCityRef.trim()) {
      setResolveStatus({ type: null, message: '' });
      setValidationErrors({});
    }
  };

  const handleValidateCheckbox = async () => {
    if (!checkboxLicenseKey.trim() || !checkboxCashierPin.trim()) return;
    setIsCheckboxValidating(true);
    setCheckboxStatus({ type: null, message: '' });
    try {
      const res = await validateCheckboxCredentials(
        checkboxLicenseKey.includes('••••') ? (settings.checkboxLicenseKey || '') : checkboxLicenseKey.trim(),
        checkboxCashierLogin.trim(),
        checkboxCashierPin.includes('••••') ? (settings.checkboxCashierPin || '') : checkboxCashierPin.trim()
      );
      if (res.success && res.data) {
        setCheckboxStatus({
          type: 'success',
          message: `✓ Касу успішно верифіковано: ${res.data.cashierName || 'Касир ФОП'}`,
        });
      } else {
        setCheckboxStatus({
          type: 'error',
          message: res.message || 'Недійсні дані ліцензії каси або пін-код',
        });
      }
    } catch (err: any) {
      setCheckboxStatus({
        type: 'error',
        message: err?.message || 'Помилка з’єднання з Checkbox',
      });
    } finally {
      setIsCheckboxValidating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isFormValidToSave) {
      return;
    }

    setValidationErrors({});
    setResolveStatus({ type: null, message: '' });
    setMonoStatus({ type: null, message: '' });

    onSave({
      monoToken: monoToken.includes('••••') ? undefined : monoToken.trim(),
      npApiKey: npApiKey.includes('••••') ? undefined : npApiKey.trim(),
      senderCity: senderCity.trim(),
      senderCityRef: senderCityRef.trim(),
      senderWarehouse: senderWarehouse.trim(),
      senderWarehouseRef: senderWarehouseRef.trim(),
      allowFullPrepayment,
      allowCod,
      codAdvanceAmount: Math.max(0, Math.round(codAdvanceAmount || 0)),
      checkboxEnabled,
      checkboxLicenseKey: checkboxLicenseKey.includes('••••') ? undefined : checkboxLicenseKey.trim(),
      checkboxCashierLogin: checkboxCashierLogin.trim(),
      checkboxCashierPin: checkboxCashierPin.includes('••••') ? undefined : checkboxCashierPin.trim(),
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
        <div data-testid="monobank-card" className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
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
              <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Підключено
              </span>
            ) : (
              <span className="text-[10px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                Не підключено
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between mb-0.5">
              <label className="block text-xs font-semibold text-slate-300">X-Token інтернет-еквайрингу</label>
              {monoToken && !monoToken.includes('••••') && (
                <button
                  type="button"
                  onClick={() => handleValidateMonoToken()}
                  disabled={isMonoValidating}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors flex items-center gap-1 font-medium disabled:opacity-50"
                >
                  {isMonoValidating ? (
                    <span className="inline-block animate-spin">⟳</span>
                  ) : (
                    <span>⚡</span>
                  )}
                  {isMonoValidating ? 'Перевіряємо токен...' : 'Перевірити токен'}
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                value={monoToken}
                onChange={(e) => handleMonoTokenChange(e.target.value)}
                onBlur={() => {
                  if (monoToken.trim().length >= 10 && !monoToken.includes('••••') && !isMonoValidated) {
                    handleValidateMonoToken();
                  }
                }}
                placeholder="Введіть токен інтернет-еквайрингу"
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-10"
              />
              {monoToken && (
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
                  <button
                    type="button"
                    onClick={() => handleMonoTokenChange('')}
                    className="text-slate-400 hover:text-rose-400 transition-colors p-1 rounded"
                    title="Очистити токен Monobank"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {monoStatus.message && (
              <p
                className={`text-[11px] mt-1.5 flex items-center gap-1.5 font-medium ${
                  monoStatus.type === 'success'
                    ? 'text-emerald-400'
                    : monoStatus.type === 'warning'
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {monoStatus.type === 'warning' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
                {monoStatus.type === 'error' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />}
                {monoStatus.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />}
                <span>{monoStatus.message}</span>
              </p>
            )}
            <p className="text-[11px] text-slate-500">
              {settings.monoConnected
                ? 'Токен підключено. Щоб змінити — вставте новий. Щоб відключити — очистіть поле (хрестиком або Backspace) та збережіть.'
                : 'Отримується в особистому кабінеті ФОП у веб-версії Monobank (розділ «Еквайринг» → «Налаштування»).'}
            </p>
          </div>
        </div>

        {/* 3. Нова Пошта */}
        <div data-testid="novaposhta-card" className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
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
              <span className="text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Підключено
              </span>
            ) : (
              <span className="text-[10px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                Не підключено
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

              <div className="relative">
                <input
                  type="text"
                  value={npApiKey}
                  onChange={(e) => handleApiKeyChange(e.target.value)}
                  onBlur={() => {
                    if (
                      npApiKey.trim().length >= 30 &&
                      !npApiKey.includes('••••') &&
                      (!senderCity || !senderWarehouse)
                    ) {
                      handleResolveSender();
                    }
                  }}
                  placeholder="Введіть 32-значний API ключ Нової Пошти"
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-10"
                />
                {npApiKey && (
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
                    <button
                      type="button"
                      onClick={() => handleApiKeyChange('')}
                      className="text-slate-400 hover:text-rose-400 transition-colors p-1 rounded"
                      title="Очистити ключ Нової Пошти"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
              {resolveStatus.message && (
                <p
                  className={`text-[11px] mt-1.5 flex items-center gap-1.5 font-medium ${
                    resolveStatus.type === 'success'
                      ? 'text-emerald-400'
                      : resolveStatus.type === 'warning'
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {resolveStatus.type === 'warning' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />}
                  {resolveStatus.type === 'error' && <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />}
                  {resolveStatus.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />}
                  <span>{resolveStatus.message}</span>
                </p>
              )}
              <p className="text-[11px] text-slate-500 mt-1.5">
                {settings.npConnected
                  ? 'Ключ підключено. Щоб змінити — вставте новий. Щоб відключити — очистіть поле (хрестиком або Backspace) та збережіть.'
                  : '32-значний ключ з особистого кабінету «Нова Пошта» (розділ «Налаштування» → «Безпека»).'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Поле вибору міста зі списку API Нової Пошти */}
              <div className="relative">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Місто відправника {Boolean(npApiKey && npApiKey.trim()) && <span className="text-rose-400">*</span>}
                </label>
                <div className="relative">
                  <input
                    ref={cityInputRef}
                    type="text"
                    value={cityInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCityInput(val);
                      setCityDropdownOpen(true);
                      if (validationErrors.city) {
                        setValidationErrors((prev) => ({ ...prev, city: undefined }));
                      }
                      if (!val.trim()) {
                        setSenderCity('');
                        setSenderCityRef('');
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                        setWarehouseInput('');
                        setResolveStatus({
                          type: 'warning',
                          message: 'Оберіть місто відправника зі списку',
                        });
                      } else if (senderCity && val.trim().toLowerCase() !== senderCity.trim().toLowerCase()) {
                        setSenderCity('');
                        setSenderCityRef('');
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                        setWarehouseInput('');
                        setResolveStatus({
                          type: 'warning',
                          message: 'Будь ласка, оберіть місто зі списку підказок',
                        });
                      }
                    }}
                    onFocus={() => {
                      if (citySuggestions.length > 0 || cityInput.trim().length >= 2) {
                        setCityDropdownOpen(true);
                      }
                    }}
                    placeholder="Почніть вводити назву міста..."
                    className={`w-full bg-slate-800/80 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 transition-colors ${
                      validationErrors.city
                        ? 'border-rose-500/80 focus:ring-rose-500 bg-rose-500/5'
                        : 'border-slate-700 focus:ring-indigo-500'
                    }`}
                  />
                  {loadingCities && (
                    <div className="absolute right-3 top-2.5 text-slate-400 text-xs animate-spin">
                      ⟳
                    </div>
                  )}
                </div>

                {validationErrors.city && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium animate-in fade-in duration-150">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{validationErrors.city}</span>
                  </p>
                )}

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
                  Відділення відправки {Boolean(npApiKey && npApiKey.trim()) && <span className="text-rose-400">*</span>}
                </label>
                <div className="relative">
                  <input
                    ref={warehouseInputRef}
                    type="text"
                    value={warehouseInput}
                    disabled={!senderCityRef && !senderCity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setWarehouseInput(val);
                      setWarehouseDropdownOpen(true);
                      if (validationErrors.warehouse) {
                        setValidationErrors((prev) => ({ ...prev, warehouse: undefined }));
                      }
                      if (!val.trim()) {
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                        if (senderCityRef) {
                          setResolveStatus({
                            type: 'warning',
                            message: 'Будь ласка, оберіть відділення відправки зі списку',
                          });
                        }
                      } else if (senderWarehouse && val.trim().toLowerCase() !== senderWarehouse.trim().toLowerCase()) {
                        setSenderWarehouse('');
                        setSenderWarehouseRef('');
                        setResolveStatus({
                          type: 'warning',
                          message: 'Будь ласка, оберіть відділення зі списку підказок',
                        });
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
                    className={`w-full bg-slate-800/80 border rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      validationErrors.warehouse
                        ? 'border-rose-500/80 focus:ring-rose-500 bg-rose-500/5'
                        : 'border-slate-700 focus:ring-indigo-500'
                    }`}
                  />
                  {loadingWarehouses && (
                    <div className="absolute right-3 top-2.5 text-slate-400 text-xs animate-spin">
                      ⟳
                    </div>
                  )}
                </div>

                {validationErrors.warehouse && (
                  <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1 font-medium animate-in fade-in duration-150">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{validationErrors.warehouse}</span>
                  </p>
                )}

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

        {/* 4. Способи оплати та умови доставки */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-xs text-white">Способи оплати та умови доставки</h3>
              <p className="text-[11px] text-slate-400">Виберіть, які варіанти оплати будуть доступні покупцям на сторінці чекауту</p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {/* Варіант 1: Повна онлайн-оплата */}
            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/40 border border-slate-700/60 hover:border-slate-600 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={allowFullPrepayment}
                onChange={(e) => setAllowFullPrepayment(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              />
              <div className="flex-1 space-y-0.5">
                <div className="text-xs font-semibold text-white">Повна онлайн-оплата</div>
                <p className="text-[11px] text-slate-400">Клієнт сплачує 100% вартості замовлення</p>
              </div>
            </label>

            {/* Варіант 2: Доставка з післяплатою */}
            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-800/40 border border-slate-700/60 hover:border-slate-600 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={allowCod}
                onChange={(e) => setAllowCod(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
              />
              <div className="flex-1 space-y-0.5">
                <div className="text-xs font-semibold text-white">Доставка з післяплатою (накладений платіж)</div>
                <p className="text-[11px] text-slate-400">Клієнт сплачує аванс (або без авансу), а решту сплачує при отриманні</p>
              </div>
            </label>

            {/* Поле обов'язкового авансу, якщо післяплату активовано */}
            {allowCod && (
              <div className="pl-7 pr-1 pt-1 pb-1 space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-3.5 rounded-xl bg-indigo-950/30 border border-indigo-500/20 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-200">
                      Сума обов'язкового авансу (грн)
                    </label>
                    <div className="relative w-full sm:w-36">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        value={codAdvanceAmount === 0 ? '' : codAdvanceAmount}
                        placeholder="0"
                        onChange={(e) => {
                          const val = e.target.value.trim();
                          setCodAdvanceAmount(val === '' ? 0 : Math.max(0, parseInt(val, 10) || 0));
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right pr-9"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-sans pointer-events-none">
                        грн
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {codAdvanceAmount === 0 ? (
                      <>Встановлено <strong>0 грн</strong>: клієнт зможе оформити замовлення з післяплатою без попередньої оплати (вся сума буде вказана у накладному платежі Нової Пошти).</>
                    ) : (
                      <>Клієнт сплатить онлайн <strong>{codAdvanceAmount} грн</strong> авансу, а залишок суми замовлення буде автоматично додано як накладений платіж у накладну Нової Пошти.</>
                    )}
                  </p>
                </div>
              </div>
            )}

            {!allowFullPrepayment && !allowCod && (
              <div className="flex items-center gap-2 text-xs text-rose-400 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Будь ласка, оберіть щонайменше один спосіб оплати.</span>
              </div>
            )}
          </div>
        </div>

        {/* 5. Фіскалізація (Checkbox ПРРО) */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 md:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-xs text-white">Фіскалізація чеків (Checkbox ПРРО)</h3>
                <p className="text-[11px] text-slate-400">Автоматична реєстрація електронних фіскальних чеків у ДПС України</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={checkboxEnabled}
                onChange={(e) => setCheckboxEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {checkboxEnabled && (
            <div className="space-y-4 pt-2 border-t border-slate-800 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Ключ ліцензії каси (License Key) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={checkboxLicenseKey}
                    onChange={(e) => {
                      setCheckboxLicenseKey(e.target.value);
                      setCheckboxStatus({ type: null, message: '' });
                    }}
                    placeholder="Наприклад: 341a99f1-..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-300">
                    Логін касира (Email або телефон)
                  </label>
                  <input
                    type="text"
                    value={checkboxCashierLogin}
                    onChange={(e) => {
                      setCheckboxCashierLogin(e.target.value);
                      setCheckboxStatus({ type: null, message: '' });
                    }}
                    placeholder="cashier@example.com"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Пін-код або пароль касира <span className="text-rose-400">*</span>
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={checkboxCashierPin}
                    onChange={(e) => {
                      setCheckboxCashierPin(e.target.value);
                      setCheckboxStatus({ type: null, message: '' });
                    }}
                    placeholder="Введіть пін-код касира"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleValidateCheckbox}
                    disabled={isCheckboxValidating || !checkboxLicenseKey.trim() || !checkboxCashierPin.trim()}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {isCheckboxValidating ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Перевірка...</span>
                      </>
                    ) : (
                      <span>Перевірити касу</span>
                    )}
                  </button>
                </div>
              </div>

              {checkboxStatus.message && (
                <div
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs ${
                    checkboxStatus.type === 'success'
                      ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-300'
                      : 'bg-rose-500/10 border border-rose-500/25 text-rose-300'
                  }`}
                >
                  {checkboxStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span>{checkboxStatus.message}</span>
                </div>
              )}

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Чеки реєструються в системі Checkbox (з використанням хмарного КЕП) автоматично при створенні ТТН або підтвердженні оплати, а посилання на фіскальний чек автоматично додається у повідомлення клієнту.
              </p>
            </div>
          )}
        </div>

        {/* Загальне попередження при наявності помилок валідації */}
        {(validationErrors.city || validationErrors.warehouse) && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs animate-in fade-in duration-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Для збереження налаштувань Нової Пошти оберіть місто та відділення відправника зі списку.
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={!isFormValidToSave}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-all shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-indigo-600 disabled:active:scale-100"
        >
          Зберегти зміни
        </button>
      </form>

      {/* Автопілот — окрема картка поза формою, зберігається незалежно (AC-18) */}
      <AutopilotCard />

      {/* Небезпечна зона (Danger Zone) — Видалення акаунту згідно з Meta/GDPR */}
      <div className="mt-10 pt-8 border-t border-slate-800">
        <div className="p-5 sm:p-6 rounded-2xl bg-rose-950/20 border border-rose-900/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Небезпечна зона (Danger Zone)</span>
              </div>
              <h3 className="text-sm font-bold text-white">Видалення облікового запису та очищення всіх даних</h3>
              <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                Назавжди видаляє ваш профіль продавця, токени Instagram Graph API, збережені ключі Monobank та Нової Пошти,
                а також безповоротно стирає історію всіх діалогів, повідомлень та замовлень відповідно до вимог Meta Platforms та GDPR.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText('');
                setDeleteError(null);
                setIsDeleteModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-xs font-semibold transition-all shrink-0 cursor-pointer shadow-sm active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Видалити акаунт</span>
            </button>
          </div>
        </div>
      </div>

      {/* Модальне вікно підтвердження видалення акаунту */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-rose-900/60 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeletingAccount}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-white">Ви дійсно хочете видалити акаунт?</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ця дія є <strong>остаточною та незворотною</strong>. Будуть негайно анульовані токени Instagram та назавжди видалені з бази даних:
              </p>
              <ul className="text-xs text-slate-400 space-y-1 list-disc pl-5">
                <li>Усі чати та історія повідомлень Direct</li>
                <li>Реєстр замовлень та адреси покупців</li>
                <li>Збережені ключі Monobank та Нової Пошти</li>
              </ul>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
                {deleteError}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Для підтвердження введіть слово <span className="text-rose-400 font-bold font-mono">ВИДАЛИТИ</span> нижче:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="ВИДАЛИТИ"
                disabled={isDeletingAccount}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 font-mono"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeletingAccount}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText.trim().toUpperCase() !== 'ВИДАЛИТИ' || isDeletingAccount}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {isDeletingAccount ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Видалення...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Видалити назавжди</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
