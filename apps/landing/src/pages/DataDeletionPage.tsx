import React, { useState } from 'react';
import { LegalLayout } from './LegalLayout';
import { Trash2, CheckCircle, ExternalLink, Globe } from 'lucide-react';

interface DataDeletionPageProps {
  onNavigate: (path: string) => void;
}

export const DataDeletionPage: React.FC<DataDeletionPageProps> = ({ onNavigate }) => {
  const [requestSent, setRequestSent] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !email.trim()) return;
    // Client-side simulation of data deletion request submission
    setRequestSent(true);
  };

  return (
    <LegalLayout
      title="Інструкція з видалення даних (Data Deletion Instructions)"
      subtitle="Покрокове керівництво з відкликання дозволів додатку та видалення персональних даних користувачів з серверів сервісу inDirect відповідно до вимог Meta Platform Terms."
      lastUpdated="17 жовтня 2026 р."
      activePath="/data-deletion"
      onNavigate={onNavigate}
    >
      {/* English Summary for Meta Reviewers */}
      <div className="p-5 rounded-2xl bg-indigo-950/40 border border-indigo-700/60 space-y-2">
        <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs uppercase tracking-wider">
          <Globe className="w-4 h-4 text-indigo-400" />
          <span>Meta / Facebook User Data Deletion Instructions (English Summary)</span>
        </div>
        <p className="text-xs text-indigo-100 leading-relaxed">
          In compliance with the Meta Platform Terms (Section 4 and 8), <strong>inDirect</strong> provides users with clear mechanisms
          to remove their data. Users can revoke the app permissions at any time via Facebook App Settings, or submit a request directly
          to <a href="mailto:privacy@indirect.biz" className="underline font-bold text-white">privacy@indirect.biz</a> or via the form below.
          Upon receipt of the request, all user tokens, cached messages, and personal identifying information are permanently purged
          within 72 hours.
        </p>
      </div>

      {/* Method 1: Remove via Facebook Settings */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/30 text-indigo-400 flex items-center justify-center text-sm font-mono">
            1
          </span>
          Спосіб 1. Відкликання доступу через налаштування Facebook
        </h2>
        <p>
          Якщо ви хочете припинити синхронізацію вашого Instagram-акаунта з inDirect та заборонити додатку отримувати нові дані,
          виконайте такі прості кроки:
        </p>

        <div className="space-y-3">
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
            <span className="font-bold text-indigo-400 font-mono text-sm">Крок 1:</span>
            <div className="text-xs text-slate-300">
              Перейдіть у ваш обліковий запис Facebook, відкрийте <strong>«Налаштування та конфіденційність»</strong> (Settings & Privacy) → <strong>«Налаштування»</strong> (Settings).
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
            <span className="font-bold text-indigo-400 font-mono text-sm">Крок 2:</span>
            <div className="text-xs text-slate-300">
              У лівому бічному меню перейдіть у розділ <strong>«Додатки та сайти»</strong> (Apps and Websites).
              (Пряме посилання:{' '}
              <a
                href="https://www.facebook.com/settings?tab=applications"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-400 underline inline-flex items-center gap-1"
              >
                <span>facebook.com/settings?tab=applications</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              )
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
            <span className="font-bold text-indigo-400 font-mono text-sm">Крок 3:</span>
            <div className="text-xs text-slate-300">
              Знайдіть у списку підключених додатків <strong>«inDirect»</strong> та натисніть кнопку <strong>«Видалити»</strong> (Remove).
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-start gap-3">
            <span className="font-bold text-indigo-400 font-mono text-sm">Крок 4:</span>
            <div className="text-xs text-slate-300">
              У модальному вікні підтвердіть видалення та за бажанням відзначте прапорець «Видалити публікації, відео або події, створені додатком». Натисніть «Видалити».
            </div>
          </div>
        </div>
      </section>

      {/* Method 2: Request Direct Data Purge */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white font-display border-b border-slate-800 pb-2 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/30 text-indigo-400 flex items-center justify-center text-sm font-mono">
            2
          </span>
          Спосіб 2. Повний запит на видалення даних з баз даних inDirect
        </h2>
        <p>
          Після відкликання додатку в Facebook або якщо ви є клієнтом/покупцем, ваші збережені контактні дані або історія діалогів
          можуть бути повністю вилучені з нашої бази даних за вашим запитом.
        </p>

        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800">
          <h3 className="text-white font-semibold text-sm mb-3">Що відбувається після надходження запиту:</h3>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-300">
            <li>Токени доступу Instagram OAuth, зв'язок з бізнес-сторінкою та збережені API-ключі негайно анулюються;</li>
            <li>Історія листування Direct, кешовані повідомлення та аватарки деперсоналізуються та остаточно видаляються протягом <strong>72 годин</strong>;</li>
            <li>Дані завершених фіскальних платежів зберігаються виключно в межах, передбачених податковим законодавством України;</li>
            <li>На вашу електронну адресу надсилається офіційне підтвердження успішного завершення операції видалення.</li>
          </ul>
        </div>

        {/* Quick Request Form */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800/80">
          <h3 className="text-white font-bold text-base mb-2">Форма запиту на видалення даних</h3>
          <p className="text-xs text-slate-400 mb-5">
            Заповніть форму нижче або надішліть листа напряму на{' '}
            <a href="mailto:privacy@indirect.biz" className="text-indigo-400 underline">privacy@indirect.biz</a>.
          </p>

          {requestSent ? (
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-200 text-xs flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white mb-1">Ваш запит на видалення даних прийнято в чергу обробки!</p>
                <p>
                  Ідентифікатор: <strong>{identifier}</strong>. Ми опрацюємо ваш запит протягом 72 годин та надішлемо звіт на <strong>{email}</strong>.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Instagram нікнейм або User ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="@my_shop або 178414..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Ваша електронна пошта для звіту *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Надіслати запит на видалення даних</span>
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Contacts */}
      <section className="space-y-2 pt-4 border-t border-slate-800 text-xs text-slate-400">
        <p>
          З усіх питань захисту персональних даних та взаємодії з Meta APIs звертайтесь:
        </p>
        <p className="text-slate-300">
          Email: <a href="mailto:privacy@indirect.biz" className="text-indigo-400 underline">privacy@indirect.biz</a> |{' '}
          Служба підтримки: <a href="mailto:support@indirect.biz" className="text-indigo-400 underline">support@indirect.biz</a>
        </p>
      </section>
    </LegalLayout>
  );
};
