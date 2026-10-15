import React from 'react';

interface RecipientFormProps {
  fullName: string;
  onFullNameChange: (name: string) => void;
  phone: string;
  onPhoneChange: (phone: string) => void;
}

export const RecipientForm: React.FC<RecipientFormProps> = ({
  fullName,
  onFullNameChange,
  phone,
  onPhoneChange,
}) => {
  // Форматування номера: "97 123 45 67"
  const handlePhoneInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/[^\d]/g, '');
    if (raw.startsWith('380')) {
      raw = raw.slice(3);
    } else if (raw.startsWith('0')) {
      raw = raw.slice(1);
    }
    // Обмежуємо 9 цифрами
    raw = raw.slice(0, 9);

    // Додаємо пробіли: XX XXX XX XX
    let formatted = '';
    if (raw.length > 0) formatted += raw.slice(0, 2);
    if (raw.length > 2) formatted += ' ' + raw.slice(2, 5);
    if (raw.length > 5) formatted += ' ' + raw.slice(5, 7);
    if (raw.length > 7) formatted += ' ' + raw.slice(7, 9);

    onPhoneChange(formatted);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
            />
          </svg>
          Отримувач посилки
        </label>
        <span className="text-[11px] text-slate-500">Для створення ТТН</span>
      </div>

      <div className="space-y-2.5">
        {/* ПІБ */}
        <div className="relative">
          <input
            type="text"
            id="fullName"
            placeholder="Прізвище та ім'я одержувача"
            value={fullName}
            onChange={(e) => onFullNameChange(e.target.value)}
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all"
          />
        </div>

        {/* Телефон */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <span className="text-slate-400 text-sm font-medium">🇺🇦 +380</span>
          </div>
          <input
            type="tel"
            id="phone"
            placeholder="XX XXX XX XX"
            maxLength={12}
            value={phone}
            onChange={handlePhoneInput}
            className="w-full bg-slate-800/60 border border-slate-700/80 rounded-xl pl-20 pr-3.5 py-3 text-sm text-white font-mono placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500 transition-all"
          />
        </div>
      </div>
    </section>
  );
};
