import React from 'react';
import { getTranslations } from '../i18n/translations';
import type { Language } from '../types/finance';

interface BrandLogoProps {
  lang: Language;
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ lang, compact = false }) => {
  const t = getTranslations(lang);

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg
        width={compact ? 32 : 38}
        height={compact ? 32 : 38}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#065F46" />
        <rect x="4" y="4" width="56" height="56" rx="11" stroke="#10B981" strokeOpacity="0.32" strokeWidth="1.5" />
        <path
          d="M17 42V29C17 26.7909 18.7909 25 21 25H26C28.2091 25 30 26.7909 30 29V42"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M36 42V22C36 19.7909 37.7909 18 40 18H45C47.2091 18 49 19.7909 49 22V42"
          stroke="#FBBF24"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path d="M13 46.5H52" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
        <path
          d="M22.5 19.5C27 14 34 13.5 40 16.5"
          stroke="#FBBF24"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="42" cy="17.5" r="2.2" fill="#FBBF24" />
      </svg>
      <div className="min-w-0">
        <div className="font-bold tracking-tight text-slate-900 whitespace-nowrap leading-none text-base sm:text-lg">
          {t.brandName}
        </div>
        <div className="text-[11px] font-medium text-slate-500 whitespace-nowrap mt-0.5 leading-none">
          {t.createdBy}
        </div>
      </div>
    </div>
  );
};
