const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const IconClose = () => (
  <svg {...base} aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
);
export const IconBag = () => (
  <svg {...base} aria-hidden="true"><path d="M6 7h12l1 13H5L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
);
export const IconMuted = () => (
  <svg {...base} aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="m22 9-6 6M16 9l6 6" /></svg>
);
export const IconSound = () => (
  <svg {...base} aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>
);
export const IconHeart = ({ filled = false }: { filled?: boolean }) => (
  <svg {...base} fill={filled ? 'currentColor' : 'none'} aria-hidden="true"><path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9Z" /></svg>
);
export const IconChevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg {...base} aria-hidden="true"><path d={dir === 'left' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} /></svg>
);
export const IconPlay = () => (
  <svg {...base} fill="currentColor" stroke="none" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z" /></svg>
);
export const IconEye = () => (
  <svg {...base} width={16} height={16} aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></svg>
);
export const IconPin = () => (
  <svg {...base} width={14} height={14} aria-hidden="true"><path d="M12 17v5M9 10.8V4h6v6.8l3 3.2H6l3-3.2Z" /></svg>
);
export const IconSend = () => (
  <svg {...base} width={18} height={18} aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7Z" /></svg>
);
export const IconCheck = () => (
  <svg {...base} aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
