import React from 'react';

export function BrandMark({ darkMode = false }: { darkMode?: boolean }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <svg viewBox="0 0 32 32" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 drop-shadow-[0_1px_2px_rgba(214,40,108,0.16)]" aria-hidden="true">
        <defs>
          <radialGradient id="bmPearlCore" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFF9FB" />
            <stop offset="100%" stopColor="#FFC2DA" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="16" r="13.5" fill="url(#bmPearlCore)" fillOpacity={darkMode ? '0.28' : '0.45'} stroke={darkMode ? '#FF9BC4' : '#D69A86'} strokeOpacity="0.65" strokeWidth="0.95" />
        <path
          d="M16 4.5L22.5 16L16 27.5L9.5 16Z"
          fill={darkMode ? '#FF8CB8' : '#D6286C'}
          fillOpacity={darkMode ? '0.28' : '0.18'}
          stroke={darkMode ? '#FF8CB8' : '#D6286C'}
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 16C11.8 13.4 20.2 13.4 23.5 16"
          fill="none"
          stroke={darkMode ? '#FFD2A6' : '#D69A86'}
          strokeOpacity="0.82"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <circle cx="16" cy="16" r="2.5" fill={darkMode ? '#FF8CB8' : '#D6286C'} />
        <circle cx="16" cy="16" r="1" fill="#FFF4EC" />
      </svg>
      <span
        className={`font-display-ar text-[1.22rem] sm:text-[1.35rem] leading-[1.3] font-bold whitespace-nowrap tracking-[-0.01em] transition-colors ${
          darkMode ? 'text-[#FFF7FA]' : 'text-[#360D21]'
        }`}
      >
        ليالي الورد
      </span>
    </div>
  );
}
