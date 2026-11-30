import type { ReactNode } from 'react';

export function Micro({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint ${className}`}
    >
      {children}
    </div>
  );
}
