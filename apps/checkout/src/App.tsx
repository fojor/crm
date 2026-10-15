import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { RecipientForm } from './components/RecipientForm';
import { DeliverySection } from './components/DeliverySection';
import { MonobankBadge } from './components/MonobankBadge';
import { NovaPoshtaDirectGuarantee } from './components/NovaPoshtaDirectGuarantee';
import { Footer } from './components/Footer';
import { SuccessModal } from './components/SuccessModal';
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
  shop: {
    id: 'linen_mood',
    username: 'linen_mood.ua',
    name: '@linen_mood.ua',
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=faces',
  },
};

const DEFAULT_CITY: CityOption = {
  ref: '8d5a980d-391c-11dd-90d9-001a92567626',
  name: 'Київ',
  area: 'Київська',
  present: 'м. Київ, Київська обл.',
};

export default function App() {
  const [order, setOrder] = useState<OrderDetails>(DEFAULT_ORDER);
  const [orderId, setOrderId] = useState<string>('k9x2w1');
  const [isDemo, setIsDemo] = useState(true);

  // Form State
  const [fullName, setFullName] = useState('Коваль Олена');
  const [phone, setPhone] = useState('97 123 45 67');
  const [selectedCity, setSelectedCity] = useState<CityOption | null>(DEFAULT_CITY);
  const [deliveryType, setDeliveryType] = useState<'branch' | 'postomat'>('branch');
  const [selectedWarehouse, setSelectedWarehouse] = useState<WarehouseOption | null>(null);

  // UI State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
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
      setIsSuccessModalOpen(true);
    }

    fetchOrder(currentSlug)
      .then((data) => {
        setOrder(data);
        if (data.customerName) setFullName(data.customerName);
        if (data.customerPhone) {
          const clean = data.customerPhone.replace('+380', '');
          setPhone(clean);
        }
        if (data.status === 'PAID') {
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
      } else if (res.status === 'already_paid') {
        setGeneratedTtn(res.ttnNumber || '2045 0912 3456 78');
        setIsSuccessModalOpen(true);
      } else {
        // Симуляція для тестового середовища
        setGeneratedTtn('2045 ' + Math.floor(1000000000 + Math.random() * 9000000000));
        setIsSuccessModalOpen(true);
      }
    } catch (err: any) {
      // Якщо це демо-режим, дозволяємо симуляцію успішної оплати без помилки
      if (isDemo || orderId === 'k9x2w1' || orderId === 'demo') {
        setGeneratedTtn('2045 ' + Math.floor(1000000000 + Math.random() * 9000000000));
        setIsSuccessModalOpen(true);
      } else {
        showToast(err.message || 'Помилка під час ініціалізації оплати');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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

          <MonobankBadge />

          <NovaPoshtaDirectGuarantee />
        </div>

        <Footer
          amountKopiykas={order.amount}
          isSubmitting={isSubmitting}
          onSubmit={handlePaymentSubmit}
        />
      </main>

      {/* Модальне вікно успішної оплати */}
      <SuccessModal
        isOpen={isSuccessModalOpen}
        onClose={() => setIsSuccessModalOpen(false)}
        ttnNumber={generatedTtn || order.ttnNumber || '2045 0912 3456 78'}
        customerName={fullName}
        cityName={selectedCity?.name || 'Київ'}
        warehouseName={selectedWarehouse?.name || 'Відділення №1'}
      />
    </>
  );
}
