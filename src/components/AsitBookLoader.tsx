'use client';

import React, { useId } from 'react';

interface AsitBookLoaderProps {
  label?: string;
  size?: number;
  fullScreen?: boolean;
}

const loaderCss = `
  .asit-loader {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 20px;
    color: #0F294A;
    font-family: Arial, Helvetica, sans-serif;
    -webkit-font-smoothing: antialiased;
  }

  .asit-loader.is-inline {
    padding: 32px 0;
  }

  .asit-loader.is-fullscreen {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: linear-gradient(180deg, rgba(247, 249, 252, 0.94) 0%, rgba(240, 245, 250, 0.94) 100%);
    backdrop-filter: blur(4px);
  }

  .asit-loader-svg {
    display: block;
    overflow: visible;
  }

  /* The book floats and breathes */
  .asit-book-body {
    animation: asit-float 2.4s ease-in-out infinite;
    will-change: transform;
  }

  /* The pages fan open one after another, like a hand flicking through them */
  .asit-page-red {
    transform-origin: 126px 112px;
    animation: asit-page-top 2.4s cubic-bezier(0.45, 0, 0.25, 1) infinite;
    will-change: transform;
  }

  .asit-page-yellow {
    transform-origin: 126px 112px;
    animation: asit-page-mid 2.4s cubic-bezier(0.45, 0, 0.25, 1) 0.12s infinite;
    will-change: transform;
  }

  .asit-page-blue {
    transform-origin: 126px 112px;
    animation: asit-page-base 2.4s cubic-bezier(0.45, 0, 0.25, 1) 0.24s infinite;
    will-change: transform;
  }

  /* A band of light sweeps across the cover once per cycle */
  .asit-sheen {
    animation: asit-sheen 2.4s ease-in-out infinite;
  }

  /* Shadow on the plinth shrinks as the book rises */
  .asit-loader-shadow {
    fill: rgba(15, 41, 74, 0.22);
    transform-origin: 112px 199px;
    animation: asit-shadow-pulse 2.4s ease-in-out infinite;
    will-change: transform, opacity;
  }

  .asit-loader-label {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }

  .asit-loader-label p {
    margin: 0;
    color: #0F294A;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: -0.01em;
    text-align: center;
  }

  /* Slim recessed track with a bar in the logo colours */
  .asit-loader-track {
    position: relative;
    width: 150px;
    height: 6px;
    overflow: hidden;
    background: #E1E9F2;
    border-radius: 3px;
    box-shadow: inset 1px 2px 3px rgba(15, 41, 74, 0.18), inset -1px -1px 2px rgba(255, 255, 255, 0.8);
  }

  .asit-loader-track::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 40%;
    background: linear-gradient(90deg, #2678C8, #E5B900, #D9473F);
    border-radius: 3px;
    animation: asit-slide 1.6s ease-in-out infinite;
  }

  @keyframes asit-float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-7px); }
  }

  @keyframes asit-page-top {
    0%, 100% { transform: rotate(0deg); }
    42% { transform: rotate(-14deg); }
  }

  @keyframes asit-page-mid {
    0%, 100% { transform: rotate(0deg); }
    46% { transform: rotate(-9deg); }
  }

  @keyframes asit-page-base {
    0%, 100% { transform: rotate(0deg); }
    50% { transform: rotate(-5deg); }
  }

  @keyframes asit-sheen {
    0% { transform: translateX(-90px); opacity: 0; }
    12% { opacity: 1; }
    58% { transform: translateX(230px); opacity: 1; }
    62%, 100% { transform: translateX(230px); opacity: 0; }
  }

  @keyframes asit-shadow-pulse {
    0%, 100% { transform: scale(1); opacity: 0.9; }
    50% { transform: scale(0.78); opacity: 0.4; }
  }

  @keyframes asit-slide {
    0% { transform: translateX(-100%); }
    100% { transform: translateX(250%); }
  }

  @media (prefers-reduced-motion: reduce) {
    .asit-book-body,
    .asit-page-red,
    .asit-page-yellow,
    .asit-page-blue,
    .asit-sheen,
    .asit-loader-shadow,
    .asit-loader-track::after {
      animation: none;
    }

    .asit-sheen {
      opacity: 0;
    }

    .asit-loader-track::after {
      width: 100%;
    }
  }
`;

