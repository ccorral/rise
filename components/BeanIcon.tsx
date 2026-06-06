'use client';

interface BeanIconProps {
  size?: number;
  hex: string;
  lightHex: string;
  darkHex: string;
  variance: number;
  label: string;
  agtron: number;
  className?: string;
}

export function BeanIcon({ size = 48, hex, lightHex, darkHex, variance, label, agtron, className = '' }: BeanIconProps) {
  const isSplit = variance > 0.05;
  const id = `bean-split-${Math.round(variance * 100)}`;

  return (
    <div className={`relative inline-flex flex-col items-center gap-1 ${className}`}>
      <div className="relative group cursor-default" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 48 48"
          width={size}
          height={size}
          aria-label={`Roast color: ${label}`}
        >
          <defs>
            {isSplit && (
              <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={lightHex} />
                <stop offset="50%" stopColor={hex} />
                <stop offset="100%" stopColor={darkHex} />
              </linearGradient>
            )}
          </defs>
          {/* Bean shape */}
          <ellipse
            cx="24"
            cy="24"
            rx="14"
            ry="20"
            fill={isSplit ? `url(#${id})` : hex}
            stroke="rgba(0,0,0,0.2)"
            strokeWidth="1"
          />
          {/* Center crease */}
          <path
            d="M24 6 Q18 24 24 42"
            fill="none"
            stroke="rgba(0,0,0,0.25)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Agtron tooltip */}
        {agtron > 0 && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-stone-900 text-stone-100 text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
            Agtron {agtron}
          </div>
        )}
      </div>

      <span className="text-xs font-medium text-stone-600">{label}</span>
    </div>
  );
}
