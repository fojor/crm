import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { RecipientForm } from './components/RecipientForm';
import { DeliverySection } from './components/DeliverySection';
import { PaymentMethodSection } from './components/PaymentMethodSection';
import { MonobankBadge } from './components/MonobankBadge';
import { NovaPoshtaDirectGuarantee } from './components/NovaPoshtaDirectGuarantee';
import { Footer } from './components/Footer';
import { SuccessModal } from './components/SuccessModal';
import { ReceiptModal } from './components/ReceiptModal';
import { Toast } from './components/Toast';
import { OrderDetails, CityOption, WarehouseOption } from './types';
import { fetchOrder, submitPayment } from './api/client';
import { checkoutFormSchema } from '@crm/validation';

// Початкові демо-дані для відображення за замовчуванням
const DEFAULT_ORDER: OrderDetails = {
  id: 'k9x2w1',
  amount: 145000, // 1 450 грн
  description: 'Лляна сорочка Oversize (Беж, L)',
  status: 'DRAFT',
  allowFullPrepayment: true,
  allowCod: true,
  codAdvanceAmount: 0,
  paymentType: 'FULL',
  shop: {
    id: 'linen_mood',
    username: 'linen_mood.ua',
    name: '@linen_mood.ua',
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
  },
};

export default function App() {
  const [order, setOrder] = useState<OrderDetails>(DEFAULT_ORDER);
  const [orderId, setOrderId] = useState<string>('k9x2w1');
  const [isDemo, setIsDemo] = useState(true);

  // Payment method state
  const [paymentType, setPaymentType] = useState<'FULL' | 'COD'>('FULL');

  // Form State: поля форми порожні за замовчуванням, користувач заповнює сам
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedCity, setSelectedCity] = useState<CityOption | null>(null);
  const [deliveryType, setDeliveryType] = useState<'branch' | 'postomat'>('branch');
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseOption | null>(null);

  // UI State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [generatedTtn, setGeneratedTtn] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Визначення orderId з URL та завантаження замовлення
  useEffect(() => {
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    const searchParams = new URLSearchParams(window.location.search);
    const currentSlug = pathParts[0] || searchParams.get('order') || 'k9x2w1';

    setOrderId(currentSlug);
    setIsDemo(currentSlug === 'k9x2w1' || currentSlug === 'demo' || searchParams.get('demo') === 'true');

    // Перевірка чи повернення після оплати
    const statusParam = searchParams.get('status');
    if (statusParam === 'success') {
      setIsPaid(true);
      setIsSuccessModalOpen(true);
    }

    fetchOrder(currentSlug)
      .then((data) => {
        setOrder(data);
        if (data.status === 'DRAFT') {
          setPaymentType(!data.allowFullPrepayment && data.allowCod ? 'COD' : 'FULL');
        } else if (data.paymentType) {
          setPaymentType(data.paymentType);
        } else if (data.allowFullPrepayment === false && data.allowCod) {
          setPaymentType('COD');
        } else {
          setPaymentType('FULL');
        }
        if (
          data.customerName &&
          data.customerName !== 'Покупець' &&
          data.customerName !== 'Коваль Олена'
        ) {
          setFullName(data.customerName);
        }
        if (
          data.customerPhone &&
          data.customerPhone !== 'Очікує заповнення' &&
          !data.customerPhone.includes('1234567')
        ) {
          const clean = data.customerPhone.replace('+380', '');
          setPhone(clean);
        }
        if (data.status === 'PAID') {
          setIsPaid(true);
          setIsSuccessModalOpen(true);
          if (data.ttnNumber) setGeneratedTtn(data.ttnNumber);
        }
      })
      .catch(() => {
        // Якщо замовлення ще не в базі, залишаємо прототипні демо-дані
        setOrder({
          ...DEFAULT_ORDER,
          id: currentSlug,
        });
      });
  }, []);

  // Обробка відправки форми
  const handlePaymentSubmit = async () => {
    if (!selectedCity || !selectedCity.name?.trim() || !selectedCity.ref) {
      showToast('Будь ласка, оберіть місто доставки зі списку');
      return;
    }

    if (!selectedWarehouse || !selectedWarehouse.name?.trim() || !selectedWarehouse.ref) {
      showToast(
        deliveryType === 'branch'
          ? 'Будь ласка, оберіть відділення Нової Пошти'
          : 'Будь ласка, оберіть поштомат'
      );
      return;
    }

    // Валідація через Zod схему
    const formInput = {
      customerName: fullName,
      customerPhone: `+380${phone.replace(/\s+/g, '')}`,
      deliveryCityRef: selectedCity.ref,
      deliveryCityName: selectedCity.name,
      deliveryWarehouseRef: selectedWarehouse.ref,
      deliveryWarehouseNum: selectedWarehouse.number || '1',
      paymentType,
    };

    const validationResult = checkoutFormSchema.safeParse(formInput);
    if (!validationResult.success) {
      const errorMsg = validationResult.error.errors[0]?.message || 'Перевірте введені дані';
      showToast(errorMsg);
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await submitPayment(orderId, validationResult.data);

      if (res.paymentUrl) {
        // Редирект на захищену сторінку оплати Monobank
        window.location.href = res.paymentUrl;
      } else if (res.status === 'CONFIRMED_COD' || res.status === 'already_paid') {
        setGeneratedTtn(res.ttnNumber || '2045 0912 3456 78');
        setIsPaid(true);
        setIsSuccessModalOpen(true);
      } else {
        // Симуляція для тестового середовища
        setGeneratedTtn('2045 ' + Math.floor(1000000000 + Math.random() * 9000000000));
        setIsPaid(true);
        setIsSuccessModalOpen(true);
      }
    } catch (err: any) {
      showToast(err.message || 'Помилка під час ініціалізації оплати');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isInstagramBrowser =
    typeof navigator !== 'undefined' &&
    /Instagram|FBAN|FBAV/i.test(navigator.userAgent || '');

  // Безпечний розрахунок авансу, обмежений загальною вартістю товару
  const effectiveAdvanceKopiykas = Math.min(order.amount, (order.codAdvanceAmount || 0) * 100);
  const effectiveAdvanceUah = Math.round(effectiveAdvanceKopiykas / 100);
  const effectiveRemainingCodUah = Math.max(0, Math.round(order.amount / 100) - effectiveAdvanceUah);

  return (
    <>
      <Toast message={toastMessage} />

      {/* Головний мобільний контейнер чекауту (для Instagram In-App Browser) */}
      <main className="w-full max-w-md bg-slate-900/90 sm:border sm:border-slate-800/80 sm:rounded-3xl shadow-card backdrop-blur-xl flex flex-col min-h-screen sm:min-h-0 sm:max-h-[92vh] overflow-hidden transition-all duration-300">
        {isDemo && (
          <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-600 text-white text-[11px] font-medium px-4 py-1.5 flex items-center justify-between shrink-0 shadow-sm">
            <span className="flex items-center gap-1.5">
              <span>✨</span>
              <span>Інтерактивне демо (без списання коштів)</span>
            </span>
            <span className="bg-black/30 px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider">
              Тестовий режим
            </span>
          </div>
        )}

        <Header shop={order.shop} orderId={order.id} />

            {isPaid ? (
          <div className="flex-1 flex flex-col justify-between overflow-y-auto">
            {/* Банер статусу повернення */}
            {isInstagramBrowser ? (
              <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-950 border-b border-indigo-500/30 px-4 py-2.5 flex items-center justify-between text-xs text-indigo-200 shrink-0">
                <span className="flex items-center gap-2">
                  <span className="text-base text-indigo-400 font-bold animate-pulse">↖</span>
                  <span>Натисніть <strong>✕</strong> у верхньому кутку, щоб повернутися в чат</span>
                </span>
              </div>
            ) : (
              <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 border-b border-emerald-500/30 px-4 py-2.5 flex items-center justify-between text-xs text-emerald-200 shrink-0">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  <span>
                    {paymentType === 'COD' && (!order.codAdvanceAmount || order.codAdvanceAmount === 0)
                      ? 'Замовлення підтверджено • ТТН створено'
                      : 'Оплата підтверджена • Чек сформовано'}
                  </span>
                </span>
              </div>
            )}

            <div className="p-5 space-y-4">
              {/* Статус успіху */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="text-lg font-bold text-white">
                  {paymentType === 'COD' && (!order.codAdvanceAmount || order.codAdvanceAmount === 0)
                    ? 'Замовлення оформлено!'
                    : 'Оплата успішна!'}
                </h2>
                <p className="text-xs text-slate-300">
                  Замовлення <span className="font-mono text-emerald-400 font-semibold">#{order.id}</span> успішно{' '}
                  {paymentType === 'COD' && (!order.codAdvanceAmount || order.codAdvanceAmount === 0)
                    ? 'підтверджено'
                    : 'оплачено'}
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-medium">
                  {paymentType === 'COD' ? (
                    effectiveAdvanceUah > 0 ? (
                      <>
                        <span>Аванс {effectiveAdvanceUah.toLocaleString('uk-UA')} грн сплачено</span>
                        <span>•</span>
                        <span>
                          Післяплата{' '}
                          {effectiveRemainingCodUah.toLocaleString('uk-UA')}{' '}
                          грн
                        </span>
                      </>
                    ) : (
                      <>
                        <span>Оплата при отриманні: {Math.round(order.amount / 100).toLocaleString('uk-UA')} грн</span>
                        <span>•</span>
                        <span>Післяплата НП</span>
                      </>
                    )
                  ) : (
                    <>
                      <span>Сплачено {Math.round(order.amount / 100).toLocaleString('uk-UA')} грн</span>
                      <span>•</span>
                      <span>Monobank ✓</span>
                    </>
                  )}
                </div>
              </div>

              {/* Картка доставки та ТТН Нової Пошти */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-700/60">
                  <span className="flex items-center gap-1.5 font-medium text-white">
                    <span className="w-2 h-2 rounded-full bg-np"></span>
                    {generatedTtn || order.ttnNumber ? 'Експрес-накладна Нової Пошти' : 'Доставка Новою Поштою'}
                  </span>
                  <span
                    className={
                      generatedTtn || order.ttnNumber
                        ? 'text-emerald-400 font-mono text-[11px]'
                        : 'text-amber-400 font-medium text-[11px]'
                    }
                  >
                    {generatedTtn || order.ttnNumber ? 'Створено' : 'Очікує відправки'}
                  </span>
                </div>

                {generatedTtn || order.ttnNumber ? (
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-base sm:text-lg font-bold text-white tracking-wider">
                      {generatedTtn || order.ttnNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText((generatedTtn || order.ttnNumber || '').replace(/\s+/g, ''));
                        showToast('Номер ТТН скопійовано!');
                      }}
                      className="p-2 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-300 transition-colors flex items-center gap-1 text-xs"
                    >
                      <span>Скопіювати</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-300 py-0.5">
                    Дані доставки зафіксовано. Продавець надішле номер накладної після відправки замовлення.
                  </p>
                )}

                <div className="text-xs text-slate-300 pt-1 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Отримувач:</span>
                    <span className="text-white font-medium">{fullName || order.customerName || 'Отримувач'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Доставка:</span>
                    <span className="text-white font-medium text-right max-w-[200px] truncate">
                      {selectedCity ? `${selectedCity.name}, ` : ''}{selectedWarehouse?.name || order.deliveryWarehouseRef || 'Відділення Нової Пошти'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Товар:</span>
                    <span className="text-white font-medium truncate max-w-[200px]">{order.description}</span>
                  </div>
                </div>
              </div>

              {/* Кнопка перегляду електронного чека */}
              <button
                type="button"
                onClick={() => setIsReceiptModalOpen(true)}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 text-indigo-300 hover:text-white border border-indigo-500/30 hover:border-indigo-500/50 text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Переглянути електронний чек та квитанцію</span>
              </button>

              {/* Повідомлення про Direct */}
              <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                    />
                  </svg>
                </div>
                <p className="text-xs text-indigo-200">
                  {generatedTtn || order.ttnNumber ? (
                    <>
                      Чек та ТТН також продубльовано вам у повідомленнях <strong className="text-white">Instagram Direct</strong> від магазину.
                    </>
                  ) : (
                    <>
                      Підтвердження оплати та чек замовлення продубльовано вам у <strong className="text-white">Instagram Direct</strong>.
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Нижня плашка завершення */}
            <div className="p-4 border-t border-slate-800/80 bg-slate-900/95 space-y-2">
              {isInstagramBrowser ? (
                <div className="space-y-2">
                  <div className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs text-center font-medium flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Замовлення завершено • Натисніть <strong>✕</strong> угорі для виходу</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsReceiptModalOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Переглянути електронний чек</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <a
                    href={
                      order.shop?.username
                        ? `https://ig.me/m/${order.shop.username.replace(/^@/, '')}`
                        : 'instagram://direct-inbox'
                    }
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 hover:from-pink-600 hover:via-purple-700 hover:to-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-purple-500/25 transition-all text-center"
                  >
                    <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                    <span>Повернутися в додаток Instagram</span>
                  </a>
                  <p className="text-[11px] text-slate-400 text-center">
                    Чек та номер ТТН вже надіслано вам у Direct
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Скрол-зона форми */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              <ProductCard title={order.description} amountKopiykas={order.amount} />

              <RecipientForm
                fullName={fullName}
                onFullNameChange={setFullName}
                phone={phone}
                onPhoneChange={setPhone}
              />

              <DeliverySection
                selectedCity={selectedCity}
                onCitySelect={setSelectedCity}
                deliveryType={deliveryType}
                onDeliveryTypeChange={setDeliveryType}
                selectedWarehouse={selectedWarehouse}
                onWarehouseSelect={setSelectedWarehouse}
              />

              <PaymentMethodSection
                paymentType={paymentType}
                onPaymentTypeChange={setPaymentType}
                allowFullPrepayment={order.allowFullPrepayment ?? true}
                allowCod={order.allowCod ?? false}
                codAdvanceAmount={order.codAdvanceAmount ?? 0}
                totalAmountKopiykas={order.amount}
              />

              <MonobankBadge />

              <NovaPoshtaDirectGuarantee />
            </div>

            <Footer
              amountKopiykas={order.amount}
              paymentType={paymentType}
              advanceAmountKopiykas={effectiveAdvanceKopiykas}
              isSubmitting={isSubmitting}
              onSubmit={handlePaymentSubmit}
            />
          </>
        )}
      </main>

      {/* Модальне вікно успішної оплати */}
      <SuccessModal
        isOpen={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        onViewReceipt={() => {
          setIsSuccessModalOpen(false);
          setIsReceiptModalOpen(true);
        }}
        ttnNumber={generatedTtn || order.ttnNumber || '2045 0912 3456 78'}
        customerName={fullName}
        cityName={selectedCity?.name || 'Київ'}
        warehouseName={selectedWarehouse?.name || 'Відділення'}
        shopUsername={order.shop?.username}
        paymentType={paymentType}
        advanceAmount={effectiveAdvanceUah}
        totalAmount={order.amount}
      />

      {/* Модальне вікно електронного чека та демонстрації */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        orderId={order.id}
        orderAmount={order.amount}
        orderDescription={order.description}
        ttnNumber={generatedTtn || order.ttnNumber || '2045 0912 3456 78'}
        customerName={fullName}
        customerPhone={phone ? `+380${phone.replace(/\s+/g, '')}` : undefined}
        cityName={selectedCity?.name || order.deliveryCityName || 'Київ'}
        warehouseName={selectedWarehouse?.name || order.deliveryWarehouseRef || 'Відділення №1'}
        shopName={order.shop?.name || '@linen_mood.ua'}
        shopUsername={order.shop?.username}
        paymentType={paymentType}
        advanceAmount={effectiveAdvanceUah}
      />
    </>
  );
}