export function AsitBookLoader({
  label = 'Loading learning resources...',
  size = 112,
  fullScreen = false,
}: AsitBookLoaderProps) {
  // Unique ids so several loaders on one page never share gradients or clip paths
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`asit-loader ${fullScreen ? 'is-fullscreen' : 'is-inline'}`}
    >
      <style>{loaderCss}</style>

      <svg
        width={size}
        height={size}
        viewBox="0 0 220 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="asit-loader-svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={id('blue')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3DBBF2" />
            <stop offset="1" stopColor="#0086CC" />
          </linearGradient>
          <linearGradient id={id('red')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#EE5A4D" />
            <stop offset="1" stopColor="#C62222" />
          </linearGradient>
          <linearGradient id={id('yellow')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFDB4D" />
            <stop offset="1" stopColor="#EBB400" />
          </linearGradient>
          <linearGradient id={id('navy')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#164A78" />
            <stop offset="1" stopColor="#062A47" />
          </linearGradient>
          <linearGradient id={id('plinth')} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#C9D7E6" />
            <stop offset="0.6" stopColor="#E4ECF5" />
            <stop offset="1" stopColor="#F5F8FC" />
          </linearGradient>
          <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.6" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <clipPath id={id('clip')}>
            <path d="M126 112L168 88L168 144L126 164Z" />
            <path d="M126 112L126 164L83 148C74 123 64 100 54 81C79 87 104 97 126 112Z" />
            <path d="M126 112C102 91 81 74 62 59C88 67 109 83 126 112Z" />
          </clipPath>
        </defs>

        {/* Recessed plinth the book hovers over */}
        <rect x="34" y="193" width="156" height="12" rx="6" fill={`url(#${id('plinth')})`} />
        <rect x="34" y="193" width="156" height="3" rx="1.5" fill="rgba(15, 41, 74, 0.16)" />
        <ellipse cx="112" cy="199" rx="48" ry="5" className="asit-loader-shadow" />

        <g className="asit-book-body">
          <path
            d="M174 52C176.5 84 173 123 155 154C140 179 118 190 109 192C96 187 72 171 57 144C41 115 41 78 46 53C48 44 55 39 64 38L84 35"
            stroke="#083358"
            strokeWidth="7.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M126 112L168 88L168 144L126 164Z" fill={`url(#${id('navy')})`} />
          <path d="M126 112C142 92 158 79 175 72C168 85 154 99 126 112Z" fill={`url(#${id('yellow')})`} />
          <path
            d="M126 112L126 164L83 148C74 123 64 100 54 81C79 87 104 97 126 112Z"
            fill={`url(#${id('blue')})`}
            className="asit-page-blue"
          />
          <path
            d="M126 112C102 91 81 74 62 59C88 67 109 83 126 112Z"
            fill={`url(#${id('yellow')})`}
            className="asit-page-yellow"
          />
          <path
            d="M126 112C105 84 89 58 75 32C100 48 117 75 126 112Z"
            fill={`url(#${id('red')})`}
            className="asit-page-red"
          />

          {/* Light sweeping across the cover */}
          <g clipPath={`url(#${id('clip')})`}>
            <g transform="skewX(-20)">
              <rect
                x="0"
                y="20"
                width="44"
                height="160"
                fill={`url(#${id('sheen')})`}
                className="asit-sheen"
              />
            </g>
          </g>
        </g>
      </svg>

      {label && (
        <div className="asit-loader-label">
          <p>{label}</p>
          <div className="asit-loader-track" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}