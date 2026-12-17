import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer globe ring */}
        <circle
          cx="18"
          cy="18"
          r="15"
          className="stroke-sky-700 dark:stroke-sky-400"
          strokeWidth="1.75"
        />
        {/* Vertical meridian arc */}
        <ellipse
          cx="18"
          cy="18"
          rx="6.75"
          ry="15"
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth="1.4"
        />
        {/* Equator arc */}
        <path
          d="M3.5 18H32.5"
          className="stroke-slate-500 dark:stroke-slate-400"
          strokeWidth="1.25"
        />
        {/* Sweeping orbital flight/route arc */}
        <path
          d="M5.5 24.5C11.5 15.5 22.5 10 31.5 10.5"
          className="stroke-sky-600 dark:stroke-sky-400"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Compass destination point */}
        <circle
          cx="29.5"
          cy="10.8"
          r="2.4"
          className="fill-sky-700 dark:fill-sky-400"
        />
      </svg>
      <span className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
        LEYORA
      </span>
    </span>
  );
}
