import { useState, useEffect } from 'react';
import { X, Sparkles, Lightbulb, MessageSquare, CheckCircle2, Loader2, Send } from 'lucide-react';
import { FeedbackType } from '@crm/validation';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: FeedbackType;
  apiUrl?: string;
}

export function FeedbackModal({
  isOpen,
  onClose,
  initialType = 'PRO_WAITLIST',
  apiUrl,
}: FeedbackModalProps) {
  const [activeType, setActiveType] = useState<FeedbackType>(initialType);
  const [contact, setContact] = useState('');
  const [shopUrl, setShopUrl] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Скидати стан при зміні початкового типу або відкритті модалки
  useEffect(() => {
    if (isOpen) {
      setActiveType(initialType);
      setSuccess(false);
      setErrorMessage(null);
    }
  }, [isOpen, initialType]);

  // Закриття по натисканню Esc
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resolvedApiUrl =
    apiUrl ||
    (import.meta as any).env?.VITE_API_URL ||
    (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:3000'
      : 'https://api.indirect.biz');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.trim()) {
      setErrorMessage('Вкажіть ваш контакт (Email, Telegram або Instagram)');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`${resolvedApiUrl}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: activeType,
          contact: contact.trim(),
          shopUrl: shopUrl.trim() || undefined,
          message: message.trim() || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || 'Не вдалося надіслати форму. Спробуйте пізніше.');
      }

      setSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Сталася помилка при відправці. Перевірте з’єднання.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 text-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Кнопка закриття */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Закрити"
        >
          <X className="w-5 h-5" />
        </button>

        {success ? (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-white">
              {activeType === 'PRO_WAITLIST'
                ? 'Ви у списку очікування PRO!'
                : 'Дякуємо за вашу пропозицію!'}
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              {activeType === 'PRO_WAITLIST'
                ? 'Ми зв’яжемося з вами, щойно запустимо ШІ-Автопілот у закрите тестування. Знижка 50% закріплена за вашим контактом.'
                : 'Ваше повідомлення передано напряму розробникам. Ми постійно вдосконалюємо сервіс на основі ваших відгуків.'}
            </p>
            <div className="pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-700 transition-colors"
              >
                Зрозуміло, закрити
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Вибір типу звернення */}
            <div className="flex p-1 bg-slate-950/80 rounded-2xl border border-slate-800 mb-6 gap-1">
              <button
                type="button"
                onClick={() => setActiveType('PRO_WAITLIST')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeType === 'PRO_WAITLIST'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>PRO ШІ-Автопілот</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveType('FEATURE_REQUEST')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeType === 'FEATURE_REQUEST'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                <span>Ідея фічі</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveType('GENERAL_FEEDBACK')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeType === 'GENERAL_FEEDBACK'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-indigo-300" />
                <span>Зворотний зв’язок</span>
              </button>
            </div>

            {/* Заголовок та підзаголовок залежно від типу */}
            <div className="mb-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {activeType === 'PRO_WAITLIST' && (
                  <>
                    <span>Ранній доступ до PRO</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      -50% знижка
                    </span>
                  </>
                )}
                {activeType === 'FEATURE_REQUEST' && <span>Запропонувати функцію</span>}
                {activeType === 'GENERAL_FEEDBACK' && <span>Зворотний зв’язок</span>}
              </h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {activeType === 'PRO_WAITLIST' &&
                  'Залиште контакт, і ми підключимо ваш магазин до закритого тестування ШІ-Автопілоту першими зі спеціальною ціною.'}
                {activeType === 'FEATURE_REQUEST' &&
                  'Якої функції вам не вистачає для ідеальної роботи в Instagram? Напишіть, і ми візьмемо її в розробку.'}
                {activeType === 'GENERAL_FEEDBACK' &&
                  'Маєте запитання, відгук або враження від роботи з чекаутом та кабінетом? Будемо раді почути.'}
              </p>
            </div>

            {/* Повідомлення про помилку */}
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {errorMessage}
              </div>
            )}

            {/* Форма */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Контакт для зв’язку <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Email, Telegram (@username) або Instagram"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Нікнейм магазину в Instagram <span className="text-slate-500 font-normal">(опціонально)</span>
                </label>
                <input
                  type="text"
                  value={shopUrl}
                  onChange={(e) => setShopUrl(e.target.value)}
                  placeholder="@vash_magazyn або посилання"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {activeType === 'PRO_WAITLIST'
                    ? 'Коментар або які фічі ШІ найбільше цікавлять'
                    : 'Ваше повідомлення'}
                  <span className="text-slate-500 font-normal">
                    {activeType === 'PRO_WAITLIST' ? ' (опціонально)' : ''}
                  </span>
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    activeType === 'PRO_WAITLIST'
                      ? 'Наприклад: продаємо жіночий одяг, хочемо щоб бот відповідав на питання за розмірами...'
                      : 'Опишіть вашу ідею або враження детальніше...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white font-bold text-xs shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Надсилаємо...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {activeType === 'PRO_WAITLIST'
                          ? 'Повідомити про запуск ШІ зі знижкою'
                          : 'Надіслати повідомлення'}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] text-slate-500 text-center pt-1">
                Жодного спаму. Використовуємо контакти лише для зв’язку щодо вашого звернення.
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
