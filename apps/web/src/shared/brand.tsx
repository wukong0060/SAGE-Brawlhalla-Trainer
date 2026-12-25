import { useId } from 'react';

/**
 * Forge emblem: the shield-and-diamond mark from the app icon
 * (public/icons/icon.svg), drawn inline so it follows the active theme.
 * Decorative — the control or heading around it carries the accessible name.
 */
export function BrandMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradient = `brand-shield-${uid}`;
  return (
    <span className={`brand-mark ${className}`.trim()} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="96 92 320 320" width={size} height={size} focusable="false">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--brand-from)" />
            <stop offset="1" stopColor="var(--brand-to)" />
          </linearGradient>
        </defs>
        <path className="brand-shield" d="M 173.5 103.5 H 338.5 A 41.3 41.3 0 0 1 379.8 144.8 V 271.8 Q 401.3 370.3 256 392.4 Q 110.7 370.3 132.2 271.8 V 144.8 A 41.3 41.3 0 0 1 173.5 103.5 Z" fill={`url(#${gradient})`} />
        <path className="brand-diamond" d="M 256 171.8 L 303.6 235.3 L 256 298.8 L 208.4 235.3 Z M 256 200.4 L 277.4 235.3 L 256 270.2 L 234.6 235.3 Z" fill="#ffffff" fillRule="evenodd" />
      </svg>
    </span>
  );
}
