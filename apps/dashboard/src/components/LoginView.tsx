import React, { useState } from 'react';
import {
  getInstagramOAuthUrl,
  loginWithAccessToken,
  devLogin,
  AuthSeller,
} from '../api/client';

interface LoginViewProps {
  isExchangingCode: boolean;
  errorMessage: string | null;
  onLoginSuccess: (seller: AuthSeller) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  isExchangingCode,
  errorMessage,
  onLoginSuccess,
}) => {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmittingToken, setIsSubmittingToken] = useState(false);
  const [isSubmittingDev, setIsSubmittingDev] = useState(false);

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('192.168.'));

  const handleDevLogin = async () => {
    setLocalError(null);
    setIsSubmittingDev(true);
    try {
      const { seller } = await devLogin();
      onLoginSuccess(seller);
    } catch (err: any) {
      setLocalError(err?.message || 'Не вдалося виконати локальний вхід');
    } finally {
      setIsSubmittingDev(false);
    }
  };

  const handleInstagramOAuth = async () => {
    setLocalError(null);
    setIsRedirecting(true);
    try {
      const url = await getInstagramOAuthUrl();
      window.location.href = url;
    } catch {
      setIsRedirecting(false);
      setLocalError('Не вдалося сформувати посилання авторизації Instagram');
    }
  };

  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken.trim()) return;
    setLocalError(null);
    setIsSubmittingToken(true);
    try {
      const { seller } = await loginWithAccessToken(accessToken.trim());
      onLoginSuccess(seller);
    } catch (err: any) {
      setLocalError(err?.message || 'Помилка перевірки маркера доступу');
    } finally {
      setIsSubmittingToken(false);
    }
  };

  const displayError = localError || errorMessage;

  return (
    <div className="min-h-screen w-full bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Декоративне світіння на фоні */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-3xl p-8 shadow-2xl backdrop-blur-xl relative z-10">
        {/* Логотип */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 p-0.5 flex items-center justify-center shadow-lg shadow-rose-500/20 mb-4">
            <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center font-extrabold text-xl text-white">
              iD
            </div>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Вхід у кабінет inDirect
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
            Увійдіть через ваш професійний акаунт Instagram, щоб керувати своїми чатами Direct, рахунками та ТТН.
          </p>
        </div>

        {isExchangingCode ? (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <div>
              <p className="text-sm font-semibold text-white">
                Підключаємо ваш Instagram-магазин...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Перевіряємо дозвіл та синхронізуємо діалоги Direct
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {displayError && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 leading-relaxed">
                {displayError}
              </div>
            )}

            {/* Локальний вхід для розробки (доступний на localhost) */}
            {isLocalhost && (
              <button
                type="button"
                onClick={handleDevLogin}
                disabled={isSubmittingDev}
                className="w-full py-3 px-5 rounded-2xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] transition-all shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSubmittingDev ? (
                  <span>Підключаємось до локальної БД...</span>
                ) : (
                  <>
                    <span>⚡</span>
                    <span>Увійти в локальну CRM (База даних PostgreSQL)</span>
                  </>
                )}
              </button>
            )}

            {/* Основна кнопка входу через Instagram OAuth */}
            <button
              type="button"
              onClick={handleInstagramOAuth}
              disabled={isRedirecting}
              className="w-full py-3.5 px-5 rounded-2xl font-bold text-sm text-white bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-600 hover:opacity-95 active:scale-[0.99] transition-all shadow-lg shadow-rose-500/20 flex items-center justify-center gap-3 disabled:opacity-60"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
              <span>
                {isRedirecting ? 'Перехід до Instagram...' : 'Увійти через Instagram'}
              </span>
            </button>

            {/* Додатковий швидкий вхід за маркером (для тестування без OAuth secret) */}
            <div className="pt-3 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => setShowTokenInput((v) => !v)}
                className="w-full text-[11px] text-slate-500 hover:text-slate-300 transition-colors text-center"
              >
                {showTokenInput
                  ? 'Сховати вхід за маркером доступу'
                  : 'Маєте маркер доступу з Meta Developers? Увійти за токеном →'}
              </button>

              {showTokenInput && (
                <form onSubmit={handleTokenLogin} className="mt-3 space-y-2.5">
                  <input
                    type="password"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder="Вставте маркер IGAG..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingToken || !accessToken.trim()}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                  >
                    {isSubmittingToken ? 'Перевірка маркера...' : 'Увійти за маркером'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500">
          <span>Захищено Meta Graph API</span>
          <a
            href="?demo=true"
            className="text-indigo-400 hover:text-indigo-300 font-medium"
          >
            Переглянути демо →
          </a>
        </div>
      </div>
    </div>
  );
};
