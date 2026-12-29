import React from 'react';

type FlakeKind = 'dot' | 'star' | 'heart' | 'snowflake';

const FLAKES: Array<{
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  kind: FlakeKind;
}> = [
  { left: '3%', size: 4, duration: '16s', delay: '-2s', opacity: 0.45, kind: 'dot' },
  { left: '8%', size: 9, duration: '21s', delay: '-11s', opacity: 0.32, kind: 'heart' },
  { left: '14%', size: 6, duration: '18s', delay: '-6s', opacity: 0.42, kind: 'star' },
  { left: '20%', size: 3.5, duration: '14s', delay: '-4s', opacity: 0.48, kind: 'dot' },
  { left: '27%', size: 11, duration: '24s', delay: '-13s', opacity: 0.28, kind: 'snowflake' },
  { left: '34%', size: 5.5, duration: '15s', delay: '-3s', opacity: 0.44, kind: 'star' },
  { left: '41%', size: 3.5, duration: '20s', delay: '-15s', opacity: 0.34, kind: 'dot' },
  { left: '48%', size: 8, duration: '19s', delay: '-8s', opacity: 0.3, kind: 'heart' },
  { left: '55%', size: 6, duration: '13s', delay: '-1s', opacity: 0.48, kind: 'star' },
  { left: '62%', size: 4, duration: '17s', delay: '-10s', opacity: 0.36, kind: 'dot' },
  { left: '69%', size: 11, duration: '23s', delay: '-7s', opacity: 0.26, kind: 'snowflake' },
  { left: '75%', size: 5.5, duration: '16s', delay: '-12s', opacity: 0.42, kind: 'star' },
  { left: '82%', size: 8.5, duration: '22s', delay: '-5s', opacity: 0.32, kind: 'heart' },
  { left: '88%', size: 3.5, duration: '14s', delay: '-9s', opacity: 0.44, kind: 'dot' },
  { left: '94%', size: 6, duration: '18s', delay: '-14s', opacity: 0.4, kind: 'star' },
];

export function WinterSnowBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Dreamy strawberry-milk, blush twilight & golden fairy-light glows */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 52% at 50% -12%, rgba(249, 168, 212, 0.22), transparent 65%), radial-gradient(ellipse 58% 48% at 92% 14%, rgba(255, 210, 232, 0.14), transparent 60%), radial-gradient(ellipse 60% 45% at 8% 88%, rgba(253, 230, 138, 0.10), transparent 60%), radial-gradient(ellipse 45% 38% at 84% 86%, rgba(236, 128, 178, 0.12), transparent 62%)',
        }}
      />
      {FLAKES.map((flake, idx) => {
        const commonStyle: React.CSSProperties = {
          left: flake.left,
          opacity: flake.opacity,
          animationDuration: flake.duration,
          animationDelay: flake.delay,
        };

        if (flake.kind === 'star') {
          return (
            <svg
              key={idx}
              viewBox="0 0 12 12"
              className="winter-flake absolute top-0 text-amber-100"
              style={{ ...commonStyle, width: `${flake.size + 4}px`, height: `${flake.size + 4}px` }}
            >
              <path
                fill="currentColor"
                d="M6 0L7.2 4.8L12 6L7.2 7.2L6 12L4.8 7.2L0 6L4.8 4.8Z"
              />
            </svg>
          );
        }

        if (flake.kind === 'heart') {
          return (
            <svg
              key={idx}
              viewBox="0 0 16 16"
              className="winter-flake absolute top-0 text-pink-200"
              style={{ ...commonStyle, width: `${flake.size + 2}px`, height: `${flake.size + 2}px` }}
            >
              <path
                fill="currentColor"
                d="M8 14s-5.6-3.5-6.8-6.6C.3 4.8 2 2.4 4.5 2.4c1.5 0 2.8.9 3.5 2.1.7-1.2 2-2.1 3.5-2.1 2.5 0 4.2 2.4 3.3 5C13.6 10.5 8 14 8 14Z"
              />
            </svg>
          );
        }

        if (flake.kind === 'snowflake') {
          return (
            <svg
              key={idx}
              viewBox="0 0 16 16"
              fill="none"
              className="winter-flake absolute top-0 text-pink-100"
              style={{ ...commonStyle, width: `${flake.size + 2}px`, height: `${flake.size + 2}px` }}
            >
              <path
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
              />
            </svg>
          );
        }

        return (
          <span
            key={idx}
            className="winter-flake absolute top-0 rounded-full bg-pink-50"
            style={{ ...commonStyle, width: `${flake.size}px`, height: `${flake.size}px` }}
          />
        );
      })}
    </div>
  );
}
