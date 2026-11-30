import type { ReactNode } from 'react';

export function SectionLabel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`text-[11px] font-medium text-ink-faint ${className}`}>
      {children}
    </div>
  );
}
