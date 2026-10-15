import React from 'react';
import { NovaPoshtaIcon } from './Icons';

export const NovaPoshtaDirectGuarantee: React.FC = () => {
  return (
    <div className="rounded-xl bg-slate-800/30 border border-slate-800 p-3.5 text-[11px] text-slate-400 flex items-start gap-3">
      <div className="w-10 h-10 flex-shrink-0 mt-0.5 rounded-lg flex items-center justify-center bg-np/15 p-0.5 border border-np/20">
        <NovaPoshtaIcon className="w-full h-full text-np" />
      </div>
      <span className="leading-relaxed">
        Номер накладної Нової Пошти буде згенеровано відразу після оплати і надіслано вам у{' '}
        <strong className="text-slate-200">Direct Instagram</strong>.
      </span>
    </div>
  );
};
