import React from 'react';
import angelicMascotUrl from '../assets/images/angelic_winter_mascot_1797767522760.jpg';
import angelicHeroUrl from '../assets/images/angelic_winter_hero_1797767524230.jpg';

export { angelicMascotUrl, angelicHeroUrl };

export function CoquetteBow({ className = 'w-6 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 26"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Left ribbon loop */}
      <path
        d="M19 11.5C14.5 5 5.5 3.5 3.5 9.5C1.8 14.6 8.8 16.5 19 13.5Z"
        fill="#f9b8d4"
        stroke="#ffe6f1"
        strokeWidth="1"
      />
      {/* Right ribbon loop */}
      <path
        d="M21 11.5C25.5 5 34.5 3.5 36.5 9.5C38.2 14.6 31.2 16.5 21 13.5Z"
        fill="#f9b8d4"
        stroke="#ffe6f1"
        strokeWidth="1"
      />
      {/* Left ribbon tail */}
      <path
        d="M18.2 13.8L12.5 23.5L16.5 21.8L19.5 15Z"
        fill="#ec93ba"
      />
      {/* Right ribbon tail */}
      <path
        d="M21.8 13.8L27.5 23.5L23.5 21.8L20.5 15Z"
        fill="#ec93ba"
      />
      {/* Center satin knot with tiny pearl sheen */}
      <ellipse cx="20" cy="12.5" rx="3.4" ry="2.8" fill="#ffd9e8" stroke="#ffffff" strokeWidth="0.9" />
      <circle cx="19.1" cy="11.7" r="0.8" fill="#ffffff" />
    </svg>
  );
}

export function TinySparkle({ className = 'w-3 h-3 text-amber-200' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0L9.8 6.2L16 8L9.8 9.8L8 16L6.2 9.8L0 8L6.2 6.2Z" />
    </svg>
  );
}
