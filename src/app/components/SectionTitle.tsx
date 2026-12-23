import type { ReactNode } from 'react';

/** 見出しと、右へ伸びる細い線 */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 sm:gap-6">
      <h2 className="text-lg sm:text-[28px] font-semibold tracking-[0.06em] text-black whitespace-nowrap">{children}</h2>
      <div className="flex-1 h-px bg-black" />
      {action}
    </div>
  );
}
