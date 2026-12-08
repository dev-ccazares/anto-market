import { cn } from '../utils/cn'

/** Hand-drawn banknote used by the checkout screen. */
export function CashArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 64"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 drop-shadow-[0_3px_2px_rgba(87,54,78,0.12)]', className)}
    >
      <rect
        x="4"
        y="8"
        width="88"
        height="48"
        rx="10"
        fill="#fff7d6"
        stroke="#c9a24a"
        strokeWidth="3"
      />
      <rect
        x="12"
        y="15"
        width="72"
        height="34"
        rx="6"
        fill="none"
        stroke="#e3c77a"
        strokeDasharray="4 4"
        strokeWidth="2"
      />
      <circle cx="20" cy="25" r="3.4" fill="#f48eaa" />
      <circle cx="76" cy="25" r="3.4" fill="#f48eaa" />
      <path
        d="M48 40 C40 33 38 28.5 42 25.5 C45 23.3 47.5 25.2 48 27.5 C48.5 25.2 51 23.3 54 25.5 C58 28.5 56 33 48 40Z"
        fill="#a33270"
      />
      <circle cx="78" cy="50" r="12" fill="#ffe2a8" stroke="#c9a24a" strokeWidth="3" />
      <circle cx="78" cy="50" r="7" fill="none" stroke="#e3c77a" strokeWidth="2" />
      <path
        d="M78 44 L79.6 47.8 L83.6 48.2 L80.6 50.9 L81.5 54.8 L78 52.6 L74.5 54.8 L75.4 50.9 L72.4 48.2 L76.4 47.8Z"
        fill="#a33270"
      />
    </svg>
  )
}
