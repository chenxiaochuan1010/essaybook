/**
 * 手绘感的小图形。全部用 currentColor 描边，方便跟着封面色走。
 */

export function CoverMotif({ tone }: { tone: number }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (tone % 6) {
    case 0:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="21" {...common} />
          <g {...common}>
            <path d="M60 16v12M60 92v12M16 60h12M92 60h12" />
            <path d="M29 29l9 9M82 82l9 9M91 29l-9 9M38 82l-9 9" />
          </g>
        </svg>
      );
    case 1:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g {...common}>
            <path d="M12 44c11-11 22-11 33 0s22 11 33 0 22-11 30-2" />
            <path d="M12 66c11-11 22-11 33 0s22 11 33 0 22-11 30-2" />
            <path d="M12 88c11-11 22-11 33 0s22 11 33 0 22-11 30-2" />
          </g>
          <circle cx="94" cy="24" r="7" fill="currentColor" />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g {...common}>
            <path d="M60 104V56" />
            <path d="M60 80c-21 0-32-14-32-32 17 0 32 11 32 32Z" />
            <path d="M62 64c19 0 30-13 30-30-16 0-30 11-30 30Z" />
          </g>
          <circle cx="60" cy="48" r="5" fill="currentColor" />
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path
            d="M60 12c5 27 16 39 43 44-27 5-38 17-43 44-5-27-16-39-43-44 27-5 38-17 43-44Z"
            fill="currentColor"
          />
          <circle cx="95" cy="97" r="6" fill="currentColor" />
          <circle cx="24" cy="24" r="4" fill="currentColor" />
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g {...common}>
            <path d="M16 88a44 44 0 0 1 88 0" />
            <path d="M31 88a29 29 0 0 1 58 0" />
            <path d="M46 88a14 14 0 0 1 28 0" />
          </g>
          <circle cx="16" cy="88" r="5" fill="currentColor" />
          <circle cx="104" cy="88" r="5" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <g fill="currentColor">
            <circle cx="60" cy="32" r="14" />
            <circle cx="86" cy="51" r="14" />
            <circle cx="76" cy="82" r="14" />
            <circle cx="44" cy="82" r="14" />
            <circle cx="34" cy="51" r="14" />
          </g>
          <circle cx="60" cy="60" r="10" fill="var(--cover, #f4795f)" />
        </svg>
      );
  }
}

export function SunIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" />
      </g>
    </svg>
  );
}

export function SparkleIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2c1 6 3 8 9 9-6 1-8 4-9 9-1-5-3-8-9-9 6-1 8-3 9-9Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** 空书架上的插画：一本摊开的作文本，一支铅笔，几颗星。 */
export function EmptyShelfArt() {
  const ink = '#332d24';
  return (
    <svg className="empty-art" viewBox="0 0 260 200" aria-hidden="true">
      <ellipse cx="130" cy="178" rx="88" ry="9" fill="var(--ink)" opacity="0.08" />
      <g stroke={ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        <path d="M130 162c-24-13-52-17-82-10V54c30-7 58-3 82 10Z" fill="#fffdf6" />
        <path d="M130 162c24-13 52-17 82-10V54c-30-7-58-3-82 10Z" fill="#fffdf6" />
        <path d="M130 64v98" fill="none" />
        <g stroke="#d9c9ae" strokeWidth="2.5">
          <path d="M64 78c15-3 30-2 45 3" fill="none" />
          <path d="M64 96c15-3 30-2 45 3" fill="none" />
          <path d="M64 114c15-3 30-2 45 3" fill="none" />
          <path d="M151 81c15-5 30-6 45-3" fill="none" />
          <path d="M151 99c15-5 30-6 45-3" fill="none" />
          <path d="M151 117c15-5 30-6 45-3" fill="none" />
        </g>
      </g>
      <g transform="rotate(16 208 118)" stroke={ink} strokeWidth="3" strokeLinejoin="round">
        <rect x="196" y="84" width="15" height="62" rx="4" fill="#f6c85f" />
        <path d="M196 146h15l-7.5 13Z" fill="#f2a0b6" />
        <path d="M196 96h15" fill="none" />
      </g>
      <g fill="#f4795f">
        <path d="M222 30c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16Z" />
      </g>
      <g fill="#6fb7dd">
        <path d="M54 28c1.5 7 4.5 10 11.5 11.5C58.5 41 55.5 44 54 51c-1.5-7-4.5-10-11.5-11.5C49.5 38 52.5 35 54 28Z" />
      </g>
      <g>
        <circle cx="36" cy="52" r="10" fill="#f6c85f" stroke={ink} strokeWidth="3" />
        <g stroke={ink} strokeWidth="2.5" strokeLinecap="round">
          <path d="M36 36v-5M36 73v-5M20 52h-5M57 52h-5M25 41l-4-4M51 67l-4-4M47 41l4-4M21 67l4-4" />
        </g>
      </g>
    </svg>
  );
}
