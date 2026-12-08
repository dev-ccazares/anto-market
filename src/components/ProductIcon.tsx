import type { ReactNode } from 'react'
import type { ProductIconName } from '../types/catalog'
import { cn } from '../utils/cn'

const DEFAULT_CUPCAKE_COLOR = '#f48eaa'

/**
 * Hand-drawn menu artwork. One shared component keeps every product visually
 * consistent, and the same SVG is used in the store, the customer menu and the
 * order tiles. `color` is only used by the cupcake, which comes in flavours.
 */
const icons: Record<ProductIconName, (color: string) => ReactNode> = {
  cupcake: (color) => (
    <>
      <path d="M19 45 L26 73 H54 L61 45Z" fill="#e9ae79" stroke="#c98b5c" strokeWidth="2" />
      <path
        d="M29 49 L33 69 M40 49 V69 M51 49 L47 69"
        fill="none"
        stroke="#b87951"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <path
        d="M15 45 Q7 35 24 30 Q15 20 35 16 Q30 7 43 5 Q58 12 53 22 Q73 24 62 35 Q76 43 63 48 H18Z"
        fill={color}
      />
      <path
        d="M25 35 Q40 40 55 33"
        fill="none"
        stroke="#fff"
        strokeLinecap="round"
        strokeOpacity=".55"
        strokeWidth="3"
      />
      <circle cx="43" cy="8" r="5" fill="#e84b65" stroke="#c93a52" strokeWidth="1.5" />
    </>
  ),
  cookie: () => (
    <>
      <circle cx="40" cy="41" r="27" fill="#dda35f" stroke="#a9763f" strokeWidth="2.5" />
      <path
        d="M23 27 Q28 20 37 18"
        fill="none"
        stroke="#f0c48c"
        strokeLinecap="round"
        strokeWidth="3.5"
        opacity=".75"
      />
      <g fill="#6b4326">
        <circle cx="30" cy="33" r="3.4" />
        <circle cx="47" cy="28" r="2.8" />
        <circle cx="53" cy="44" r="3.6" />
        <circle cx="32" cy="51" r="3.2" />
        <circle cx="44" cy="57" r="2.6" />
        <circle cx="22" cy="44" r="2.4" />
      </g>
    </>
  ),
  cake: () => (
    <>
      <ellipse cx="40" cy="67" rx="27" ry="4.5" fill="#d9c8ee" />
      <path
        d="M19 62 V42 L40 31 L61 42 V62 Z"
        fill="#f6cf9a"
        stroke="#d9a86d"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path d="M19 52 H61 V58 H19 Z" fill="#fff2dd" />
      <path
        d="M19 42 L40 31 L61 42 L61 48 Q55 52 50 47 Q45 52 40 47 Q35 52 30 47 Q25 52 19 48 Z"
        fill="#f48eaa"
        stroke="#e0708f"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <circle cx="40" cy="23" r="4.2" fill="#e84b65" stroke="#c93a52" strokeWidth="1.5" />
      <path
        d="M40 19 Q42 14 47 14"
        fill="none"
        stroke="#3f8a56"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
    </>
  ),
  eggs: () => (
    <>
      <ellipse cx="40" cy="63" rx="24" ry="5" fill="#e7d5c6" opacity=".7" />
      <g transform="rotate(-14 32 45)">
        <ellipse cx="32" cy="45" rx="15" ry="20" fill="#fff3e0" stroke="#d9b28c" strokeWidth="2.5" />
        <path
          d="M24 34 Q28 27 36 28"
          fill="none"
          stroke="#fff"
          strokeLinecap="round"
          strokeWidth="3"
        />
        <g fill="#e6c8a6">
          <circle cx="36" cy="54" r="1.4" />
          <circle cx="28" cy="49" r="1.2" />
        </g>
      </g>
      <g transform="rotate(12 50 42)">
        <ellipse cx="50" cy="42" rx="14" ry="19" fill="#ffeed7" stroke="#d9b28c" strokeWidth="2.5" />
        <path
          d="M43 32 Q47 25 55 26"
          fill="none"
          stroke="#fff"
          strokeLinecap="round"
          strokeWidth="3"
        />
        <g fill="#e6c8a6">
          <circle cx="53" cy="50" r="1.3" />
          <circle cx="46" cy="45" r="1.1" />
        </g>
      </g>
    </>
  ),
  'orange-juice': () => (
    <>
      <g transform="rotate(14 47 16)">
        <rect x="44" y="1" width="6" height="25" rx="3" fill="#f48eaa" />
        <rect x="44" y="5" width="6" height="4" fill="#fff" opacity=".7" />
      </g>
      <path
        d="M27 22 H53 L49 63 Q40 68 31 63 Z"
        fill="#ffb347"
        stroke="#c98b3c"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="M32 28 V56"
        fill="none"
        stroke="#fff"
        strokeLinecap="round"
        strokeWidth="3"
        opacity=".45"
      />
      <circle cx="27" cy="22" r="8" fill="#ff9f43" stroke="#c98b3c" strokeWidth="2" />
      <circle cx="27" cy="22" r="5.4" fill="#ffd08a" />
      <g stroke="#fff" strokeWidth="1.4" opacity=".8">
        <path d="M27 17 V27 M22 22 H32 M23.5 18.5 L30.5 25.5 M30.5 18.5 L23.5 25.5" />
      </g>
    </>
  ),
  'rice-egg': () => (
    <>
      <ellipse cx="40" cy="58" rx="30" ry="12" fill="#f2e7f5" stroke="#d9c8ee" strokeWidth="2.5" />
      <path
        d="M16 55 Q18 34 40 33 Q62 34 64 55 Q52 61 40 61 Q28 61 16 55 Z"
        fill="#fff6e2"
        stroke="#e8dcc9"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="M22 47 Q25 39 34 38"
        fill="none"
        stroke="#fff"
        strokeLinecap="round"
        strokeWidth="3"
        opacity=".8"
      />
      <ellipse cx="40" cy="43" rx="17" ry="11" fill="#fff" stroke="#f0e2cf" strokeWidth="2" />
      <circle cx="40" cy="43" r="6.5" fill="#ffb52e" stroke="#e8991d" strokeWidth="2" />
      <circle cx="38" cy="41" r="2" fill="#ffd884" />
      <g fill="#7fc98b">
        <circle cx="24" cy="50" r="2.4" />
        <circle cx="57" cy="49" r="2" />
        <circle cx="52" cy="56" r="2.2" />
      </g>
    </>
  ),
  'ice-cream': () => (
    <>
      <path
        d="M29 44 L40 74 L51 44 Z"
        fill="#e0a45f"
        stroke="#b97c3e"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="M33 50 L44 62 M37 57 L46 52 M35 62 L42 68"
        fill="none"
        stroke="#c98b4b"
        strokeLinecap="round"
        strokeWidth="2.2"
      />
      <circle cx="32" cy="37" r="13" fill="#ffd1e0" stroke="#f2a8c4" strokeWidth="2.5" />
      <circle cx="49" cy="34" r="11" fill="#fff0b8" stroke="#e8ce7c" strokeWidth="2.5" />
      <circle cx="41" cy="22" r="8" fill="#ffd1e0" stroke="#f2a8c4" strokeWidth="2.5" />
      <circle cx="41" cy="13" r="5" fill="#e84b65" stroke="#c93a52" strokeWidth="2" />
      <path
        d="M41 8 Q44 4 49 4"
        fill="none"
        stroke="#3f8a56"
        strokeLinecap="round"
        strokeWidth="2.5"
      />
      <g fill="#e84b65">
        <circle cx="27" cy="33" r="1.8" />
        <circle cx="36" cy="31" r="1.6" />
        <circle cx="53" cy="30" r="1.7" />
        <circle cx="47" cy="39" r="1.5" />
      </g>
    </>
  ),
  pizza: () => (
    <>
      <path
        d="M17 24 Q40 12 63 24 L40 71 Z"
        fill="#ffcf6b"
        stroke="#e0a93c"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="M17 24 Q40 12 63 24 Q40 33 17 24 Z"
        fill="#e8a95a"
        stroke="#c98b3c"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <circle cx="31" cy="35" r="5.2" fill="#e4553f" stroke="#c93a2c" strokeWidth="1.5" />
      <circle cx="49" cy="38" r="4.6" fill="#e4553f" stroke="#c93a2c" strokeWidth="1.5" />
      <circle cx="39" cy="50" r="4" fill="#e4553f" stroke="#c93a2c" strokeWidth="1.5" />
      <circle cx="45" cy="27" r="2.6" fill="#e4553f" />
      <g fill="#7fb069">
        <ellipse cx="25" cy="45" rx="2.4" ry="1.4" transform="rotate(-25 25 45)" />
        <ellipse cx="55" cy="50" rx="2.2" ry="1.3" transform="rotate(20 55 50)" />
      </g>
    </>
  ),
  sandwich: () => (
    <>
      <path
        d="M14 36 Q40 16 66 36 Z"
        fill="#eab066"
        stroke="#c98b3c"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <g fill="#fff3d6">
        <circle cx="30" cy="29" r="1.6" />
        <circle cx="42" cy="24" r="1.6" />
        <circle cx="52" cy="31" r="1.6" />
      </g>
      <rect x="14" y="35" width="52" height="7" rx="3.5" fill="#7fc98b" stroke="#5da96e" strokeWidth="2" />
      <rect x="16" y="41" width="48" height="7" rx="3.5" fill="#f48eaa" stroke="#d9708d" strokeWidth="2" />
      <rect x="14" y="47" width="52" height="7" rx="3.5" fill="#ffd166" stroke="#e0ac3c" strokeWidth="2" />
      <path
        d="M12 56 H68 Q68 66 58 66 H22 Q12 66 12 56 Z"
        fill="#e8b06a"
        stroke="#c98b3c"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
    </>
  ),
  milk: () => (
    <>
      <path
        d="M25 22 L40 10 L55 22 V60 Q40 66 25 60 Z"
        fill="#ffffff"
        stroke="#cbb8dd"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path
        d="M25 22 L40 10 L55 22 L40 30 Z"
        fill="#e9e3f5"
        stroke="#cbb8dd"
        strokeLinejoin="round"
        strokeWidth="2.5"
      />
      <path d="M25 34 H55 V46 H25 Z" fill="#bcd7f5" />
      <path d="M40 34 C36 39 36 43 40 46 C44 43 44 39 40 34 Z" fill="#fff" />
    </>
  ),
}

interface ProductIconProps {
  name: ProductIconName
  color?: string
  className?: string
}

export function ProductIcon({ name, color, className }: ProductIconProps) {
  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0 drop-shadow-[0_3px_2px_rgba(87,54,78,0.12)]', className)}
    >
      {icons[name](color ?? DEFAULT_CUPCAKE_COLOR)}
    </svg>
  )
}
