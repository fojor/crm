import React from 'react';

// Офіційний логотип Нової Пошти (червоні стрілки/хрест)
export function NovaPoshtaIcon({ className = 'w-4 h-4 text-np' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M2.5 2.5h7.2v2.4H4.9v4.8H2.5V2.5zm11.8 0h7.2v7.2h-2.4V4.9h-4.8V2.5zM2.5 14.3h2.4v4.8h4.8v2.4H2.5v-7.2zm16.6 4.8v-4.8h2.4v7.2h-7.2v-2.4h4.8zM10.8 7.2h2.4v9.6h-2.4V7.2zm-3.6 3.6h9.6v2.4H7.2v-2.4z" />
    </svg>
  );
}

// Іконка вантажівки для блоку "ДОСТАВКА НОВОЮ ПОШТОЮ" (замість червоної крапки)
export function DeliveryTruckIcon({ className = 'w-4 h-4 text-indigo-400' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"
      />
    </svg>
  );
}

// Перевірений синій значок акаунта Instagram
export function VerifiedBadgeIcon({ className = 'w-4 h-4 text-sky-400' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
  );
}
