/* eslint-disable react/prop-types */
export default function BrandLogo({ size = 34, darkText = false }) {
  return (
    <span className={`ts-brand-lockup${darkText ? ' on-dark' : ''}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="ts-brand-emblem"
      >
        <rect width="64" height="64" rx="16" className="ts-logo-bg" />
        <circle cx="32" cy="32" r="20.5" className="ts-logo-ring" strokeWidth="2.1" />
        <ellipse cx="32" cy="32" rx="10" ry="20.5" className="ts-logo-meridian" strokeWidth="1.5" />
        <path d="M11.5 32H52.5" className="ts-logo-meridian" strokeWidth="1.5" />
        <path
          d="M15.5 22.5C21 25 43 25 48.5 22.5"
          className="ts-logo-arc"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M32 14L35 29L50 32L35 35L32 50L29 35L14 32L29 29L32 14Z"
          className="ts-logo-star"
        />
        <circle cx="32" cy="32" r="2.5" className="ts-logo-core" />
      </svg>
      <span className="ts-brand-wordmark">
        <strong>
          Trip<em>Sphere</em>
        </strong>
        <small>Atlas Studio</small>
      </span>
    </span>
  );
}
